// tools/page-check.mjs and tools/lib/page-check.mjs: every page of a generated app opened in headless Chrome
// through the local deployment emulator. A clean app passes; planted bugs are reported as what they are.
// Needs Chrome or Edge (skipped otherwise, like the other browser tests).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { findBrowser } from './lib/cdp.mjs';
import { ROOT } from './lib/load-gs.mjs';
import { planApp, writeApp } from '../tools/lib/create-app.mjs';
import { checkProject, formatReport, problemsOf, serverError } from '../tools/lib/page-check.mjs';

const HAS_BROWSER = !!findBrowser();
const opts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 300000 };
let tmp;
before(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'page-check-')); });
after(() => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows may still hold Chrome's files */ } });

function app(name) {
  const dir = path.join(tmp, name);
  writeApp(planApp({ blueprint: 'starter', name: 'Check ' + name }), dir, { date: '2026-10-26' });
  return dir;
}
function inject(dir, file, html) {
  const p = path.join(dir, 'src', file);
  const s = fs.readFileSync(p, 'utf8');
  assert.equal(s.split('</body>').length, 2, file + ' has one </body>');
  fs.writeFileSync(p, s.replace('</body>', () => html + '\n</body>'));
}

test('page-check rules: errors vs set-up warnings, render failures, the server\'s log for INTERNAL, a11y warnings', () => {
  const dom = (extra) => Object.assign({ booted: true, bodyText: '', overflow: 0, width: 390, errorStates: [], signIn: false, badText: [], unlabeled: [], nameless: [], noAlt: [], duplicateIds: [] }, extra);
  const show = (problems) => problems.map(x => x.level + ' ' + x.kind + ': ' + x.message);
  assert.deepEqual(show(problemsOf({ dom: dom(), width: 390 })), [], 'nothing seen, nothing reported');
  assert.deepEqual(show(problemsOf({ dom: dom({ signIn: true }), width: 390, signInExpected: true })), [], 'an anonymous visitor is expected to see the sign-in screen');
  // A missing Script Property is set-up (warning, once), and its error box is not reported again.
  const missing = 'Missing Script Property "UPLOAD_FOLDER_ID". Add it in Project Settings → Script properties.';
  assert.deepEqual(show(problemsOf({ failed: [{ fn: 'api', action: 'files.list', code: 'CONFIG', message: missing }, { fn: 'api', action: 'files.count', code: 'CONFIG', message: missing }],
    dom: dom({ errorStates: ['Could not load data' + missing] }), width: 390 })),
  ['warning setup: the page needs the Script Property UPLOAD_FOLDER_ID — set it in the app; here: --prop UPLOAD_FOLDER_ID=<value>']);
  // Other CONFIG errors, refusals and transport failures are errors; INTERNAL gets what the server logged.
  const out = show(problemsOf({
    scriptErrors: ['Exception: TypeError: x is null', 'Exception: TypeError: x is null'],
    failed: [{ fn: 'api', action: 'a.b', code: 'FORBIDDEN', message: 'No.' }, { fn: 'secret_', message: 'Script function not found: secret_' },
      { fn: 'api', action: 'c.d', code: 'INTERNAL', message: 'Something went wrong on the server. Reference: ab12cd34' }],
    dom: dom({ booted: false, bodyText: 'TypeError: boom', overflow: 22, width: 412, signIn: true, badText: ['NaN'], unlabeled: ['input#q'], nameless: ['button.icon'], noAlt: ['img x.png'], duplicateIds: ['row'] }),
    width: 390, serverError: (m) => (/ab12cd34/.test(m) ? ' — server log: boom' : '')
  }));
  assert.deepEqual(out, [
    'error render: the page did not render (doGet failed or returned something else): TypeError: boom',
    'error script: Exception: TypeError: x is null',
    'error call: api a.b → FORBIDDEN: No.',
    'error call: secret_ → Script function not found: secret_',
    'error call: api c.d → INTERNAL: Something went wrong on the server. Reference: ab12cd34 — server log: boom',
    'error sign-in: the page asks this person to sign in (password sign-in): page-check opens pages with Google identities',
    'error layout: the page is 412 px wide at 390 px: horizontal scroll',
    'error text: "NaN" is shown on the page',
    'warning a11y: 1 input(s) without a label: input#q',
    'warning a11y: 1 button(s)/link(s) without a name: button.icon',
    'warning a11y: 1 image(s) without alt: img x.png',
    'warning html: duplicate id(s): row']);
  // serverError reads _Logs (here a stand-in sheet): the newest row with the reference, its "error" field.
  const rows = [[new Date(), 'ERROR', 'api', 'x failed', '', '{"requestId":"ab12cd34","error":"No item with the given ID could be found."}']];
  const project = { state: { spreadsheet: { getSheetByName: () => ({ getLastRow: () => 2, getLastColumn: () => 6, getRange: () => ({ getValues: () => rows }) }) } } };
  assert.equal(serverError(project, 'Reference: ab12cd34'), ' — server log: No item with the given ID could be found.');
  assert.equal(serverError(project, 'Reference: ffffffff'), '');
  assert.equal(serverError(project, 'no reference'), '');
  // What the page reported itself (UI.errors → client.error): an error event that was no exception is an error,
  // a layout loop a warning; failed calls and exceptions that are already listed are not repeated.
  assert.deepEqual(show(problemsOf({ scriptErrors: ['Exception: TypeError: x is null\n    at f (page:3)'], dom: dom(), width: 390, reported: [
    { kind: 'error', message: 'Uncaught TypeError: x is null' }, { kind: 'call', message: 'google.script.run failed', action: 'a.b' },
    { kind: 'error', message: 'Planted event error', source: 'https://script.example.com/exec', line: 3 },
    { kind: 'resize', message: 'ResizeObserver loop completed with undelivered notifications.' }] })), [
    'error script: Exception: TypeError: x is null\n    at f (page:3)',
    'error script: the page reported: Planted event error (exec:3)',
    'warning resize: a ResizeObserver loop: the layout changed while it was being measured and settled a frame later, so the page may jump — do the resize work in requestAnimationFrame (MDN)']);
});

test('page-check: a generated app is clean as owner and viewer, at 1366 px light and 390 px dark', opts, async () => {
  const r = await checkProject(app('clean'), { roles: ['owner', 'viewer'] });
  assert.equal(r.errors + r.warnings, 0, formatReport(r));
  const pagesOf = (role) => [...new Set(r.loads.filter(l => l.role === role).map(l => l.page))];
  assert.ok(pagesOf('owner').length >= 4, 'every page in the owner\'s navigation');
  assert.ok(pagesOf('viewer').length >= 1 && pagesOf('viewer').every(p => pagesOf('owner').includes(p)), 'a viewer gets the pages a viewer sees');
  assert.ok(pagesOf('viewer').length < pagesOf('owner').length, 'admin pages are not opened as a viewer');
  assert.deepEqual([...new Set(r.loads.map(l => l.width + ' ' + l.theme))].sort(), ['1366 light', '390 dark']);
  assert.match(formatReport(r), /page loads: \d+ clean; 0 error\(s\), 0 warning\(s\)\.$/);
});

test('page-check: reports script errors, failed and private calls, error boxes, horizontal scroll, broken text and unlabeled inputs', opts, async () => {
  const dir = app('broken');
  inject(dir, 'PageSettings.html', `<script>
document.addEventListener('DOMContentLoaded', function () { var missing = null; missing.textContent = 'x'; });
gasRun('no.such.action').catch(function () {});
google.script.run.withFailureHandler(function () {}).secret_();
setTimeout(function () { gasRun('late.action').catch(function () {}); }, 400); // the check must wait for calls to finish
window.dispatchEvent(new ErrorEvent('error', { message: 'Planted event error' })); // no exception: only the page's own report shows it
(function () { // a layout that changes while it is measured (three frames, then it settles)
  var box = document.createElement('div'); document.body.appendChild(box); var n = 0;
  new ResizeObserver(function () { if (n++ < 3) box.style.height = (10 + n) + 'px'; }).observe(box);
})();
</script>
<div style="width:1600px">A very wide table</div>
<p>Total: undefined</p>
<div class="alert alert-danger">Could not load the settings.</div>
<input id="q" type="text">`);
  // A template that fails on the server: Google answers with its own error page (HTTP 200), which has
  // no script errors or layout problems — it must still count.
  inject(dir, 'PageUsers.html', '<p><?= notDefinedAnywhere.length ?></p>');
  const r = await checkProject(dir, { roles: ['owner'], pages: ['Settings', 'Users'], sizes: [{ width: 390, height: 844, theme: 'dark' }] });
  assert.equal(r.loads.length, 2);
  const users = r.loads.find(l => l.page === 'Users').problems.map(x => x.kind + ': ' + x.message).join('\n');
  assert.match(users, /^render: the page did not render \(doGet failed or returned something else\): .*notDefinedAnywhere/m);
  r.loads = r.loads.filter(l => l.page === 'Settings');
  const lines = (level) => r.loads[0].problems.filter(x => x.level === level).map(x => x.kind + ': ' + x.message).join('\n');
  const errors = lines('error');
  assert.match(errors, /^script: Exception: TypeError: Cannot set properties of null/m);
  assert.match(errors, /^call: api no\.such\.action → NOT_FOUND: Unknown action\.$/m);
  assert.match(errors, /^call: api late\.action → NOT_FOUND: Unknown action\.$/m, 'a call that starts after load is waited for');
  assert.match(errors, /^call: secret_ → Script function not found: secret_/m, 'the emulator applies Apps Script\'s rule: "_" functions are private');
  assert.match(errors, /^error state: Could not load the settings\.$/m);
  assert.match(errors, /^layout: the page is \d+ px wide at 390 px: horizontal scroll$/m);
  assert.match(errors, /^text: "undefined" is shown on the page$/m);
  assert.match(errors, /^script: the page reported: Planted event error/m, 'an error event the browser raised without an exception');
  assert.doesNotMatch(errors, /the page reported: TypeError/, 'an exception already listed is not repeated from the page\'s report');
  assert.match(lines('warning'), /^a11y: 1 input\(s\) without a label: input#q$/m);
  assert.match(lines('warning'), /^resize: a ResizeObserver loop/m);
  assert.match(formatReport(r), /✖ Settings — owner, 390 px dark/);

  // The command: exit 1 with problems (one browser run), 2 when it can't run.
  const cli = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'tools/page-check.mjs'), ...a], { encoding: 'utf8' });
  const bad = cli('--project', dir, '--pages', 'Settings', '--as', 'owner', '--sizes', '390x844:dark', '--setup', 'none', '--prop', 'SOME_ID=abc', '--json', path.join(tmp, 'report.json'));
  assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  assert.match(bad.stdout, /✖ Settings — owner, 390 px dark/);
  assert.ok(!bad.stdout.includes('abc'), 'property values are not printed');
  assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'report.json'), 'utf8')).loads[0].page, 'Settings');
  assert.equal(cli('--project', tmp).status, 2, 'not a project');
  assert.match(cli('--project', dir, '--as', 'boss').stderr, /--as: owner, admin, editor, viewer, customer, none or anonymous/);
  assert.match(cli('--project', dir, '--prop', 'bad name').stderr, /--prop NAME=value/);
});
