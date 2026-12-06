// Browser test for the AKcelerateHQ Coaching Academy Manager Standalone Single-Page Application (Index.html).
// Verifies 100% self-contained execution without <?!= include() ?> dependencies,
// testing instant SPA routing between Batches, Admissions, and Students.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';
import { ROOT, loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const HAS_BROWSER = !!findBrowser();
const opts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 240000 };

const RUNNER_STUB = `(function () {
  function makeRunner(h) { h = h || {};
    return new Proxy({}, { get: function (t, prop) {
      if (prop === 'withSuccessHandler') return function (fn) { return makeRunner(Object.assign({}, h, { success: fn })); };
      if (prop === 'withFailureHandler') return function (fn) { return makeRunner(Object.assign({}, h, { failure: fn })); };
      if (prop === 'withUserObject') return function (o) { return makeRunner(Object.assign({}, h, { userObject: o })); };
      return function () { var args = Array.prototype.slice.call(arguments);
        window.__gasCall({ fn: prop, args: args }).then(function (res) {
          if (res && res.__error) { if (h.failure) h.failure(new Error(res.__error), h.userObject); }
          else { if (h.success) h.success(res, h.userObject); }
        }, function (err) { if (h.failure) h.failure(err, h.userObject); }); };
    } });
  }
  window.google = window.google || {}; window.google.script = window.google.script || {};
  window.google.script.run = makeRunner();
  window.google.script.host = { close: function () {}, editor: { focus: function () {} } };
  window.google.script.url = { getLocation: function (fn) { fn({ hash: '', parameter: {}, parameters: {} }); } };
  window.google.script.history = { push: function () {}, replace: function () {}, setChangeHandler: function () {} };
})();`;

const escapeAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

test('AKcelerateHQ Coaching Academy Manager Index.html SPA: loads standalone, renders Batches KPI strip, switches views without reload', opts, async () => {
  const env = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  // Seed sample batch and enquiry
  const b = env.run("Db.create('Batches', { name: 'Grade 10 Physics', subject: 'Physics', fee: 15000, status: 'Active' })");
  env.run(`Db.create('Enrollments', { batchId: '${b.id}', studentEmail: 'student@example.com', studentName: 'Rohan Sharma', status: 'Active' })`);
  env.run("Db.create('Admissions', { name: 'Ananya Roy', email: 'ananya@example.com', batchInterest: 'Physics', status: 'New' })");

  const boot = {
    appName: 'AKcelerateHQ Coaching Academy Manager',
    brand: { appName: 'AKcelerateHQ Coaching Academy Manager', companyName: 'AKcelerateHQ' },
    user: { email: 'owner@example.com', role: 'admin' }
  };

  const rawHtml = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  assert.equal(/<\?!= include\(/.test(rawHtml), false, 'Index.html has ZERO include() directives (100% standalone)');

  const html = rawHtml.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'coaching-academy-manager-spa-'));
  const tempFile = path.join(tmpDir, 'Index.html');
  fs.writeFileSync(tempFile, html, 'utf8');

  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  let inFlight = 0;
  const calls = [];
  await p.expose('__gasCall', async ({ fn, args }) => {
    inFlight++;
    try {
      const action = fn === 'api' ? args[0] : fn;
      const payload = fn === 'api' ? (args[1] || {}) : (args[0] || {});
      const token = fn === 'api' && typeof args[2] === 'string' ? args[2] : '';
      const expr = fn === 'api'
        ? `api(${JSON.stringify(action)}, ${JSON.stringify(payload)}, ${JSON.stringify(token)})`
        : `${fn}(...${JSON.stringify(args)})`;
      const res = JSON.parse(JSON.stringify(env.run(expr)));
      calls.push({ action, payload, res });
      return res;
    } catch (e) {
      const res = { ok: false, error: { code: 'INTERNAL', message: String((e && e.message) || e) } };
      calls.push({ action: fn, payload: args, res });
      return res;
    } finally { inFlight--; }
  });
  await p.addScript(RUNNER_STUB);

  const settle = async (ms = 4000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (inFlight === 0) { await p.wait(120); if (inFlight === 0) break; } else { await p.wait(40); }
    }
  };

  try {
    await p.goto(fileUrl(tempFile), 250);
    await settle();

    assert.deepEqual(p.errors, [], 'no script errors on load');

    // 1. Verify Batches view rendered
    await p.waitFor(`document.getElementById('page-title').textContent === 'Batches & Attendance'`, 5000);
    await p.waitFor(`document.querySelector('#kpi-batches').textContent === '1'`, 5000);
    await p.waitFor(`[...document.querySelectorAll('td')].some(td => /Rohan Sharma/.test(td.textContent))`, 5000);

    // 2. Switch to Admissions & Enquiries view via sidebar button
    assert.equal(await p.eval(`(() => {
      const btn = document.querySelector('.nav-item[data-view="admissions"]');
      if (!btn) return false;
      btn.click();
      return true;
    })()`), true, 'click Admissions nav item');
    await settle();

    // Verify Admissions view loaded
    await p.waitFor(`document.getElementById('page-title').textContent === 'Admissions & Enquiries'`, 5000);
    await p.waitFor(`[...document.querySelectorAll('td')].some(td => /Ananya Roy/.test(td.textContent))`, 5000);

    // 3. Switch to Students view
    assert.equal(await p.eval(`(() => {
      const btn = document.querySelector('.nav-item[data-view="students"]');
      if (!btn) return false;
      btn.click();
      return true;
    })()`), true, 'click Students nav item');
    await settle();

    await p.waitFor(`document.getElementById('page-title').textContent === 'Students Roster'`, 5000);

    assert.deepEqual(p.errors, [], 'no script errors throughout SPA operation');
  } finally {
    await p.close();
    await browser.close();
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* Windows file locks */ }
  }
});
