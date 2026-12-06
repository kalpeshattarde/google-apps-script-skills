// Browser test for the AKcelerateHQ Enquiry & Quote Tracker single-page app (src/Index.html) in headless Chrome/Edge,
// wired to the real src/Code.gs on in-memory Google fakes. Walks an IndiaMART enquiry from intake to a won quotation with
// the page's own buttons. Browser verification on fakes: not a live Google deployment.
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
})();`;

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

test('Enquiry & Quote Tracker SPA: enquiry → reply logged → quotation → preview → sent → accepted (won), every view, escaping', opts, async () => {
  const env = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  const box = env.run("Db.create('Products', { name: '5-ply corrugated box', hsn: '4819', unit: 'pcs', rate: 38, gstRate: 18 }).id");
  const boot = { appName: 'AKcelerateHQ Enquiry & Quote Tracker', brand: { appName: 'AKcelerateHQ Enquiry & Quote Tracker', currency: 'INR', locale: 'en-IN' }, user: { email: 'owner@example.com', role: 'admin' } };
  const raw = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  assert.equal(/<\?!= include\(/.test(raw), false, 'Index.html is self-contained');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eqt-spa-'));
  const file = path.join(tmp, 'Index.html');
  fs.writeFileSync(file, raw.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(J(boot))), 'utf8');

  const browser = await launch();
  const p = await browser.newPage({ width: 1280, height: 900 });
  let inFlight = 0;
  const calls = [];
  await p.expose('__gasCall', async ({ args }) => {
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
  const clickText = (text, scope = 'body') => p.eval(`(() => { const b = [...document.querySelectorAll(${J(scope)} + ' button')].find(x => x.textContent.trim() === ${J(text)}); if (!b) return false; b.click(); return true; })()`);
  const lastCall = (action) => [...calls].reverse().find(c => c.action === action);
  const enq = () => env.run("JSON.parse(JSON.stringify(Db.all('Enquiries')[0]))");

  try {
    await p.goto(fileUrl(file), 250);
    await settle();
    assert.deepEqual(p.errors, [], 'no script errors on load');
    assert.match(await p.eval("document.getElementById('enq-body').textContent"), /No enquiries yet/);
    assert.match(await p.eval("document.getElementById('store-name-notice').textContent"), /Add your business name/);

    // 1. New enquiry through the form → the detail opens for the reply.
    assert.equal(await click('#new-enquiry-btn'), true);
    await settle();
    await p.waitFor("document.getElementById('enq-modal').classList.contains('open')", 4000);
    await fill('#f-buyerName', 'Neha Joshi');
    await fill('#f-company', 'Kaveri Spices');
    await fill('#f-phone', '55510 00204');
    await fill('#f-city', 'Mysuru');
    await fill('#f-product', '5-ply corrugated box');
    await fill('#f-quantity', '2000');
    await fill('#f-unit', 'pcs');
    assert.equal(await click('#save-enq-btn'), true);
    await settle();
    assert.match(await p.eval("document.getElementById('err-requirement').textContent"), /Say what they asked for/, 'server field error shown');
    await fill('#f-requirement', '5-ply export cartons 18x14x12, 2000 pcs');
    assert.equal(await click('#save-enq-btn'), true);
    await settle();
    assert.equal(lastCall('enquiries.create').res.data.number, 'ENQ-00001');
    await p.waitFor("document.getElementById('detail-modal').classList.contains('open')", 5000);
    await p.waitFor("/^https:\\/\\/wa\\.me\\/915551000204\\?text=Hello%20Neha/.test(document.querySelector('#detail-body a[data-wa=\"reply\"]').href)", 4000);

    // 2. Log the reply call: the response clock stops, status Contacted.
    await fill('#log-type', 'Call');
    await fill('#log-summary', 'Confirmed size and print, quote today');
    assert.equal(await click('#log-save'), true);
    await settle();
    assert.equal(enq().status, 'Contacted');
    assert.ok(enq().firstContactAt);

    // 3. New quotation: the product line is pre-filled from the enquiry; inter-state IGST; freight.
    assert.equal(await clickText('New quotation', '#detail-actions'), true);
    await settle();
    await p.waitFor("document.getElementById('quote-modal').classList.contains('open')", 4000);
    assert.equal(await p.eval("document.querySelector('#lines-wrap .l-product').value"), box, 'matched the catalogue product');
    assert.equal(await p.eval("document.querySelector('#lines-wrap .l-qty').value"), '2000');
    await p.eval("document.getElementById('q-inter').checked = true");
    await fill('#q-freight', '2500');
    assert.match(await p.eval("document.getElementById('t-total').textContent"), /92,180/, '76,000 + 13,680 GST + 2,500');
    assert.equal(await click('#save-preview-btn'), true);
    await settle();
    const saved = lastCall('quotes.save').res;
    assert.equal(saved.ok, true, J(saved.error));
    assert.equal(saved.data.total, 92180);
    await p.waitFor("document.getElementById('preview-modal').classList.contains('open')", 4000);
    const srcdoc = await p.eval("document.getElementById('quote-frame').getAttribute('srcdoc')");
    assert.match(srcdoc, /QUOTATION/);
    assert.match(srcdoc, /IGST 18% on ₹76,000/);
    assert.match(srcdoc, /Rupees Ninety-Two Thousand One Hundred Eighty Only/);

    // 4. Mark sent from the preview, then accepted → won.
    assert.equal(await click('#send-quote'), true);
    await settle();
    assert.equal(enq().status, 'Quoted');
    await clickText('Close', '#preview-actions');
    await settle();
    await p.waitFor("document.getElementById('detail-modal').classList.contains('open')", 4000);
    assert.equal(await clickText('Accepted', '#detail-body'), true);
    await settle();
    assert.equal(enq().status, 'Won');
    assert.equal(enq().wonValue, 92180);
    await clickText('Close', '#detail-actions');

    // 5. The other views render from the server.
    await click('.tab[data-filter="won"]');
    assert.match(await p.eval("document.getElementById('enq-body').textContent"), /Kaveri Spices/);
    await click('.nav-item[data-view="followups"]');
    await settle();
    assert.match(await p.eval("document.getElementById('due-body').textContent"), /Nothing due/);
    await click('.nav-item[data-view="insights"]');
    await settle();
    assert.match(await p.eval("document.getElementById('source-body').textContent"), /IndiaMART/);
    await click('.nav-item[data-view="products"]');
    await settle();
    assert.match(await p.eval("document.getElementById('products-body').textContent"), /5-ply corrugated box/);
    await click('.nav-item[data-view="customers"]');
    await settle();
    assert.match(await p.eval("document.getElementById('customers-body').textContent"), /Kaveri Spices.*\+91 55510 00204/);
    await click('.nav-item[data-view="settings"]');
    await settle();
    await fill('#set-business', 'Shree Packaging');
    await fill('#set-gstin', '27ABCDE1234F1Z5');
    assert.equal(await click('#save-settings-btn'), true);
    await settle();
    assert.equal(lastCall('quotes.settings.save').res.ok, true, J(lastCall('quotes.settings.save').res.error));
    await click('.nav-item[data-view="enquiries"]');
    await settle();
    assert.equal(await p.eval("document.getElementById('store-name-notice').textContent"), '', 'business name set: notice gone');

    // 6. Escaping: hostile text from an enquiry is shown as text, never run.
    env.run(`EnquiriesModule.create_({ source: 'Website', buyerName: '<img src=x onerror="window.__xss=1">', phone: '+91 55510 00299', requirement: '<script>window.__xss=2</script>' }, { email: 'owner@example.com', role: 'admin' })`);
    await click('.nav-item[data-view="enquiries"]');
    await settle();
    await click('.tab[data-filter="all"]');
    await p.wait(300);
    assert.equal(await p.eval('window.__xss === undefined'), true, 'no script from data');
    assert.match(await p.eval("document.getElementById('enq-body').textContent"), /<img src=x/);
    assert.deepEqual(p.errors, [], 'no script errors throughout');
    assert.equal(calls.filter(c => !c.res.ok && c.action !== 'enquiries.create').length, 0, 'no failed server calls except the deliberate empty requirement');
  } finally {
    await p.close();
    await browser.close();
  }
});
