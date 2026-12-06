// Browser checks of production Index.html/Code.gs on fakes for Photo Studio Manager.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const ready = 'window.__localindex && __localindex.ready';

function ui(p) {
  return {
    click: async s => {
      assert.equal(await p.eval(`(() => { const e = document.querySelector(${J(s)}); if (!e) return false; e.click(); return true; })()`), true, s);
    },
    waitText: (text, timeout = 10000) => p.waitFor(`document.body.innerText.includes(${J(text)})`, timeout)
  };
}

test('photo studio manager UI: dashboard → shoots → gear → shots → proofing → payments → settings → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Dashboard loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Shoots view
    await u.click('[data-tab="shoots"]');
    await u.waitText('All Shoot Bookings & Production Pipeline');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-all-shoots tbody tr").length >= 1'), 'shoot rows shown');

    // 3. Gear Checklists view
    await u.click('[data-tab="gear"]');
    await u.waitText('Production Gear & Equipment Checklists');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-gear tbody tr").length >= 1'), 'gear rows shown');

    // 4. Location Shot Lists view
    await u.click('[data-tab="shots"]');
    await u.waitText('Mandatory Scene & Shot Lists');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-shots tbody tr").length >= 1'), 'shot rows shown');

    // 5. Proofing Galleries view
    await u.click('[data-tab="proofing"]');
    await u.waitText('Client Cloud Proofing Galleries & Lock');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-proofing tbody tr").length >= 1'), 'proofing rows shown');

    // 6. Milestone Billing view
    await u.click('[data-tab="payments"]');
    await u.waitText('3-Tier Milestone Payments & Delivery Releases');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-payments tbody tr").length >= 1'), 'payment rows shown');

    // 7. Settings view
    await u.click('[data-tab="settings"]');
    await u.waitText('Studio Settings & Setup');

    // 8. Theme toggle
    await u.click('#theme-toggle');
    const theme = await p.eval('document.documentElement.getAttribute("data-theme")');
    assert.ok(theme === 'dark' || theme === 'light', 'theme toggled');

    assert.deepEqual(p.errors, [], 'no uncaught client errors during navigation');
  } finally {
    await p.close();
    await browser.close();
  }
});
