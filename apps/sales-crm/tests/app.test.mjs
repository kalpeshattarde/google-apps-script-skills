// Smoke tests for AKcelerateHQ Sales CRM on in-memory fakes of Google services.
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
  assert.equal(run("api('session.get').data.appName"), "AKcelerateHQ Sales CRM");
});

test('every page opens for an admin, with this app\'s branding', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  state.htmlFiles = new Set(['Index']);
  const out = run('doGet({ parameter: {} })');
  assert.equal(state.lastTemplate.name, 'Index');
  const boot = JSON.parse(state.lastTemplate.bootJson);
  assert.equal(boot.brand.appName, "AKcelerateHQ Sales CRM");
  assert.equal(boot.timeZone, 'Asia/Kolkata', 'the page gets the business time zone to read follow-up dates in');
  assert.ok(String(out.title).endsWith("AKcelerateHQ Sales CRM"), 'Index title');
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
