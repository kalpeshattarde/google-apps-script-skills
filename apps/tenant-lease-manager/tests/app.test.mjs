import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

test('all files load in any order (no top-level cross-file references)', () => {
  assert.doesNotThrow(() => loadGs(FILES));
});

test('setupDatabase creates the sheets and makes the first user admin', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  assert.equal(run("Auth.roleFor('owner@example.com')"), 'admin');
  assert.equal(run("api('session.get').data.appName"), 'AKcelerateHQ Rental Property & Tenant Lease Manager');
});

test('every page opens for an admin, with this app\'s branding', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  state.htmlFiles = new Set(['Index']);
  const out = run('doGet({ parameter: {} })');
  assert.equal(state.lastTemplate.name, 'Index');
  const boot = JSON.parse(state.lastTemplate.bootJson);
  assert.equal(boot.brand.appName, 'AKcelerateHQ Rental Property & Tenant Lease Manager');
  assert.equal(boot.brand.color, '#059669');
  assert.ok(String(out.title).endsWith('AKcelerateHQ Rental Property & Tenant Lease Manager'), 'Index title');
});

test('people not in _Users get no data', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  user = 'stranger@example.com';
  const resInternal = run("api('records.list', { table: '_Users' })");
  assert.equal(resInternal.ok, false);
  assert.equal(resInternal.error.code, 'NOT_FOUND');

  const resRoute = run("api('properties.list', {})");
  assert.equal(resRoute.ok, false);
  assert.equal(resRoute.error.code, 'FORBIDDEN');

  // The product tables are internal: records.* does not serve them to anyone (their routes keep the rules).
  const resTable = run("api('records.list', { table: 'Properties' })");
  assert.equal(resTable.ok, false);
  assert.equal(resTable.error.code, 'NOT_FOUND');
});

test('web-app visitors cannot run the set-up functions through google.script.run', () => {
  let user = 'visitor@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase_()');
  assert.throws(() => run('setupDatabase()'), (err) => err.code === 'FORBIDDEN');
});
