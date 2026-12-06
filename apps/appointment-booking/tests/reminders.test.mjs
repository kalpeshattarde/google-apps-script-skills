// Pre-appointment reminder tests for AKcelerateHQ Appointment Booking, on in-memory fakes of the Google
// services (tests/lib). Run: node --test "tests/*.test.mjs"  (Node 22+, no Google account).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

const iso = (hoursFromNow) => new Date(Date.now() + hoursFromNow * 3600000).toISOString();

// Appointments across statuses and times. Only A and B should be reminded:
// upcoming, active (Booked/Confirmed) and within REMIND_HOURS_AHEAD (48h).
const APPTS = [
  { id: 'ap-a', customerName: 'Asha', customerEmail: 'a@example.com', service: 'Consultation', start: iso(2),  end: iso(2.75),  status: 'Confirmed' }, // due
  { id: 'ap-b', customerName: 'Bo',   customerEmail: 'b@example.com', service: 'Follow-up',     start: iso(30), end: iso(30.5),  status: 'Booked' },    // due
  { id: 'ap-c', customerName: 'Cy',   customerEmail: 'c@example.com', service: 'Consultation', start: iso(72), end: iso(72.75), status: 'Confirmed' }, // too far (>48h)
  { id: 'ap-d', customerName: 'Di',   customerEmail: 'd@example.com', service: 'Consultation', start: iso(-2), end: iso(-1.25), status: 'Confirmed' }, // past
  { id: 'ap-e', customerName: 'Ed',   customerEmail: 'e@example.com', service: 'Consultation', start: iso(5),  end: iso(5.75),  status: 'Cancelled' }, // cancelled
  { id: 'ap-f', customerName: 'Fi',   customerEmail: 'f@example.com', service: 'Consultation', start: iso(5),  end: iso(5.75),  status: 'Completed' }  // completed
];

function seed(run) {
  run('setupDatabase()');
  APPTS.forEach(a => run("Db.create('Appointments', " + JSON.stringify(a) + ")"));
}

test('reminders go only to upcoming active appointments within the window', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  seed(run);

  const summary = run('appointmentReminders()');
  assert.equal(summary.due, 2, 'only A (2h) and B (30h) are due');
  assert.equal(summary.sent, 2);
  assert.equal(summary.failed, 0);

  const recipients = state.mail.map(m => m.to).sort();
  assert.deepEqual(recipients, ['a@example.com', 'b@example.com'], 'exactly A and B emailed');
  assert.ok(state.mail.every(m => /Reminder: your/.test(m.subject)), 'reminder subject line');
});

test('a second run sends nothing (idempotent via reminderSentAt)', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  seed(run);
  run('appointmentReminders()');
  const after = state.mail.length;
  const second = run('appointmentReminders()');
  assert.equal(second.sent, 0);
  assert.equal(second.due, 0);
  assert.equal(state.mail.length, after, 'no extra emails on the second run');
});

test('an appointment with no customer email is skipped without failing the run', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("Db.create('Appointments', { id: 'ap-x', customerName: 'NoEmail', customerEmail: 'temp@example.com', service: 'Consultation', start: '" + iso(3) + "', end: '" + iso(3.75) + "', status: 'Confirmed' })");
  // Blank the stored email directly (bypassing the required-field check) to exercise the skip path.
  run("(function(){ var ss=getSpreadsheet_().getSheetByName('Appointments'); var h=ss.getRange(1,1,1,ss.getLastColumn()).getValues()[0]; var c=h.indexOf('customerEmail')+1; ss.getRange(2,c).setValue(''); Db.invalidate_('Appointments'); })();");
  const summary = run('appointmentReminders()');
  assert.equal(summary.sent, 0, 'nothing sent (no address)');
  assert.equal(summary.due, 1, 'still counted as due');
});

test('installTriggers() schedules the appointment reminders inside the one hourly automations trigger', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run('installTriggers()');
  const handlers = run("Triggers.list().map(function (t) { return t.handler; })");
  assert.deepEqual([...handlers], ['runAutomations'], 'one trigger; the reminders do not need one of their own');
  const a = run("Automations.list().automations.filter(function (x) { return x.id === 'appointment-reminders'; })[0]");
  assert.equal(a.on, true, 'on, as they were before automations (they e-mail customers, so the panel marks them)');
  assert.equal(a.audience, 'customers');
  assert.equal(a.when, 'Every day at 09:00');
  assert.ok(run("Automations.handlers_()").includes('appointmentReminders'), 'runAutomations runs them');
});
