// localindex.html checks: it is built from the current sources, and opened straight from disk it behaves
// like the live web app: fresh install with the owner as first super admin, Continue with Google per
// account, Company profile, the spreadsheet menu, backups to Drive and mail, demo people, roles,
// saved changes and reset. Rebuild after changing src/: node apps/password-locker/tools/build-localindex.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';
import { ROOT, isStale } from '../tools/build-localindex.mjs';

const FILE = path.join(ROOT, 'localindex.html');
const SHOTS = path.join(os.tmpdir(), 'passlocker-ui');
const J = JSON.stringify;
const browserOpts = { skip: findBrowser() ? false : 'No Chrome or Edge found (set BROWSER=/path/to/chrome)', timeout: 240000 };

test('localindex.html is built from the current sources', () => {
  assert.equal(isStale(), '', 'localindex.html is stale: run node apps/password-locker/tools/build-localindex.mjs');
});

test('localindex.html from disk behaves like the live web app', browserOpts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1440, height: 900 });
  const L = (expr) => p.eval('(function () { var L = window.__localindex; return (' + expr + '); })()');
  const app = (expr) => p.eval('(function () { var w = window.__localindex.frame(); var d = w.document; return (' + expr + '); })()');
  const waitApp = (expr, ms) => p.waitFor('(function () { try { var w = window.__localindex.frame(); var d = w.document; return (' + expr + '); } catch (e) { return false; } })()', ms || 15000);
  const sheet = (name) => L('L.state().spreadsheet.sheets.filter(function (s) { return s.name === ' + J(name) + '; })[0].rows.length');
  const token = () => app("w.sessionStorage.getItem('pl_session')");
  const call = async (action, payload) => JSON.parse(await p.eval('window.__localindex.invoke("apiDispatch", [' + J(action) + ', ' + J(payload || {}) +
    ', window.__localindex.frame().sessionStorage.getItem("pl_session")]).then(function (r) { return JSON.stringify(r); })'));
  // Reloads start from the page; wait for the new document, not the old one
  const freshDocument = async (expr) => {
    await p.eval('window.__oldDocument = true');
    await p.eval('setTimeout(function () { ' + expr + '; }, 0)');
    await p.waitFor('!window.__oldDocument && window.__localindex && window.__localindex.ready', 20000);
  };
  const googleSignIn = async () => {
    await app("d.querySelector('[data-action=\"google-signin\"]').click()");
  };

  try {
    await p.goto(fileUrl(FILE) + '?latency=0', 400);
    await p.waitFor('window.__localindex && window.__localindex.ready', 20000);
    await freshDocument('window.__localindex.reset(true)');

    // 1. Fresh install: setup ran as the owner; the real doGet page is in an iframe
    assert.equal(await sheet('_Users'), 2, 'Header + the owner');
    assert.equal(await app("d.querySelector('.auth-brand h1').textContent"), 'Password Locker');
    assert.equal(await L('L.state().menu.items.filter(function (i) { return i.fn; }).length'), 7, 'The spreadsheet menu comes from onOpen');
    await p.screenshot(path.join(SHOTS, 'preview-1-signin.png'));

    // 2. Continue with Google as the owner (the default account)
    await googleSignIn();
    await waitApp("!d.getElementById('screen-app').hidden");
    assert.equal(await app("d.getElementById('me-role').textContent.indexOf('Super admin') === 0"), true);
    assert.equal(await app("!d.getElementById('setup-banner').hidden"), true);

    // 3. Company profile through the real UI
    await app("d.querySelector('.nav-item[data-view=\"company\"]').click()");
    await waitApp("d.getElementById('company-form')");
    await app(`(function () {
      var f = d.getElementById('company-form');
      [['organizationName', 'Acme Consulting'], ['supportPhone', '09876543210'], ['brandColor', '#b91c1c'], ['emailDomain', 'acme.example']].forEach(function (x) {
        var el = f.elements.namedItem(x[0]); el.value = x[1]; el.dispatchEvent(new w.Event('input', { bubbles: true }));
      });
      f.requestSubmit();
    })()`);
    await waitApp("d.getElementById('toasts').textContent.indexOf('Company profile saved') !== -1");

    // 4. Reload the app (a new doGet): the session survives and the branding is in the page
    await L('L.reloadApp()');
    await p.waitFor('window.__localindex.ready');
    await waitApp("!d.getElementById('screen-app').hidden && d.querySelector('.sidebar .brand-name').textContent === 'Acme Consulting'");
    assert.equal(await p.eval('document.title'), 'Password Locker · Acme Consulting · local preview');
    assert.equal((await call('branding.get')).data.supportPhone, '09876543210', 'The leading zero survives the sheet');

    // 5. Exact text in the sheet: stored as text, not as a number
    const created = await call('vault.create', { title: 'Bank', username: '000123', departmentId: 'DEPT-FIN', password: 'Bank#Pass2026' });
    assert.equal(created.success, true, created.message);
    const cell = await L("(function () { var s = L.state().spreadsheet.sheets.filter(function (x) { return x.name === '_Credentials'; })[0]; var col = s.rows[0].indexOf('username'); return s.rows[s.rows.length - 1][col]; })()");
    assert.equal(cell, '000123');

    // 6. The spreadsheet menu works (prompts and alerts answered by the test)
    await L('(L.autoConfirm = true, L.answers.push("Second.Admin@Example.com", ""), true)');
    await L('L.runMenu("menuAddSuperAdmin")');
    await L('L.runMenu("menuCheckHealth")');
    const alerts = await L('JSON.stringify(L.alerts)');
    assert.match(alerts, /Super admin ready/);
    assert.match(alerts, /Company: Acme Consulting/);

    // 7. Backups: trigger, Drive ZIP and the email, all captured
    assert.equal((await call('backup.configure', { enabled: true, hour: 2, recipients: ['it@acme.example'] })).success, true);
    const run = await call('backup.run');
    assert.equal(run.data.status, 'SUCCESS', run.data.message);
    assert.equal(await L('L.state().mail.length'), 1);
    assert.match(await L('L.state().mail[0].subject'), /^Acme Consulting Password Locker backup /);
    assert.equal(await L('L.state().drive.files.length'), 1);
    assert.equal(await L("L.state().triggers.filter(function (t) { return t.handler === 'runScheduledBackup'; }).length"), 1);
    await p.eval("document.getElementById('lp-open-mail').click()");
    await p.waitFor("document.getElementById('lp-drawer-body').textContent.indexOf('Acme Consulting Password Locker backup') !== -1");
    await p.screenshot(path.join(SHOTS, 'preview-2-mail.png'));
    await p.eval("document.getElementById('lp-drawer').hidden = true");

    // 8. Private server functions cannot be called from the page, as live
    const priv = await p.eval('window.__localindex.invoke("jsonForScript_", [{}]).then(function () { return "called"; }, function (e) { return e.message; })');
    assert.match(priv, /Script function not found/);

    // 9. Demo people; a member signs in with Google and does not see Company profile
    await L('L.addDemo()');
    assert.equal(await sheet('_Users'), 8, 'Owner, second admin and 5 demo people + header');
    await app("d.querySelector('[data-action=\"logout\"]').click()");
    await waitApp("!d.getElementById('screen-auth').hidden");
    await L('L.setAccount("member@example.com")');
    await googleSignIn();
    await waitApp("!d.getElementById('screen-app').hidden");
    assert.match(await app("d.getElementById('me-role').textContent"), /^Member/);
    assert.equal(await app("d.querySelector('.nav-item[data-view=\"company\"]').hidden"), true);
    assert.equal(await app("d.querySelector('.auth-foot span').textContent"), 'Approved Acme Consulting staff only. Every access is logged.');

    // 10. When Google shares no email, the page asks for the vault password instead
    await app("d.querySelector('[data-action=\"logout\"]').click()");
    await waitApp("!d.getElementById('screen-auth').hidden");
    await L('L.setAccount("__no_email__")');
    await googleSignIn();
    await waitApp("d.getElementById('auth-error').textContent.indexOf('Google did not share') !== -1");

    // 11. Changes are kept in the browser; Reset starts a fresh install
    await freshDocument('location.reload()');
    assert.equal(await sheet('_Users'), 8, 'Saved across a page reload');
    assert.equal(await app("d.querySelector('.auth-brand h1').textContent"), 'Acme Consulting');
    assert.deepEqual(p.errors, [], 'No script errors in the preview');
    assert.equal(await L('L.stats.failures'), 0);
    assert.equal(await L('L.stats.apiErrors'), 0);
    await freshDocument('window.__localindex.reset(true)');
    assert.equal(await sheet('_Users'), 2);
    assert.equal(await app("d.querySelector('.auth-brand h1').textContent"), 'Password Locker');
  } finally {
    await browser.close();
  }
});

// v1.3.0 password tools after the 2026-11-07 fix: no pre-filled example passwords, and
// "Create temporary passwords" shows each other person a random password once.
test('Settings: batch passwords start empty; temporary passwords are random and shown once', browserOpts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1440, height: 900 });
  const L = (expr) => p.eval('(function () { var L = window.__localindex; return (' + expr + '); })()');
  const app = (expr) => p.eval('(function () { var w = window.__localindex.frame(); var d = w.document; return (' + expr + '); })()');
  const waitApp = (expr, ms) => p.waitFor('(function () { try { var w = window.__localindex.frame(); var d = w.document; return (' + expr + '); } catch (e) { return false; } })()', ms || 15000);
  const call = async (action, payload) => JSON.parse(await p.eval('window.__localindex.invoke("apiDispatch", [' + J(action) + ', ' + J(payload || {}) +
    ', window.__localindex.frame().sessionStorage.getItem("pl_session")]).then(function (r) { return JSON.stringify(r); })'));
  const freshDocument = async (expr) => {
    await p.eval('window.__oldDocument = true');
    await p.eval('setTimeout(function () { ' + expr + '; }, 0)');
    await p.waitFor('!window.__oldDocument && window.__localindex && window.__localindex.ready', 20000);
  };

  try {
    await p.goto(fileUrl(FILE) + '?latency=0', 400);
    await p.waitFor('window.__localindex && window.__localindex.ready', 20000);
    await freshDocument('window.__localindex.reset(true)');
    await L('L.addDemo()');
    await app("d.querySelector('[data-action=\"google-signin\"]').click()");
    await waitApp("!d.getElementById('screen-app').hidden");
    const me = (await call('auth.me')).data.email;

    await app("d.querySelector('.nav-item[data-view=\"settings\"]').click()");
    await waitApp("d.querySelector('[data-action=\"admin-assign-standard-passwords\"]')");
    assert.match(await app("d.querySelector('[data-action=\"admin-assign-standard-passwords\"]').textContent"), /Create temporary passwords/);
    assert.equal(await app("d.body.textContent.indexOf('firstname@12') === -1"), true, 'The old pattern is gone from the page');
    // Policy switches: name and description stacked beside the switch (they ran together before 2026-11-07)
    assert.equal(await app("w.getComputedStyle(d.querySelector('.policy-item')).display"), 'flex');
    assert.equal(await app("w.getComputedStyle(d.querySelector('.policy-info')).flexDirection"), 'column');
    assert.match(await app("d.querySelector('.card-inset [data-action=\"rotate-audit-logs\"]').textContent"), /30\+ days/, 'The clean-up button shows the 30-day default');
    await p.screenshot(path.join(SHOTS, 'preview-4-settings.png'));

    // Batch dialog: an empty box with an example placeholder, never pre-filled passwords
    await app("d.querySelector('[data-action=\"open-batch-passwords-modal\"]').click()");
    await waitApp("d.getElementById('batch-passwords-textarea')");
    assert.equal(await app("d.getElementById('batch-passwords-textarea').value"), '');
    assert.match(await app("d.getElementById('batch-passwords-textarea').placeholder"), /8\+ characters/);
    await app("d.querySelector('.modal [data-action=\"close-modal\"]').click()");
    await waitApp("!d.getElementById('batch-passwords-textarea')");

    // Temporary passwords: confirm, then a one-time list of random passwords for everyone else
    const others = (await call('users.list')).data.filter((u) => u.status === 'ACTIVE' && u.email !== me).length;
    assert.ok(others >= 3, 'The demo people are there');
    await app("d.querySelector('[data-action=\"admin-assign-standard-passwords\"]').click()");
    await waitApp("d.querySelector('.modal [data-confirm]')");
    await app("d.querySelector('.modal [data-confirm]').click()");
    await waitApp("d.getElementById('temp-passwords-list')");
    assert.match(await app("d.querySelector('.modal-head h3').textContent"), /New temporary passwords/);
    assert.match(await app("d.querySelector('.modal .notice.warn').textContent"), /shown once/);
    const lines = (await app("d.getElementById('temp-passwords-list').value")).split('\n');
    assert.equal(lines.length, others, 'One line per other active person');
    const rows = lines.map((l) => l.split('\t'));
    assert.ok(rows.every(([email, pw]) => email && email !== me && pw.length >= 16 && !/@12$/.test(pw)), lines.join(' | '));
    assert.equal(new Set(rows.map((r) => r[1])).size, rows.length, 'No two people share a password');
    const signIn = await call('auth.login', { email: rows[0][0], password: rows[0][1] });
    assert.equal(signIn.success, true, 'A listed password works: ' + signIn.message);
    await p.screenshot(path.join(SHOTS, 'preview-3-temporary-passwords.png'));

    assert.deepEqual(p.errors, [], 'No script errors in the preview');
    assert.equal(await L('L.stats.failures'), 0);
    await freshDocument('window.__localindex.reset(true)');
  } finally {
    await browser.close();
  }
});
