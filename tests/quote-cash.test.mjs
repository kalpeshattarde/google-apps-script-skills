import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadGs, ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';
import { quoteCashOutputs } from '../tools/lib/quote-cash-template.mjs';

const BASE = 'sharable-app-templates/examples/day-06-gst-invoicing-quote-to-cash/';
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
function env(options = {}) {
  const e = loadGs(['mockups/shared/quote-cash.js', BASE + 'Code.gs'], options);
  e.state.owner = 'owner@example.com';
  e.state.spreadsheet.getOwner = () => e.state.owner ? { getEmail: () => e.state.owner } : null;
  e.api = (action, payload = {}) => plain(e.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload)})`));
  e.setup = () => e.run('autoSetupAllAtOnce()');
  e.ok = (action, payload) => { const r = e.api(action, payload); assert.equal(r.ok, true, JSON.stringify(r)); return r.data; };
  return e;
}
function draft(extra = {}) {
  return { requestId: 'quote-token-0001', customerName: 'Example Customer', customerAddress: 'Sample Road', customerTaxId: '', placeOfSupply: 'Reviewed sample state', reference: '', taxMode: 'INTER', lines: [{ description: 'Services', hsn: 'SAMPLE', quantity: 1, rate: '100.00', taxRate: '18' }], ...extra };
}
function prepared() {
  const e = env(); e.setup();
  e.ok('qtc.company', { name: 'Example Studio', address: 'Sample address', taxId: 'SAMPLE ONLY' });
  e.today = e.ok('qtc.list').today;
  return e;
}
function issued(e, extra = {}) {
  const quote = e.ok('qtc.create', draft(extra));
  e.ok('qtc.approve', { id: quote.id });
  return e.ok('qtc.issue', { id: quote.id, dueDate: e.today, taxReviewed: true });
}

test('Day 6 money validation, mixed rates, split residual and zero values reconcile', () => {
  const e = env();
  const calc = p => plain(e.run(`QtcMath.calculate(${JSON.stringify(p)})`));
  const split = calc(draft({ taxMode: 'INTRA_SGST', lines: [{ description: 'Odd paise', quantity: 1, rate: '0.05', taxRate: '10' }] }));
  assert.deepEqual(split.totals, { subtotal: 5, cgst: 0, sgst: 1, utgst: 0, igst: 0, tax: 1, total: 6 });
  const ut = calc(draft({ taxMode: 'INTRA_UTGST' }));
  assert.equal(ut.totals.cgst, 900); assert.equal(ut.totals.utgst, 900);
  const mixed = calc(draft({ lines: [{ description: 'A', quantity: 2, rate: '10.25', taxRate: '5' }, { description: 'B', quantity: 1, rate: '0', taxRate: '0' }] }));
  assert.equal(mixed.totals.total, 2153);
  for (const value of ['-1', '1e3', '', 'NaN', '0.001', Infinity]) assert.throws(() => e.run(`QtcMath.money(${JSON.stringify(value)})`));
  assert.throws(() => calc(draft({ taxMode: 'NONE' })));
  assert.throws(() => calc(draft({ lines: [{ description: 'x', quantity: 1.5, rate: '1', taxRate: '0' }] })));
});

test('Day 6 aging boundaries use calendar days and omit fully paid invoices; fiscal rollover', () => {
  const e = env(), today = '2026-04-01';
  const offsets = [-1, 0, 1, 30, 31, 60, 61, 90, 91];
  const invoices = offsets.map(n => ({ dueDate: new Date(Date.parse(today) - n * 86400000).toISOString().slice(0, 10), balance: 100 }));
  invoices.push({ dueDate: '2020-01-01', balance: 0 });
  const buckets = plain(e.run(`QtcMath.aging(${JSON.stringify(invoices)}, '${today}')`));
  assert.deepEqual(buckets.map(b => b.count), [2, 2, 2, 2, 1]);
  assert.equal(e.run("QtcMath.fiscalYear('2026-03-31')"), '2526');
  assert.equal(e.run("QtcMath.fiscalYear('2026-04-01')"), '2627');
  assert.throws(() => e.run("QtcMath.day('2026-02-30')"));
});

test('Day 6 active identity, role gates, setup and copied-project isolation fail closed', () => {
  const e = env({ activeUser: '' });
  assert.equal(e.api('qtc.list').error.code, 'FORBIDDEN');
  assert.throws(e.setup, /Sign in/);
  e.state.activeUser = 'editor@example.com'; assert.throws(e.setup, /cannot perform/);
  e.state.activeUser = 'owner@example.com'; e.setup();
  e.state.scriptProps.set('QTC_VIEWERS', 'viewer@example.com');
  e.state.activeUser = 'viewer@example.com';
  assert.equal(e.api('qtc.list').ok, true);
  for (const action of ['qtc.create', 'qtc.approve', 'qtc.issue', 'qtc.receipt', 'qtc.company']) assert.equal(e.api(action, draft()).error.code, 'FORBIDDEN');
  e.state.activeUser = 'stranger@example.com'; assert.equal(e.api('qtc.list').error.code, 'FORBIDDEN');
  e.state.activeUser = 'owner@example.com';
  e.state.scriptProps.set('QTC_COMPANY', '{"name":"Old copy"}');
  e.state.scriptProps.set('UNRELATED', 'keep');
  e.state.scriptId = 'copied-script';
  assert.equal(e.api('qtc.list').error.code, 'CONFIG');
  e.setup();
  assert.equal(e.state.scriptProps.get('QTC_COMPANY'), undefined);
  assert.equal(e.state.scriptProps.get('QTC_VIEWERS'), undefined);
  assert.equal(e.state.scriptProps.get('UNRELATED'), 'keep');
  e.state.noContainer = true; assert.throws(e.setup, /bound spreadsheet/);
  e.state.noContainer = false; e.state.owner = null; assert.throws(e.setup, /individually owned/);
});

test('Day 6 quote and conversion retries produce one immutable invoice; approval is required', () => {
  const e = prepared(), q = e.ok('qtc.create', draft());
  assert.deepEqual(e.ok('qtc.create', draft()), q);
  assert.equal(e.api('qtc.create', draft({ customerName: 'Changed' })).error.code, 'CONFLICT');
  assert.equal(e.api('qtc.issue', { id: q.id, dueDate: e.today, taxReviewed: true }).error.code, 'CONFLICT');
  e.ok('qtc.approve', { id: q.id });
  assert.equal(e.api('qtc.issue', { id: q.id, dueDate: e.today }).error.code, 'VALIDATION');
  const inv = e.ok('qtc.issue', { id: q.id, dueDate: e.today, taxReviewed: true });
  assert.deepEqual(e.ok('qtc.issue', { id: q.id }), inv);
  e.ok('qtc.company', { name: 'New name', address: 'New address', taxId: 'NEW SAMPLE' });
  const state = e.ok('qtc.list');
  assert.equal(state.invoices.length, 1); assert.equal(state.quotes[0].status, 'INVOICED');
  assert.equal(state.invoices[0].snapshot.company.name, 'Example Studio');
  assert.match(inv.number, /^INV-\d{4}-\d{5}$/);
  assert.equal(state.invoices[0].balance, 11800);
});

test('Day 6 receipt retries, partial payment, overpayment prevention and paid aging', () => {
  const e = prepared(), inv = issued(e);
  const p = { id: inv.id, amount: '18.00', date: e.today, note: 'Example receipt', requestId: 'receipt-token-001' };
  const first = e.ok('qtc.receipt', p);
  assert.deepEqual(e.ok('qtc.receipt', p), first);
  assert.equal(e.api('qtc.receipt', { ...p, amount: '19' }).error.code, 'CONFLICT');
  assert.equal(e.api('qtc.receipt', { ...p, amount: '100.01', requestId: 'receipt-token-002' }).error.code, 'VALIDATION');
  let state = e.ok('qtc.list'); assert.equal(state.invoices[0].balance, 10000); assert.equal(state.invoices[0].status, 'PARTIAL');
  e.ok('qtc.receipt', { ...p, amount: '100', requestId: 'receipt-token-003' });
  state = e.ok('qtc.list'); assert.equal(state.invoices[0].balance, 0); assert.equal(state.invoices[0].status, 'PAID');
  assert.equal(state.aging.reduce((sum, b) => sum + b.amount, 0), 0);
});

test('Day 6 lock contention and failed invoice append never consume a duplicate invoice number', () => {
  const e = prepared(), q = e.ok('qtc.create', draft()); e.ok('qtc.approve', { id: q.id });
  e.state.lockContention = true;
  assert.equal(e.api('qtc.issue', { id: q.id, dueDate: e.today, taxReviewed: true }).error.code, 'BUSY');
  e.state.lockContention = false;
  const sheet = e.state.spreadsheet.getSheetByName('Invoices'), getRange = sheet.getRange.bind(sheet);
  sheet.getRange = (...args) => { const range = getRange(...args); if (args[0] > 1) range.setValues = () => { throw new Error('Simulated append failure'); }; return range; };
  assert.equal(e.api('qtc.issue', { id: q.id, dueDate: e.today, taxReviewed: true }).error.code, 'INTERNAL');
  assert.equal(e.state.lockHeld, false);
  sheet.getRange = getRange;
  const inv = e.ok('qtc.issue', { id: q.id, dueDate: e.today, taxReviewed: true });
  assert.match(inv.number, /00002$/);
  assert.equal(e.ok('qtc.list').invoices.length, 1);
});

test('Day 6 PDF escapes customer text, converts outside the lock and returns bytes only', () => {
  const e = prepared(), inv = issued(e, { customerName: '<script>alert(1)</script>' });
  let rendered = '';
  e.ctx.HtmlService.createHtmlOutput = html => { rendered = html; return { getAs: type => { assert.equal(type, 'application/pdf'); assert.equal(e.state.lockHeld, false); return { getBytes: () => [37, 80, 68, 70] }; } }; };
  const result = e.ok('qtc.pdf', { id: inv.id });
  assert.match(rendered, /&lt;script&gt;/); assert.doesNotMatch(rendered, /<script>/);
  assert.equal(Buffer.from(result.base64, 'base64').toString(), '%PDF');
  assert.equal(e.state.mail.length, 0); assert.equal(e.state.fetchCalls.length, 0);
});

test('Day 6 generated UI/arithmetic match their sources and expose only intended global functions', () => {
  for (const [file, content] of Object.entries(quoteCashOutputs(read, read('templates/frontend/UiKit.html')))) assert.equal(read(file), content, file);
  const code = read(BASE + 'Code.gs');
  const publicNames = [...code.matchAll(/^function (\w+)\(/gm)].map(m => m[1]).filter(n => !n.endsWith('_')).sort();
  assert.deepEqual(publicNames, ['api', 'autoSetupAllAtOnce', 'doGet', 'include', 'onOpen', 'openAppPanel', 'openUserGuideModal'].sort());
});

test('Day 6 receipt aggregation includes rows beyond 500; formula-like notes remain literal on retry', () => {
  const e = prepared(), inv = issued(e);
  e.run(`Db.withLock_(function () { var ctx = Auth.context(); for (var n = 0; n < 501; n++) append_(ctx, 'Receipts', { id:'R-' + n, invoiceId:${JSON.stringify(inv.id)}, requestId:'seed-' + n, amount:1, date:${JSON.stringify(e.today)}, note:'"sample"', receivedBy:ctx.email }); });`);
  assert.equal(e.ok('qtc.list').invoices[0].balance, 11299);
  const p = { id: inv.id, amount: '1', date: e.today, note: '=1+1', requestId: 'formula-note-001' };
  const first = e.ok('qtc.receipt', p);
  assert.deepEqual(e.ok('qtc.receipt', p), first);
  assert.equal(e.state.spreadsheet.getSheetByName('Receipts').getRange(503, 6).getValues()[0][0], '"=1+1"');
});

const browserOptions = { skip: !findBrowser() && 'Chrome/Edge unavailable', timeout: 120000 };
test('Day 6 mockup: approve, issue, partial payment, empty/error/retry and all viewport/themes', browserOptions, async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ width: 1366, height: 900 });
    await p.goto(fileUrl(path.join(ROOT, 'mockups/business/invoice-quote-to-cash.html')));
    await p.waitFor('document.querySelectorAll("[data-quote]").length === 2');
    await p.eval('MockServer.settings.latency = 0');
    assert.deepEqual(p.errors, []);
    await p.eval(`document.querySelector('[data-quote="Q-DEMO-1"] button').click()`);
    await p.waitFor(`document.querySelector('[data-quote="Q-DEMO-1"]').textContent.includes('APPROVED')`);
    await p.eval(`document.querySelector('[data-quote="Q-DEMO-1"] button').click()`);
    await p.waitFor('document.getElementById("qtc-message").dataset.error === "true"');
    assert.equal(await p.eval('document.querySelectorAll("[data-invoice]").length'), 4);
    await p.eval(`document.getElementById('qtc-reviewed').checked = true; document.querySelector('[data-quote="Q-DEMO-1"] button').click()`);
    await p.waitFor('document.querySelectorAll("[data-invoice]").length === 5');
    await p.eval(`document.querySelector('[data-invoice="I-Q-DEMO-1"] button:last-child').click(); const form = document.getElementById('qtc-receipt-form'); form.elements.amount.value = '100'; form.requestSubmit()`);
    await p.waitFor(`document.querySelector('[data-invoice="I-Q-DEMO-1"]').textContent.includes('PARTIAL')`);
    await p.eval(`MockServer.settings.failNext = true; document.getElementById('qtc-refresh').click()`);
    await p.waitFor('document.getElementById("qtc-message").dataset.error === "true"');
    await p.eval(`document.getElementById('qtc-refresh').click()`);
    await p.waitFor('document.getElementById("qtc-message").textContent.includes("up to date")');
    await p.eval(`MockServer.settings.empty = true; document.getElementById('qtc-refresh').click()`);
    await p.waitFor('document.getElementById("qtc-quotes").textContent.includes("No quotes yet")');
    await p.eval(`MockServer.settings.empty = false; document.getElementById('qtc-refresh').click()`);
    await p.waitFor('document.querySelectorAll("[data-invoice]").length === 5');
    for (const width of [1366, 390]) for (const theme of ['light', 'dark']) {
      await p.viewport(width, 900, width === 390); await p.setTheme(theme);
      await p.eval(`UI.theme.set('${theme}'); document.getElementById('qtc-composer').open = true`);
      assert.ok(await p.eval('document.documentElement.scrollWidth <= innerWidth'), `${width} ${theme}: no horizontal overflow`);
    }
    assert.deepEqual(p.errors, []);
    await p.close();
  } finally { await browser.close(); }
});

test('Day 6 generated app drives the real server code: create, preview, approve, issue and collect', browserOptions, async () => {
  const e = prepared(), browser = await launch();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-qtc-'));
  try {
    const html = read(BASE + 'Index.html').replace("<?!= include('UiKit'); ?>", () => read(BASE + 'UiKit.html'));
    const file = path.join(dir, 'app.html'); fs.writeFileSync(file, html);
    const p = await browser.newPage({ width: 390, height: 900 });
    await p.expose('callApi', arg => e.api(arg.action, arg.payload));
    await p.addScript(`window.google = { script: { run: { withSuccessHandler: function (ok) { var fail; return { withFailureHandler: function (fn) { fail = fn; return this; }, api: function (action, payload) { window.callApi({action:action,payload:payload}).then(ok).catch(fail); } }; } } } };`);
    await p.goto(fileUrl(file));
    await p.waitFor('document.getElementById("qtc-quotes").textContent.includes("No quotes yet")');
    await p.eval(`(() => { document.getElementById('qtc-composer').open = true; var form = document.getElementById('qtc-quote-form'); form.elements.customerName.value = 'Browser Example'; form.elements.customerAddress.value = 'Sample Road'; form.elements.placeOfSupply.value = 'Reviewed place'; form.elements.taxMode.value = 'INTER'; var row = document.querySelector('.qtc-line'); for (var pair of [['description','Browser service'],['hsn','SAMPLE'],['rate','100'],['taxRate','18']]) row.querySelector('[data-field="' + pair[0] + '"]').value = pair[1]; document.getElementById('qtc-preview').click(); })()`);
    await p.waitFor('document.getElementById("qtc-calculation").textContent.includes("118.00")');
    await p.eval(`document.getElementById('qtc-quote-form').requestSubmit()`);
    await p.waitFor('document.querySelectorAll("[data-quote]").length === 1');
    await p.eval('document.querySelector("[data-quote] button").click()');
    await p.waitFor('document.querySelector("[data-quote]").textContent.includes("APPROVED")');
    await p.eval(`document.getElementById('qtc-reviewed').checked = true; document.querySelector('[data-quote] button').click()`);
    await p.waitFor('document.querySelectorAll("[data-invoice]").length === 1');
    await p.eval(`document.querySelector('[data-invoice] button:last-child').click(); document.getElementById('qtc-receipt-form').requestSubmit()`);
    await p.waitFor('document.querySelector("[data-invoice]").textContent.includes("PAID")');
    assert.equal(e.ok('qtc.list').invoices[0].balance, 0);
    for (const width of [1366, 390]) for (const theme of ['light', 'dark']) {
      await p.viewport(width, 900, width === 390); await p.eval(`UI.theme.set('${theme}')`);
      assert.ok(await p.eval('document.documentElement.scrollWidth <= innerWidth'), `${width} ${theme}`);
    }
    assert.deepEqual(p.errors, []); await p.close();
  } finally { await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
