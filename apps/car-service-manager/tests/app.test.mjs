// Smoke tests for AKcelerateHQ Auto Garage & Service Workshop Manager on in-memory fakes of Google services.
// Tests the consolidated Code.gs and Index.html.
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
  assert.equal(run("api('session.get').data.appName"), "AKcelerateHQ Auto Garage & Service Workshop Manager");
});

test('every page opens for an admin, with this app\'s branding', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  state.htmlFiles = new Set(['Index']);
  const out = run('doGet({ parameter: {} })');
  assert.equal(state.lastTemplate.name, 'Index');
  const boot = JSON.parse(state.lastTemplate.bootJson);
  assert.equal(boot.brand.appName, "AKcelerateHQ Auto Garage & Service Workshop Manager");
  assert.equal(boot.brand.color, "#2563eb");
  assert.ok(String(out.title).endsWith("AKcelerateHQ Auto Garage & Service Workshop Manager"), 'Index title');
});

test('people not in _Users get no data', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  user = 'stranger@example.com';
  const resInternal = run("api('records.list', { table: '_Users' })");
  assert.equal(resInternal.ok, false);
  assert.equal(resInternal.error.code, 'NOT_FOUND');

  const resTable = run("api('records.list', { table: 'JobCards' })");
  assert.equal(resTable.ok, false);
  assert.equal(resTable.error.code, 'NOT_FOUND'); // the app's own tables are internal: records.* does not serve them at all
});

// Security review: web app visitors cannot run admin setup functions
test('web-app visitors cannot run the set-up functions through google.script.run', () => {
  let user = 'visitor@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase_()'); // fresh install: sheets exist, _Users is still empty
  for (const fn of ['setupDatabase()', 'seedSampleData()', "seedSampleData({ email: 'visitor@example.com', role: 'admin' })", 'installTriggers()']) {
    assert.throws(() => run(fn), /Only the app owner or an admin/, fn + ' is refused for a visitor');
  }
});
