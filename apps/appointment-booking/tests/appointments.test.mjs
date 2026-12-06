// Unit tests for AKcelerateHQ Appointment Booking appointment booking, conflict detection, and cancellation on in-memory fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function tomorrowStr() {
  const d = new Date();
  d.setDate(d.getDate() + 2); // 2 days ahead to ensure future wall-clock
  return d.toISOString().slice(0, 10);
}

// A visit that has already started (hoursAgo before now), written as the sample data writes it: booking only takes
// future slots, and since v0.5.0 a visit is marked done or a no-show only once its time has come.
function pastVisit(run, name, hoursAgo) {
  const start = new Date(Date.now() - hoursAgo * 3600000);
  const end = new Date(start.getTime() + 45 * 60000);
  return run(`Db.create('Appointments', ${JSON.stringify({ customerName: name, customerEmail: name.toLowerCase() + '@example.com', service: 'Consultation', start: start.toISOString(), end: end.toISOString(), status: 'Confirmed' })})`);
}

test('appointments.availability returns slot options for a future date', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const date = tomorrowStr();
  const res = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  assert.equal(res.ok, true);
  assert.ok(res.data.slots.length > 0);
  assert.equal(res.data.duration, 45);
  assert.equal(res.data.slots[0].available, true);
});

test('appointments.book reserves a slot and creates a calendar event', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const date = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slot = avail.data.slots[0];

  const bookRes = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot.start}',
    customerName: 'Maya Sen',
    customerEmail: 'maya@example.com',
    notes: 'Initial intake'
  })`);

  assert.equal(bookRes.ok, true, JSON.stringify(bookRes.error || ''));
  assert.equal(bookRes.data.status, 'Confirmed');
  // calendarEventId is hidden from client return, but stored in DB
  const rawAppt = run(`Db.rows_('Appointments').records.find(r => r.id === '${bookRes.data.id}')`);
  assert.ok(rawAppt.calendarEventId, 'calendarEventId saved to sheet');
  assert.equal(state.calendarEvents.length, 1, 'event added to CalendarApp');
});

test('appointments.book refuses duplicate booking on the same slot (CONFLICT)', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const date = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slot = avail.data.slots[0];

  const r1 = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot.start}',
    customerName: 'Client One',
    customerEmail: 'one@example.com'
  })`);
  assert.equal(r1.ok, true);

  const r2 = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot.start}',
    customerName: 'Client Two',
    customerEmail: 'two@example.com'
  })`);
  assert.equal(r2.ok, false);
  assert.equal(r2.error.code, 'CONFLICT');
});

test('appointments.cancel frees slot and cleans up calendar event', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const date = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slot = avail.data.slots[0];

  const booked = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot.start}',
    customerName: 'Rohan Roy',
    customerEmail: 'rohan@example.com'
  })`).data;

  assert.equal(state.calendarEvents.length, 1);

  // Slot should now be unavailable
  const availMid = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slotMid = availMid.data.slots.find(s => s.start === slot.start);
  assert.equal(slotMid.available, false, 'slot marked unavailable while booked');

  // Cancel appointment
  const cancelRes = run(`api('appointments.cancel', { id: '${booked.id}' })`);
  assert.equal(cancelRes.ok, true);
  assert.equal(cancelRes.data.status, 'Cancelled');
  assert.equal(state.calendarEvents.length, 0, 'event deleted from CalendarApp');

  // Slot should be free again
  const availPost = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slotPost = availPost.data.slots.find(s => s.start === slot.start);
  assert.equal(slotPost.available, true, 'slot is free again after cancellation');
});

test('non-staff customer cannot cancel another user appointment (ownRows hides it -> NOT_FOUND)', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  const date = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slot = avail.data.slots[0];

  const booked = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot.start}',
    customerName: 'Aarav',
    customerEmail: 'aarav@example.com'
  })`).data;

  // Add stranger to _Users sheet with customer role
  run("getSpreadsheet_().getSheetByName(APP.USERS_SHEET).appendRow(['stranger@example.com', 'customer', true])");
  run('Auth.invalidate()');

  // Switch active user to stranger
  user = 'stranger@example.com';
  const res = run(`api('appointments.cancel', { id: '${booked.id}' })`);
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND');
});

test('appointments.services returns default services and respects BOOKING_SERVICES property', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res1 = run("api('appointments.services')");
  assert.equal(res1.ok, true);
  assert.equal(res1.data.Consultation, 45);
  assert.equal(res1.data['Follow-up'], 30);

  // Set custom BOOKING_SERVICES property
  run("PropertiesService.getScriptProperties().setProperty('BOOKING_SERVICES', JSON.stringify({ 'Quick Check': 15, 'Deep Dive': 90 }))");
  const res2 = run("api('appointments.services')");
  assert.equal(res2.ok, true);
  assert.equal(res2.data['Quick Check'], 15);
  assert.equal(res2.data['Deep Dive'], 90);
  assert.equal(res2.data.Consultation, undefined);
});

test('appointments.reschedule moves appointment, updates calendar, and resets reminderSentAt', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const d1 = tomorrowStr();
  const avail1 = run(`api('appointments.availability', { date: '${d1}', service: 'Consultation' })`);
  const slot1 = avail1.data.slots[0]; // e.g. 09:00
  const slot2 = avail1.data.slots[2]; // e.g. 10:00 (non-overlapping with 45m consultation)

  const booked = run(`api('appointments.book', {
    date: '${d1}',
    service: 'Consultation',
    start: '${slot1.start}',
    customerName: 'Kavita',
    customerEmail: 'kavita@example.com'
  })`).data;

  // Simulate reminder previously sent
  run(`Db.setFields('Appointments', '${booked.id}', { reminderSentAt: new Date('2026-10-18T10:00:00Z') })`);
  let check = run(`Db.get('Appointments', '${booked.id}')`);
  assert.ok(check.reminderSentAt);

  // Reschedule to slot2
  const resch = run(`api('appointments.reschedule', {
    id: '${booked.id}',
    date: '${d1}',
    start: '${slot2.start}'
  })`);

  assert.equal(resch.ok, true, JSON.stringify(resch.error || ''));
  assert.equal(resch.data.status, 'Confirmed');
  assert.equal(resch.data.reminderSentAt, null, 'reminderSentAt reset to null for future reminder run');
  assert.equal(new Date(resch.data.start).toISOString(), new Date(slot2.start).toISOString());

  // Verify calendar event was shifted
  assert.equal(state.calendarEvents.length, 1);
  assert.equal(new Date(state.calendarEvents[0].start).toISOString(), new Date(slot2.start).toISOString());
});

test('appointments.reschedule refuses clash into taken slot and refuses cancelled appointment', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const d1 = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${d1}', service: 'Consultation' })`);
  const slot1 = avail.data.slots[0];
  const slot2 = avail.data.slots[2]; // non-overlapping 10:00 slot

  const appt1 = run(`api('appointments.book', {
    date: '${d1}',
    service: 'Consultation',
    start: '${slot1.start}',
    customerName: 'User One',
    customerEmail: 'one@example.com'
  })`).data;

  const appt2 = run(`api('appointments.book', {
    date: '${d1}',
    service: 'Consultation',
    start: '${slot2.start}',
    customerName: 'User Two',
    customerEmail: 'two@example.com'
  })`).data;

  // Attempting to reschedule appt2 into slot1 (taken by appt1) should CONFLICT
  const clashRes = run(`api('appointments.reschedule', {
    id: '${appt2.id}',
    date: '${d1}',
    start: '${slot1.start}'
  })`);
  assert.equal(clashRes.ok, false);
  assert.equal(clashRes.error.code, 'CONFLICT');

  // Cancel appt1
  run(`api('appointments.cancel', { id: '${appt1.id}' })`);

  // Attempting to reschedule cancelled appt1 should CONFLICT
  const cancelledResch = run(`api('appointments.reschedule', {
    id: '${appt1.id}',
    date: '${d1}',
    start: '${slot2.start}'
  })`);
  assert.equal(cancelledResch.ok, false);
  assert.equal(cancelledResch.error.code, 'CONFLICT');
});

test('non-staff customer cannot reschedule another user appointment (ownRows -> NOT_FOUND)', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  const date = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slot1 = avail.data.slots[0];
  const slot2 = avail.data.slots[1];

  const booked = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot1.start}',
    customerName: 'Aarav',
    customerEmail: 'aarav@example.com'
  })`).data;

  // Add stranger to _Users sheet with customer role
  run("getSpreadsheet_().getSheetByName(APP.USERS_SHEET).appendRow(['stranger@example.com', 'customer', true])");
  run('Auth.invalidate()');

  // Switch active user to stranger
  user = 'stranger@example.com';
  const res = run(`api('appointments.reschedule', {
    id: '${booked.id}',
    date: '${date}',
    start: '${slot2.start}'
  })`);
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND');
});

test('a guest cannot book: the open route is gone, so nothing is created and no invite goes out (v0.4.1)', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()'); // the owner sets the app up; a guest may not (requireOwnerOrAdmin_)
  const date = tomorrowStr();
  // availability needs role 'customer'; the guest only books. (Before 2026-11-07 the "guest" ran
  // setupDatabase and silently became the first admin, so this test never ran as a real guest.)
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slot = avail.data.slots[0];
  user = 'guest@external.com';
  assert.equal(run("Auth.roleFor('guest@external.com')"), 'none', 'a real guest, not an admin');

  const res = run(`api('appointments.publicBook', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot.start}',
    customerName: 'Guest Person',
    customerEmail: 'guest@external.com',
    phone: '+915556543210'
  })`);
  assert.equal(res.ok, false, 'anyone who could open the web app could book and send calendar invites from the owner');
  const custs = run(`Db.rows_('Customers').records`);
  assert.ok(!custs.find(c => c.email === 'guest@external.com'), 'no customer created');
  assert.equal(run(`Db.rows_('Appointments').records.length`), 0, 'no appointment, so no calendar invite');
});

test('appointments.setStatus updates appointment to Completed or No-show', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const done = pastVisit(run, 'Samir', 2);
  const missed = pastVisit(run, 'Tara', 1);

  const updateRes = run(`api('appointments.setStatus', { id: '${done.id}', status: 'Completed' })`);
  assert.equal(updateRes.ok, true, JSON.stringify(updateRes.error || ''));
  assert.equal(updateRes.data.status, 'Completed');
  const noShowRes = run(`api('appointments.setStatus', { id: '${missed.id}', status: 'No-show' })`);
  assert.equal(noShowRes.ok, true, JSON.stringify(noShowRes.error || ''));
  assert.equal(noShowRes.data.status, 'No-show');
});

test('appointments.summary computes completion rate and counts (no money: the app has no prices)', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const a1 = pastVisit(run, 'A', 3);
  const a2 = pastVisit(run, 'B', 2);

  assert.equal(run(`api('appointments.setStatus', { id: '${a1.id}', status: 'Completed' })`).ok, true);
  assert.equal(run(`api('appointments.setStatus', { id: '${a2.id}', status: 'No-show' })`).ok, true);

  const sum = run(`api('appointments.summary')`);
  assert.equal(sum.ok, true);
  assert.equal(sum.data.totalBookings, 2);
  assert.equal(sum.data.completed, 1);
  assert.equal(sum.data.noShow, 1);
  assert.equal(sum.data.completionRate, 50);
  assert.equal(sum.data.noShowRate, 50);
  assert.equal(sum.data.estimatedRevenue, undefined, 'no revenue from made-up prices');
});

test('appointments.calendarExport returns iCalendar format content', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const date = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slot = avail.data.slots[0];
  const appt = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot.start}',
    customerName: 'ICS User',
    customerEmail: 'ics@example.com'
  })`).data;

  const res = run(`api('appointments.calendarExport', { id: '${appt.id}' })`);
  assert.equal(res.ok, true);
  assert.ok(res.data.icsContent.includes('BEGIN:VCALENDAR'));
  assert.ok(res.data.icsContent.includes('BEGIN:VEVENT'));
  assert.ok(res.data.icsContent.includes('ICS User'));
});

test('appointments.byStaff filters appointments and computes staff metrics', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const date = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const s1 = avail.data.slots[0];

  const appt = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${s1.start}',
    customerName: 'Staff Client',
    customerEmail: 'client@example.com'
  })`).data;

  // Stamped with coach/staff
  run(`Db.setFields('Appointments', '${appt.id}', { coach: 'coach@example.com' })`);

  const rep = run("api('appointments.byStaff', { staffEmail: 'coach@example.com' })");
  assert.equal(rep.ok, true);
  assert.equal(rep.data.total, 1);
  assert.equal(rep.data.appointments[0].customerName, 'Staff Client');
});

test('seedSampleData populates rich realistic appointment data for checking', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('demo.seed', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.seeded.customers, 5);
  assert.equal(res.data.seeded.appointments, 6);

  const appts = run("Db.query('Appointments', {}).rows");
  assert.equal(appts.length, 6);

  const summary = run("api('appointments.summary')");
  assert.equal(summary.ok, true);
  assert.equal(summary.data.totalBookings, 6);
  assert.ok(summary.data.completed >= 2);
});

test('appointments.whatsapp formats click-to-chat links for confirmation, reminder and no-show', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const date = tomorrowStr();
  const avail = run(`api('appointments.availability', { date: '${date}', service: 'Consultation' })`);
  const slot = avail.data.slots[0];

  // Create customer with phone
  const cust = run(`Db.create('Customers', { name: 'Aarav Mehta', email: 'aarav@example.com', phone: '+91 98765 43210' })`);
  const appt = run(`api('appointments.book', {
    date: '${date}',
    service: 'Consultation',
    start: '${slot.start}',
    customerName: 'Aarav Mehta',
    customerEmail: 'aarav@example.com'
  })`).data;

  // 1. Default reminder/confirmation using customer profile phone
  const res1 = run(`api('appointments.whatsapp', { id: '${appt.id}' })`);
  assert.equal(res1.ok, true, JSON.stringify(res1.error || ''));
  assert.equal(res1.data.phone, '919876543210');
  assert.ok(res1.data.url.startsWith('https://wa.me/919876543210'));
  assert.ok(res1.data.text.includes('Aarav'));
  assert.ok(res1.data.text.includes('Consultation'));

  // 2. No-show message variant
  const res2 = run(`api('appointments.whatsapp', { id: '${appt.id}', type: 'noshow' })`);
  assert.equal(res2.ok, true);
  assert.ok(res2.data.text.includes('missed you today'));

  // 3. Fallback when explicit phone is passed
  const appt2 = run(`Db.create('Appointments', {
    customerName: 'Guest Person',
    customerEmail: 'guest@example.com',
    service: 'Assessment',
    start: new Date('${slot.start}'),
    end: new Date('${slot.end}'),
    status: 'Booked'
  })`);
  const res3 = run(`api('appointments.whatsapp', { id: '${appt2.id}', phone: '9899001122' })`);
  assert.equal(res3.ok, true);
  assert.equal(res3.data.phone, '919899001122');
});

test('appointments.conflicts detects overlapping appointments for same resource/coach', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');

  const now = new Date();
  const t1 = new Date(now.getTime() + 86400000); // tomorrow 10:00
  t1.setHours(10, 0, 0, 0);
  const t2 = new Date(t1.getTime() + 45 * 60000); // 10:45

  const tClash = new Date(t1.getTime() + 15 * 60000); // 10:15
  const tClashEnd = new Date(tClash.getTime() + 45 * 60000); // 11:00

  run(`Db.create('Appointments', {
    customerName: 'Client Alpha',
    customerEmail: 'alpha@example.com',
    service: 'Consultation',
    coach: 'Dr. Shah',
    start: new Date('${t1.toISOString()}'),
    end: new Date('${t2.toISOString()}'),
    status: 'Confirmed'
  })`);

  run(`Db.create('Appointments', {
    customerName: 'Client Beta',
    customerEmail: 'beta@example.com',
    service: 'Assessment',
    coach: 'Dr. Shah',
    start: new Date('${tClash.toISOString()}'),
    end: new Date('${tClashEnd.toISOString()}'),
    status: 'Booked'
  })`);

  const report = run("api('appointments.conflicts')");
  assert.equal(report.ok, true, JSON.stringify(report.error || ''));
  assert.equal(report.data.conflictCount, 1);
  assert.equal(report.data.conflicts[0].clientA, 'Client Alpha');
  assert.equal(report.data.conflicts[0].clientB, 'Client Beta');
  assert.equal(report.data.conflicts[0].coach, 'Dr. Shah');
});
