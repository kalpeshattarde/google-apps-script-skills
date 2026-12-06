// Browser test for the AKcelerateHQ Appointment Booking Standalone Single-Page Application (Index.html).
// Verifies 100% self-contained execution without <?!= include() ?> dependencies,
// testing instant SPA routing between Calendar, Appointments, and Customers.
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

function futureDateStr(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

test('AKcelerateHQ Appointment Booking Index.html SPA: loads standalone, books session, navigates views without reload', opts, async () => {
  const env = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');

  // Seed sample customer
  env.run(`api('records.create', {
    table: 'Customers',
    record: { name: 'Aditi Verma', email: 'aditi@example.com', phone: '5556543210', city: 'Pune', status: 'Active' }
  })`);

  const boot = {
    appName: 'AKcelerateHQ Appointment Booking',
    brand: { appName: 'AKcelerateHQ Appointment Booking', companyName: 'AKcelerateHQ' },
    user: { email: 'owner@example.com', role: 'admin' }
  };

  const rawHtml = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  assert.equal(/<\?!= include\(/.test(rawHtml), false, 'Index.html has ZERO include() directives (100% standalone)');

  const html = rawHtml.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'appointment-booking-spa-'));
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
  const fill = (sel, v) => p.eval(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); if (!i) return false; i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);

  try {
    await p.goto(fileUrl(tempFile), 250);
    await settle();

    assert.deepEqual(p.errors, [], 'no script errors on load');

    // 1. Verify calendar month grid
    await p.waitFor(`document.querySelectorAll('#month .day').length === 42`, 5000);

    // 2. Select target date (3 days ahead)
    const targetDate = futureDateStr(3);
    const dayClicked = await p.eval(`(() => {
      const btn = document.querySelector('#month .day[data-date="${targetDate}"]');
      if (btn) { btn.click(); return true; }
      return false;
    })()`);
    assert.equal(dayClicked, true, 'selected future day in month grid');
    await settle();

    // 3. Wait for slot selector and pick first slot
    await p.waitFor(`document.querySelectorAll('#slots .slot:not(:disabled)').length > 0`, 5000);
    assert.equal(await p.eval(`(() => {
      const s = document.querySelector('#slots .slot:not(:disabled)');
      if (!s) return false;
      s.click();
      return true;
    })()`), true, 'clicked available slot');

    // 4. Fill in booking form
    await p.waitFor(`!document.getElementById('book-form').hidden`, 3000);
    await fill('#b-name', 'Rohan Sharma');
    await fill('#b-email', 'rohan@example.com');
    await fill('#b-notes', 'Needs initial consultation');

    // Submit booking
    assert.equal(await p.eval(`(() => {
      const b = document.getElementById('book');
      if (!b) return false;
      b.click();
      return true;
    })()`), true, 'submitted booking form');
    await settle();

    const bookCall = calls.find(c => c.action === 'appointments.book');
    assert.ok(bookCall, 'appointments.book was executed');
    assert.equal(bookCall.res.ok, true, 'booking returned success');

    // 5. Verify agenda displays the appointment
    await p.waitFor(`[...document.querySelectorAll('#agenda li')].some(li => /Rohan Sharma/.test(li.textContent))`, 5000);

    // 6. Test Client-side SPA navigation to #appointments
    assert.equal(await p.eval(`(() => {
      const btn = document.querySelector('.nav-item[data-view="appointments"]');
      if (!btn) return false;
      btn.click();
      return true;
    })()`), true, 'clicked appointments nav item');
    await settle();

    await p.waitFor(`[...document.querySelectorAll('#appt-tbody tr')].some(tr => /Rohan Sharma/.test(tr.textContent))`, 5000);

    // 7. Test Client-side SPA navigation to #customers
    assert.equal(await p.eval(`(() => {
      const btn = document.querySelector('.nav-item[data-view="customers"]');
      if (!btn) return false;
      btn.click();
      return true;
    })()`), true, 'clicked customers nav item');
    await settle();

    await p.waitFor(`[...document.querySelectorAll('#cust-tbody tr')].some(tr => /Aditi Verma/.test(tr.textContent))`, 5000);

  } finally {
    await browser.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

