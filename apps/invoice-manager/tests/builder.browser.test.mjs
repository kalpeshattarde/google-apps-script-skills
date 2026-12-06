// Browser test for the AKcelerateHQ Invoice Manager builder (Index.html): customer + catalog pick, discount/shipping,
// live totals + preview from the shared DocEngine, issuing the invoice, the rendered document
// preview, and the layout designer (reorder a section, retitle, save). Headless Chrome via CDP;
// the server side is the in-memory Apps Script fakes. PDF/email are not exercised here (live-only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { findBrowser } from './lib/cdp.mjs';
import { loadGs } from './lib/load-gs.mjs';
import { openSpa } from './lib/spa-page.mjs';

const HAS_BROWSER = !!findBrowser();
const opts = { skip: HAS_BROWSER ? false : 'no Chrome/Edge found (set BROWSER=/path/to/chrome)', timeout: 240000 };
const J = JSON.stringify;

/** Sets a form control's value the way a user would (fires input + change). */
const setValue = (sel, value) => `(() => { const el = ${sel}; if (!el) return false;
  el.value = ${J(String(value))}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`;

test('builder: pick customer + catalog item, adjust, live preview, issue, then design a layout', opts, async () => {
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  const api = (a, pl) => { const r = env.run(`api(${J(a)}, ${J(pl)})`); assert.equal(r.ok, true, J(r.error || '')); return r.data; };
  api('records.create', { table: 'Businesses', record: { name: 'Kalp Studio', gstin: '27AAAAA0000A1Z5', upiId: 'kalp@upi', isDefault: true } });
  const item = api('records.create', { table: 'CatalogItems', record: { name: 'Logo design', unit: 'job', unitPrice: 5000, taxRate: 18 } });
  const cust = api('records.create', { table: 'Customers', record: { name: 'Stark Enterprises', email: 'tony@stark.com', address: '10880 Malibu Point', status: 'Active' } });
  const teal = api('layouts.save', { name: 'Teal', docType: 'Invoice', isDefault: true, config: { accent: '#0f766e' } });

  const boot = { appName: 'AKcelerateHQ Invoice Manager', brand: { appName: 'AKcelerateHQ Invoice Manager', companyName: 'Kalp Studio' }, user: { email: 'owner@example.com', role: 'admin' } };
  const s = await openSpa(env, { boot, hash: 'builder' });
  const { p, calls, settle } = s;
  try {
    assert.deepEqual(p.errors, [], 'no script errors on load');
    await p.waitFor(`document.getElementById('page-title').textContent === 'New invoice'`, 8000);
    await p.waitFor(`(document.getElementById('b-preview').getAttribute('srcdoc') || '').includes('DRAFT')`, 5000);
    assert.equal(await p.eval(`document.getElementById('b-layout').value`), teal.id, 'default invoice layout preselected');

    // Customer from the directory fills the bill-to fields.
    assert.equal(await p.eval(setValue(`document.querySelector('.card .select')`, cust.id)), true);
    assert.equal(await p.eval(`document.getElementById('b-customer').value`), 'Stark Enterprises');

    // Catalog pick replaces the blank first line; then quantity, discount, shipping.
    assert.equal(await p.eval(setValue(`document.getElementById('b-catalog')`, item.id)), true);
    await p.waitFor(`document.querySelectorAll('.b-line').length === 1 && document.querySelector('.b-desc').value === 'Logo design'`, 3000);
    await p.eval(setValue(`document.querySelector('.b-qty')`, 2));
    await p.eval(setValue(`document.getElementById('b-disc-type')`, 'percent'));
    await p.eval(setValue(`document.getElementById('b-disc-val')`, 10));
    await p.eval(setValue(`document.getElementById('b-shipping')`, 100));

    // 2 × 5000 = 10000 − 10% = 9000 + 18% = 10620 + 100 shipping = 10720 (same engine as the server).
    const expected = env.run(`DocEngine.money(DocEngine.compute([{ description: 'x', quantity: 2, unitPrice: 5000, taxRate: 18 }], { discountType: 'percent', discountValue: 10, shipping: 100 }).total, 'INR')`);
    assert.equal(expected, '₹10,720.00');
    await p.waitFor(`document.getElementById('b-total').textContent === ${J(expected)}`, 3000);
    await p.waitFor(`(() => { const d = document.getElementById('b-preview').getAttribute('srcdoc') || '';
      return d.includes('Stark Enterprises') && d.includes('#0f766e') && d.includes(${J(expected)}) && d.includes('Kalp Studio'); })()`, 3000);

    // Issue → server prices it identically, then the saved document opens in the preview modal.
    await p.eval(`document.getElementById('builder-save').click()`);
    await settle();
    const issue = calls.find(c => c.action === 'invoices.issue');
    assert.ok(issue && issue.res.ok, J(issue && issue.res.error));
    assert.equal(issue.payload.layoutId, teal.id);
    assert.equal(issue.payload.lines[0].itemId, item.id);
    assert.equal(issue.res.data.amount, 10720, 'server total equals the live preview total');
    await p.waitFor(`(() => { const f = document.querySelector('#doc-preview iframe'); return !!f && (f.getAttribute('srcdoc') || '').includes('INV-000001'); })()`, 5000);
    assert.ok(calls.some(c => c.action === 'documents.render' && c.res.ok));
    await p.eval(`[...document.querySelectorAll('.modal-box-footer .btn')].find(b => b.textContent === 'Close').click()`);

    // Layout designer: move "Header" below "Document details", retitle, save.
    await p.eval(`document.querySelector('.nav-item[data-view="layouts"]').click()`);
    await settle();
    await p.waitFor(`document.querySelectorAll('#l-sections .sec-item').length === 11`, 5000);
    assert.equal(await p.eval(`document.getElementById('l-pick').value`), teal.id);
    await p.eval(`document.querySelector('#l-sections .sec-item[data-key="header"] button[title="Move down"]').click()`);
    assert.equal(await p.eval(`document.querySelector('#l-sections .sec-item').getAttribute('data-key')`), 'meta');
    await p.eval(setValue(`document.getElementById('l-title')`, 'PROFORMA'));
    await p.waitFor(`(document.getElementById('l-preview').getAttribute('srcdoc') || '').includes('PROFORMA')`, 3000);
    await p.eval(`document.getElementById('l-save').click()`);
    await settle();
    const save = calls.filter(c => c.action === 'layouts.save').pop();
    assert.ok(save && save.res.ok, J(save && save.res.error));
    const stored = JSON.parse(env.run(`Db.all('Layouts').find(r => r.id === ${J(teal.id)}).config`));
    assert.equal(stored.title, 'PROFORMA');
    assert.deepEqual(stored.sections.slice(0, 2).map(x => x.key), ['meta', 'header']);

    // The invoice issued before the redesign keeps its snapshot.
    const html = env.run(`api('documents.render', { kind: 'invoice', id: ${J(issue.res.data.id)} }).data.html`);
    assert.ok(!html.includes('PROFORMA'), 'issued invoice unchanged by the layout edit');

    assert.deepEqual(p.errors, [], 'no script errors throughout');
  } finally {
    await s.close();
  }
});
