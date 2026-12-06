// The salon's rule at the till (src/Code.gs): every visit is paid once, at the price it was booked at (the menu's),
// to the client who came; a prepaid session pays for that client's own visit, inside the package's validity; a visit
// counts when it happens, not when it is booked. And the messages to clients say only what is true.
// Local verification on in-memory fakes, through the same api() entry point the page uses; not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function salon() {
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  env.run('seedSampleData()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const today = env.run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')");
  const all = (table) => JSON.parse(J(env.run(`Db.all(${J(table)})`)));
  const get = (table, id) => JSON.parse(J(env.run(`Db.get(${J(table)}, ${J(id)})`)));
  const service = all('Services')[0];
  const stylists = all('Stylists');
  let slot = 0;
  // A booking at 8 PM onwards, one hour apart, so the seeded day never clashes.
  const book = (o) => ok('appointments.book', Object.assign({
    clientName: 'Asha Rao', clientPhone: '+91 55500 07001', serviceId: service.id, appointmentDate: today,
    stylistId: stylists[0].id, startTime: (8 + slot++) + ':00 PM',
  }, o));
  return { env, api, ok, today, all, get, service, stylists, book };
}

test('billing an appointment: the booked price, once, to the client who came; extras and the tip on record', () => {
  const s = salon();
  const appt = s.book({ discount: 100 });
  assert.equal(appt.finalAmount, Number(s.service.price) - 100, 'priced from the menu at booking');
  const before = s.get('Clients', appt.clientId);
  assert.equal(Number(before.totalVisits) || 0, 0, 'a booking is not a visit');

  const otherClient = s.all('Clients').filter((c) => c.id !== appt.clientId)[0];
  const bill = s.ok('bills.create', {
    appointmentId: appt.id, clientId: otherClient.id, itemsSummary: 'typed by the page', totalAmount: 1, subtotal: 1,
    extraAmount: 450, extraNote: 'Hair serum', stylistTip: 200, paymentMode: 'UPI',
  });
  assert.equal(bill.clientId, appt.clientId, 'the appointment\'s client, whatever the page sent');
  assert.equal(bill.subtotal, Number(s.service.price));
  assert.equal(bill.discount, 100);
  assert.equal(bill.totalAmount, appt.finalAmount + 450, 'the booked amount plus the extras, never the page\'s total');
  assert.equal(bill.stylistTip, 200);
  assert.match(bill.itemsSummary, new RegExp('^' + s.service.name + ' \\+ Hair serum'));

  const after = s.get('Clients', appt.clientId);
  assert.equal(Number(after.totalVisits), 1, 'the visit counts when it is paid');
  assert.equal(Number(after.totalSpend), Number(before.totalSpend || 0) + bill.totalAmount);
  assert.equal(after.lastVisitDate, s.today);
  const done = s.get('Appointments', appt.id);
  assert.deepEqual([done.status, done.billingStatus, done.billId], ['Completed', 'Paid', bill.id]);

  const again = s.api('bills.create', { appointmentId: appt.id, clientId: appt.clientId, itemsSummary: 'x', totalAmount: 999 });
  assert.equal(again.ok, false, 'one bill per visit');
  assert.equal(again.error.code, 'CONFLICT');
  assert.match(again.error.message, new RegExp('already paid on ' + bill.billNumber));
  assert.equal(Number(s.get('Clients', appt.clientId).totalVisits), 1, 'a refused bill changes nothing');
});

test('billing: a cancelled appointment, a negative extra, or "package" as a payment mode are refused', () => {
  const s = salon();
  const appt = s.book();
  s.ok('appointments.setStatus', { id: appt.id, status: 'Cancelled' });
  const r = s.api('bills.create', { appointmentId: appt.id, totalAmount: 500, itemsSummary: 'x' });
  assert.equal(r.ok, false);
  assert.match(r.error.message, /cancelled/i);

  const live = s.book();
  assert.equal(s.api('bills.create', { appointmentId: live.id, extraAmount: -50 }).ok, false);
  const pkg = s.api('bills.create', { appointmentId: live.id, paymentMode: 'Package Redemption' });
  assert.equal(pkg.ok, false);
  assert.match(pkg.error.message, /package/i);
  assert.equal(s.get('Appointments', live.id).billingStatus, 'Unbilled');
});

test('a counter sale without an appointment: its typed amount, to a known client, counted as a visit', () => {
  const s = salon();
  const client = s.all('Clients')[0];
  const r = s.api('bills.create', { clientId: client.id, itemsSummary: 'Shampoo 250 ml', totalAmount: 0 });
  assert.equal(r.ok, false, 'a counter sale needs an amount above zero');
  const bill = s.ok('bills.create', { clientId: client.id, itemsSummary: 'Shampoo 250 ml', totalAmount: 650, paymentMode: 'Cash' });
  assert.equal(bill.totalAmount, 650);
  assert.equal(bill.appointmentId, '');
  assert.equal(Number(s.get('Clients', client.id).totalSpend), Number(client.totalSpend || 0) + 650);
});

test('billing frees the stylist only when nothing else of theirs is in service', () => {
  const s = salon();
  const st = s.stylists[1];
  const a = s.book({ stylistId: st.id });
  const b = s.book({ stylistId: st.id, chairStation: 'Spare Chair' });
  s.ok('appointments.setStatus', { id: a.id, status: 'In Service' });
  s.ok('appointments.setStatus', { id: b.id, status: 'In Service' });
  s.ok('bills.create', { appointmentId: a.id });
  assert.equal(s.get('Stylists', st.id).status, 'In Service', 'still with the other client');
  s.ok('bills.create', { appointmentId: b.id });
  assert.equal(s.get('Stylists', st.id).status, 'Available');
});

test('a prepaid session pays for the owner\'s own visit, inside the package\'s validity, once', () => {
  const s = salon();
  const appt = s.book({ clientName: 'Neha Kapoor', clientPhone: '+91 55500 07009' });
  const pkg = s.ok('packages.buy', { clientId: appt.clientId, packageName: '3x Hair Spa', totalSessions: 3, pricePaid: 4500 });

  const stranger = s.book({ clientName: 'Someone Else', clientPhone: '+91 55500 07010' });
  const wrong = s.api('packages.redeem', { packageId: pkg.id, appointmentId: stranger.id });
  assert.equal(wrong.ok, false, 'another client\'s package cannot pay for this visit');
  assert.match(wrong.error.message, /Neha Kapoor/);

  // No package named: the client's active package with the earliest expiry.
  const used = s.ok('packages.redeem', { appointmentId: appt.id });
  assert.equal(used.sessionsRemaining, 2);
  const visit = s.get('Appointments', appt.id);
  assert.deepEqual([visit.status, visit.billingStatus, visit.packageId], ['Completed', 'Package Redeemed', pkg.id]);
  assert.equal(Number(s.get('Clients', appt.clientId).totalVisits), 1, 'a session paid by package is a visit');
  assert.equal(s.api('packages.redeem', { packageId: pkg.id, appointmentId: appt.id }).ok, false, 'not twice for one visit');
  const bill = s.api('bills.create', { appointmentId: appt.id });
  assert.equal(bill.ok, false, 'a visit paid from a package is not billed again');
  assert.match(bill.error.message, new RegExp('paid from package ' + pkg.packageCode));

  // Past its expiry date: refused, and marked Expired.
  s.env.run(`Db.update('Packages', ${J(pkg.id)}, { expiryDate: salonAddDays_(${J(s.today)}, -1) })`);
  const late = s.book({ clientName: 'Neha Kapoor', clientPhone: '+91 55500 07009' });
  const r = s.api('packages.redeem', { packageId: pkg.id, appointmentId: late.id });
  assert.equal(r.ok, false);
  assert.match(r.error.message, /expired on/);
  assert.equal(s.get('Packages', pkg.id).status, 'Expired');
  assert.equal(s.get('Appointments', late.id).billingStatus, 'Unbilled');
});

test('dates and times as Google Sheets keeps them (date and time cells): the book still refuses a clash and shows text', () => {
  const s = salon();
  const st = s.stylists[2];
  const appt = s.book({ stylistId: st.id }); // 8:00 PM today, written as text
  // A live sheet turns a typed "2026-11-20" into a date cell and "8:00 PM" into a time cell (a date on 30 Dec 1899),
  // and Db hands them back as Dates. The fakes do not, so put Dates in the cells here.
  s.env.run(`(function () {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Appointments');
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const row = sh.getRange(1, head.indexOf('id') + 1, sh.getLastRow(), 1).getValues().map((r) => r[0]).indexOf(${J(appt.id)}) + 1;
    sh.getRange(row, head.indexOf('appointmentDate') + 1).setValue(Utilities.parseDate(${J(s.today)} + ' 00:00:00', tz_(), 'yyyy-MM-dd HH:mm:ss'));
    sh.getRange(row, head.indexOf('startTime') + 1).setValue(Utilities.parseDate('1899-12-30 20:00:00', tz_(), 'yyyy-MM-dd HH:mm:ss'));
    sh.getRange(row, head.indexOf('endTime') + 1).setValue(Utilities.parseDate('1899-12-30 20:' + String(${Number(s.service.durationMinutes) || 45}).padStart(2, '0') + ':00', tz_(), 'yyyy-MM-dd HH:mm:ss'));
    Db.cache_ = {};
  })()`);
  const raw = s.env.run(`Db.get('Appointments', ${J(appt.id)})`);
  assert.match(String(raw.appointmentDate), /T\d{2}:\d{2}:\d{2}\.\d{3}Z$/, 'Db hands the date cell back as an instant');
  assert.match(String(raw.startTime), /^1899-12-3\dT/, 'and the time cell as an instant on 30 December 1899');
  assert.notEqual(String(raw.appointmentDate).slice(0, 10), s.today, 'cutting it to 10 characters gives UTC\'s day: the old bug');

  const clash = s.api('appointments.book', { clientName: 'Second', clientPhone: '+91 55500 07020', serviceId: s.service.id, appointmentDate: s.today, stylistId: st.id, startTime: '8:15 PM' });
  assert.equal(clash.ok, false, 'the stylist is still held by a booking whose cells are dates');
  assert.equal(clash.error.code, 'CONFLICT');
  const listed = s.ok('appointments.list', { date: s.today }).filter((a) => a.id === appt.id)[0];
  assert.ok(listed, 'found by its day');
  assert.deepEqual([listed.appointmentDate, listed.startTime], [s.today, '8:00 PM'], 'the page gets the day and the time as text');
  assert.ok(s.ok('dashboard.get').upcomingToday.some((a) => a.id === appt.id), 'on today\'s dashboard');
  const bill = s.ok('bills.create', { appointmentId: appt.id });
  assert.equal(s.get('Clients', appt.clientId).lastVisitDate, s.today, 'the visit\'s day, not an instant');
  assert.ok(bill.totalAmount > 0);
});

test('messages to clients: the salon\'s own address or none, no invented offer, a receipt that is not called a tax invoice', () => {
  const s = salon();
  const appt = s.book();
  const booking = s.ok('whatsapp.booking', { appointmentId: appt.id }).text;
  assert.doesNotMatch(booking, /Luxury Wellness Lounge|2nd Floor/, 'no made-up address');
  assert.doesNotMatch(booking, /Location/, 'no address set: no address line');
  s.env.run("PropertiesService.getScriptProperties().setProperty('SETTING_COMPANY_ADDRESS', '12 MG Road, Pune')");
  assert.match(s.ok('whatsapp.booking', { appointmentId: appt.id }).text, /12 MG Road, Pune/);

  const follow = s.ok('whatsapp.followup', { clientId: appt.clientId }).text;
  assert.doesNotMatch(follow, /GLOW300|OFF/, 'no discount the salon never offered');

  const bill = s.ok('bills.create', { appointmentId: appt.id });
  const receipt = s.ok('whatsapp.receipt', { billId: bill.id });
  assert.doesNotMatch(receipt.text, /Tax/);
  assert.equal(receipt.phone, appt.clientPhone, 'the receipt goes to the client who paid');
});
