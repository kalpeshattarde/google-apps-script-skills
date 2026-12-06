// Automatic setup (shared/kit/core/WebApp.gs autoSetup_ and setupApp, Db.ensureSchema_): every kit app sets itself up
// the first time its owner opens it, and adds the sheets and columns an update needs, without anyone running
// "Set up database sheets"; only additions, never a rewritten column or a touched row; off with AUTO_SETUP = off.
// Checked on each app's own in-memory Google fakes: local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from '../validate/lib/core.mjs';

const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/manifests/apps.json'), 'utf8'));
const KIT_APPS = Object.entries(manifest.apps).filter(([, a]) => (a.sharedPaths || []).includes('shared/kit/core/'));
const J = JSON.stringify;

/** A copy nobody has set up: the app's code on its own fakes, nothing run yet. */
async function freshCopy(app, { active = 'owner@example.com', effective = 'owner@example.com' } = {}) {
  const dir = path.join(REPO_ROOT, app.path);
  const { loadGs } = await import(pathToFileURL(path.join(dir, 'tests', 'lib', 'load-gs.mjs')).href);
  let user = active;
  const env = loadGs([path.join(dir, 'src', 'Code.gs')], { activeUser: () => user, effectiveUser: () => effective });
  env.state.htmlFiles = new Set(['Index']);
  return { env, as: (u) => { user = u; } };
}

/** Tables whose sheet or columns are not (yet) in the spreadsheet, read without repairing anything. */
const behind = (env) => JSON.parse(env.run('JSON.stringify(Object.keys(SCHEMAS).filter((t) => !!Db.read_(t).problem))'));
/** A new execution: Apps Script starts every request with fresh globals. */
const newExecution = (env) => env.run('AUTO_SETUP_DONE_ = false; AUTO_SETUP_REPAIRED_ = false; Db.cache_ = {};');

test('a fresh copy sets itself up the first time its owner opens the app; a web-app visitor who is not the owner never becomes admin', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const owner = await freshCopy(app);
    if (!behind(owner.env).length) { problems.push(`${id}: a fresh copy already has its sheets (the test needs an empty one)`); continue; }
    owner.env.run('showDialog()');
    const left = behind(owner.env);
    if (left.length) problems.push(`${id}: after the first open, still missing ${left.join(', ')}`);
    if (owner.env.run("Auth.roleFor('owner@example.com')") !== 'admin') problems.push(`${id}: the owner who opened it is not admin`);
    if (owner.env.run("PropertiesService.getScriptProperties().getProperty('AUTO_SETUP_SCHEMA') === schemaFingerprint_()") !== true) problems.push(`${id}: the setup is not recorded for this code version`);
    if (JSON.parse(owner.env.state.lastTemplate.bootJson).user.role !== 'admin') problems.push(`${id}: the dialog does not show the owner as admin`);

    // "Execute as me" web app, first visited by someone else: the sheets are made, nobody new becomes admin.
    const visited = await freshCopy(app, { active: 'visitor@example.com' });
    visited.env.run('doGet({ parameter: {} })');
    if (behind(visited.env).length) problems.push(`${id}: a web-app visit did not set up the sheets`);
    if (visited.env.run("Auth.roleFor('visitor@example.com')") !== 'none') problems.push(`${id}: a web-app visitor became ${visited.env.run("Auth.roleFor('visitor@example.com')")}`);
    if (visited.env.run("SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APP.USERS_SHEET).getLastRow()") !== 1) problems.push(`${id}: _Users is not empty after a visitor's open`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

test('after an update the first request adds the new columns at the end of the sheet: existing columns and rows are untouched', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const { env } = await freshCopy(app);
    env.run('showDialog()');
    // The first table of the app, with a row in it and its columns in an order of its own (a sheet edited by hand).
    const table = env.run('Object.keys(SCHEMAS)[0]');
    env.run(`(() => {
      const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMAS[${J(table)}].sheet || ${J(table)});
      const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
      sh.getRange(1, 1, 1, head.length).setValues([head.slice().reverse()]);
      sh.getRange(2, 1).setValue('KEEP-ME');
    })()`);
    const before = env.run(`JSON.stringify((() => { const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMAS[${J(table)}].sheet || ${J(table)}); return sh.getRange(1, 1, 2, sh.getLastColumn()).getValues(); })())`);

    // The update: the code now has a field the sheet does not. The next request (here a read of the table) adds it.
    env.run(`SCHEMAS[${J(table)}].fields.autoSetupProbe = { type: 'string' };`);
    newExecution(env);
    try {
      env.run(`Db.all(${J(table)})`);
    } catch (e) {
      problems.push(`${id}: reading ${table} after the update throws ${String(e.message).slice(0, 100)}`);
      continue;
    }
    const after = JSON.parse(env.run(`JSON.stringify((() => { const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SCHEMAS[${J(table)}].sheet || ${J(table)}); return sh.getRange(1, 1, 2, sh.getLastColumn()).getValues(); })())`));
    const old = JSON.parse(before);
    if (after[0].length !== old[0].length + 1 || after[0][after[0].length - 1] !== 'autoSetupProbe') problems.push(`${id}: the new column is not at the end of ${table}: ${J(after[0].slice(-3))}`);
    if (J(after[0].slice(0, old[0].length)) !== J(old[0])) problems.push(`${id}: the existing headers of ${table} changed`);
    if (J(after[1].slice(0, old[1].length)) !== J(old[1])) problems.push(`${id}: a row of ${table} changed`);

    // A page opened after the update records the new code version.
    newExecution(env);
    env.run('doGet({ parameter: {} })');
    if (env.run("PropertiesService.getScriptProperties().getProperty('AUTO_SETUP_SCHEMA') === schemaFingerprint_()") !== true) problems.push(`${id}: the new code version is not recorded`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

test('AUTO_SETUP = off: opening the app sets nothing up (the message asks for the setup); "⚡ Set up the app" still does all of it', async () => {
  const problems = [];
  for (const [id, app] of KIT_APPS) {
    const { env } = await freshCopy(app);
    env.run("PropertiesService.getScriptProperties().setProperty('AUTO_SETUP', 'off')");
    env.run('showDialog()');
    if (!behind(env).length) problems.push(`${id}: set itself up although AUTO_SETUP is off`);
    let message = '';
    try { env.run('Db.all(Object.keys(SCHEMAS)[0])'); } catch (e) { message = String(e.message); }
    if (!/Run setupDatabase/.test(message)) problems.push(`${id}: no setup message when it is off: ${message.slice(0, 80)}`);

    newExecution(env);
    env.state.dialog = null; // the dialog opened above, with nothing set up: the one-click setup must open it again
    const r = JSON.parse(J(env.run('setupApp()')));
    if (behind(env).length) problems.push(`${id}: "Set up the app" left tables missing`);
    if (r.admin !== 'owner@example.com') problems.push(`${id}: "Set up the app" did not make the owner admin (${r.admin})`);
    if (r.triggerError || !(r.triggers >= 1)) problems.push(`${id}: "Set up the app" installed no scheduled jobs: ${r.triggerError}`);
    if (!env.state.dialog) problems.push(`${id}: "Set up the app" did not open the app`);
  }
  assert.deepEqual(problems, [], '\n' + problems.join('\n'));
});

test('"⚡ Set up the app" is on every kit app\'s menu, for the owner or an admin only; the template guides name menu items the apps have', async () => {
  const webApp = fs.readFileSync(path.join(REPO_ROOT, 'shared/kit/core/WebApp.gs'), 'utf8');
  const onOpen = webApp.slice(webApp.indexOf('function onOpen()'), webApp.indexOf('function setupApp()'));
  const labels = [...onOpen.matchAll(/addItem\('([^']+)', '([A-Za-z_]+)'\)/g)].map((m) => m[1]);
  assert.ok(labels.includes('⚡ Set up the app'), 'menu item');
  const catalog = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'deployment/templates/catalog.json'), 'utf8'));
  for (const [key, label] of Object.entries(catalog.kitMenu)) assert.ok(labels.includes(label), `the guides' ${key} step names "${label}", which is not on the menu`);
  assert.equal(catalog.kitMenu.setup, '⚡ Set up the app', 'the first step of every guide is the one-click setup');

  // A web-app visitor (google.script.run can call any public function) is refused.
  const [id, app] = KIT_APPS[0];
  const { env } = await freshCopy(app, { active: 'visitor@example.com' });
  assert.throws(() => env.run('setupApp()'), (e) => e.code === 'FORBIDDEN', id + ': a visitor ran setupApp');
});
