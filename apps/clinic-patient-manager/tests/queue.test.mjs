// The OPD token queue of AKcelerateHQ Clinic & Patient Appointment Manager (src/Code.gs, ClinicModule) on in-memory
// fakes of Google services, through the same api() entry point the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

/** A clinic with the sample data, a receptionist (editor), a viewer, and one doctor with no appointments yet. */
function clinic() {
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user });
  env.run('setupDatabase()');
  env.run("seedSampleData({ email: 'owner@example.com', role: 'admin' })");
  env.run("Db.create('Users', { email: 'desk@example.com', role: 'editor', active: true })");
  env.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const refused = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, false, action + ' should have been refused: ' + J(r.data));
    return r.error;
  };
  const doctor = ok('clinic.doctors.save', { name: 'Dr. Queue Test', specialization: 'General Physician', roomNumber: 'Room 7', consultationFee: 400 });
  const patients = ok('clinic.patients.list', {});
  const today = env.run('ClinicModule.today_()');
  const book = (i, extra) => ok('clinic.appointments.book', Object.assign({ patientId: (patients.rows || patients)[i].id, doctorId: doctor.id, appointmentDate: today, appointmentTime: '10:00 AM' }, extra || {}));
  const status = (id, s) => api('clinic.appointments.updateStatus', { appointmentId: id, status: s });
  const get = (id) => JSON.parse(J(env.run(`Db.get('Appointments', ${J(id)})`)));
  return { env, api, ok, refused, doctor, book, status, get, today, as: (u) => { user = u; } };
}

test('tokens: a doctor\'s token is never given twice in a day, even after a cancellation; each doctor starts at 1', () => {
  const c = clinic();
  const a = c.book(0), b = c.book(1), d = c.book(2);
  assert.deepEqual([a.tokenNumber, b.tokenNumber, d.tokenNumber], ['Token #1', 'Token #2', 'Token #3']);
  assert.equal(c.status(b.id, 'Cancelled').ok, true);
  const e = c.book(1);
  assert.equal(e.tokenNumber, 'Token #4', 'before the fix this was Token #3 again: two patients with one number');
  const tomorrow = c.env.run(`ClinicModule.addDays_(${J(c.today)}, 1)`);
  assert.equal(c.book(0, { appointmentDate: tomorrow }).tokenNumber, 'Token #1', 'a new day starts again at 1');
  assert.equal(c.book(0, { status: 'Completed' }).status, 'Scheduled', 'the page cannot book a visit as already done');
  const walkIn = c.book(0, { status: 'Checked In' });
  assert.equal(walkIn.status, 'Checked In', 'a walk-in can be checked in as it is booked');
  assert.ok(c.get(walkIn.id).checkedInAt, 'with the time it arrived');
});

test('status: only in order, with times; a cancelled or finished visit cannot come back; advance never completes a cancelled one', () => {
  const c = clinic();
  const a = c.book(0);
  assert.match(c.status(a.id, 'Completed').error.message, /Token #1 \(.+\) is Scheduled; it can move to Checked In or Cancelled or No Show\./);
  assert.match(c.status(a.id, 'Seen').error.message, /Unknown status/);
  assert.equal(c.status(a.id, 'Checked In').ok, true);
  assert.equal(c.status(a.id, 'In Consultation').ok, true);
  assert.equal(c.status(a.id, 'Completed').ok, true);
  const row = c.get(a.id);
  assert.ok(row.checkedInAt && row.consultStartAt && row.completedAt, 'arrival, call-in and finish are recorded');
  assert.match(c.status(a.id, 'Scheduled').error.message, /is Completed and cannot change any more/);

  const b = c.book(1);
  assert.equal(c.status(b.id, 'Cancelled').ok, true);
  assert.match(c.api('clinic.appointments.advance', { appointmentId: b.id }).error.message, /is Cancelled and cannot move on/, 'before the fix, advance marked it Completed');
  assert.equal(c.get(b.id).status, 'Cancelled');

  const late = c.book(2);
  assert.equal(c.status(late.id, 'No Show').ok, true);
  assert.equal(c.api('clinic.appointments.advance', { appointmentId: late.id }).data.appointment.status, 'Checked In', 'a patient marked No Show who turns up late can still check in');
});

test('call next: the patient inside is done and the lowest waiting token goes in; one patient with a doctor at a time', () => {
  const c = clinic();
  const t1 = c.book(0), t2 = c.book(1), t3 = c.book(2);
  [t3, t1, t2].forEach((x) => assert.equal(c.status(x.id, 'Checked In').ok, true)); // arrival order differs from token order
  c.as('desk@example.com');
  let r = c.ok('clinic.queue.callNext', { doctorId: c.doctor.id });
  assert.deepEqual([r.finished, r.called.token], [[], 1], 'the lowest token goes first, whoever arrived first');
  assert.match(r.message, /Token #1 \(.+\) can go in to Dr\. Queue Test\./);
  assert.match(c.status(t2.id, 'In Consultation').error.message, /Dr\. Queue Test is still with Token #1\. Finish that consultation first/);
  r = c.ok('clinic.queue.callNext', { doctorId: c.doctor.id });
  assert.deepEqual([r.finished, r.called.token], [[1], 2]);
  assert.equal(c.get(t1.id).status, 'Completed');
  r = c.ok('clinic.queue.callNext', { doctorId: c.doctor.id });
  r = c.ok('clinic.queue.callNext', { doctorId: c.doctor.id });
  assert.deepEqual([r.finished, r.called], [[3], null]);
  assert.match(r.message, /Token #3 done\. Nobody else is waiting\./);
  assert.match(c.refused('clinic.queue.callNext', { doctorId: c.doctor.id }).message, /Nobody is waiting for Dr\. Queue Test: check patients in at the desk first/);

  c.as('viewer@example.com');
  assert.equal(c.refused('clinic.queue.callNext', { doctorId: c.doctor.id }).code, 'FORBIDDEN');
  assert.equal(c.refused('clinic.queue.callNext', {}).code, 'FORBIDDEN', 'a viewer is refused before anything else');
});

test('waiting-room screen: token numbers only (no names, phones or complaints), with waits from today\'s own average', () => {
  const c = clinic();
  const t = [c.book(0), c.book(1), c.book(2), c.book(0)];
  t.forEach((x) => c.status(x.id, 'Checked In'));
  c.ok('clinic.queue.callNext', { doctorId: c.doctor.id }); // token 1 inside
  // Token 1 went in 12 minutes ago; yesterday's speed does not count, today's finished visits do.
  c.env.run(`Db.update('Appointments', ${J(t[0].id)}, { consultStartAt: new Date(Date.now() - 12 * 60000) })`);
  let board = c.ok('clinic.queue.board');
  let row = board.doctors.find((d) => d.doctorId === c.doctor.id);
  assert.deepEqual([row.room, row.nowServing.token, row.waiting.map((w) => w.token), row.avgMinutes, row.done], ['Room 7', 1, [2, 3, 4], 10, 0]);
  assert.deepEqual(row.waiting.map((w) => w.waitMinutes), [0, 10, 20], 'past the usual 10 minutes, token 2 is next any moment');

  c.env.run(`Db.update('Appointments', ${J(t[0].id)}, { consultStartAt: new Date(Date.now() - 6 * 60000) })`);
  c.ok('clinic.queue.callNext', { doctorId: c.doctor.id }); // token 1 done after about 6 minutes; token 2 inside
  board = c.ok('clinic.queue.board');
  row = board.doctors.find((d) => d.doctorId === c.doctor.id);
  assert.deepEqual([row.nowServing.token, row.done, row.avgMinutes, row.waiting.map((w) => w.waitMinutes)], [2, 1, 6, [6, 12]]);

  const text = J(board);
  const names = c.env.run(`Db.all('Patients').map(function (p) { return p.fullName; })`);
  names.forEach((n) => assert.ok(!text.includes(n), 'no patient name on the public screen: ' + n));
  assert.ok(!/9155\d{6,}|complaint|symptom/i.test(text), 'no phones or complaints either');
  assert.deepEqual(board.doctors.map((d) => d.room).filter(Boolean), board.doctors.map((d) => d.room).filter(Boolean).slice().sort(), 'rooms in order');

  assert.equal(board.clinicName, '', 'no name saved yet: the screen says "OPD", not a made-up name');
  c.env.run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Sample Care Clinic')");
  assert.equal(c.ok('clinic.queue.board').clinicName, 'Sample Care Clinic', 'the screen shows the clinic\'s own name');
});

test('dashboard: today\'s collections and the 7-day follow-ups reach the page (they always showed 0 before)', () => {
  const c = clinic();
  const d = c.ok('clinic.dashboard');
  assert.equal(d.todayCollections, d.collectionsToday);
  assert.equal(d.followUpsDueNext7DaysCount, d.upcomingFollowUpsCount);
  assert.ok(d.followUpsDueNext7DaysCount >= 1, 'the sample data has a follow-up next week');
  const f = d.upcomingFollowUps[0];
  assert.ok(f.patientName && f.doctorName && /^\d{4}-\d{2}-\d{2}$/.test(f.followUpDate), J(f));
  assert.ok(d.todayQueue.every((a) => 'doctorRoom' in a), 'each queue card knows its room');
});

test('patient messages carry the clinic\'s own name from Settings, never the product\'s', () => {
  const c = clinic();
  const a = c.book(0);
  const before = c.ok('clinic.appointments.whatsappReminder', { appointmentId: a.id }).message;
  assert.ok(!/AKcelerateHQ/.test(before), 'no product name in a message to a patient');
  assert.match(before, /confirmed at \*our clinic\*/);
  c.env.run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Sample Care Clinic')");
  const after = c.ok('clinic.appointments.whatsappReminder', { appointmentId: a.id }).message;
  assert.match(after, /confirmed at \*Sample Care Clinic\*/);
  assert.match(after, /Token \/ Queue #:\* Token #1/);
});
