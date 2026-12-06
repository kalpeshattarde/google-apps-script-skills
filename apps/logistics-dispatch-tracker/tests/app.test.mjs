// Smoke tests for AKcelerateHQ Packers & Movers Dispatch Tracker on in-memory fakes of Google services.
// Tests the consolidated Code.gs. Local verification: not a live Google deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const APP_NAME = 'AKcelerateHQ Packers & Movers Dispatch Tracker';

test('all files load in any order (no top-level cross-file references)', () => {
  assert.doesNotThrow(() => loadGs(FILES));
});

test('setupDatabase creates the sheets and makes the first user admin', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  assert.equal(run("Auth.roleFor('owner@example.com')"), 'admin');
  assert.equal(run("api('session.get').data.appName"), APP_NAME);
  assert.equal(run('JSON.stringify(setupDatabase())'), '[]', 'running it again changes nothing');
});

test('every page opens for an admin, with this app\'s branding', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  state.htmlFiles = new Set(['Index']);
  const out = run('doGet({ parameter: {} })');
  assert.equal(state.lastTemplate.name, 'Index');
  const boot = JSON.parse(state.lastTemplate.bootJson);
  assert.equal(boot.brand.appName, APP_NAME);
  assert.equal(boot.brand.color, '#ea580c');
  assert.ok(boot.timeZone, 'the page gets the business time zone');
  assert.ok(String(out.title).endsWith(APP_NAME), 'Index title');
});

test('people not in _Users get no data', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  run('seedSampleData()');
  user = 'stranger@example.com';
  for (const action of ['dispatch.list', 'dispatch.dashboard', 'fleet.vehicles', 'fleet.drivers', 'dispatch.payments', 'dispatch.cashWithDrivers', 'dispatch.insights']) {
    const res = run(`api(${JSON.stringify(action)}, {})`);
    assert.equal(res.ok, false, action + ' is refused for someone without a role');
    assert.equal(res.error.code, 'FORBIDDEN', action);
  }
  const res = run("api('records.list', { table: '_Users' })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND');
});

// Every table of this product is internal: the generic records.* routes must not read or write them,
// or an editor could forge an LR number, a balance, a receipt or a vehicle's status around the rules.
test('the generic records.* routes cannot reach any table of this product; the user list is for admins', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  run('seedSampleData()');
  run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  for (const who of ['owner@example.com', 'editor@example.com']) {
    user = who;
    for (const table of ['Consignments', 'ConsignmentEvents', 'Vehicles', 'Drivers', 'FreightPayments', 'Notifications', 'NotificationPrefs', 'Credentials', 'Sessions']) {
      for (const call of [
        `api('records.list', { table: '${table}' })`,
        `api('records.create', { table: '${table}', record: { number: 'LR-99999', amount: 1, status: 'Delivered' } })`,
        `api('records.export', { table: '${table}' })`
      ]) {
        const res = run(call);
        assert.equal(res.ok, false, who + ': ' + call);
        assert.equal(res.error.code, 'NOT_FOUND', who + ': ' + call);
      }
    }
  }
  user = 'owner@example.com';
  assert.equal(run("api('records.list', { table: 'Users' })").ok, true, 'an admin reads the user list');
  user = 'editor@example.com';
  assert.equal(run("api('records.list', { table: 'Users' })").error.code, 'FORBIDDEN', 'an editor does not');
});

// Security review 2026-11-07 (item C, the Sales CRM fix applied here): every global without a
// trailing "_" can be called from the page with google.script.run, and in an "execute as me" web
// app it runs as the owner (Session.getEffectiveUser). The set-up functions must refuse visitors.
test('web-app visitors cannot run the set-up functions through google.script.run', () => {
  let user = 'visitor@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase_()'); // a fresh install: sheets exist, _Users is still empty
  for (const fn of ['setupDatabase()', 'setupApp()', 'seedSampleData()', "seedSampleData({ email: 'visitor@example.com', role: 'admin' })", 'installTriggers()']) {
    assert.throws(() => run(fn), /Only the app owner or an admin/, fn + ' is refused for a visitor');
  }
  assert.equal(run("Auth.roleFor('visitor@example.com')"), 'none', 'the visitor did not make themselves admin');
  const rows = "['Consignments', 'Vehicles', 'Drivers', 'FreightPayments', 'ConsignmentEvents'].reduce(function (s, n) { return s + Db.all(n).length; }, 0)";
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

// Every function without a trailing "_" can be called from the page. This list is the whole public
// surface: the page's one entry point (api), the web app and menu entry points, the set-up functions
// (guarded above) and the trigger handlers. A new name here is a new door: add it on purpose.
test('the public functions are exactly the documented entry points; none takes a context argument', () => {
  const code = fs.readFileSync(path.join(ROOT, 'src/Code.gs'), 'utf8');
  const fns = [...code.matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/gm)].filter((m) => !m[1].endsWith('_'));
  assert.deepEqual(fns.map((m) => m[1]).sort(), [
    'api', 'dailyMaintenance', 'dispatchDailyDigest', 'doGet', 'include', 'installTriggers', 'measurePasswordHashing',
    'onOpen', 'pruneNotifications', 'pruneSessions', 'runAutomations', 'seedSampleData', 'setupApp', 'setupDatabase', 'showDialog', 'showSidebar'
  ]);
  for (const name of ['setupDatabase', 'setupApp', 'seedSampleData', 'installTriggers', 'dispatchDailyDigest']) {
    const m = fns.find((x) => x[1] === name);
    assert.equal(m[2].trim(), '', name + '() takes no arguments (a page could pass a forged context)');
  }
  // A global defined twice would silently replace the framework's copy.
  const all = [...code.matchAll(/^(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
  const twice = all.filter((n, i) => all.indexOf(n) !== i);
  assert.deepEqual(twice, [], 'no global is declared twice');
});
