// localindex.html checks: it is built from the current production sources (src/), and when opened
// straight from disk it runs the real server code with sample data, admin access, saved changes,
// server-enforced roles and a working reset. Also: src/Index.html opened as a plain file explains
// that it is not connected instead of failing cryptically or showing made-up data.
// Rebuild after changing src/: node tools/build-localindex.mjs sales-crm (from the repo root).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const PROJECT = path.basename(ROOT);
const FILE = path.join(ROOT, 'localindex.html');
const PROBE = { view: 'pipeline', text: 'Enterprise ERP Cloud Migration' }; // a sample record this view shows after seeding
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

// Regression (security review 2026-11-07). Before: the page sent follow-up dates as Date objects,
// which google.script.run rejects, so "Create" and "Save changes" failed whenever a date was set
// (the preview now refuses such calls like Google does); and the drawer took the day from the UTC
// timestamp, so a date the server saved (midnight in India = 18:30 UTC the day before) showed one
// day early and saving moved it back a day.
test('localindex: follow-up dates keep their day through create, drawer and save', browserOpts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const call = (fn, args) => p.eval('JSON.stringify(window.__localindex.call(' + J(fn) + ', ' + J(args) + '))').then(JSON.parse);
  const stats = () => p.eval('JSON.stringify(__localindex.stats)').then(JSON.parse);
  const businessDay = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(iso));
  const dealDay = async title => {
    const res = await call('api', ['records.list', { table: 'Deals', query: { search: title, pageSize: 5 } }]);
    assert.equal(res.data.rows.length, 1, title + ' exists once');
    return businessDay(res.data.rows[0].nextFollowUp);
  };
  try {
    await p.goto(fileUrl(FILE) + '?latency=0', 300);
    await p.waitFor('window.__localindex && window.__localindex.ready', 15000);

    // A date the server saved from text, as inquiry capture, demo data or a typed sheet cell do.
    const made = await call('api', ['records.create', { table: 'Deals', record: { title: 'Day Check Deal', stage: 'New', nextFollowUp: '2026-12-15' } }]);
    assert.equal(made.ok, true, J(made.error));
    await p.eval('document.querySelector(\'.nav-item[data-view="contacts"]\').click()');
    await p.eval('document.querySelector(\'.nav-item[data-view="pipeline"]\').click()');
    await p.waitFor('document.body.innerText.includes("Day Check Deal")', 10000);
    const failuresBefore = (await stats()).failures;

    // The drawer shows the saved day, and saving keeps it.
    await p.eval('Array.from(document.querySelectorAll("tr")).find(function (tr) { return tr.textContent.includes("Day Check Deal"); }).click()');
    await p.waitFor('!!document.querySelector(".drawer-panel input[type=date]")', 5000);
    assert.equal(await p.eval('document.querySelector(".drawer-panel input[type=date]").value'), '2026-12-15', 'the drawer shows the saved day');
    await p.eval('Array.from(document.querySelectorAll(".drawer-panel button")).find(function (b) { return b.textContent === "Save changes"; }).click()');
    await p.waitFor('!document.querySelector(".drawer-panel")', 5000);
    assert.equal(await dealDay('Day Check Deal'), '2026-12-15', 'saving the drawer did not move the date');

    // "+ New lead" with a follow-up date.
    await p.eval('Array.from(document.querySelectorAll("button")).find(function (b) { return b.textContent === "+ New lead"; }).click()');
    await p.waitFor('!!document.querySelector(".modal-box input[type=date]")', 5000);
    await p.eval(`(function () {
      var box = document.querySelector('.modal-box');
      box.querySelector('input[placeholder="e.g. Website Redesign"]').value = 'Modal Date Lead';
      box.querySelector('input[type=date]').value = '2026-12-20';
      Array.from(box.querySelectorAll('button')).find(function (b) { return b.textContent === 'Create'; }).click();
    })()`);
    await p.waitFor('!document.querySelector(".modal-box")', 5000);
    assert.equal(await dealDay('Modal Date Lead'), '2026-12-20', 'the new lead keeps the typed day');

    const s = await stats();
    assert.equal(s.failures, failuresBefore, 'no call was rejected (a Date object in a call fails in production)');
    assert.equal(s.apiErrors, 0, 'no server-side errors');
    assert.deepEqual(p.errors, [], 'no script errors');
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
