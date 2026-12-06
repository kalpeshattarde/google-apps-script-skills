// Admissions (enquiry → trial → admit) tests for AKcelerateHQ Coaching Academy Manager on in-memory fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

test('a member of the public (role none) can submit an enquiry; staff see it', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()'); // owner@ becomes admin

  user = 'prospect@example.com'; // not in _Users → role 'none'
  const r = run("api('admissions.submit', { name: 'Neha', email: 'neha@example.com', phone: '9100000001', batchInterest: 'Physics XI', notes: 'evenings' })");
  assert.equal(r.ok, true, JSON.stringify(r.error || ''));
  assert.equal(r.data.status, 'New');
  assert.ok(r.data.id);
  assert.equal(Object.keys(r.data).join(','), 'id,status', 'public receipt echoes only id + status');

  user = 'owner@example.com';
  assert.equal(run("api('admissions.list', {}).data.total"), 1, 'staff can see the enquiry');
});

test('submit requires a name and a way to reach the prospect', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  assert.equal(run("api('admissions.submit', { email: 'x@example.com' })").error.code, 'VALIDATION', 'no name');
  assert.equal(run("api('admissions.submit', { name: 'X' })").error.code, 'VALIDATION', 'no email/phone');
});

test('admit enrols the prospect into a batch and marks the enquiry Admitted', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const bid = run("Db.create('Batches', { name: 'Physics XI', subject: 'Physics', fee: 1000, status: 'Active' }).id");
  const aid = run("api('admissions.submit', { name: 'Neha', email: 'neha@example.com' }).data.id");
  assert.equal(run("api('admissions.setStatus', { id: '" + aid + "', status: 'Trial' })").ok, true);

  const res = run("api('admissions.admit', { id: '" + aid + "', batchId: '" + bid + "' })");
  assert.equal(res.ok, true, JSON.stringify(res.error || ''));
  assert.equal(res.data.admission.status, 'Admitted');
  assert.equal(res.data.admission.enrolledBatchId, bid);

  const roster = run("api('class.roster', { batchId: '" + bid + "' })");
  assert.equal(roster.data.length, 1);
  assert.equal(roster.data[0].studentEmail, 'neha@example.com');
});

test('an enquiry cannot be admitted twice', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const bid = run("Db.create('Batches', { name: 'Physics XI', fee: 1000, status: 'Active' }).id");
  const aid = run("api('admissions.submit', { name: 'Neha', email: 'neha@example.com' }).data.id");
  run("api('admissions.admit', { id: '" + aid + "', batchId: '" + bid + "' })");
  const again = run("api('admissions.admit', { id: '" + aid + "', batchId: '" + bid + "' })");
  assert.equal(again.ok, false);
  assert.equal(again.error.code, 'VALIDATION');
});
