// Smoke tests for AKcelerateHQ Property Lead & Site Visit Tracker on in-memory fakes of Google services.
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
  assert.equal(run("api('session.get').data.appName"), "AKcelerateHQ Property Lead & Site Visit Tracker");
});

test('every page opens for an admin, with this app\'s branding', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  state.htmlFiles = new Set(['Index']);
  const out = run('doGet({ parameter: {} })');
  assert.equal(state.lastTemplate.name, 'Index');
  const boot = JSON.parse(state.lastTemplate.bootJson);
  assert.equal(boot.brand.appName, "AKcelerateHQ Property Lead & Site Visit Tracker");
  assert.ok(String(out.title).endsWith("AKcelerateHQ Property Lead & Site Visit Tracker"), 'Index title');
});

test('people not in _Users get no data', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  user = 'stranger@example.com';
  const res = run("api('records.list', { table: '_Users' })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND');
});

// Security review 2026-11-07 (item C, the Sales CRM fix applied here): every global without a
// trailing "_" can be called from the page with google.script.run, and in an "execute as me" web
// app it runs as the owner (Session.getEffectiveUser). The set-up functions must refuse visitors.
test('web-app visitors cannot run the set-up functions through google.script.run', () => {
  let user = 'visitor@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase_()'); // a fresh install: sheets exist, _Users is still empty
  for (const fn of ['setupDatabase()', 'seedSampleData()', "seedSampleData({ email: 'visitor@example.com', role: 'admin' })", 'installTriggers()']) {
    assert.throws(() => run(fn), /Only the app owner or an admin/, fn + ' is refused for a visitor');
  }
  assert.equal(run("Auth.roleFor('visitor@example.com')"), 'none', 'the visitor did not make themselves admin');
  const rows = "Object.keys(SCHEMAS).filter(function (n) { return !SCHEMAS[n].internal; }).reduce(function (s, n) { return s + Db.all(n).length; }, 0)";
  assert.equal(run(rows), 0, 'no demo data written');

  user = ''; // Google hides the email of most "execute as me" visitors
  assert.throws(() => run('setupDatabase()'), /Only the app owner or an admin/);

  user = 'owner@example.com'; // the owner, in the editor or the spreadsheet menu
  run('setupDatabase()');
  assert.equal(run("Auth.roleFor('owner@example.com')"), 'admin', 'the owner becomes the first admin');
  run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  user = 'editor@example.com';
  assert.throws(() => run('installTriggers()'), /Only the app owner or an admin/, 'an editor is refused too');
  const seeded = run("api('demo.seed', {})");
  assert.equal(seeded.ok, false, 'demo.seed is for admins only');
  assert.equal(seeded.error.code, 'FORBIDDEN');
});
