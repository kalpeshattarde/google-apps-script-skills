// templates/diagnostics/ContextProbe.gs: a never-throwing report of the execution context (recipe 35).
// Checks on fakes: with and without the kit backend, masked emails, refusals reported as text (as
// in a custom function, where Session isn't allowed), the app-vs-other spreadsheet answer, and that a
// failing log never breaks the caller. What it reports on Google is the point of recipe 35.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs, BACKEND_FILES } from './lib/load-gs.mjs';

const FILE = 'templates/diagnostics/ContextProbe.gs';
const probe = (e, where = 'test') => JSON.parse(e.run(`JSON.stringify(contextProbe_(${JSON.stringify(where)}))`));

test('with the kit backend: masked identity, role, zone and whether it sees the app\'s spreadsheet', () => {
  const e = loadGs([...BACKEND_FILES, FILE]);
  e.run('setupDatabase()');
  let r = probe(e, 'chat.onAppCommand');
  assert.equal(r.where, 'chat.onAppCommand');
  assert.equal(r.activeUser, 'o…@example.com');
  assert.equal(r.effectiveUser, 'o…@example.com');
  assert.equal(r.appRole, 'admin');
  assert.equal(r.scriptTimeZone, 'Asia/Kolkata');
  // setupDatabase pinned the bound spreadsheet (Config.gs pinAppIds_).
  assert.equal(r.appSpreadsheetIdSet, 'yes');
  assert.equal(r.activeSpreadsheet, 'the app\'s');
  assert.equal(r.scriptId, 'fake-script-id');
  assert.equal(r.appIds, 'pinned');
  assert.equal(r.webAppUrl, 'none');
  assert.equal(r.publicLink, 'not pinned yet (open the /exec URL once)');
  e.state.webAppUrl = 'https://script.google.com/macros/s/X/dev';
  assert.equal(probe(e).webAppUrl, 'dev (editors only)');
  e.run("PropertiesService.getScriptProperties().setProperty('APP_SCRIPT_ID', 'another-project')");
  assert.equal(probe(e).appIds, 'inherited from another project');
  e.run("PropertiesService.getScriptProperties().deleteProperty('APP_SCRIPT_ID')");
  e.run("PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', 'fake-ss')");
  assert.equal(probe(e).activeSpreadsheet, 'the app\'s');
  e.run("PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', 'some-other-id')");
  assert.equal(probe(e).activeSpreadsheet, 'another file');
  e.run('Log.flush()');
  assert.match(e.run("JSON.stringify(Log.recent(5))"), /contextProbe test/, 'written to _Logs through Log.info');
});

test('without the backend, with no user and with Session refused, it still answers and never throws', () => {
  const e = loadGs([FILE], { activeUser: '' });
  let r = probe(e);
  assert.equal(r.activeUser, '');
  assert.equal(r.appRole, 'no kit backend');
  assert.equal(r.appSpreadsheetIdSet, 'no');
  assert.equal(r.appIds, 'no kit backend');
  e.run("Session.getActiveUser = function () { throw new Error('You do not have permission to call Session.getActiveUser'); };");
  e.run("Session.getScriptTimeZone = function () { throw new Error('not allowed'); };");
  r = probe(e);
  assert.match(r.activeUser, /^refused: You do not have permission/);
  assert.match(r.scriptTimeZone, /^refused: not allowed/);
});

test('a failing log does not break the function being checked', () => {
  const e = loadGs([...BACKEND_FILES, FILE]);
  e.run('setupDatabase()');
  e.run("Log.info = function () { throw new Error('log sheet full'); };");
  assert.equal(probe(e, 'x').where, 'x');
});
