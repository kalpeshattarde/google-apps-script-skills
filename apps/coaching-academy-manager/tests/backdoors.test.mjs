// The generic records.* routes and Coaching Academy Manager's tables (2026-11-19), on in-memory fakes: an editor
// cannot change fees, batches, students, enrolments, attendance, grades or admissions behind the app's rules; what the
// page lists through records.list still works, and so do the app's own fee routes for an editor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

test('an editor cannot write fees, batches, students, enrolments, attendance, grades or admissions through records.*; the fee routes still work for an editor', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(['src/Code.gs'], { activeUser: () => user });
  run('setupDatabase()');
  run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  const bid = run("Db.create('Batches', { name: 'Physics XI', subject: 'Physics', fee: 1000, status: 'Active' }).id");

  user = 'editor@example.com';
  const api = (action, payload) => JSON.parse(J(run(`api(${J(action)}, ${J(payload)})`)));
  const gen = api('fees.generate', { batchId: bid, studentEmail: 'sara@example.com', studentName: 'Sara', installments: 2 });
  assert.equal(gen.ok, true, J(gen.error));
  const first = gen.data.schedule[0];

  const refused = (action, payload, code) => {
    const r = api(action, payload);
    assert.equal(r.ok, false, action + ' on ' + payload.table + ' is refused');
    assert.equal(r.error.code, code, action + ' on ' + payload.table);
  };
  // Listed by the page, written only by the app: read-only for editors through records.*.
  refused('records.update', { table: 'Payments', id: first.id, patch: { status: 'Paid', amount: 0 } }, 'FORBIDDEN');
  refused('records.create', { table: 'Batches', record: { name: 'Free batch', fee: 0 } }, 'FORBIDDEN');
  refused('records.create', { table: 'Customers', record: { name: 'Someone' } }, 'FORBIDDEN');
  // Never needed by the page: not served at all.
  for (const table of ['Admissions', 'Enrollments', 'ClassAttendance', 'Grades']) refused('records.list', { table }, 'NOT_FOUND');

  assert.equal(api('records.list', { table: 'Payments' }).ok, true, 'the fees page still lists instalments');
  const paid = api('fees.recordPayment', { paymentId: first.id, amount: 500, method: 'UPI' });
  assert.equal(paid.ok, true, 'an editor still records a fee through the app: ' + J(paid.error));
  assert.equal(JSON.parse(J(run(`Db.get('Payments', ${J(first.id)})`))).status, 'Paid');
});
