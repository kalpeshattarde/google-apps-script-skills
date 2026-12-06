// The rules a coworking desk lives by, on AKcelerateHQ Coworking Space & Flexible Desk Booking Manager (src/Code.gs)
// with in-memory Google fakes, through the same api() entry point the page uses. The clock is fixed at 12:00 noon on
// Friday 20 November 2026 in India. Dates are also written into the fake sheet as Google Sheets stores them (a typed day
// becomes a date cell at midnight in India). Found in the pass before sale (v0.2.0): each test fails on v0.1.0.
// Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;
const T = Date.UTC(2026, 10, 20, 6, 30); // 12:00 noon on 20 November 2026 in Asia/Kolkata
const TODAY = '2026-11-20';
const TOMORROW = '2026-11-21';

function hub() {
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [T])); }
    static now() { return T; }
    // The fake sheet hands back plain Dates; `instanceof Date` in the app must still see them as dates.
    static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  }
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'director@example.com', effectiveUser: () => 'director@example.com' });
  env.ctx.Date = FixedDate;
  env.run('setupDatabase()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  let n = 0;
  const desk = (o) => ok('desks.create', { deskNumber: 'Desk ' + (++n), deskType: 'Dedicated Desk', ...o }).desk;
  const member = (name) => ok('members.create', { companyName: name + ' Pvt Ltd', primaryContact: name, contactPhone: '+91 55500 001' + String(10 + (++n)) }).member;
  const book = (memberId, deskId, o) => api('bookings.create', { memberId, deskId, bookingDate: TOMORROW, bookingType: 'Day Pass', startTime: '09:00', endTime: '18:00', ...o });
  // Write a value into the fake sheet's cell, as Google Sheets would hold it.
  const cell = (sheet, id, field, iso) => env.run(`(function () {
    var sh = getSpreadsheet_().getSheetByName(${J(sheet)});
    var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var rows = sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getValues();
    var r = rows.findIndex(function (x) { return String(x[h.indexOf('id')]) === ${J(id)}; });
    sh.getRange(r + 2, h.indexOf(${J(field)}) + 1).setValue(new Date(${J(iso)}));
    Db.invalidate_(${J(sheet)});
  })()`);
  const deskNow = (id) => ok('desks.list', {}).desks.find((x) => x.id === id);
  return { env, api, ok, desk, member, book, cell, deskNow };
}

test('one desk, one seat: a desk is not sold twice for the same hours; a bay sells only its seats; a monthly lease holds its desk', () => {
  const h = hub();
  const a = h.member('Asha'), b = h.member('Bo'), c = h.member('Cy');

  const d14 = h.desk({ deskNumber: 'Dedicated Desk D-14' });
  assert.equal(h.book(a.id, d14.id, { startTime: '09:00', endTime: '13:00' }).ok, true);
  const clash = h.book(b.id, d14.id, { startTime: '12:00', endTime: '18:00' });
  assert.equal(clash.ok, false, 'two members on one desk at noon');
  assert.equal(clash.error.code, 'CONFLICT');
  assert.equal(h.book(b.id, d14.id, { startTime: '13:00', endTime: '18:00' }).ok, true, 'the afternoon is free');

  const bay = h.desk({ deskNumber: 'Hot Desk Bay A', deskType: 'Hot Desk', seats: 2 });
  assert.equal(h.book(a.id, bay.id).ok, true);
  assert.equal(h.book(b.id, bay.id).ok, true);
  assert.equal(h.book(c.id, bay.id).ok, false, 'a bay of 2 seats sells 2 day passes, not 3');

  const cabin = h.desk({ deskNumber: 'Cabin C-04', deskType: 'Private Cabin' });
  const lease = h.ok('bookings.create', { memberId: a.id, deskId: cabin.id, bookingDate: TODAY, bookingType: 'Monthly Lease' }).booking;
  assert.equal(h.deskNow(cabin.id).status, 'Occupied / Reserved');
  assert.equal(h.book(b.id, cabin.id, { bookingDate: '2026-11-25' }).ok, false, 'no day pass on a cabin leased to another member');
  h.ok('bookings.updateStatus', { id: lease.id, bookingStatus: 'Cancelled' });
  assert.equal(h.deskNow(cabin.id).status, 'Available', 'a cancelled lease frees the cabin');
  assert.equal(h.book(b.id, cabin.id, { bookingDate: '2026-11-25' }).ok, true);

  const room = h.desk({ deskNumber: 'Boardroom', deskType: 'Meeting Room', hourlyMeetingRate: 1200 });
  assert.equal(h.book(a.id, room.id).ok, false, 'a meeting room is booked as a meeting, not as a desk');
});

test('meeting rooms: a booking holds the room for its whole length; a free room charges nothing; a desk is not a meeting room', () => {
  const h = hub();
  const a = h.member('Asha'), b = h.member('Bo');
  const room = h.desk({ deskNumber: 'Boardroom B-1', deskType: 'Meeting Room', hourlyMeetingRate: 1500 });
  const first = h.ok('meetings.create', { deskId: room.id, memberId: a.id, reservationDate: TOMORROW, timeSlot: '10:00 - 11:00', durationHours: 2, meetingTitle: 'Board review' }).meeting;
  assert.equal(first.amountCharged, 3000, '2 hours at ₹1,500');
  const overlap = h.api('meetings.create', { deskId: room.id, memberId: b.id, reservationDate: TOMORROW, timeSlot: '11:00 - 12:00', durationHours: 1, meetingTitle: 'Standup' });
  assert.equal(overlap.ok, false, 'the 10:00 booking runs to 12:00');
  assert.equal(overlap.error.code, 'CONFLICT');
  assert.equal(h.api('meetings.create', { deskId: room.id, memberId: b.id, reservationDate: TOMORROW, timeSlot: '12:00 - 13:00', durationHours: 1, meetingTitle: 'Standup' }).ok, true);

  const booth = h.desk({ deskNumber: 'Phone Booth', deskType: 'Meeting Room', hourlyMeetingRate: 0 });
  assert.equal(h.ok('meetings.create', { deskId: booth.id, memberId: a.id, reservationDate: TOMORROW, timeSlot: '15:00 - 16:00', meetingTitle: 'Call' }).meeting.amountCharged, 0,
    'a free room charges nothing (it charged ₹600 an hour)');

  const desk = h.desk({ deskNumber: 'Desk D-1' });
  assert.equal(h.api('meetings.create', { deskId: desk.id, memberId: a.id, reservationDate: TOMORROW, timeSlot: '15:00 - 16:00', meetingTitle: 'X' }).ok, false, 'a desk is not a meeting room');
});

test('no invented money: blank rates and deposits stay blank; a booking is unpaid until a payment is recorded; no invoice without its desk rent', () => {
  const h = hub();
  const desk = h.ok('desks.create', { deskNumber: 'Hot Desk H-9', deskType: 'Hot Desk' }).desk;
  for (const k of ['dailyPassRate', 'monthlyRetainerRate', 'hourlyMeetingRate']) assert.ok(!(Number(desk[k]) > 0), k + ' was invented: ' + desk[k]);
  assert.equal(desk.amenities || '', '', 'no amenities nobody listed');
  const m = h.ok('members.create', { companyName: 'Bo Pvt Ltd', primaryContact: 'Bo', contactPhone: '+91 55500 00199' }).member;
  assert.ok(!(Number(m.securityDepositAmount) > 0), 'no ₹15,000 deposit nobody took');
  const b = h.ok('bookings.create', { memberId: m.id, deskId: desk.id, bookingDate: TOMORROW, bookingType: 'Day Pass' }).booking;
  assert.equal(b.paymentStatus, 'Pending Payment', 'not "Paid via UPI" before anyone paid');
  const inv = h.api('invoices.create', { memberId: m.id, billingMonth: '2026-11' });
  assert.equal(inv.ok, false, 'no invoice for ₹18,000 of desk rent nobody entered');
});

test('one invoice per member per month; GST only for a business with a GSTIN', () => {
  const h = hub();
  const m = h.member('Asha');
  const first = h.ok('invoices.create', { memberId: m.id, billingMonth: '2026-11', deskRentalAmount: 50000, meetingRoomAddonAmount: 4000, printingCafeteriaAmount: 1000 }).invoice;
  assert.equal(first.gstAmount, 0, 'no GSTIN under ⚙: no GST collected');
  assert.equal(first.grossTotalAmount, 55000);
  const again = h.api('invoices.create', { memberId: m.id, billingMonth: '2026-11', deskRentalAmount: 50000 });
  assert.equal(again.ok, false, 'a second invoice for the same member and month');
  assert.equal(again.error.code, 'CONFLICT');
  assert.match(again.error.message, new RegExp(first.id));

  h.ok('settings.save', { values: { taxId: '27AAAAA0000A1Z5' } });
  const dec = h.ok('invoices.create', { memberId: m.id, billingMonth: '2026-12', deskRentalAmount: 50000, meetingRoomAddonAmount: 4000, printingCafeteriaAmount: 1000 }).invoice;
  assert.equal(dec.gstAmount, 9900, '18% once the GSTIN is set');
  assert.equal(dec.grossTotalAmount, 64900);
});

test("dates as Google Sheets stores them: today's meetings, room clashes, an invoice's month and this month's billing read right", () => {
  const h = hub();
  const a = h.member('Asha'), b = h.member('Bo');
  const room = h.desk({ deskNumber: 'Boardroom', deskType: 'Meeting Room', hourlyMeetingRate: 1000 });
  const mtg = h.ok('meetings.create', { deskId: room.id, memberId: a.id, reservationDate: TODAY, timeSlot: '15:00 - 16:00', meetingTitle: 'Review' }).meeting;
  h.cell('MeetingRoomReservations', mtg.id, 'reservationDate', '2026-11-19T18:30:00.000Z'); // "2026-11-20" as a date cell
  assert.equal(h.ok('dashboard.get', {}).kpis.todayMeetingsCount, 1, "today's meeting is counted");
  assert.equal(h.api('meetings.create', { deskId: room.id, memberId: b.id, reservationDate: TODAY, timeSlot: '15:00 - 16:00', meetingTitle: 'Clash' }).ok, false, 'the clash is still seen');

  const nov = h.ok('invoices.create', { memberId: a.id, billingMonth: '2026-11', deskRentalAmount: 8000 }).invoice;
  h.cell('CoworkInvoices', nov.id, 'billingMonth', '2026-10-31T18:30:00.000Z'); // "2026-11" as a date cell: 1 November
  assert.equal(h.ok('invoices.list', {}).invoices.find((i) => i.id === nov.id).billingMonth, '2026-11', 'November, not October');
  assert.equal(h.api('invoices.create', { memberId: a.id, billingMonth: '2026-11', deskRentalAmount: 8000 }).ok, false, 'the second November invoice is still refused');
  h.ok('invoices.create', { memberId: b.id, billingMonth: '2026-10', deskRentalAmount: 10000 });
  assert.equal(h.ok('dashboard.get', {}).kpis.mtdBilledRevenue, 8000, "this month's billing only (it added every invoice ever)");
});

test('WhatsApp texts say what is true: no amenities nobody promised; reminders name the meeting, or the invoice, its month and the amount due', () => {
  const h = hub();
  const a = h.member('Asha');
  const room = h.desk({ deskNumber: 'Boardroom B-1', deskType: 'Meeting Room', hourlyMeetingRate: 1000 });
  h.ok('meetings.create', { deskId: room.id, memberId: a.id, reservationDate: TOMORROW, timeSlot: '10:00 - 11:00', durationHours: 2, meetingTitle: 'Review' });
  let t = h.ok('whatsapp.getTemplates', { memberId: a.id }).templates;
  const all = Object.values(t).map((x) => x.text).join(' | ');
  assert.doesNotMatch(all, /[Pp]rojector|beverage|complimentary|coffee|ergonomic|attached|private cabin/, all);
  assert.match(t.meetingConfirm.text, /Boardroom B-1, Sat 21 Nov, 10:00 to 12:00/, t.meetingConfirm.text);
  assert.equal(t.invoiceDemand.url, '', 'no unpaid invoice: nothing to send');

  const inv = h.ok('invoices.create', { memberId: a.id, billingMonth: '2026-11', deskRentalAmount: 8500 }).invoice;
  t = h.ok('whatsapp.getTemplates', { memberId: a.id }).templates;
  assert.match(t.invoiceDemand.text, new RegExp(inv.id + ' for November 2026 is due: ₹8,500'), t.invoiceDemand.text);
  assert.ok(t.invoiceDemand.url.startsWith('https://wa.me/'));
});
