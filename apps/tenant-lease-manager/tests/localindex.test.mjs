// localindex.html checks for AKcelerateHQ Rental Property & Tenant Lease Manager.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const PROJECT = path.basename(ROOT);
const FILE = path.join(ROOT, 'localindex.html');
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
  const reloadVia = async (expr, extra = 'true') => {
    await p.eval('window.__oldDocument = true');
    await p.eval('setTimeout(function () { ' + expr + '; }, 0)');
    await p.waitFor('!window.__oldDocument && ' + ready + ' && ' + extra, 15000);
  };
  const call = (fn, args) => p.eval('JSON.stringify(window.__localindex.call(' + J(fn) + ', ' + J(args) + '))').then(JSON.parse);
  // Through the app's own routes: its tables are internal (records.* does not serve them).
  const findCheck = () => call('api', ['properties.list', { search: 'Persistence Check' }]);
  try {
    await p.goto(fileUrl(FILE) + '?latency=0', 300);
    await p.waitFor(ready, 15000);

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
    const created = await call('api', ['properties.create', {
      propertyName: 'Persistence Check Luxury Villa',
      unitNumber: 'Villa 99',
      propertyType: 'Residential Apartment',
      address: 'Bandra West, Mumbai',
      ownerLandlord: 'Test Owner',
      monthlyRent: 150000,
      maintenanceCharge: 15000,
      securityDeposit: 450000,
      status: 'Vacant'
    }]);
    assert.equal(created.ok, true, J(created.error));
    await reloadVia('location.reload()');
    assert.equal((await findCheck()).data.properties.length, 1, 'saved record survives a reload');

    // Viewing as a viewer: the server enforces roles exactly as in production.
    await reloadVia('__localindex.setRole("viewer")', 'window.__localindex.role === "viewer"');
    assert.equal(JSON.parse(await p.eval('document.body.dataset.boot')).user.role, 'viewer');
    const denied = await call('api', ['properties.create', { propertyName: 'Unauthorized Property', unitNumber: 'U-1' }]);
    assert.equal(denied.ok, false);
    assert.equal(denied.error.code, 'FORBIDDEN');

    // Reset brings back fresh sample data (the role choice is kept).
    await reloadVia('__localindex.reset()');
    assert.equal((await findCheck()).data.properties.length, 0, 'reset removed the saved change');
    await reloadVia('__localindex.setRole("admin")', 'window.__localindex.role === "admin"');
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
