// Browser test for the AKcelerateHQ Inventory Manager Standalone Single-Page Application (Index.html).
// Verifies 100% self-contained execution without <?!= include() ?> dependencies,
// testing instant SPA routing between Purchasing, Products, and Movements.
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

test('AKcelerateHQ Inventory Manager Index.html SPA: loads standalone, creates supplier & PO, receives goods, navigates views', opts, async () => {
  const env = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');

  // Seed 2 products: 1 below reorder level (low stock), 1 normal
  const pLow = env.run("Db.create('Products', { sku: 'LOW-01', name: 'Precision Gears', price: 250, stock: 2, reorderLevel: 5 })");
  const pNorm = env.run("Db.create('Products', { sku: 'NORM-01', name: 'Standard Fasteners', price: 50, stock: 40, reorderLevel: 10 })");
  const sup = env.run("Db.create('Suppliers', { name: 'Apex Tools Ltd', email: 'sales@apextools.com', phone: '+91 98765 00000' })");

  const boot = {
    appName: 'AKcelerateHQ Inventory Manager',
    brand: { appName: 'AKcelerateHQ Inventory Manager', companyName: 'AKcelerateHQ' },
    user: { email: 'owner@example.com', role: 'admin' }
  };

  const rawHtml = fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8');
  assert.equal(/<\?!= include\(/.test(rawHtml), false, 'Index.html has ZERO include() directives (100% standalone)');

  const html = rawHtml.replace(/<\?=\s*bootJson\s*\?>/g, () => escapeAttr(JSON.stringify(boot)));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inventory-manager-spa-'));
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
  const clickByText = (text) => p.eval(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true; })()`);

  try {
    await p.goto(fileUrl(tempFile), 250);
    await settle();

    assert.deepEqual(p.errors, [], 'no script errors on load');

    // Verify Reorder banner displays for LOW-01
    await p.waitFor(`!!document.querySelector('.reorder-banner')`, 5000);
    assert.equal(await p.eval(`document.getElementById('k-reorder').textContent.trim()`), '1');

    // 1. Create a new supplier
    assert.equal(await p.eval(`(() => { const b = document.getElementById('btn-new-supplier'); if (!b) return false; b.click(); return true; })()`), true, 'click btn-new-supplier');
    await p.waitFor(`!document.getElementById('modal-supplier').classList.contains('open') === false`, 4000);
    await fill('#sup-name', 'Precision Bearings Corp');
    await fill('#sup-email', 'orders@precision.com');
    assert.equal(await clickByText('Save Supplier'), true, 'click Save Supplier in modal');
    await settle();

    const supCall = calls.find(c => c.action === 'records.create' && c.payload.table === 'Suppliers');
    assert.ok(supCall, 'records.create for Suppliers called');
    assert.equal(supCall.payload.record.name, 'Precision Bearings Corp');

    // 2. Raise a Purchase Order
    assert.equal(await p.eval(`(() => { const b = document.getElementById('btn-new-po'); if (!b) return false; b.click(); return true; })()`), true, 'click btn-new-po');
    await p.waitFor(`!document.getElementById('modal-po').classList.contains('open') === false`, 4000);

    await p.eval(`(() => {
      document.getElementById('po-supplier').value = ${JSON.stringify(sup.id)};
      document.getElementById('po-product').value = ${JSON.stringify(pLow.id)};
    })()`);
    await fill('#po-qty', '20');
    assert.equal(await clickByText('Create PO'), true, 'click Create PO');
    await settle();

    const poCall = calls.find(c => c.action === 'po.create');
    assert.ok(poCall, 'po.create was called');
    assert.equal(poCall.res.ok, true, 'po.create succeeded');
    assert.equal(poCall.res.data.number, 'PO-00001');

    // Wait for PO-00001 to appear in table
    await p.waitFor(`[...document.querySelectorAll('#table-body tr')].some(d => /PO-00001/.test(d.textContent))`, 5000);

    // 3. Receive partial goods (8 units)
    assert.equal(await clickByText('Receive'), true, 'click Receive button on PO row');
    await p.waitFor(`!document.getElementById('modal-receive').classList.contains('open') === false`, 4000);
    await fill('#rcv-qty', '8');
    assert.equal(await clickByText('Confirm Receipt'), true, 'click Confirm Receipt');
    await settle();

    const rcvCall = calls.find(c => c.action === 'po.receive');
    assert.ok(rcvCall, 'po.receive was called');
    assert.equal(rcvCall.res.ok, true, 'po.receive succeeded');
    assert.equal(rcvCall.res.data.status, 'Partial');
    assert.equal(rcvCall.res.data.receivedQty, 8);

    // Verify inventory stock for LOW-01 in the DB was updated from 2 to 10
    const updatedStock = env.run(`Db.get('Products', '${pLow.id}').stock`);
    assert.equal(updatedStock, 10, 'stock updated to 10 via goods receipt');

    // 4. Test client-side routing to #products
    assert.equal(await p.eval(`(() => {
      const b = document.querySelector('.nav-item[data-view="products"]');
      if (!b) return false;
      b.click();
      return true;
    })()`), true, 'navigate to products');
    await settle();

    await p.waitFor(`[...document.querySelectorAll('#prod-tbody tr')].some(tr => /Precision Gears/.test(tr.textContent))`, 5000);

    // 5. Test client-side routing to #movements
    assert.equal(await p.eval(`(() => {
      const b = document.querySelector('.nav-item[data-view="movements"]');
      if (!b) return false;
      b.click();
      return true;
    })()`), true, 'navigate to movements');
    await settle();

    await p.waitFor(`[...document.querySelectorAll('#mov-tbody tr')].some(tr => /PO-00001/.test(tr.textContent))`, 5000);

  } finally {
    await browser.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

