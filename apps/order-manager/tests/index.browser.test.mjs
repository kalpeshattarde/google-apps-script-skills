// Browser test for the AKcelerateHQ Order Manager single-page app (src/Index.html) in headless Chrome/Edge, wired to
// the real src/Code.gs on in-memory Google fakes. Walks a COD order through the whole flow with the page's own
// buttons. Browser verification on fakes: not a live Google deployment.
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

test('Order Manager SPA: new COD order → confirm → pack → ship → deliver → remit, every view, escaping', opts, async () => {
  const env = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  const kurta = env.run("Db.create('Products', { sku: 'KRT-1', name: 'Cotton Kurta', price: 1299, stock: 10, reorderLevel: 2 }).id");
  const boot = { appName: 'AKcelerateHQ Order Manager', brand: { appName: 'AKcelerateHQ Order Manager', currency: 'INR', locale: 'en-IN' }, user: { email: 'owner@example.com', role: 'admin' } };
  const raw = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  assert.equal(/<\?!= include\(/.test(raw), false, 'Index.html is self-contained');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'order-manager-spa-'));
  const file = path.join(tmp, 'Index.html');
  fs.writeFileSync(file, raw.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(J(boot))), 'utf8');

  const browser = await launch();
  const p = await browser.newPage({ width: 1280, height: 860 });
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
  const clickText = (text, scope = 'body') => p.eval(`(() => { const b = [...document.querySelectorAll(${J(scope)} + ' button')].find(x => x.textContent.trim() === ${J(text)}); if (!b) return false; b.click(); return true; })()`);
  const lastCall = (action) => [...calls].reverse().find(c => c.action === action);
  const order = () => env.run("JSON.parse(JSON.stringify(Db.all('Orders')[0]))");

  try {
    await p.goto(fileUrl(file), 250);
    await settle();
    assert.deepEqual(p.errors, [], 'no script errors on load');
    assert.match(await p.eval("document.getElementById('orders-body').textContent"), /No orders yet/);
    assert.match(await p.eval("document.getElementById('store-name-notice').textContent"), /Add your store name/);

    // 1. New COD order through the form.
    assert.equal(await click('#new-order-btn'), true);
    await settle();
    await p.waitFor("document.getElementById('order-modal').classList.contains('open')", 4000);
    await fill('#f-customerName', 'Priya Sharma');
    await fill('#f-phone', '55500 00101');
    await fill('#f-city', 'Mumbai');
    await fill('#f-pincode', '400050');
    await fill('#f-channel', 'Instagram');
    await fill('#f-paymentMode', 'COD');
    await fill('#items-wrap .it-product', kurta);
    await fill('#items-wrap .it-qty', '2');
    await fill('#f-shipping', '60');
    assert.match(await p.eval("document.getElementById('t-total').textContent"), /2,658/);
    assert.equal(await click('#save-order-btn'), true);
    await settle();
    const created = lastCall('orders.create');
    assert.equal(created.res.ok, true, J(created.res.error));
    assert.equal(created.res.data.number, 'ORD-00001');
    assert.equal(created.res.data.total, 2658);
    await p.waitFor("[...document.querySelectorAll('#orders-body button')].some(b => b.textContent === 'Confirm COD')", 5000);

    // 2. Confirm COD: the WhatsApp link is a wa.me link with the message.
    assert.equal(await clickText('Confirm COD', '#orders-body'), true);
    await settle();
    await p.waitFor("/^https:\\/\\/wa\\.me\\/915550000101\\?text=/.test(document.querySelector('#step-body a.btn-wa').href)", 4000);
    assert.equal(await clickText('Customer confirmed', '#step-actions'), true);
    await settle();
    assert.equal(order().status, 'Confirmed');

    // 3. Pack (stock leaves the shelf), 4. Ship with courier + AWB, 5. Delivered.
    assert.equal(await clickText('Pack', '#orders-body'), true);
    await settle();
    assert.equal(env.run(`Db.get('Products', '${kurta}').stock`), 8);
    assert.equal(await clickText('Ship', '#orders-body'), true);
    await settle();
    assert.equal(await clickText('Mark shipped', '#step-actions'), true);
    await settle();
    assert.match(await p.eval("document.getElementById('err-s-courier').textContent + document.getElementById('err-s-awb').textContent"), /Required/, 'field errors shown');
    await fill('#s-courier', 'Delhivery');
    await fill('#s-awb', 'AWB777');
    assert.equal(await clickText('Mark shipped', '#step-actions'), true);
    await settle();
    assert.equal(order().awb, 'AWB777');
    await click('.tab[data-filter="transit"]');
    await settle();
    assert.equal(await clickText('Delivered', '#orders-body'), true);
    await settle();
    assert.equal(order().paymentStatus, 'COD collected');

    // 6. Order detail shows the timeline.
    await click('.tab[data-filter="all"]');
    await click('#orders-body tr.clickable');
    await settle();
    await p.waitFor("document.getElementById('detail-modal').classList.contains('open')", 4000);
    const timeline = await p.eval("[...document.querySelectorAll('#detail-body .timeline li')].map(li => li.querySelector('.strong').firstChild.textContent.trim())");
    assert.deepEqual(timeline, ['New', 'Confirmed', 'Packed', 'Shipped', 'Delivered']);
    await clickText('Close', '#detail-actions');

    // 7. COD remittance.
    await click('.nav-item[data-view="cod"]');
    await settle();
    assert.match(await p.eval("document.getElementById('cod-groups').textContent"), /Delhivery/);
    assert.equal(await clickText('Mark remitted…', '#cod-groups'), true);
    await fill('#s-ref', 'UTR-12345');
    assert.equal(await clickText('Mark remitted', '#step-actions'), true);
    await settle();
    assert.equal(lastCall('orders.remitCod').res.ok, true, J(lastCall('orders.remitCod').res.error));
    assert.equal(order().paymentStatus, 'COD remitted');
    assert.match(await p.eval("document.getElementById('cod-groups').textContent"), /No COD waiting/);

    // 8. The other views render from the server.
    await click('.nav-item[data-view="insights"]');
    await settle();
    assert.match(await p.eval("document.getElementById('channel-body').textContent"), /Instagram/);
    await click('.nav-item[data-view="stock"]');
    await settle();
    assert.match(await p.eval("document.getElementById('stock-body').textContent"), /Cotton Kurta/);
    await click('.nav-item[data-view="customers"]');
    await settle();
    assert.match(await p.eval("document.getElementById('customers-body').textContent"), /Priya Sharma\+91 55500 00101/, 'phones shown as +91 XXXXX XXXXX');
    await click('.nav-item[data-view="settings"]');
    await settle();
    await fill('#set-business', 'Indigo Threads');
    assert.equal(await click('#save-settings-btn'), true);
    await settle();
    assert.equal(lastCall('settings.save').res.ok, true, J(lastCall('settings.save').res.error));
    await click('.nav-item[data-view="orders"]');
    await settle();
    assert.equal(await p.eval("document.getElementById('store-name-notice').textContent"), '', 'store name set: notice gone');

    // 9. Escaping: a hostile customer name is shown as text, never run.
    env.run(`OrdersModule.create_({ customerName: '<img src=x onerror="window.__xss=1">', phone: '+91 55500 00199', items: [{ productId: '${kurta}', qty: 1 }] }, { email: 'owner@example.com', role: 'admin' })`);
    await click('.nav-item[data-view="orders"]');
    await settle();
    await p.wait(300);
    assert.equal(await p.eval('window.__xss === undefined'), true, 'no script from data');
    assert.match(await p.eval("document.getElementById('orders-body').textContent"), /<img src=x/);
    assert.deepEqual(p.errors, [], 'no script errors throughout');
    assert.equal(calls.filter(c => !c.res.ok && c.action !== 'orders.advance').length, 0, 'no failed server calls except the deliberate empty ship form');
  } finally {
    await p.close();
    await browser.close();
  }
});
