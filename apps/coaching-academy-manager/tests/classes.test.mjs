// Batch/enrollment/attendance tests for AKcelerateHQ Coaching Academy Manager on in-memory fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

// Db assigns its own UUID id, so capture the real batch id rather than hardcode one.
function newBatch(run) {
  run('setupDatabase()');
  return run("Db.create('Batches', { name: 'Physics XI', subject: 'Physics', fee: 2000, status: 'Active' }).id");
}

test('enroll adds active students to a batch and the roster lists them', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run);
  assert.equal(run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's1@example.com', studentName: 'Sara' })").ok, true);
  assert.equal(run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's2@example.com', studentName: 'Vik' })").ok, true);
  const roster = run("api('class.roster', { batchId: '" + bid + "' })");
  assert.equal(roster.ok, true);
  assert.equal(roster.data.length, 2);
});

test('a duplicate active enrollment is refused', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run);
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's1@example.com', studentName: 'Sara' })");
  const dup = run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's1@example.com', studentName: 'Sara' })");
  assert.equal(dup.ok, false);
  assert.equal(dup.error.code, 'VALIDATION');
});

test('enrolling into a missing batch fails', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  newBatch(run);
  const res = run("api('batches.enroll', { batchId: 'nope', studentEmail: 's1@example.com' })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND');
});

test('marking attendance is an upsert — re-marking edits the same row', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run);
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's1@example.com', studentName: 'Sara' })");
  assert.equal(run("api('class.mark', { batchId: '" + bid + "', studentEmail: 's1@example.com', date: '2026-10-20', present: true })").ok, true);
  const again = run("api('class.mark', { batchId: '" + bid + "', studentEmail: 's1@example.com', date: '2026-10-20', present: false })");
  assert.equal(again.ok, true);
  const rows = run("Db.all('ClassAttendance').filter(function (r) { return r.batchId === '" + bid + "'; })");
  assert.equal(rows.length, 1, 'one row for the same student+batch+date');
  assert.equal(rows[0].present, false, 're-mark updated present');
});

test('class.attendance queries student attendance for a batch on a date', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run);
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's1@example.com', studentName: 'Sara' })");
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's2@example.com', studentName: 'Vik' })");
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 's1@example.com', date: '2026-10-20', present: true })");
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 's2@example.com', date: '2026-10-20', present: false })");

  const res = run("api('class.attendance', { batchId: '" + bid + "', date: '2026-10-20' })");
  assert.equal(res.ok, true);
  assert.equal(res.data.length, 2);
  const s1 = res.data.find(r => r.studentEmail === 's1@example.com');
  const s2 = res.data.find(r => r.studentEmail === 's2@example.com');
  assert.equal(s1.present, true);
  assert.equal(s2.present, false);
});

test('class.summary computes active student count and attendance rate per batch and overall', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run);
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's1@example.com', studentName: 'Sara' })");
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's2@example.com', studentName: 'Vik' })");
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 's1@example.com', date: '2026-10-20', present: true })");
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 's2@example.com', date: '2026-10-20', present: false })");

  const batchSum = run("api('class.summary', { batchId: '" + bid + "' })");
  assert.equal(batchSum.ok, true);
  assert.equal(batchSum.data.activeStudents, 2);
  assert.equal(batchSum.data.attendanceRate, 50); // 1 of 2 present

  const centreSum = run("api('class.summary', {})");
  assert.equal(centreSum.ok, true);
  assert.equal(centreSum.data.activeStudents, 2);
  assert.equal(centreSum.data.attendanceRate, 50);
});

test('class.markBatch marks multiple students attendance atomically', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run);
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's1@example.com', studentName: 'Sara' })");
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 's2@example.com', studentName: 'Vik' })");

  const res = run(`api('class.markBatch', {
    batchId: '${bid}',
    date: '2026-10-21',
    records: [
      { studentEmail: 's1@example.com', status: 'Present' },
      { studentEmail: 's2@example.com', status: 'Present' }
    ]
  })`);

  assert.equal(res.ok, true);
  assert.equal(res.data.marked, 2);

  const att = run("api('class.attendance', { batchId: '" + bid + "', date: '2026-10-21' })");
  assert.equal(att.data.length, 2);
});

test('students.profile aggregates attendance, enrollments and fee balances', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run);
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 'sara@example.com', studentName: 'Sara' })");
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 'sara@example.com', date: '2026-10-20', present: true })");

  const prof = run("api('students.profile', { studentEmail: 'sara@example.com' })");
  assert.equal(prof.ok, true);
  assert.equal(prof.data.attendance.totalClasses, 1);
  assert.equal(prof.data.attendance.rate, 100);
  assert.equal(prof.data.enrollments.length, 1);
});

test('class.attendanceAlerts flags students below attendance threshold', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  const bid = newBatch(run);
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 'good@example.com', studentName: 'Good' })");
  run("api('batches.enroll', { batchId: '" + bid + "', studentEmail: 'truant@example.com', studentName: 'Truant' })");

  // Good attends both classes
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 'good@example.com', date: '2026-10-18', present: true })");
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 'good@example.com', date: '2026-10-19', present: true })");

  // Truant misses both
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 'truant@example.com', date: '2026-10-18', present: false })");
  run("api('class.mark', { batchId: '" + bid + "', studentEmail: 'truant@example.com', date: '2026-10-19', present: false })");

  const alerts = run("api('class.attendanceAlerts', { batchId: '" + bid + "', threshold: 75 })");
  assert.equal(alerts.ok, true);
  assert.equal(alerts.data.alertsCount, 1);
  assert.equal(alerts.data.lowAttendanceStudents[0].studentEmail, 'truant@example.com');
  assert.equal(alerts.data.lowAttendanceStudents[0].rate, 0);
});

test('grades.record and grades.forStudent store exam marks and compute average percentage', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');

  const g1 = run(`api('grades.record', {
    studentEmail: 'student@example.com',
    examTitle: 'Unit Test 1',
    score: 40,
    maxScore: 50,
    remarks: 'Strong algebra skills'
  })`);
  assert.equal(g1.ok, true);
  assert.equal(g1.data.percentage, 80);

  const g2 = run(`api('grades.record', {
    studentEmail: 'student@example.com',
    examTitle: 'Unit Test 2',
    score: 90,
    maxScore: 100
  })`);
  assert.equal(g2.ok, true);
  assert.equal(g2.data.percentage, 90);

  const report = run("api('grades.forStudent', { studentEmail: 'student@example.com' })");
  assert.equal(report.ok, true);
  assert.equal(report.data.totalExams, 2);
  assert.equal(report.data.averagePercentage, 85); // (80 + 90) / 2
});

test('seedSampleData populates rich realistic academy and student data for checking', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('demo.seed', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.seeded.batches, 2);
  assert.equal(res.data.seeded.students, 4);
  assert.equal(res.data.seeded.enrollments, 5);
  assert.equal(res.data.seeded.grades, 3);
  assert.equal(res.data.seeded.admissions, 2);

  const batches = run("Db.query('Batches', {}).rows");
  assert.equal(batches.length, 2);

  const summary = run("api('class.summary')");
  assert.equal(summary.ok, true);
  assert.equal(summary.data.activeStudents, 5);
  assert.equal(summary.data.attendanceRate, 67);
});

test('class.absentAlert formats parent WhatsApp alert with student name and batch', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const bid = run("Db.create('Batches', { name: 'Maths Advanced', subject: 'Mathematics', status: 'Active' }).id");
  run("Db.create('Customers', { name: 'Pooja Varma', email: 'pooja@example.com', phone: '+91 91234 56789' })");

  // Call absentAlert
  const res = run(`api('class.absentAlert', { batchId: '${bid}', studentEmail: 'pooja@example.com', date: '2026-11-15' })`);
  assert.equal(res.ok, true, JSON.stringify(res.error || ''));
  assert.equal(res.data.phone, '919123456789');
  assert.ok(res.data.url.startsWith('https://wa.me/919123456789'));
  assert.ok(res.data.text.includes('Pooja Varma'));
  assert.ok(res.data.text.includes('ABSENT'));
  assert.ok(res.data.text.includes('Maths Advanced'));

  // Late arrival notice
  const resLate = run(`api('class.absentAlert', { batchId: '${bid}', studentEmail: 'pooja@example.com', mode: 'late' })`);
  assert.equal(resLate.ok, true);
  assert.ok(resLate.data.text.includes('LATE'));

  // Good attendance appreciation
  const resGood = run(`api('class.absentAlert', { batchId: '${bid}', studentEmail: 'pooja@example.com', mode: 'appreciation', phone: '9988776655' })`);
  assert.equal(resGood.ok, true);
  assert.equal(resGood.data.phone, '919988776655');
  assert.ok(resGood.data.text.includes('excellent attendance'));
});
