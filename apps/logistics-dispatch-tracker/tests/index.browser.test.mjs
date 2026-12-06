// Browser test for the AKcelerateHQ Packers & Movers Dispatch Tracker page (src/Index.html) in headless Chrome/Edge,
// wired to the real src/Code.gs on in-memory Google fakes. Walks a consignment from booking to cash handed over,
// with the page's own buttons. Browser verification on fakes: not a live Google deployment.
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
const J = JSON.stringify;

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
  window.print = function () { window.__printed = (window.__printed || 0) + 1; };
})();`;

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The page as Apps Script serves it, for one user, in a temp file. */
function pageFor(env, user) {
  const boot = JSON.parse(J(env.run(`pageBoot_({ page: 'Index' }, { email: ${J(user.email)}, role: ${J(user.role)} }, getBranding_())`)));
  const raw = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  assert.equal(/<\?!= include\(/.test(raw), false, 'Index.html is self-contained');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dispatch-spa-'));
  const file = path.join(tmp, 'Index.html');
  fs.writeFileSync(file, raw.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(J(boot))), 'utf8');
  return file;
}

test('Dispatch SPA: fleet → book → assign → load → transit → deliver with driver cash → hand over; every view, roles, phone, dark, escaping', opts, async () => {
  let user = { email: 'owner@example.com', role: 'admin' };
  const env = loadGs(FILES, { activeUser: () => user.email });
  env.run('setupDatabase()');

  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  let inFlight = 0;
  const calls = [];
  await p.expose('__gasCall', async ({ fn, args }) => {
    inFlight++;
    try {
      const res = JSON.parse(J(env.run(`api(${J(args[0])}, ${J(args[1] || {})})`)));
      calls.push({ action: args[0], payload: args[1], res });
      return res;
    } catch (e) {
      return { ok: false, error: { code: 'INTERNAL', message: String((e && e.message) || e) } };
    } finally { inFlight--; }
  });
  await p.addScript(RUNNER_STUB);
  const settle = async (ms = 4000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (inFlight === 0) { await p.wait(120); if (inFlight === 0) break; } else { await p.wait(40); }
    }
  };
  const fill = (sel, v) => p.eval(`(() => { const i = document.querySelector(${J(sel)}); if (!i) return false; i.value = ${J(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  const click = (sel) => p.eval(`(() => { const b = document.querySelector(${J(sel)}); if (!b) return false; b.click(); return true; })()`);
  const clickText = (text, scope = 'body') => p.eval(`(() => { const b = [...document.querySelectorAll(${J(scope)} + ' button, ' + ${J(scope)} + ' a.btn')].find(x => x.textContent.trim() === ${J(text)}); if (!b) return false; b.click(); return true; })()`);
  const text = (sel) => p.eval(`(document.querySelector(${J(sel)}) || {}).textContent || ''`);
  const lastCall = (action) => [...calls].reverse().find(c => c.action === action);
  const one = () => env.run("JSON.parse(JSON.stringify(Db.all('Consignments')[0]))");
  const nav = async (view) => { assert.equal(await click(`.nav-item[data-view="${view}"]`), true, view); await settle(); };

  try {
    await p.goto(fileUrl(pageFor(env, user)), 250);
    await settle();
    assert.deepEqual(p.errors, [], 'no script errors on load');
    assert.match(await text('#board-body'), /No consignments yet/);
    assert.match(await text('#office-notice'), /Add your office name/);
    assert.equal(await p.eval("document.querySelectorAll('#kpis .kpi').length"), 6, 'six KPI tiles');
    assert.match(await text('#lanes'), /No trucks are out right now/, 'the road board says so when nothing is out');

    // 1. Fleet: a vehicle and a driver through the forms.
    await nav('fleet');
    assert.equal(await click('#add-vehicle-btn'), true);
    await p.waitFor("document.getElementById('step-modal').classList.contains('open')", 4000);
    assert.equal(await clickText('Save vehicle', '#step-actions'), true);
    await settle();
    assert.equal(await text('#err-s-number'), 'Required.', 'field errors shown in the form');
    await fill('#s-number', 'mh 00 sm 0101');
    await fill('#s-type', '17 ft truck');
    await fill('#s-insuranceExpiry', env.run('DispatchModule.addDays_(DispatchModule.today_(), 200)'));
    assert.equal(await clickText('Save vehicle', '#step-actions'), true);
    await settle();
    assert.equal(lastCall('fleet.saveVehicle').res.ok, true, J(lastCall('fleet.saveVehicle').res.error));
    assert.match(await text('#vehicles-body'), /MH 00 SM 0101/);
    assert.equal(await click('#add-driver-btn'), true);
    await fill('#s-name', 'Suresh Patil');
    await fill('#s-phone', '55500 00301');
    await fill('#s-licenceNumber', 'SAMPLE-DL-1');
    assert.equal(await clickText('Save driver', '#step-actions'), true);
    await settle();
    assert.match(await text('#drivers-body'), /Suresh Patil\+91 55500 00301/);

    // 2. Book a consignment: the total is shown as you type; the server gives the LR number; WhatsApp confirmation follows.
    assert.equal(await click('#book-btn'), true);
    await p.waitFor("document.getElementById('book-modal').classList.contains('open')", 4000);
    await fill('#b-consignorName', 'Priya Sharma');
    await fill('#b-consignorPhone', '55500 00101');
    await fill('#b-pickupCity', 'Mumbai');
    await fill('#b-consigneeName', 'Anita Verma');
    await fill('#b-consigneePhone', '+91 55500 00113');
    await fill('#b-deliveryCity', 'Pune');
    await fill('#b-goods', '2 BHK household, 30 cartons');
    await fill('#b-packages', '30');
    await fill('#b-freight', '18000');
    await fill('#b-charges', '2000');
    assert.match(await text('#b-total'), /20,000/);
    await fill('#b-advance', '5000');
    assert.equal(await click('#save-book-btn'), true);
    await settle();
    const booked = lastCall('dispatch.book');
    assert.equal(booked.res.ok, true, J(booked.res.error));
    assert.equal(booked.res.data.number, 'LR-00001');
    assert.equal(booked.payload.requestKey.length > 10, true, 'the form sends a request key');
    await p.waitFor("/^https:\\/\\/wa\\.me\\/915550000101\\?text=/.test(document.getElementById('wa-link').href)", 4000);
    assert.match(await text('#wa-text'), /LR number: LR-00001/);
    await clickText('Close', '#step-actions');

    // 3. Assign from the board, 4. loaded, 5. transit update (empty location refused first).
    await nav('board');
    await p.waitFor("[...document.querySelectorAll('#board-body button')].some(b => b.textContent === 'Assign')", 5000);
    assert.equal(await clickText('Assign', '#board-body'), true);
    await settle();
    await p.waitFor("!!document.getElementById('s-vehicleId')", 4000);
    assert.equal(await clickText('Assign', '#step-actions'), true);
    await settle();
    assert.equal(one().status, 'Assigned');
    assert.equal(one().vehicleNumber, 'MH00SM0101');
    // The board reloads after the assignment; under a full-suite load that can land after settle() gives up (seen
    // 2026-11-17 and 2026-11-19, 0 lanes; it passed alone). Wait for the lane, then check it.
    await p.waitFor("document.querySelectorAll('#lanes .lane').length > 0", 10000).catch(() => {});
    assert.equal(await p.eval("document.querySelectorAll('#lanes .lane').length"), 1, 'the assigned truck has a lane on the road board');
    assert.deepEqual(await p.eval("[...document.querySelectorAll('#lanes .sign')].map(s => s.textContent)"), ['Mumbai', 'Pune'], 'from the pickup city to the delivery city');
    assert.match(await text('#lanes .seen'), /Waiting to load/);
    assert.equal(await clickText('Loaded', '#board-body'), true);
    await settle();
    assert.equal(await clickText('Mark loaded', '#step-actions'), true);
    await settle();
    assert.equal(one().status, 'Loaded');
    // The same race as after Assign: the board can reload after settle() gives up (seen 2026-11-20, alone and in the
    // full suite: the lane still read "Waiting to load"; with this wait it reads "Loaded · under an hour ago").
    await p.waitFor("!/Waiting to load/.test((document.querySelector('#lanes .seen') || {}).textContent || '')", 10000).catch(() => {});
    assert.match(await text('#lanes .seen'), /under an hour ago/);
    assert.equal(await p.eval("document.querySelectorAll('#lanes .lane.quiet').length"), 0);
    // A truck that has not reported for seven hours is quiet: its lane says so and offers to call the driver.
    env.run("Db.setFields('Consignments', Db.all('Consignments')[0].id, { lastUpdateAt: new Date(Date.now() - 7 * 3600 * 1000) })");
    await nav('board');
    assert.equal(await p.eval("document.querySelectorAll('#lanes .lane.quiet').length"), 1);
    assert.match(await text('#lanes .seen'), /No update for 7 h/);
    assert.equal(await p.eval("document.querySelector('#lanes a.call').getAttribute('href')"), 'tel:+915550000301');
    assert.match(await text('#hero-sub'), /1 quiet for 6 h or more/);
    assert.equal(await text('#nav-count-board'), '1', 'a quiet truck counts as something that needs action');
    assert.equal(await click('.tab[data-filter="road"]'), true, 'loaded goods are on the road');
    assert.equal(await clickText('Update', '#lanes'), true, 'the transit update is one click from the lane');
    await settle();
    assert.equal(await clickText('Save update', '#step-actions'), true);
    await settle();
    assert.equal(await text('#err-s-location'), 'Required.');
    await fill('#s-location', 'Lonavala toll plaza');
    assert.equal(await clickText('Save update', '#step-actions'), true);
    await settle();
    assert.deepEqual([one().status, one().currentLocation], ['In transit', 'Lonavala toll plaza']);
    assert.equal(await p.eval("document.querySelectorAll('#lanes .lane.quiet').length"), 0, 'the update clears the quiet flag');
    assert.match(await text('#lanes .seen'), /At Lonavala toll plaza · under an hour ago/);

    // 6. The consignment opens with its progress and history; delivered with the balance collected by the driver.
    await click('.tab[data-filter="all"]');
    await click('#board-body tr.clickable');
    await settle();
    await p.waitFor("document.getElementById('detail-modal').classList.contains('open')", 4000);
    assert.equal(await p.eval("document.querySelectorAll('#detail-body .stepper .s.done').length"), 3, 'Booked, Assigned, Loaded done');
    assert.match(await text('#detail-body .stepper .s.now'), /In transit/);
    assert.match(await text('#detail-body .timeline'), /At Lonavala toll plaza/);
    assert.equal(await clickText('Print LR', '#detail-actions'), true);
    assert.equal(await p.eval('window.__printed'), 1, 'the browser print dialog was asked for');
    assert.match(await text('#print-lr'), /LR No: LR-00001/);
    assert.match(await text('#print-lr'), /Priya Sharma/);
    assert.equal(await clickText('Mark delivered', '#detail-actions'), true);
    await p.waitFor("!!document.getElementById('s-receivedBy')", 4000);
    assert.equal(await p.eval("document.getElementById('s-receivedBy').value"), 'Anita Verma', 'the receiver is suggested');
    assert.equal(await p.eval("document.getElementById('s-amount').value"), '15000', 'the balance is suggested');
    assert.equal(await p.eval("document.getElementById('s-collectedBy').value"), 'Driver');
    assert.equal(await clickText('Mark delivered', '#step-actions'), true);
    await settle();
    assert.deepEqual([one().status, one().receivedBy, one().balance], ['Delivered', 'Anita Verma', 0]);
    await clickText('Close', '#detail-actions');

    // 7. Cash with drivers → handed over.
    await nav('money');
    assert.match(await text('#cash-groups'), /Suresh Patil/);
    assert.match(await text('#receipts-body'), /RCP-00002/);
    assert.equal(await clickText('Mark handed over…', '#cash-groups'), true);
    await p.waitFor("document.getElementById('step-modal').classList.contains('open')", 4000);
    assert.equal(await clickText('Mark received', '#step-actions'), true);
    await settle();
    assert.equal(lastCall('dispatch.handover').res.ok, true, J(lastCall('dispatch.handover').res.error));
    assert.match(await text('#cash-groups'), /No cash waiting with drivers/);

    // 8. Insights and office settings.
    await nav('insights');
    assert.match(await text('#routes-body'), /Mumbai→Pune/);
    await nav('settings');
    await fill('#set-businessName', 'Shree Ganesh Packers');
    await fill('#set-brandColor', '#0f766e');
    assert.equal(await click('#save-settings-btn'), true);
    await settle();
    assert.equal(lastCall('settings.save').res.ok, true, J(lastCall('settings.save').res.error));
    assert.equal(await p.eval("document.documentElement.style.getPropertyValue('--primary')"), '#0f766e', 'the brand colour applies at once');
    await nav('board');
    assert.equal(await text('#hero-title'), 'Shree Ganesh Packers');
    assert.equal(await text('#office-notice'), '', 'office name set: notice gone');
    assert.equal(await text('#brand-title'), 'Shree Ganesh Packers');

    // 9. Escaping: a hostile name is shown as text, never run.
    env.run(`DispatchModule.book_({ consignorName: '<img src=x onerror="window.__xss=1">', consignorPhone: '+91 55500 00199', pickupCity: 'Pune', consigneeName: 'X', deliveryCity: '<b>Goa</b>', pickupDate: DispatchModule.today_(), freight: 100 }, { email: 'owner@example.com', role: 'admin' })`);
    await nav('board');
    await click('.tab[data-filter="all"]');
    await p.wait(300);
    assert.equal(await p.eval('window.__xss === undefined'), true, 'no script from data');
    assert.match(await text('#board-body'), /<img src=x/);
    assert.match(await text('#board-body'), /<b>Goa<\/b>/);

    // 10. Dark theme from the switch; 11. phone width without sideways scrolling on every view.
    assert.equal(await click('#theme-toggle'), true);
    assert.equal(await p.eval('document.documentElement.dataset.theme'), 'dark');
    assert.equal(await p.eval('getComputedStyle(document.body).backgroundColor'), 'rgb(13, 15, 19)', 'the highway identity\'s dark road-side grey');
    await click('#theme-toggle');
    await p.viewport(390, 844, true);
    for (const view of ['board', 'fleet', 'money', 'insights', 'settings']) {
      await nav(view);
      assert.equal(await p.eval('document.documentElement.scrollWidth <= innerWidth + 1'), true, view + ' has no sideways scrolling on a phone');
    }
    assert.deepEqual(p.errors, [], 'no script errors throughout');
    const failed = calls.filter(c => !c.res.ok).map(c => c.action);
    assert.deepEqual(failed, ['fleet.saveVehicle', 'dispatch.checkpoint'], 'only the two deliberately empty forms were refused');

    // 12. A viewer sees everything and changes nothing.
    env.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
    user = { email: 'viewer@example.com', role: 'viewer' };
    await p.viewport(1366, 900, false);
    await p.goto(fileUrl(pageFor(env, user)), 250);
    await settle();
    assert.equal(await p.eval("getComputedStyle(document.getElementById('book-btn')).display"), 'none', 'no booking for a viewer');
    assert.equal(await p.eval("getComputedStyle(document.querySelector('.nav-item[data-view=\"settings\"]')).display"), 'none', 'no settings for a viewer');
    await click('.tab[data-filter="all"]');
    assert.equal(await p.eval("document.querySelectorAll('#board-body [data-act]').length"), 0, 'no action buttons for a viewer');
    assert.match(await text('#board-body'), /LR-00001/);
    assert.deepEqual(p.errors, [], 'no script errors for a viewer');
  } finally {
    await p.close();
    await browser.close();
  }
});
