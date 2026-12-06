// Real Index.html and Code.gs, through the local preview's Google fakes. No live services.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 120000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const ready = 'window.__localindex && __localindex.ready && document.querySelector("#lead-body").textContent.includes("Rohan")';

test('SPA: intake → reply → matched listing → visit → outcome → booking, all views, phone layout and escaping', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const call = async (route, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api', [${J(route)}, ${J(payload)}]))`));
  const click = async (selector) => { assert.equal(await p.eval(`(() => { const el = document.querySelector(${J(selector)}); if (!el) return false; el.click(); return true; })()`), true, selector); };
  const fill = (id, value) => p.eval(`(() => { const el = document.getElementById(${J(id)}); el.value = ${J(value)}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const open = id => p.waitFor(`document.getElementById(${J(id)}).classList.contains('open')`);
  const name = 'Browser Buyer <img src=x onerror="window.injected=1">';
  try {
    await p.goto(preview);
    await p.waitFor(ready, 15000);
    await click('#new-lead-btn');
    await open('lead-modal');
    await fill('f-name', name);
    await fill('f-phone', '+91 55520 00099');
    await fill('f-config', '2 BHK');
    await fill('f-locations', 'Baner');
    await fill('f-budgetMax', '9000000');
    await click('#save-lead-btn');
    await open('detail-modal');
    await p.waitFor('document.getElementById("detail-title").textContent.includes("Browser Buyer")');
    const lead = (await call('leads.list')).data.find(l => l.name === name);
    assert.ok(lead);
    await p.waitFor('document.querySelector("#detail-body [data-wa=reply]").href.startsWith("https://wa.me/915552000099")');
    assert.equal(await p.eval('!!window.injected || !!document.querySelector("#detail-body img")'), false);
    await fill('log-summary', 'Confirmed budget; buyer wants to visit.');
    await click('#log-save');
    await p.waitFor('document.querySelector("#detail-body .badge").textContent === "Contacted"');
    assert.ok((await call('leads.get', { id: lead.id })).data.firstContactAt);

    await click('#detail-body [data-visit-for]');
    await open('step-modal');
    // The default can coincide with the sample agency's visit tomorrow at 11:00.
    // Use a separate day so the workflow test is independent of the time it runs.
    const visitTime = await p.eval(`new Intl.DateTimeFormat('sv-SE', { timeZone: JSON.parse(document.body.dataset.boot).timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(Date.now() + 72 * 3600000)).replace(' ', 'T')`);
    await fill('s-when', visitTime);
    await click('#step-actions [data-step="0"]');
    await p.waitFor('document.getElementById("detail-modal").classList.contains("open") && document.querySelector("#detail-body .badge").textContent === "Visit scheduled"');
    let saved = (await call('leads.get', { id: lead.id })).data;
    assert.equal(saved.visits.length, 1);
    const listingId = saved.visits[0].listingId;
    await click('#detail-body [data-v="outcome"]');
    await open('step-modal');
    await fill('s-feedback', 'Liked it');
    await click('#step-actions [data-step="0"]');
    await p.waitFor('document.getElementById("detail-modal").classList.contains("open") && document.querySelector("#detail-body .badge").textContent === "Visited"');
    await click('#detail-actions [data-dact="booked"]');
    await open('step-modal');
    await fill('s-listing', listingId);
    await fill('s-value', '8500000');
    await fill('s-brokerage', '85000');
    await click('#step-actions [data-step="0"]');
    await p.waitFor('document.getElementById("detail-modal").classList.contains("open") && document.querySelector("#detail-body .badge").textContent === "Booked"');
    saved = (await call('leads.get', { id: lead.id })).data;
    assert.equal(saved.brokerage, 85000);
    assert.equal((await call('records.get', { table: 'Listings', id: listingId })).data.status, 'Sold');
    await click('#detail-actions [data-close-detail]');
    for (const view of ['visits', 'insights', 'listings', 'customers', 'settings', 'leads']) {
      await click(`[data-view="${view}"]`);
      await p.waitFor(`document.querySelector('#view-${view}').classList.contains('active')`);
      await p.wait(100);
    }
    await p.viewport(390, 844, true);
    assert.equal(await p.eval('document.documentElement.scrollWidth <= innerWidth + 1'), true, 'no page overflow on phone');
    assert.deepEqual(p.errors, []);
    assert.equal(await p.eval('__localindex.stats.failures + __localindex.stats.apiErrors'), 0);
  } finally {
    await p.close();
    await browser.close();
  }
});

test('business date inputs and visit defaults keep Asia/Kolkata time across a UTC day boundary', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage();
  try {
    await p.addScript(`(() => {
      const NativeDate = Date;
      const now = NativeDate.parse('2026-11-12T20:00:00Z');
      class FixedDate extends NativeDate {
        constructor(...args) { super(...(args.length ? args : [now])); }
        static now() { return now; }
        getTimezoneOffset() { return 0; }
      }
      window.Date = FixedDate;
    })();`);
    await p.goto(preview);
    await p.waitFor(ready, 15000);
    await p.eval('document.getElementById("new-lead-btn").click()');
    await p.waitFor('document.getElementById("lead-modal").classList.contains("open")');
    assert.equal(await p.eval('document.getElementById("f-receivedAt").value'), '2026-11-13T01:30');
    await p.eval('document.querySelector("#lead-modal [data-close]").click(); document.querySelector("#lead-body tr.clickable").click()');
    await p.waitFor('document.getElementById("detail-modal").classList.contains("open")');
    await p.eval('document.querySelector("#detail-actions [data-dact=visit]").click()');
    await p.waitFor('document.getElementById("step-modal").classList.contains("open")');
    assert.equal(await p.eval('document.getElementById("s-when").value'), '2026-11-14T11:00');
    assert.deepEqual(p.errors, []);
  } finally {
    await p.close();
    await browser.close();
  }
});
