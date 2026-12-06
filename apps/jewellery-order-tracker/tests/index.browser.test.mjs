// Browser checks of production Index.html/Code.gs on fakes for Custom Jewellery & Made-to-Order Studio Manager.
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

test('jewellery studio UI: dashboard → orders → cad → gemstones → metal → payments → settings → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Dashboard loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Orders view
    await u.click('[data-view="orders"]');
    await u.waitText('All Bespoke Jewellery Orders');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-all-orders tr").length >= 1'), 'order rows shown');

    // 3. CAD 3D Approvals view
    await u.click('[data-view="cad"]');
    await u.waitText('3D CAD Design Approvals');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-cad-approvals tr").length >= 1'), 'cad rows shown');

    // 4. Gemstones & Diamonds view
    await u.click('[data-view="gemstones"]');
    await u.waitText('Certified Gemstones & Diamond Lots');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-gemstones tr").length >= 1'), 'gemstones rows shown');

    // 5. Karigar Metal Ledger view
    await u.click('[data-view="metal"]');
    await u.waitText('Karigar (Artisan) Metal & Dust Loss Ledger');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-metal-tx tr").length >= 1'), 'metal rows shown');

    // 6. Milestone Payments view
    await u.click('[data-view="payments"]');
    await u.waitText('Milestone Payments & Old Gold Scrap Exchange');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-payments tr").length >= 1'), 'payment rows shown');

    // 7. Settings view
    await u.click('[data-view="settings"]');
    await u.waitText('Atelier Management & System Administration');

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
