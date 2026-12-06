// The rules a booking desk lives by, on AKcelerateHQ Appointment Booking (src/Code.gs) with in-memory Google fakes,
// through the same api() entry point the page uses. The clock is fixed at 12:00 noon on Friday 20 November 2026 in
// India (Asia/Kolkata, the project's zone); slots run 9 AM to 6 PM. Found in the pass before sale (v0.5.0): each test
// fails on v0.4.1. Local verification, not a live deployment (no real calendar, invite or e-mail).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;
const T = Date.UTC(2026, 10, 20, 6, 30); // 12:00 noon on 20 November 2026 in Asia/Kolkata
const TOMORROW = '2026-11-21';

function desk() {
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [T])); }
    static now() { return T; }
    // The fake sheet hands back plain Dates; `instanceof Date` in the app must still see them as dates.
    static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  }
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.ctx.Date = FixedDate;
  env.run('setupDatabase()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const slots = (date, service) => ok('appointments.availability', { date, service }).slots;
  const email = (name) => name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com';
  const book = (date, service, start, name) => api('appointments.book', { date, service, start, customerName: name, customerEmail: email(name) });
  // An appointment as the sample data writes it: booking only takes future slots, a desk also has past ones.
  const visit = (name, startIso, minutes) => JSON.parse(J(env.run(`Db.create('Appointments', ${J({
    customerName: name, customerEmail: email(name), service: 'Consultation', status: 'Confirmed',
    start: startIso, end: new Date(Date.parse(startIso) + minutes * 60000).toISOString()
  })})`)));
  return { env, state: env.state, api, ok, slots, book, visit };
}

test('your own services (Script Property BOOKING_SERVICES) can be booked, not only the four defaults; entries that are not whole minutes are left out', () => {
  const d = desk();
  const own = { 'Haircut': 30, 'Colour & cut': '90', 'Broken': 'abc', 'Zero': 0, ' ': 20 };
  d.env.run(`PropertiesService.getScriptProperties().setProperty('BOOKING_SERVICES', ${J(J(own))})`);

  assert.deepEqual(d.ok('appointments.services'), { 'Haircut': 30, 'Colour & cut': 90 }, 'the usable entries, in minutes');

  const free = d.slots(TOMORROW, 'Colour & cut');
  assert.ok(free.length > 0, 'a 90-minute service has slots');
  const r = d.book(TOMORROW, 'Colour & cut', free[0].start, 'Asha Rao');
  assert.equal(r.ok, true, 'a service the business set up is booked: ' + J(r.error));
  assert.equal(r.data.service, 'Colour & cut');
  assert.equal(new Date(r.data.end) - new Date(r.data.start), 90 * 60000, 'for its own length');

  const later = d.slots(TOMORROW, 'Haircut').filter((s) => s.available);
  const other = d.book(TOMORROW, 'Consultation', later[0].start, 'Bo Sen');
  assert.equal(other.ok, false, 'a service the business does not offer is refused');
});

test("what customers receive carries the business name saved under ⚙, never AKcelerateHQ; before a name is set, no name at all", () => {
  const d = desk();
  d.env.run("Db.create('Customers', { name: 'Asha Rao', email: 'asha.rao@example.com', phone: '+91 55501 11223' })");
  d.env.run("Db.create('Customers', { name: 'Bo Sen', email: 'bo.sen@example.com', phone: '+91 55534 44556' })");
  const free = d.slots(TOMORROW, 'Consultation');

  // Before the owner names the business (a fresh copy: the reminders are on from the start): unsigned, not signed by
  // the software ("AKcelerateHQ") or by a stand-in ("our team").
  const first = d.book(TOMORROW, 'Consultation', free[2].start, 'Asha Rao').data;
  const wa1 = d.ok('appointments.whatsapp', { id: first.id });
  assert.doesNotMatch(wa1.text, /AKcelerateHQ|our team| — /, 'unsigned: ' + wa1.text);
  assert.match(wa1.text, /on Sat, 21 Nov 2026 at 10:00 AM\./, 'the day and time as the customer reads them: ' + wa1.text);
  d.env.run('appointmentReminders()');
  assert.equal(d.state.mail.length, 1, 'one reminder (the appointment is tomorrow)');
  assert.match(d.state.mail[0].htmlBody, /See you then\.<\/p>$/, 'the reminder is unsigned: ' + d.state.mail[0].htmlBody);

  // A coach is named to the customer by name, never by a staff e-mail address.
  d.env.run(`Db.setFields('Appointments', ${J(first.id)}, { coach: 'neha@example.com' })`);
  assert.doesNotMatch(d.ok('appointments.whatsapp', { id: first.id }).text, /@/, 'no staff address in a customer message');
  d.env.run(`Db.setFields('Appointments', ${J(first.id)}, { coach: 'Dr. Neha' })`);
  assert.match(d.ok('appointments.whatsapp', { id: first.id }).text, /for Consultation with Dr\. Neha on /);

  // The owner enters the business name in ⚙ (the same route the settings dialog uses).
  d.ok('settings.save', { values: { businessName: 'Lotus Physio' } });
  const wa2 = d.ok('appointments.whatsapp', { id: first.id });
  assert.match(wa2.text, /— Lotus Physio$/, 'the WhatsApp text is signed by the business: ' + wa2.text);

  const second = d.book(TOMORROW, 'Consultation', free[6].start, 'Bo Sen').data;
  d.env.run('appointmentReminders()');
  const mail = d.state.mail.find((m) => m.to === 'bo.sen@example.com');
  assert.ok(mail, 'the second customer is reminded');
  assert.match(mail.htmlBody, /Lotus Physio/, 'signed by the business');
  assert.equal(mail.name, 'Lotus Physio', 'and sent in its name');
  assert.ok(second.id);
});

test('book, cancel, book again: a cancelled appointment gives its time up for good; "Cancelled" through setStatus removes the calendar invite too', () => {
  const d = desk();
  const free = d.slots(TOMORROW, 'Consultation');
  const a = d.book(TOMORROW, 'Consultation', free[2].start, 'Asha Rao').data;
  assert.equal(d.state.calendarEvents.length, 1);

  d.ok('appointments.setStatus', { id: a.id, status: 'Cancelled' });
  assert.equal(d.state.calendarEvents.length, 0, "the calendar event goes with it (Google cancels the customer's invite)");

  const b = d.book(TOMORROW, 'Consultation', free[2].start, 'Bo Sen');
  assert.equal(b.ok, true, 'the time is free again: ' + J(b.error));

  const reopen = d.api('appointments.setStatus', { id: a.id, status: 'Confirmed' });
  assert.equal(reopen.ok, false, 'a cancelled appointment is never re-opened over the next booking');
  assert.equal(reopen.error.code, 'CONFLICT');
  const done = d.api('appointments.setStatus', { id: a.id, status: 'Completed' });
  assert.equal(done.ok, false, 'nor marked done');

  const atThatTime = JSON.parse(J(d.env.run('Db.all("Appointments")')))
    .filter((r) => new Date(r.start).getTime() === new Date(free[2].start).getTime() && (r.status === 'Booked' || r.status === 'Confirmed'));
  assert.equal(atThatTime.length, 1, 'one appointment holds that time');
});

test('done and no-show follow the clock: done from the day of the visit, no-show only once its time has started', () => {
  const d = desk();
  const morning = d.visit('Asha Rao', '2026-11-20T04:30:00.000Z', 45);  // 10:00 today: started
  const later = d.visit('Bo Sen', '2026-11-20T10:30:00.000Z', 45);      // 4:00 PM today: not started
  const tomorrow = d.visit('Cy Das', '2026-11-21T04:30:00.000Z', 45);   // 10:00 tomorrow

  const noShowLater = d.api('appointments.setStatus', { id: later.id, status: 'No-show' });
  assert.equal(noShowLater.ok, false, 'nobody is a no-show before their time');
  assert.equal(noShowLater.error.code, 'CONFLICT');
  assert.equal(d.api('appointments.setStatus', { id: tomorrow.id, status: 'No-show' }).ok, false);
  assert.equal(d.api('appointments.setStatus', { id: tomorrow.id, status: 'Completed' }).ok, false, "tomorrow's visit is not done today");

  assert.equal(d.ok('appointments.setStatus', { id: later.id, status: 'Completed' }).status, 'Completed', 'an early finish on the day is done');
  assert.equal(d.ok('appointments.setStatus', { id: morning.id, status: 'No-show' }).status, 'No-show', 'a no-show after the time has started');
});

test('the summary counts visits and invents no money: the app has no prices', () => {
  const d = desk();
  const v = d.visit('Asha Rao', '2026-11-20T04:30:00.000Z', 45);
  d.ok('appointments.setStatus', { id: v.id, status: 'Completed' });
  const s = d.ok('appointments.summary');
  assert.equal(s.completed, 1);
  assert.equal(s.totalBookings, 1);
  assert.equal('estimatedRevenue' in s, false, 'no revenue from made-up prices (it said ₹1,000 a consultation)');
});
