// Browser checks of production Index.html/Code.gs on fakes. No Google login or real client messages.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, loadGs } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';
const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const ready = 'window.__localindex && __localindex.ready && document.querySelector("#work-board") && document.body.textContent.includes("Launch carousel") && document.getElementById("status").textContent === ""';
function ui(p) {
  return {
    click: async s => { assert.equal(await p.eval(`(() => { const e = document.querySelector(${J(s)}); if (!e) return false; e.click(); return true; })()`), true, s); },
    fill: (id, value) => p.eval(`(() => { const e = document.getElementById(${J(id)}); e.value = ${J(value)}; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); })()`),
    text: async (text, scope = 'body') => { assert.equal(await p.eval(`(() => { const e = [...document.querySelectorAll(${J(scope)}+' button')].find(b => b.textContent.trim() === ${J(text)}); if (!e) return false; e.click(); return true; })()`), true, text); },
    row: async (text, button) => { await p.waitFor(`(() => { const row = [...document.querySelectorAll('.view-panel.active tbody tr')].find(r => r.textContent.includes(${J(text)})); return !!(row && [...row.querySelectorAll('button')].find(x => x.textContent === ${J(button)})); })()`, 12000); assert.equal(await p.eval(`(() => { const row = [...document.querySelectorAll('.view-panel.active tbody tr')].find(r => r.textContent.includes(${J(text)})); const b = row && [...row.querySelectorAll('button')].find(x => x.textContent === ${J(button)}); if (!b) return false; b.click(); return true; })()`), true, text + ': ' + button); },
    open: () => p.waitFor('document.getElementById("dialog").classList.contains("open")'),
    closed: () => p.waitFor('!document.getElementById("dialog").classList.contains("open") && document.getElementById("status").textContent === ""', 12000),
    loaded: () => p.waitFor('document.getElementById("status").textContent === ""', 12000)
  };
}

test('staff UI: create retainer → generate scope → review/deliver → approve extra → bill → receipt; every view, phone, themes and escaping', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);
  const call = async (action, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api',[${J(action)},${J(payload)}]))`));
  const name = 'Browser Studio <img src=x onerror="window.injected=1">';
  try {
    await p.goto(preview); await p.waitFor(ready, 18000);
    await u.click('[data-view=clients]'); await u.loaded(); await u.click('#new-client'); await u.open();
    await u.fill('f-name', name); await u.fill('f-monthlyFee', '10000'); await u.fill('f-posts', '1');
    await u.click('#form-save'); await u.closed();
    const c = (await call('agency.clients.list', { pageSize: 100 })).data.rows.find(x => x.name === name);
    assert.ok(c); assert.equal(await p.eval('!!window.injected || !!document.querySelector(".view-panel.active img")'), false);
    await u.row(name, 'Start month'); await u.open(); await u.click('#form-save'); await u.closed();
    const month = await p.eval('document.getElementById("month").value');
    const work = (await call('agency.deliverables.list', { month, clientId: c.id })).data.rows;
    assert.equal(work.length, 1);
    await u.fill('client-filter', c.id); await u.loaded(); await u.click('[data-view=work]'); await u.loaded();
    const scope = `[data-work-id="${work[0].id}"]`;
    await u.text('Open', scope); await u.open();
    await u.fill('f-title', 'Browser launch asset'); await u.fill('f-assetUrl', 'https://example.com/browser-review');
    await u.click('#form-save'); await u.closed();
    await u.text('Start', scope); await u.open(); await u.click('#confirm-action'); await u.closed();
    await u.text('Submit for approval', scope); await u.open(); await u.click('#confirm-action'); await u.closed();
    await u.text('Record client feedback', scope); await u.open(); await u.fill('f-note', 'Client confirmed version 1 by email.');
    await u.click('#form-save'); await u.closed();
    await u.text('Mark delivered', scope); await u.open(); await u.click('#confirm-action'); await u.closed();
    assert.equal((await call('agency.deliverables.list', { month, clientId: c.id })).data.rows[0].status, 'Delivered');

    await u.click('[data-view=overages]'); await u.loaded(); await u.click('#new-overage'); await u.open();
    await u.fill('f-unitRate', '2500'); await u.fill('f-description', 'Browser extra launch reel'); await u.click('#form-save'); await u.closed();
    await u.row('Browser extra launch reel', 'Record response'); await u.open(); await u.fill('f-note', 'Client approved the added reel and price.');
    await u.click('#form-save'); await u.closed();
    await u.row('Browser extra launch reel', 'Add extra work'); await u.open(); await u.fill('f-title', 'Approved extra reel'); await u.click('#form-save'); await u.closed();
    assert.equal((await call('agency.deliverables.list', { month, clientId: c.id })).data.total, 2);

    await u.click('[data-view=billing]'); await u.loaded(); await u.click('#prepare-bill'); await u.open(); await u.click('#form-save'); await u.closed();
    const bill = (await call('agency.billing.list', { month, clientId: c.id })).data.rows[0];
    assert.equal(bill.total, 12500);
    await u.row(bill.number, 'Preview'); await u.open();
    assert.match(await p.eval('document.querySelector("#dialog iframe").srcdoc'), /&lt;img/);
    assert.equal(await p.eval('document.querySelector("#dialog iframe").sandbox.contains("allow-scripts")'), false);
    await u.click('#close-dialog');
    await u.row(bill.number, 'Mark issued'); await u.open(); await u.click('#confirm-action'); await u.closed();
    await u.row(bill.number, 'Record receipt'); await u.open(); await u.fill('f-amount', '12500'); await u.fill('f-reference', 'BROWSER-RECEIPT-1'); await u.click('#form-save'); await u.closed();
    assert.equal((await call('agency.billing.list', { month, clientId: c.id })).data.rows[0].status, 'Paid');

    await p.viewport(390, 844, true);
    for (const view of ['work', 'clients', 'overages', 'billing', 'renewals', 'settings']) {
      await u.click(`[data-view=${view}]`); await u.loaded();
      assert.equal(await p.eval('document.documentElement.scrollWidth <= innerWidth + 1'), true, view + ' has no page overflow');
    }
    await u.click('#theme-toggle');
    assert.equal(await p.eval('document.documentElement.dataset.theme'), 'dark');
    assert.ok(['rgb(9, 13, 24)', 'rgb(10, 9, 18)'].includes(await p.eval('getComputedStyle(document.body).backgroundColor')));
    assert.deepEqual(p.errors, []);
    assert.equal(await p.eval('__localindex.stats.failures + __localindex.stats.apiErrors'), 0);
  } finally { await p.close(); await browser.close(); }
});

test('customer UI: own submitted assets only; version approval and extra-work decision use authenticated identity', opts, async () => {
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
  env.run('setupDatabase(); seedSampleData()');
  env.run("Db.create('Users', { email: 'client@example.com', role: 'customer', active: true })");
  user = 'client@example.com'; env.run('doGet({parameter:{}})');
  const boot = env.state.lastTemplate.bootJson;
  const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agency-portal-'));
  const file = path.join(tmp, 'Index.html');
  fs.writeFileSync(file, fs.readFileSync(path.join(ROOT, 'src/Index.html'), 'utf8').replace(/<\?=\s*bootJson\s*\?>/g, () => attr(boot)));
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 900 }), u = ui(p);
  await p.expose('__gasCall', async ({ args }) => env.run(`JSON.parse(JSON.stringify(api(${J(args[0])},${J(args[1] || {})})))`));
  try {
    await p.goto(fileUrl(file)); await p.waitFor('!!document.getElementById("portal-work") && document.getElementById("status").textContent === ""', 12000);
    const text = await p.eval('document.body.textContent');
    assert.match(text, /Kite & Co\./); assert.doesNotMatch(text, /Northstar Coaching|Saffron Studio|Maple Services/);
    assert.equal(await p.eval('!!document.querySelector("[data-view=settings]")'), false);
    await u.text('Review this version'); await u.open(); await u.fill('f-note', 'Approved by the client account.'); await u.click('#form-save'); await u.closed();
    assert.equal(env.run("Db.all('Deliverables').find(d => d.title === 'Launch carousel').decidedBy"), 'client@example.com');
    await u.text('Review extra work'); await u.open(); await u.fill('f-note', 'Agreed to one extra reel at the displayed price.'); await u.click('#form-save'); await u.closed();
    assert.equal(env.run("Db.all('Overages').find(o => o.description.indexOf('Extra launch reel') === 0).approvalSource"), 'Client portal');
    await p.viewport(390, 844, true);
    assert.equal(await p.eval('document.documentElement.scrollWidth <= innerWidth + 1'), true);
    assert.deepEqual(p.errors, []);
  } finally {
    await p.close(); await browser.close();
    if (path.dirname(tmp) !== path.resolve(os.tmpdir()) || !path.basename(tmp).startsWith('agency-portal-')) throw new Error('Unexpected temporary directory');
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('date-only defaults use the business day at a UTC day boundary', opts, async () => {
  const browser = await launch(), p = await browser.newPage(), u = ui(p);
  try {
    await p.addScript(`(() => { const NativeDate = Date; const now = NativeDate.parse('2026-11-12T20:00:00Z'); class FixedDate extends NativeDate { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } getTimezoneOffset() { return 0; } } window.Date = FixedDate; })();`);
    await p.goto(preview); await p.waitFor(ready, 18000);
    await u.click('[data-view=clients]'); await u.loaded(); await u.click('#new-client'); await u.open();
    assert.equal(await p.eval('document.getElementById("f-startDate").value'), '2026-11-13');
    assert.equal(await p.eval('document.getElementById("month").value'), '2026-11');
    assert.deepEqual(p.errors, []);
  } finally { await p.close(); await browser.close(); }
});
