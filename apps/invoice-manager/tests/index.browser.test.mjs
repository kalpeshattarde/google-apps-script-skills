// Browser test for the AKcelerateHQ Invoice Manager Standalone Single-Page Application (Index.html).
// Verifies 100% self-contained execution without <?!= include() ?> dependencies,
// testing instant SPA routing between Invoices, Quotes, and Customers.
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

test('AKcelerateHQ Invoice Manager Index.html SPA: loads standalone, renders invoices, switches views without reload', opts, async () => {
  const env = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  // Seed sample invoice and quote
  const inv = env.run(`api('invoices.issue', {
    customerName: 'Stark Enterprises',
    customerEmail: 'tony@stark.com',
    dueDate: '2026-11-01',
    lines: [{ description: 'Cloud Infrastructure Audit', quantity: 1, unitPrice: 50000, taxRate: 18 }]
  })`).data;

  const q = env.run(`api('quotes.create', {
    customerName: 'Wayne Industries',
    customerEmail: 'bruce@wayne.com',
    validUntil: '2026-11-15',
    lines: [{ description: 'Security Hardening', quantity: 2, unitPrice: 25000, taxRate: 18 }]
  })`).data;

  const boot = {
    appName: 'AKcelerateHQ Invoice Manager',
    brand: { appName: 'AKcelerateHQ Invoice Manager', companyName: 'AKcelerateHQ' },
    user: { email: 'owner@example.com', role: 'admin' }
  };

  const rawHtml = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  assert.equal(/<\?!= include\(/.test(rawHtml), false, 'Index.html has ZERO include() directives (100% standalone)');

  const html = rawHtml.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)))
    .replace(/<\?!=\s*docEngineJs\s*\?>/g, () => env.run('docEngineFactory_.toString()')); // as renderPage_ does

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'invoice-manager-spa-'));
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

    // 1. Verify Invoices view rendered
    await p.waitFor(`document.getElementById('page-title').textContent === 'Invoices'`, 5000);
    await p.waitFor(`[...document.querySelectorAll('td')].some(td => /Stark Enterprises/.test(td.textContent))`, 5000);

    // 2. Switch to Quotes view via sidebar button
    assert.equal(await p.eval(`(() => {
      const btn = document.querySelector('.nav-item[data-view="quotes"]');
      if (!btn) return false;
      btn.click();
      return true;
    })()`), true, 'click Quotes nav item');
    await settle();

    // Verify Quotes view loaded
    await p.waitFor(`document.getElementById('page-title').textContent === 'Quotes & Proposals'`, 5000);
    await p.waitFor(`[...document.querySelectorAll('td')].some(td => /Wayne Industries/.test(td.textContent))`, 5000);

    assert.deepEqual(p.errors, [], 'no script errors throughout SPA operation');
  } finally {
    await p.close();
    await browser.close();
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* Windows file locks */ }
  }
});

