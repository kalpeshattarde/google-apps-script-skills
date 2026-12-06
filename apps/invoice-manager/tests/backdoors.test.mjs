// The generic records.* routes and Invoice Manager's money tables (2026-11-19), on in-memory fakes: an editor cannot
// change payment instalments or customers behind the app's rules; an admin still can add a customer, and the invoice
// builder's customer list still works.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

test('an editor cannot read or write payments, nor write customers, through records.*; admins still add customers; the builder still lists them', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(['src/Code.gs'], { activeUser: () => user });
  run('setupDatabase()');
  run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  const api = (action, payload) => JSON.parse(J(run(`api(${J(action)}, ${J(payload)})`)));
  const cust = api('records.create', { table: 'Customers', record: { name: 'Acme Test', email: 'billing@acme.example.com' } });
  assert.equal(cust.ok, true, 'an admin can still add a customer through records.*: ' + J(cust.error));

  user = 'editor@example.com';
  let r = api('records.list', { table: 'Payments' });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'NOT_FOUND', 'payment instalments are not served by records.*');
  r = api('records.update', { table: 'Customers', id: cust.data.id, patch: { name: 'Changed by an editor' } });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'FORBIDDEN', 'customers are read-only for editors there');
  assert.equal(api('records.list', { table: 'Customers' }).ok, true, 'the invoice builder still lists customers');
});
