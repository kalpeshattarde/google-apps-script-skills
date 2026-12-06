// The appointment book of AKcelerateHQ Salon & Spa Appointment Manager (src/Code.gs) on in-memory fakes, through the
// same api() entry point the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function salon({ seed = true } = {}) {
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user });
  env.run('setupDatabase()');
  if (seed) env.run('seedSampleData()');
  env.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const today = env.run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')");
  const all = (table) => JSON.parse(J(env.run(`Db.all(${J(table)})`)));
  return { env, api, ok, today, all, as: (u) => { user = u; } };
}

test('booking: a stylist or a chair already held at that time is refused with the next free time; back-to-back is fine', () => {
  const s = salon();
  const meera = s.all('Stylists')[1]; // seeded: 11:45 AM–12:30 PM today, Arrived / Waiting, in Skin & Facial Suite #1
  const other = s.all('Stylists')[2];
  const book = (o) => s.api('appointments.book', Object.assign({ clientName: 'Walk-in Client', clientPhone: '+91 55500 02001', serviceName: 'Express Facial', durationMinutes: 45, appointmentDate: s.today }, o));

  let r = book({ stylistId: meera.id, startTime: '12:00 PM' });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'CONFLICT');
  assert.match(r.error.message, new RegExp('^' + meera.name + ' is booked 11:45 AM–12:30 PM \\(.+\\)\\. Next free: 12:30 PM\\.$'));
  assert.equal(r.error.details.nextFree, '12:30 PM');

  r = book({ stylistId: other.id, chairStation: meera.chairStation, startTime: '11:30 AM' });
  assert.equal(r.ok, false, 'the chair is taken too, whoever the stylist');
  assert.match(r.error.message, /^Skin & Facial Suite #1 is booked 11:45 AM–12:30 PM/);

  const backToBack = book({ stylistId: meera.id, startTime: '12:30 PM' });
  assert.equal(backToBack.ok, true, 'starting when the last one ends is fine');
  assert.deepEqual([backToBack.data.chairStation, backToBack.data.endTime], [meera.chairStation, '1:15 PM'], 'the stylist\'s own chair');
  assert.equal(book({ stylistId: meera.id, startTime: '1:00 PM' }).error.details.nextFree, '1:15 PM');

  s.ok('appointments.setStatus', { id: backToBack.data.id, status: 'Cancelled' });
  assert.equal(book({ stylistId: meera.id, startTime: '12:45 PM' }).ok, true, 'a cancelled booking frees the slot');
});

test('booking: an appointment that runs past midnight holds its stylist and chair until it ends', () => {
  const s = salon();
  const st = s.all('Stylists')[0]; // the seeded day has nothing this late
  const book = (o) => s.api('appointments.book', Object.assign({ clientName: 'Late Client', clientPhone: '+91 55500 02011', serviceName: 'Express Facial', durationMinutes: 45, appointmentDate: s.today, stylistId: st.id }, o));

  const late = book({ startTime: '11:40 PM' });
  assert.equal(late.ok, true, J(late.error));
  assert.equal(late.data.endTime, '12:25 AM');
  assert.equal(s.env.run(`salonBusy_(${J(s.today)}, ${J(st.id)}, '', '').filter((b) => b.appt.id === ${J(late.data.id)})[0].to`), 23 * 60 + 40 + 45, 'its end is read as after midnight, not as 12:25 AM that morning');

  let r = book({ startTime: '11:40 PM', clientPhone: '+91 55500 02012' });
  assert.equal(r.ok, false, 'the same stylist at the same time is refused');
  assert.equal(r.error.code, 'CONFLICT');
  assert.match(r.error.message, new RegExp('^' + st.name + ' is booked 11:40 PM–12:25 AM \\(.+\\)\\. Next free: 12:25 AM\\.$'));
  r = book({ startTime: '11:00 PM', clientPhone: '+91 55500 02013' });
  assert.equal(r.ok, false, 'an earlier booking running into it is refused too');
  assert.equal(r.error.details.nextFree, '12:25 AM');
  r = book({ startTime: '10:55 PM', clientPhone: '+91 55500 02014' });
  assert.equal(r.ok, true, 'ending when the late one starts is fine');
});

test("the salon's own day: just after midnight in India (still yesterday in UTC), sample data and the dashboard use the salon's date", () => {
  const T = Date.UTC(2026, 10, 17, 19, 30); // 1:00 AM on 18 November in Asia/Kolkata
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [T])); }
    static now() { return T; }
    // The fake sheet hands back plain Dates; `instanceof Date` in the app must still see them as dates.
    static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  }
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.ctx.Date = FixedDate;
  assert.equal(env.run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')"), '2026-11-18', 'the clock is fixed');
  env.run('setupDatabase()');
  env.run('seedSampleData()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));

  const appts = JSON.parse(J(env.run("Db.all('Appointments')")));
  assert.deepEqual([...new Set(appts.map((a) => a.appointmentDate))], ['2026-11-18'], "the sample day is the salon's today");
  const before = api('dashboard.get').data;
  assert.equal(before.todayAppointmentsCount, appts.length, "the dashboard's today is the salon's today");

  const client = JSON.parse(J(env.run("Db.all('Clients')[0]")));
  const bill = api('bills.create', { clientId: client.id, itemsSummary: 'Haircut', totalAmount: 500 });
  assert.equal(bill.ok, true, J(bill.error));
  assert.equal(api('dashboard.get').data.todayRevenue, before.todayRevenue + 500, "a bill made now counts in today's revenue");
});

test("New Year's Day just after midnight in India (31 December in UTC): codes carry the salon's year, a package runs 365 days from the salon's day, a number is never handed out twice", () => {
  const T = Date.UTC(2026, 11, 31, 19, 30); // 1:00 AM on 1 January 2027 in Asia/Kolkata
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [T])); }
    static now() { return T; }
    static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  }
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.ctx.Date = FixedDate;
  assert.equal(env.run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')"), '2027-01-01', 'the clock is fixed');
  env.run('setupDatabase()');
  env.run('seedSampleData()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const all = (table) => JSON.parse(J(env.run(`Db.all(${J(table)})`)));

  assert.deepEqual(all('Packages').map((p) => p.packageCode + ' ' + p.expiryDate), ['PKG-2027-001 2027-06-30', 'PKG-2027-002 2027-01-11'],
    "sample packages: this year's codes, expiring 180 and 10 days after the salon's today");
  const client = all('Clients')[1];
  const pkg = api('packages.buy', { clientId: client.id, packageName: 'Relax & Rejuvenate Spa Pass (4 Sessions)', totalSessions: 4, pricePaid: 6999 });
  assert.equal(pkg.ok, true, J(pkg.error));
  assert.equal(pkg.data.packageCode, 'PKG-2027-003');
  assert.equal(pkg.data.expiryDate, '2028-01-01', '365 days from 1 January 2027 (the UTC date said 31 December 2027)');

  const bill = () => api('bills.create', { clientId: client.id, itemsSummary: 'Haircut', totalAmount: 500 });
  let b = bill();
  assert.equal(b.ok, true, J(b.error));
  assert.equal(b.data.billNumber, 'INV-2027-002', 'after the sample bill INV-2027-001');
  env.run(`Db.remove('Bills', ${J(all('Bills').find((x) => x.billNumber === 'INV-2027-001').id)})`);
  b = bill();
  assert.equal(b.data.billNumber, 'INV-2027-003', 'a removed bill does not make the next one repeat INV-2027-002');

  const appt = api('appointments.book', { clientName: 'Walk-in Client', clientPhone: '+91 55500 02031', serviceName: 'Express Facial', durationMinutes: 45, appointmentDate: '2027-01-01', startTime: '6:00 PM' });
  assert.equal(appt.ok, true, J(appt.error));
  assert.equal(appt.data.appointmentCode, 'APT-2027-005', 'after the four sample appointments of this year');
});

test('booking: price and duration come from the menu; a discount cannot exceed the price; the code carries this year', () => {
  const s = salon();
  const service = s.all('Services')[0];
  const year = s.today.slice(0, 4);
  const r = s.ok('appointments.book', {
    clientName: 'Menu Check', clientPhone: '+91 55500 02002', appointmentDate: s.today, startTime: '6:00 PM',
    serviceId: service.id, serviceName: 'Anything', price: 1, durationMinutes: 999, discount: 999999, status: 'Completed'
  });
  assert.deepEqual([r.serviceName, r.price, r.durationMinutes], [service.name, service.price, service.durationMinutes], 'the page cannot set its own price or length');
  assert.deepEqual([r.discount, r.finalAmount], [service.price, 0], 'the discount stops at the price');
  assert.equal(r.status, 'Scheduled', 'nor book something as already done');
  assert.match(r.appointmentCode, new RegExp('^APT-' + year + '-\\d{3}$'), 'not APT-2026 for ever');
  const bad = s.api('appointments.book', { clientName: 'X', appointmentDate: s.today, startTime: 'soon', serviceName: 'Cut' });
  assert.deepEqual([bad.error.code, bad.error.details.startTime], ['VALIDATION', 'Write a time like 11:00 AM.']);
  s.as('viewer@example.com');
  assert.equal(s.api('appointments.book', { clientName: 'X', appointmentDate: s.today, startTime: '7:00 PM', serviceName: 'Cut' }).error.code, 'FORBIDDEN');
});

test('statuses: in order; a finished or cancelled appointment cannot be reopened', () => {
  const s = salon();
  const a = s.ok('appointments.book', { clientName: 'Order Check', clientPhone: '+91 55500 02003', serviceName: 'Cut', durationMinutes: 30, appointmentDate: s.today, startTime: '8:00 PM' });
  assert.match(s.api('appointments.setStatus', { id: a.id, status: 'Completed' }).error.message, /is Scheduled; it can move to Arrived \/ Waiting or In Service or Cancelled\./);
  s.ok('appointments.setStatus', { id: a.id, status: 'In Service' });
  s.ok('appointments.setStatus', { id: a.id, status: 'Completed' });
  assert.match(s.api('appointments.setStatus', { id: a.id, status: 'Scheduled' }).error.message, /is Completed and cannot change any more\./);
});

test('walk-in now: free now and for how long, busy until when, on break: the most useful first', () => {
  const s = salon({ seed: false });
  const day = s.today;
  // The salon's clock says 3:00 PM (pinned, so the test does not depend on when it runs).
  s.env.run("var __fmt = Utilities.formatDate; Utilities.formatDate = function (d, tz, f) { return f === 'HH:mm' ? '15:00' : __fmt.call(Utilities, d, tz, f); };");
  const stylist = (name, status) => JSON.parse(J(s.env.run(`Db.create('Stylists', { stylistCode: 'STY-${name}', name: ${J(name)}, specialization: 'Hair', chairStation: 'Chair ${name}', status: ${J(status)}, active: true })`)));
  const appt = (st, start, end, status) => s.env.run(`Db.create('Appointments', { appointmentCode: 'APT-T-' + Math.random(), clientId: 'client-1', clientName: 'Client', clientPhone: '+91 55500 02099', stylistId: ${J(st.id)}, stylistName: ${J(st.name)}, chairStation: ${J(st.chairStation)}, serviceName: 'Cut', appointmentDate: ${J(day)}, startTime: ${J(start)}, endTime: ${J(end)}, durationMinutes: 45, status: ${J(status)}, price: 500, finalAmount: 500 })`);
  const busy = stylist('Asha', 'In Service');
  const soon = stylist('Bina', 'Available');
  stylist('Chetan', 'Available');
  stylist('Dev', 'On Break');
  const late = stylist('Esha', 'In Service');
  appt(busy, '2:45 PM', '3:30 PM', 'In Service');
  appt(late, '1:45 PM', '2:30 PM', 'In Service'); // not marked done after its end
  appt(busy, '4:00 PM', '4:45 PM', 'Scheduled');
  appt(soon, '3:40 PM', '4:25 PM', 'Scheduled');
  appt(soon, '1:00 PM', '1:45 PM', 'Completed');

  const f = s.ok('floor.now');
  assert.deepEqual([f.now, f.nowMinutes, f.day], ['3:00 PM', 900, day]);
  assert.deepEqual(f.stylists.map((x) => [x.name, x.state, x.freeMinutes, x.busyUntil, x.next && x.next.time]), [
    ['Chetan', 'free', null, '', null],
    ['Bina', 'free', 40, '', '3:40 PM'],
    ['Asha', 'busy', 0, '3:30 PM', '4:00 PM'],
    ['Esha', 'busy', 0, '', null],
    ['Dev', 'break', 0, '', null]
  ]);
  assert.equal(f.stylists.find((x) => x.name === 'Esha').overrunSince, '2:30 PM', 'running over since its planned end: the desk should check');
});
