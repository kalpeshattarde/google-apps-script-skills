// Rules of AKcelerateHQ Packers & Movers Dispatch Tracker (src/Code.gs, section Dispatch.gs) on in-memory
// fakes of Google services, through the same api() entry point the page uses.
// Local verification: not a live Google deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const J = JSON.stringify;

/** A fresh office: owner (admin), an editor (dispatcher) and a viewer. */
function office() {
  let user = 'owner@example.com';
  const env = loadGs(FILES, { activeUser: () => user });
  env.run('setupDatabase()');
  env.run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true, name: 'Dispatcher' })");
  env.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const refused = (action, payload, code) => {
    const r = api(action, payload);
    assert.equal(r.ok, false, action + ' should have been refused: ' + J(r.data));
    if (code) assert.equal(r.error.code, code, action + ': ' + r.error.message);
    return r.error;
  };
  const today = env.run('DispatchModule.today_()');
  const day = (n) => env.run(`DispatchModule.addDays_(${J(today)}, ${n})`);
  return { env, api, ok, refused, today, day, as: (u) => { user = u; }, all: (table) => JSON.parse(J(env.run(`Db.all(${J(table)})`))) };
}

const booking = (o, extra) => Object.assign({
  consignorName: 'Priya Sharma', consignorPhone: '55500 00101', pickupAddress: '12 Hill Road', pickupCity: 'Mumbai',
  consigneeName: 'Anita Verma', consigneePhone: '+91 55500 00113', deliveryAddress: 'Flat 9, Lake View', deliveryCity: 'Pune',
  moveType: 'Household shifting', pickupDate: o.day(1), expectedDelivery: o.day(2), goods: '2 BHK household', packages: 30,
  freight: 18000, charges: 2000
}, extra || {});

/** Two trucks and two drivers, ready to go. */
function fleet(o) {
  return {
    truck: o.ok('fleet.saveVehicle', { number: 'mh 00 sm-0101', type: '17 ft truck', capacityTons: 5, insuranceExpiry: o.day(200), fitnessExpiry: o.day(300), permitExpiry: o.day(100) }),
    ace: o.ok('fleet.saveVehicle', { number: 'MH00SM0102', type: 'Tata Ace', capacityTons: 0.75, ownership: 'Attached', ownerName: 'Sample Transport Co', ownerPhone: '+91 55500 00401' }),
    suresh: o.ok('fleet.saveDriver', { name: 'Suresh Patil', phone: '+91 55500 00301', licenceNumber: 'sample-dl-0001', licenceExpiry: o.day(500) }),
    gopal: o.ok('fleet.saveDriver', { name: 'Gopal Yadav', phone: '55500 00303' })
  };
}

test('booking: the server gives the LR number and works out the total; an advance becomes a receipt', () => {
  const o = office();
  o.as('editor@example.com');
  const c = o.ok('dispatch.book', booking(o, { advance: 5000, advanceMode: 'UPI', advanceReference: 'UTR-1', total: 1, paid: 99999, balance: 0, status: 'Delivered', number: 'LR-77777', vehicleNumber: 'FAKE' }));
  assert.equal(c.number, 'LR-00001');
  assert.equal(c.status, 'Booked', 'the page cannot choose the status');
  assert.deepEqual([c.freight, c.charges, c.total, c.paid, c.balance], [18000, 2000, 20000, 5000, 15000], 'money comes from freight + charges and the receipts, not from the page');
  assert.equal(c.vehicleNumber, '', 'nor a vehicle');
  assert.equal(c.consignorPhone, '915550000101', 'phones are kept in one international form');
  assert.equal(c.pickupDay, o.day(1));
  assert.equal(c.createdBy, 'editor@example.com');

  const pays = o.all('FreightPayments');
  assert.equal(pays.length, 1);
  assert.deepEqual([pays[0].number, pays[0].kind, pays[0].amount, pays[0].mode, pays[0].reference, pays[0].collectedBy, pays[0].handover], ['RCP-00001', 'Advance', 5000, 'UPI', 'UTR-1', 'Office', 'Not needed']);

  assert.equal(o.ok('dispatch.book', booking(o)).number, 'LR-00002', 'numbers run in sequence');
  const detail = o.ok('dispatch.get', { id: c.id });
  assert.deepEqual(detail.events.map((e) => e.to), ['Booked']);
  assert.equal(detail.payments.length, 1);

  o.as('viewer@example.com');
  o.refused('dispatch.book', booking(o), 'FORBIDDEN');
  assert.equal(o.ok('dispatch.list', {}).rows.length, 2, 'a viewer can read');
});

test('booking: a refused form names every field and does not use up an LR number', () => {
  const o = office();
  const e = o.refused('dispatch.book', { consignorPhone: '12', pickupDate: 'tomorrow', freight: -5, packages: 2.5, moveType: 'Teleport' }, 'VALIDATION');
  for (const f of ['consignorName', 'consignorPhone', 'pickupCity', 'consigneeName', 'deliveryCity', 'pickupDate', 'freight', 'packages', 'moveType']) {
    assert.ok(e.details[f], 'field error for ' + f + ': ' + J(e.details));
  }
  assert.match(o.refused('dispatch.book', booking(o, { expectedDelivery: o.day(0) }), 'VALIDATION').details.expectedDelivery, /before the pickup/);
  assert.match(o.refused('dispatch.book', booking(o, { advance: 20001 }), 'VALIDATION').details.advance, /more than the total/);
  assert.match(o.refused('dispatch.book', booking(o, { freight: 0, charges: 0 }), 'VALIDATION').details.freight, /freight agreed/);
  assert.match(o.refused('dispatch.book', booking(o, { advance: 100, advanceMode: 'Barter' }), 'VALIDATION').details.advanceMode, /Choose one of/);
  assert.equal(o.all('Consignments').length, 0);
  assert.equal(o.ok('dispatch.book', booking(o)).number, 'LR-00001', 'the first good booking still gets the first number');
});

test('booking: the same form sent twice makes one consignment and one advance receipt', () => {
  const o = office();
  const first = o.ok('dispatch.book', booking(o, { advance: 3000, requestKey: 'form-abc' }));
  const again = o.ok('dispatch.book', booking(o, { advance: 3000, requestKey: 'form-abc' }));
  assert.equal(again.id, first.id);
  assert.equal(o.all('Consignments').length, 1);
  assert.equal(o.all('FreightPayments').length, 1);
  assert.equal(o.ok('dispatch.book', booking(o, { requestKey: 'form-def' })).number, 'LR-00002');
});

test('assignment: a vehicle and driver are held by their open consignments and cannot be double-booked', () => {
  const o = office();
  const f = fleet(o);
  assert.equal(f.truck.number, 'MH00SM0101', 'a registration number is kept as capitals and digits');
  const a = o.ok('dispatch.book', booking(o));
  const b = o.ok('dispatch.book', booking(o, { consignorName: 'Rahul Verma' }));

  assert.ok(o.refused('dispatch.assign', { id: a.id }, 'VALIDATION').details.vehicleId);
  const assigned = o.ok('dispatch.assign', { id: a.id, vehicleId: f.truck.id, driverId: f.suresh.id });
  assert.deepEqual([assigned.status, assigned.vehicleNumber, assigned.driverName, assigned.driverPhone], ['Assigned', 'MH00SM0101', 'Suresh Patil', '915550000301']);
  const state = () => ({
    vehicles: Object.fromEntries(o.ok('fleet.vehicles').map((v) => [v.number, v.status + (v.trips.length ? ' ' + v.trips.join('+') : '')])),
    drivers: Object.fromEntries(o.ok('fleet.drivers').map((d) => [d.name, d.status + (d.trips.length ? ' ' + d.trips.join('+') : '')]))
  });
  assert.deepEqual(state(), { vehicles: { MH00SM0101: 'On trip LR-00001', MH00SM0102: 'Available' }, drivers: { 'Gopal Yadav': 'Available', 'Suresh Patil': 'On trip LR-00001' } });

  // The same truck for a second consignment: asked first, allowed as a shared (part-load) trip.
  const conflict = o.refused('dispatch.assign', { id: b.id, vehicleId: f.truck.id, driverId: f.suresh.id }, 'CONFLICT');
  assert.match(conflict.message, /MH00SM0101 is already carrying LR-00001/);
  assert.deepEqual(conflict.details.numbers, ['LR-00001']);
  // A driver cannot be on two vehicles; a vehicle on a trip keeps its driver.
  assert.match(o.refused('dispatch.assign', { id: b.id, vehicleId: f.ace.id, driverId: f.suresh.id }, 'VALIDATION').message, /Suresh Patil is already driving MH00SM0101/);
  assert.match(o.refused('dispatch.assign', { id: b.id, vehicleId: f.truck.id, driverId: f.gopal.id, allowShared: true }, 'VALIDATION').message, /on a trip with Suresh Patil/);
  const shared = o.ok('dispatch.assign', { id: b.id, vehicleId: f.truck.id, driverId: f.suresh.id, allowShared: true });
  assert.equal(shared.status, 'Assigned');
  assert.deepEqual(state().vehicles.MH00SM0101, 'On trip LR-00001+LR-00002');

  // Moving one consignment to the other truck frees nothing while the first still rides the old one.
  o.ok('dispatch.assign', { id: b.id, vehicleId: f.ace.id, driverId: f.gopal.id });
  assert.deepEqual(state(), { vehicles: { MH00SM0101: 'On trip LR-00001', MH00SM0102: 'On trip LR-00002' }, drivers: { 'Gopal Yadav': 'On trip LR-00002', 'Suresh Patil': 'On trip LR-00001' } });
  const history = o.ok('dispatch.get', { id: b.id }).events.map((e) => e.note);
  assert.match(history[history.length - 1], /Changed to MH00SM0102 · Gopal Yadav/);

  o.as('viewer@example.com');
  o.refused('dispatch.assign', { id: a.id, vehicleId: f.truck.id, driverId: f.suresh.id }, 'FORBIDDEN');
});

test('assignment: a vehicle in maintenance, an expired document or an off-duty driver is refused', () => {
  const o = office();
  const f = fleet(o);
  const c = o.ok('dispatch.book', booking(o));
  const assign = (vehicle, driver) => o.api('dispatch.assign', { id: c.id, vehicleId: vehicle.id, driverId: driver.id });

  o.ok('fleet.saveVehicle', Object.assign({}, f.truck, { status: 'Maintenance' }));
  assert.match(assign(f.truck, f.suresh).error.message, /MH00SM0101 is marked Maintenance/);
  o.ok('fleet.saveVehicle', Object.assign({}, f.truck, { status: 'Available', insuranceExpiry: o.day(-1), fitnessExpiry: o.day(300) }));
  assert.match(assign(f.truck, f.suresh).error.message, /MH00SM0101: insurance ran out on \d+ \w+ \d{4}/);
  o.ok('fleet.saveVehicle', Object.assign({}, f.truck, { insuranceExpiry: o.day(0), fitnessExpiry: o.day(300) }));
  o.ok('fleet.saveDriver', Object.assign({}, f.suresh, { licenceExpiry: o.day(-3) }));
  assert.match(assign(f.truck, f.suresh).error.message, /Suresh Patil: driving licence ran out/);
  o.ok('fleet.saveDriver', Object.assign({}, f.suresh, { licenceExpiry: o.day(40), status: 'Off duty' }));
  assert.match(assign(f.truck, f.suresh).error.message, /Suresh Patil is marked Off duty/);
  o.ok('fleet.saveDriver', Object.assign({}, f.suresh, { licenceExpiry: o.day(40), status: 'Available' }));
  assert.equal(assign(f.truck, f.suresh).ok, true, 'insurance that runs out today is still valid today');

  const docs = Object.fromEntries(o.ok('fleet.vehicles').find((v) => v.id === f.truck.id).docs.map((d) => [d.name, d.state]));
  assert.deepEqual(docs, { Insurance: 'soon', Fitness: 'ok', Permit: 'ok' }, 'documents are flagged before they run out');
  assert.equal(o.ok('dispatch.dashboard').docsExpiring, 1);
});

test('status: Booked → Assigned → Loaded → In transit → Out for delivery → Delivered, in order, with proof of delivery', () => {
  const o = office();
  const f = fleet(o);
  const c = o.ok('dispatch.book', booking(o));
  const go = (to, extra) => o.api('dispatch.advance', Object.assign({ id: c.id, to: to }, extra || {}));

  assert.match(go('Loaded').error.message, /LR-00001 is Booked; it can move to Cancelled\. Assign a vehicle and driver first\./);
  o.ok('dispatch.assign', { id: c.id, vehicleId: f.truck.id, driverId: f.suresh.id });
  assert.match(go('In transit').error.message, /it can move to Loaded or Cancelled/, 'no skipping');
  assert.match(go('Delivered', { receivedBy: 'X' }).error.message, /LR-00001 is Assigned/);
  assert.equal(go('Loaded').data.status, 'Loaded');
  assert.equal(go('In transit').data.status, 'In transit');
  assert.equal(go('Out for delivery').data.status, 'Out for delivery');
  assert.equal(go('Delivered').error.details.receivedBy, 'Required.', 'delivery needs the receiver\'s name');
  const done = go('Delivered', { receivedBy: 'Anita Verma', note: 'All 30 cartons counted' }).data;
  assert.deepEqual([done.status, done.receivedBy, done.deliveredDay, done.currentLocation, done.open], ['Delivered', 'Anita Verma', o.today, 'Pune', false]);
  assert.match(go('Cancelled', { reason: 'x' }).error.message, /LR-00001 is Delivered and cannot change any more/);

  const detail = o.ok('dispatch.get', { id: c.id });
  assert.deepEqual(detail.events.map((e) => e.to), ['Booked', 'Assigned', 'Loaded', 'In transit', 'Out for delivery', 'Delivered']);
  assert.match(detail.events[5].note, /Received by Anita Verma · All 30 cartons counted/);
  assert.equal(o.ok('fleet.vehicles').find((v) => v.id === f.truck.id).status, 'Available', 'delivery frees the vehicle');
  assert.equal(o.ok('fleet.drivers').find((d) => d.id === f.suresh.id).status, 'Available', 'and the driver');
});

test('status: on a shared trip the vehicle is freed by the last delivery; cancelling needs a reason and frees it too', () => {
  const o = office();
  const f = fleet(o);
  const a = o.ok('dispatch.book', booking(o));
  const b = o.ok('dispatch.book', booking(o, { advance: 4000 }));
  o.ok('dispatch.assign', { id: a.id, vehicleId: f.truck.id, driverId: f.suresh.id });
  o.ok('dispatch.assign', { id: b.id, vehicleId: f.truck.id, driverId: f.suresh.id, allowShared: true });
  const truck = () => o.ok('fleet.vehicles').find((v) => v.id === f.truck.id).status;

  o.ok('dispatch.advance', { id: a.id, to: 'Loaded' });
  o.ok('dispatch.advance', { id: a.id, to: 'In transit' });
  o.ok('dispatch.advance', { id: a.id, to: 'Delivered', receivedBy: 'Anita Verma' });
  assert.equal(truck(), 'On trip', 'LR-00002 is still on it');

  assert.equal(o.refused('dispatch.advance', { id: b.id, to: 'Cancelled' }, 'VALIDATION').details.reason, 'Required.');
  const cancelled = o.ok('dispatch.advance', { id: b.id, to: 'Cancelled', reason: 'Customer postponed' });
  assert.deepEqual([cancelled.status, cancelled.cancelReason], ['Cancelled', 'Customer postponed']);
  assert.equal(truck(), 'Available');
  const events = o.ok('dispatch.get', { id: b.id }).events;
  assert.match(events[events.length - 1].note, /Customer postponed · ₹4,000 was received: refund it outside the app/);
  assert.match(o.refused('dispatch.recordPayment', { consignmentId: b.id, amount: 100 }, 'VALIDATION').message, /LR-00002 is cancelled/);
  assert.match(o.refused('dispatch.assign', { id: b.id, vehicleId: f.truck.id, driverId: f.suresh.id }, 'VALIDATION').message, /is Cancelled: it cannot be assigned/);
});

test('transit updates: only for goods on the truck; the first one starts the trip; the expected date can move', () => {
  const o = office();
  const f = fleet(o);
  const c = o.ok('dispatch.book', booking(o));
  const at = (p) => o.api('dispatch.checkpoint', Object.assign({ id: c.id }, p));
  assert.match(at({ location: 'Lonavala' }).error.message, /LR-00001 is Booked: transit updates are for consignments that are loaded or on the road/);
  o.ok('dispatch.assign', { id: c.id, vehicleId: f.truck.id, driverId: f.suresh.id });
  o.ok('dispatch.advance', { id: c.id, to: 'Loaded' });
  assert.equal(at({ location: '  ' }).error.details.location, 'Required.');
  assert.ok(at({ location: 'Lonavala', expectedDelivery: 'soon' }).error.details.expectedDelivery);

  const first = at({ location: 'Lonavala toll', note: 'All fine' }).data;
  assert.deepEqual([first.status, first.currentLocation], ['In transit', 'Lonavala toll'], 'the first update after loading starts the trip');
  const second = at({ location: 'Khopoli', note: 'Tyre change', expectedDelivery: o.day(4) }).data;
  assert.deepEqual([second.status, second.currentLocation, second.expectedDay], ['In transit', 'Khopoli', o.day(4)]);
  const events = o.ok('dispatch.get', { id: c.id }).events.filter((e) => e.type === 'checkpoint');
  assert.deepEqual(events.map((e) => e.location), ['Lonavala toll', 'Khopoli']);
  assert.match(events[1].note, /Tyre change · Expected \d+ \w+ \d{4}/);

  o.as('viewer@example.com');
  o.refused('dispatch.checkpoint', { id: c.id, location: 'Pune' }, 'FORBIDDEN');
});

test('quiet trucks: goods on the truck and no news for 6 hours is flagged on the board and in the digest; an update clears it', () => {
  const o = office();
  const f = fleet(o);
  const c = o.ok('dispatch.book', booking(o));
  const hoursAgo = (h) => o.env.run(`Db.setFields('Consignments', ${J(c.id)}, { lastUpdateAt: new Date(Date.now() - ${h} * 3600 * 1000) })`);
  const row = () => o.ok('dispatch.list').rows.find((x) => x.id === c.id);
  assert.deepEqual([row().quiet, row().quietHours], [false, 0], 'a booking that has not left is never quiet');

  o.ok('dispatch.assign', { id: c.id, vehicleId: f.truck.id, driverId: f.suresh.id });
  hoursAgo(30);
  assert.equal(row().quiet, false, 'assigned, not loaded: nothing is on the road yet');
  o.ok('dispatch.advance', { id: c.id, to: 'Loaded' });
  assert.deepEqual([row().quiet, row().quietHours], [false, 0], 'loading is news: the clock starts there');

  hoursAgo(5);
  assert.deepEqual([row().quiet, row().quietHours, o.ok('dispatch.dashboard').quiet], [false, 5, 0]);
  hoursAgo(6);
  assert.deepEqual([row().quiet, row().quietHours, o.ok('dispatch.dashboard').quiet], [true, 6, 1], 'quiet from 6 hours');
  assert.match(o.env.run('DispatchModule.digestLines_(DispatchModule.dashboard_()).join("|")'), /1 truck\(s\) on the road with no update for 6 hours or more: call the driver/);

  const updated = o.ok('dispatch.checkpoint', { id: c.id, location: 'Lonavala toll' });
  assert.deepEqual([updated.quiet, updated.quietHours, o.ok('dispatch.dashboard').quiet], [false, 0, 0], 'a transit update clears it');
  hoursAgo(40);
  o.ok('dispatch.advance', { id: c.id, to: 'Out for delivery' });
  assert.equal(row().quiet, false, 'so does a status change');
  hoursAgo(40);
  o.ok('dispatch.advance', { id: c.id, to: 'Delivered', receivedBy: 'Anita Verma' });
  assert.equal(row().quiet, false, 'a delivered consignment is never quiet');

  // A consignment loaded before this rule existed has no time recorded: it shows as quiet until someone updates it.
  const old = o.ok('dispatch.book', booking(o, { consignorName: 'Old Row' }));
  o.ok('dispatch.assign', { id: old.id, vehicleId: f.ace.id, driverId: f.gopal.id });
  o.ok('dispatch.advance', { id: old.id, to: 'Loaded' });
  o.env.run(`Db.setFields('Consignments', ${J(old.id)}, { lastUpdateAt: '' })`);
  assert.equal(o.ok('dispatch.list').rows.find((x) => x.id === old.id).quiet, true);
});

test('money: receipts never exceed the balance, are not written twice, and paid/balance follow the receipts', () => {
  const o = office();
  const c = o.ok('dispatch.book', booking(o, { advance: 5000 })); // total 20000
  const pay = (p) => o.api('dispatch.recordPayment', Object.assign({ consignmentId: c.id }, p));

  assert.ok(pay({}).error.details.amount);
  assert.ok(pay({ amount: 0 }).error.details.amount);
  assert.match(pay({ amount: 15000.01 }).error.message, /more than the balance of ₹15,000 on LR-00001/);
  assert.ok(pay({ amount: 100, mode: 'Barter' }).error.details.mode);
  assert.ok(pay({ amount: 100, kind: 'Tip' }).error.details.kind);
  assert.match(pay({ amount: 100, paidOn: o.day(1) }).error.details.paidOn, /future/);

  const first = pay({ amount: 6000, mode: 'UPI', reference: 'UTR-22', requestKey: 'click-1' }).data;
  assert.deepEqual([first.payment.number, first.payment.kind, first.consignment.paid, first.consignment.balance], ['RCP-00002', 'Balance', 11000, 9000]);
  const again = pay({ amount: 6000, mode: 'UPI', reference: 'UTR-22', requestKey: 'click-1' }).data;
  assert.equal(again.duplicate, true, 'the same click sent twice');
  assert.equal(again.payment.id, first.payment.id);
  assert.equal(o.all('FreightPayments').length, 2, 'the advance and one receipt');

  assert.equal(pay({ amount: 9000, mode: 'Cash', paidOn: o.day(-1) }).data.consignment.balance, 0);
  assert.match(pay({ amount: 1 }).error.message, /LR-00001 is fully paid/);

  // A wrong receipt is voided by an admin, never deleted; the money is added up again.
  o.as('editor@example.com');
  o.refused('dispatch.voidPayment', { id: first.payment.id, reason: 'Typed twice' }, 'FORBIDDEN');
  o.as('owner@example.com');
  assert.equal(o.refused('dispatch.voidPayment', { id: first.payment.id }, 'VALIDATION').details.reason, 'Required.');
  const voided = o.ok('dispatch.voidPayment', { id: first.payment.id, reason: 'Wrong consignment' });
  assert.deepEqual([voided.payment.voided, voided.consignment.paid, voided.consignment.balance], [true, 14000, 6000]);
  assert.match(o.refused('dispatch.voidPayment', { id: first.payment.id, reason: 'again' }, 'VALIDATION').message, /RCP-00002 is already void/);
  assert.equal(o.all('FreightPayments').length, 3, 'the voided row is kept');
  assert.equal(o.ok('dispatch.payments').rows.filter((x) => x.voided).length, 1);
});

test('money: cash a driver collected waits in "cash with drivers" until the office receives it', () => {
  const o = office();
  const f = fleet(o);
  const a = o.ok('dispatch.book', booking(o)); // 20000
  const b = o.ok('dispatch.book', booking(o, { freight: 8000, charges: 0 }));
  assert.match(o.refused('dispatch.recordPayment', { consignmentId: a.id, amount: 500, collectedBy: 'Driver' }, 'VALIDATION').message, /has no driver yet/);
  o.ok('dispatch.assign', { id: a.id, vehicleId: f.truck.id, driverId: f.suresh.id });
  o.ok('dispatch.assign', { id: b.id, vehicleId: f.truck.id, driverId: f.suresh.id, allowShared: true });

  const p1 = o.ok('dispatch.recordPayment', { consignmentId: a.id, amount: 20000, mode: 'Cash', collectedBy: 'Driver' }).payment;
  const p2 = o.ok('dispatch.recordPayment', { consignmentId: b.id, amount: 3000, mode: 'Cash', collectedBy: 'Driver' }).payment;
  const office1 = o.ok('dispatch.recordPayment', { consignmentId: b.id, amount: 1000, mode: 'UPI' }).payment;
  assert.deepEqual([p1.handover, p1.driverName, office1.handover], ['Pending', 'Suresh Patil', 'Not needed']);

  let cash = o.ok('dispatch.cashWithDrivers');
  assert.deepEqual(cash.map((g) => [g.driverName, g.count, g.amount]), [['Suresh Patil', 2, 23000]]);
  assert.deepEqual([o.ok('dispatch.dashboard').cashWithDrivers, o.ok('dispatch.dashboard').cashWithDriversCount], [23000, 2]);

  // All or nothing: one receipt that is not waiting refuses the whole hand-over.
  assert.match(o.refused('dispatch.handover', { ids: [p1.id, office1.id] }, 'VALIDATION').message, /Not waiting to be handed over: RCP-00003/);
  assert.equal(o.refused('dispatch.handover', { ids: [] }, 'VALIDATION').details.ids, 'Required.');
  assert.ok(o.refused('dispatch.handover', { ids: [p1.id], date: o.day(2) }, 'VALIDATION').details.date);
  o.as('viewer@example.com');
  o.refused('dispatch.handover', { ids: [p1.id] }, 'FORBIDDEN');
  o.as('editor@example.com');
  assert.deepEqual(o.ok('dispatch.handover', { ids: [p1.id], note: 'Counted by accounts' }), { count: 1, amount: 20000 });
  assert.match(o.refused('dispatch.handover', { ids: [p1.id] }, 'VALIDATION').message, /Not waiting to be handed over: RCP-00001/, 'not twice');

  cash = o.ok('dispatch.cashWithDrivers');
  assert.deepEqual(cash.map((g) => [g.driverName, g.count, g.amount]), [['Suresh Patil', 1, 3000]]);
  // Voiding a receipt the driver still holds takes it off the list.
  o.as('owner@example.com');
  o.ok('dispatch.voidPayment', { id: p2.id, reason: 'Driver did not collect it' });
  assert.deepEqual(o.ok('dispatch.cashWithDrivers'), []);
  const row = o.all('FreightPayments').find((x) => x.id === p1.id);
  assert.deepEqual([row.handover, row.handoverNote, row.handoverBy], ['Received', 'Counted by accounts', 'editor@example.com']);
});

test('editing: details can be corrected; the status, the vehicle and the money received cannot be typed in', () => {
  const o = office();
  const c = o.ok('dispatch.book', booking(o, { advance: 5000 }));
  const edited = o.ok('dispatch.update', Object.assign(booking(o), {
    id: c.id, consigneeName: 'Anita V. Verma', deliveryCity: 'Pimpri', freight: 21000, charges: 1000,
    status: 'Delivered', paid: 22000, balance: 0, vehicleNumber: 'FAKE', number: 'LR-9'
  }));
  assert.deepEqual([edited.consigneeName, edited.deliveryCity, edited.total, edited.paid, edited.balance, edited.status, edited.number, edited.vehicleNumber],
    ['Anita V. Verma', 'Pimpri', 22000, 5000, 17000, 'Booked', 'LR-00001', '']);
  assert.match(o.refused('dispatch.update', Object.assign(booking(o), { id: c.id, freight: 3000, charges: 0 }), 'VALIDATION').details.freight, /₹5,000 has already been received/);
  assert.ok(o.refused('dispatch.update', Object.assign(booking(o), { id: c.id, consignorPhone: 'abc' }), 'VALIDATION').details.consignorPhone);
  const notes = o.ok('dispatch.get', { id: c.id }).events.map((e) => e.note);
  assert.match(notes[notes.length - 1], /Total changed from ₹20,000 to ₹22,000/);

  o.ok('dispatch.advance', { id: c.id, to: 'Cancelled', reason: 'Test' });
  const after = o.ok('dispatch.update', Object.assign(booking(o), { id: c.id, freight: 1, consignorName: 'Changed', notes: 'Refund sent by NEFT' }));
  assert.deepEqual([after.consignorName, after.total, after.notes], ['Priya Sharma', 22000, 'Refund sent by NEFT'], 'a closed consignment only takes a note');
});

test('fleet: one vehicle per registration number; a vehicle or driver on a trip cannot be parked or removed', () => {
  const o = office();
  const f = fleet(o);
  assert.equal(o.refused('fleet.saveVehicle', { number: 'MH-00-SM-0101' }, 'VALIDATION').details.number, 'Already exists.', 'typed differently, the same vehicle');
  assert.ok(o.refused('fleet.saveVehicle', { number: 'M' }, 'VALIDATION').details.number);
  assert.ok(o.refused('fleet.saveDriver', { name: 'No Phone' }, 'VALIDATION').details.phone);
  assert.ok(o.refused('fleet.saveVehicle', { number: 'MH00SM0109', status: 'On trip' }, 'VALIDATION').details.status, '"On trip" is never typed in');

  const c = o.ok('dispatch.book', booking(o));
  o.ok('dispatch.assign', { id: c.id, vehicleId: f.truck.id, driverId: f.suresh.id });
  assert.match(o.refused('fleet.saveVehicle', Object.assign({}, f.truck, { status: 'Maintenance' }), 'VALIDATION').details.status, /on a trip \(LR-00001\)/);
  assert.match(o.refused('fleet.removeVehicle', { id: f.truck.id }, 'VALIDATION').message, /MH00SM0101 is on a trip \(LR-00001\)/);
  assert.match(o.refused('fleet.removeDriver', { id: f.suresh.id }, 'VALIDATION').message, /Suresh Patil is on a trip/);

  // A corrected name or number shows on the open consignment too.
  o.ok('fleet.saveDriver', Object.assign({}, f.suresh, { name: 'Suresh K. Patil', phone: '+91 55500 00399' }));
  o.ok('fleet.saveVehicle', Object.assign({}, f.truck, { number: 'MH 00 SM 0111' }));
  const open = o.ok('dispatch.get', { id: c.id });
  assert.deepEqual([open.vehicleNumber, open.driverName, open.driverPhone], ['MH00SM0111', 'Suresh K. Patil', '915550000399']);

  o.as('editor@example.com');
  o.refused('fleet.removeVehicle', { id: f.ace.id }, 'FORBIDDEN');
  assert.equal(o.ok('fleet.saveVehicle', { number: 'MH00SM0105', type: 'Pickup' }).status, 'Available', 'a dispatcher can add to the fleet');
  o.as('viewer@example.com');
  o.refused('fleet.saveDriver', { name: 'X', phone: '+91 55500 00310' }, 'FORBIDDEN');
  o.as('owner@example.com');
  o.ok('fleet.removeVehicle', { id: f.ace.id });
  assert.equal(o.ok('fleet.vehicles').some((v) => v.id === f.ace.id), false, 'removed from the fleet list');
  const back = o.ok('fleet.saveVehicle', { number: 'mh00sm0102', type: 'Tata Ace' });
  assert.equal(back.id, f.ace.id, 'adding it again brings the same vehicle back');
});

test('WhatsApp: a wa.me link with the office\'s own name; nothing is sent, and no real name is baked in', () => {
  const o = office();
  const f = fleet(o);
  const c = o.ok('dispatch.book', booking(o, { advance: 5000 }));
  let w = o.ok('dispatch.whatsapp', { id: c.id, kind: 'booking' });
  assert.equal(w.phone, '915550000101');
  assert.equal(w.to, 'consignor');
  assert.ok(w.url.startsWith('https://wa.me/915550000101?text='));
  assert.equal(decodeURIComponent(w.url.split('?text=')[1]), w.text);
  assert.match(w.text, /^Hi Priya, your shifting from Mumbai to Pune is booked with our office\. LR number: LR-00001\./);
  assert.match(w.text, /Total: ₹20,000, received ₹5,000, balance ₹15,000\.$/);

  o.ok('settings.save', { values: { appName: 'Dispatch', businessName: 'Shree Ganesh Packers' } });
  o.ok('dispatch.assign', { id: c.id, vehicleId: f.truck.id, driverId: f.suresh.id });
  o.ok('dispatch.advance', { id: c.id, to: 'Loaded' });
  o.ok('dispatch.checkpoint', { id: c.id, location: 'Lonavala toll' });
  w = o.ok('dispatch.whatsapp', { id: c.id, kind: 'update' });
  assert.deepEqual([w.to, w.phone], ['consignee', '915550000113'], 'a transit update goes to the receiver');
  assert.match(w.text, /^Hi Anita, an update on LR LR-00001 \(Mumbai to Pune\) from Shree Ganesh Packers: In transit, now at Lonavala toll\. Vehicle: MH00SM0101, driver Suresh Patil \(\+915550000301\)\./);
  assert.match(w.text, /Balance to pay on delivery: ₹15,000\.$/);

  const paid = o.ok('dispatch.recordPayment', { consignmentId: c.id, amount: 15000, mode: 'UPI', reference: 'UTR-9' }).payment;
  w = o.ok('dispatch.whatsapp', { id: c.id, kind: 'payment', paymentId: paid.id });
  assert.match(w.text, /we received ₹15,000 \(UPI, ref UTR-9\) for LR LR-00001\. Receipt: RCP-00002\. Paid in full\. — Shree Ganesh Packers$/);
  o.refused('dispatch.whatsapp', { id: c.id, kind: 'payment' }, 'NOT_FOUND');
  o.ok('dispatch.advance', { id: c.id, to: 'Delivered', receivedBy: 'Anita Verma' });
  w = o.ok('dispatch.whatsapp', { id: c.id, kind: 'delivered' });
  assert.match(w.text, /was delivered on \d+ \w+ \d{4} and received by Anita Verma\. Paid in full\. Thank you for choosing Shree Ganesh Packers\.$/);

  for (const kind of ['booking', 'update', 'delivered']) {
    assert.ok(!/AKcelerateHQ/i.test(o.ok('dispatch.whatsapp', { id: c.id, kind: kind }).text), kind + ': the template\'s maker is not named to the customer');
  }
  const noPhone = o.ok('dispatch.book', booking(o, { consigneePhone: '' }));
  assert.match(o.refused('dispatch.whatsapp', { id: noPhone.id, kind: 'update' }, 'VALIDATION').message, /no valid phone number for the receiver of LR-00002/);
  o.as('viewer@example.com');
  assert.equal(o.api('dispatch.whatsapp', { id: c.id, kind: 'update' }).ok, true, 'a viewer may open the chat');
});

test('sample data: every stage, real numbers, and nothing that reaches a real person or vehicle', () => {
  const o = office();
  const seeded = o.ok('demo.seed');
  assert.deepEqual(seeded.seeded, { vehicles: 4, drivers: 4, consignments: 8 });
  const rows = o.ok('dispatch.list').rows;
  assert.deepEqual(rows.map((c) => c.number).sort(), ['LR-00001', 'LR-00002', 'LR-00003', 'LR-00004', 'LR-00005', 'LR-00006', 'LR-00007', 'LR-00008']);
  assert.deepEqual([...new Set(rows.map((c) => c.status))].sort(), ['Assigned', 'Booked', 'Cancelled', 'Delivered', 'In transit', 'Out for delivery']);
  rows.forEach((c) => assert.equal(c.balance, Math.round((c.total - c.paid) * 100) / 100, c.number + ': balance = total − paid'));

  // Indian mobile numbers start with 6-9: 55… can never be a real one, so a WhatsApp link opens no real chat.
  const phones = [];
  rows.forEach((c) => phones.push(c.consignorPhone, c.consigneePhone, c.driverPhone));
  o.ok('fleet.drivers').forEach((d) => phones.push(d.phone));
  o.ok('fleet.vehicles').forEach((v) => phones.push(v.ownerPhone));
  phones.filter(Boolean).forEach((p) => assert.match(String(p), /^9155500\d{5}$/, 'sample phone ' + p));
  o.ok('fleet.vehicles').forEach((v) => assert.match(v.number, /^MH00SM\d{4}$/, 'sample vehicles use RTO code 00, which does not exist: ' + v.number));
  o.ok('fleet.drivers').forEach((d) => assert.match(d.licenceNumber, /^SAMPLE-/));
  const everything = J([rows, o.ok('fleet.drivers'), o.ok('fleet.vehicles'), o.all('FreightPayments'), o.all('ConsignmentEvents')]);
  const emails = everything.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [];
  emails.forEach((e) => assert.match(e, /@example\.com$/, 'sample e-mail ' + e));

  const d = o.ok('dispatch.dashboard');
  assert.deepEqual([d.total, d.toAssign, d.toLoad, d.onRoad, d.dueToday, d.late, d.deliveredThisMonth, d.outstanding, d.cashWithDrivers, d.vehiclesFree, d.driversFree, d.docsExpiring, d.docsExpired],
    [8, 2, 1, 2, 1, 1, 2, 110500, 5000, 1, 1, 2, 0]);
  assert.equal(d.quiet, 1, 'one sample truck has been quiet for nine hours, so the road board has something to show');
  assert.deepEqual(rows.filter((c) => c.quiet).map((c) => [c.number, c.quietHours, c.currentLocation]), [['LR-00003', 9, 'Kolhapur toll plaza']]);
  const i = o.ok('dispatch.insights');
  assert.deepEqual([i.booked, i.freightBooked, i.delivered, i.onTimeRate, i.collected, i.routes[0].route], [7, 175000, 2, 100, 64500, 'Pune → Bengaluru']);

  assert.match(o.ok('demo.seed').message, /only loaded into an empty office/, 'it never runs on top of existing data');
  assert.equal(o.all('Consignments').length, 8);
});

test('daily digest: once a day, to active editors and admins, only when something needs action', () => {
  const o = office();
  assert.deepEqual(JSON.parse(J(o.env.run('dispatchDailyDigest()'))), { sent: 0, reason: 'nothing_to_do' });
  o.ok('demo.seed');
  o.env.run("Db.create('Users', { email: 'left@example.com', role: 'editor', active: false })");
  const res = JSON.parse(J(o.env.run('dispatchDailyDigest()')));
  assert.equal(res.sent, 2, 'the owner and the dispatcher: not the viewer, not the inactive editor');
  const notes = o.all('Notifications');
  assert.deepEqual(notes.map((n) => n.recipient).sort(), ['editor@example.com', 'owner@example.com']);
  assert.equal(notes[0].title, 'Dispatch: what needs action today');
  for (const line of [/1 pickup\(s\) today/, /2 consignment\(s\) waiting for a vehicle and driver/, /1 delivery\(ies\) due today/, /1 consignment\(s\) past the expected delivery date/, /1 truck\(s\) on the road with no update for 6 hours or more: call the driver/,
    /₹5,000 collected by drivers, not handed over yet \(1 receipt\(s\)\)/, /2 vehicle or licence document\(s\) run out within 30 days/]) {
    assert.match(notes[0].body, line);
  }
  assert.deepEqual(JSON.parse(J(o.env.run('dispatchDailyDigest()'))), { sent: 0, reason: 'already_sent_today' });
  assert.equal(o.all('Notifications').length, 2);
  assert.equal(JSON.parse(J(o.env.run('Triggers.allSpecs_()'))).some((s) => s.handler === 'dispatchDailyDigest' && s.type === 'daily' && s.atHour === 8), true, 'installTriggers schedules it at 08:00');
});
