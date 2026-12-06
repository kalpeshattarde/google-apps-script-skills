// localindex.html checks: it is built from the current production sources (src/), and when opened
// straight from disk it runs the real server code with sample data, admin access, saved changes,
// server-enforced roles and a working reset. Also: src/Index.html opened as a plain file explains
// that it is not connected instead of failing cryptically or showing made-up data.
// Rebuild after changing src/: node tools/build-localindex.mjs appointment-booking (from the repo root).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const PROJECT = path.basename(ROOT);
const FILE = path.join(ROOT, 'localindex.html');
const PROBE = { view: 'customers', text: 'Rohan Mehta' }; // a sample record this view shows after seeding
const HAS_BROWSER = !!findBrowser();
const browserOpts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 240000 };
const J = JSON.stringify;
const REBUILD = 'run `node tools/build-localindex.mjs ' + PROJECT + '` from the repo root';

test('localindex.html is built from the current production sources', () => {
  assert.ok(fs.existsSync(FILE), 'localindex.html is missing: ' + REBUILD);
  const html = fs.readFileSync(FILE, 'utf8');
  const stamp = /<meta name="localindex-source" content="([0-9a-f]+):([0-9a-f]+)">/.exec(html);
  const inputs = /<meta name="localindex-inputs" content="([^"]+)">/.exec(html);
  assert.ok(stamp && inputs, 'localindex.html has no source stamp: ' + REBUILD);
  const h = crypto.createHash('sha256').update(stamp[1] + '\n');
  inputs[1].split(',').forEach(rel => h.update('--' + rel + '--\n' + fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')));
  assert.equal(h.digest('hex'), stamp[2], 'localindex.html is out of date with src/: ' + REBUILD);
});

test('localindex.html from disk: sample data, admin, real server, saved changes, roles, reset', browserOpts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const ready = 'window.__localindex && window.__localindex.ready';
  // Reloads are triggered from the page (setRole/reset); wait for the new document, not the old one.
  const reloadVia = async (expr, extra = 'true') => {
    await p.eval('window.__oldDocument = true');
    await p.eval('setTimeout(function () { ' + expr + '; }, 0)');
    await p.waitFor('!window.__oldDocument && ' + ready + ' && ' + extra, 15000);
  };
  const call = (fn, args) => p.eval('JSON.stringify(window.__localindex.call(' + J(fn) + ', ' + J(args) + '))').then(JSON.parse);
  const findCheck = () => call('api', ['records.list', { table: 'Customers', query: { search: 'Persistence Check', pageSize: 5 } }]);
  try {
    await p.goto(fileUrl(FILE) + '?latency=0', 300);
    await p.waitFor(ready, 15000);

    // Prefilled, signed in as admin, every startup call answered by the real server code.
    await p.eval('document.querySelector(\'.nav-item[data-view="' + PROBE.view + '"]\').click()');
    await p.waitFor('document.body.innerText.includes(' + J(PROBE.text) + ')', 10000);
    const s = JSON.parse(await p.eval(`JSON.stringify({ role: __localindex.role, stats: __localindex.stats,
      user: JSON.parse(document.body.dataset.boot || '{}').user,
      banner: !!document.getElementById('gas-not-connected'), panel: !!document.querySelector('localindex-panel') })`));
    assert.equal(s.role, 'admin');
    assert.deepEqual(s.user, { email: 'admin@example.com', role: 'admin' }, 'boot data comes from the real doGet');
    assert.ok(s.stats.calls > 0, 'the page called the server');
    assert.equal(s.stats.failures, 0, 'no failed server calls');
    assert.equal(s.stats.apiErrors, 0, 'no server-side errors');
    assert.equal(s.banner, false, 'no "not connected" banner');
    assert.equal(s.panel, true, 'preview panel shown');
    assert.deepEqual(p.errors, [], 'no script errors');

    // Changes are saved in the browser and survive a reload, like production data.
    const created = await call('api', ['records.create', { table: 'Customers', record: { name: 'Persistence Check Co' } }]);
    assert.equal(created.ok, true, J(created.error));
    await reloadVia('location.reload()');
    assert.equal((await findCheck()).data.rows.length, 1, 'saved record survives a reload');

    // Viewing as a viewer: the server enforces roles exactly as in production.
    await reloadVia('__localindex.setRole("viewer")', 'window.__localindex.role === "viewer"');
    assert.equal(JSON.parse(await p.eval('document.body.dataset.boot')).user.role, 'viewer');
    const denied = await call('api', ['demo.seed', {}]);
    assert.equal(denied.ok, false);
    assert.equal(denied.error.code, 'FORBIDDEN');

    // Reset brings back fresh sample data (the role choice is kept).
    await reloadVia('__localindex.reset()');
    assert.equal((await findCheck()).data.rows.length, 0, 'reset removed the saved change');
    await reloadVia('__localindex.setRole("admin")', 'window.__localindex.role === "admin"');
    await p.waitFor('document.body.innerText.includes(' + J(PROBE.text) + ') || !!document.querySelector(\'.nav-item[data-view="' + PROBE.view + '"]\')', 10000);
    assert.deepEqual(p.errors, [], 'no script errors throughout');
  } finally {
    await p.close();
    await browser.close();
  }
});

test('src/Index.html opened as a plain file says it is not connected (no made-up data)', browserOpts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1280, height: 800 });
  try {
    await p.goto(fileUrl(path.join(ROOT, 'src', 'Index.html')), 300);
    await p.waitFor('!!document.getElementById("gas-not-connected")', 8000);
    const text = await p.eval('document.getElementById("gas-not-connected").textContent');
    assert.match(text, /Not connected to Google Apps Script/);
    assert.match(text, /localindex\.html/);
  } finally {
    await p.close();
    await browser.close();
  }
});

// Regression (audit F6, 2026-11-07): a visitor whose browser is behind the business's time zone must not ask the
// server for a date it calls the past. At 20:00 UTC India (the script's zone) is already on the next day; GitHub's
// runners are on UTC, so this failed CI every evening. The browser's clock and zone are simulated in the page, and
// the preview runs the real server code in the same page, so both sides see the same instant.
const UTC_EVENING = `(() => {
  const Real = Date;
  const offset = Real.parse('2026-11-05T20:00:00Z') - Real.now();
  class UtcDate extends Real {
    constructor(...a) {
      if (a.length === 0) super(Real.now() + offset);
      else if (a.length === 1) super(typeof a[0] === 'string' && /T\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(a[0]) ? a[0] + 'Z' : a[0]);
      else super(Real.UTC(...a));
    }
    static now() { return Real.now() + offset; }
    getFullYear() { return this.getUTCFullYear(); } getMonth() { return this.getUTCMonth(); } getDate() { return this.getUTCDate(); }
    getDay() { return this.getUTCDay(); } getHours() { return this.getUTCHours(); } getMinutes() { return this.getUTCMinutes(); }
    getSeconds() { return this.getUTCSeconds(); } getMilliseconds() { return this.getUTCMilliseconds(); } getTimezoneOffset() { return 0; }
    setFullYear(...a) { return this.setUTCFullYear(...a); } setMonth(...a) { return this.setUTCMonth(...a); } setDate(...a) { return this.setUTCDate(...a); }
    setHours(...a) { return this.setUTCHours(...a); } setMinutes(...a) { return this.setUTCMinutes(...a); } setSeconds(...a) { return this.setUTCSeconds(...a); }
  }
  UtcDate.UTC = Real.UTC; UtcDate.parse = Real.parse;
  window.Date = UtcDate;
})();`;

test('a visitor on UTC at 20:00 (India already on the next day) books in the business time zone, with no server errors', browserOpts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.addScript(UTC_EVENING);
    await p.goto(fileUrl(FILE) + '?latency=0', 300);
    await p.waitFor('window.__localindex && window.__localindex.ready', 15000);
    await p.waitFor('window.__localindex.stats.calls >= 4', 10000);
    const s = JSON.parse(await p.eval('JSON.stringify({ stats: __localindex.stats, tz: JSON.parse(document.body.getAttribute("data-boot")).timeZone })'));
    assert.equal(s.tz, 'Asia/Kolkata', 'the page is told the business time zone');
    assert.equal(s.stats.apiErrors, 0, 'no server-side errors when the visitor is a day behind the business');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await p.close();
    await browser.close();
  }
});
