// Browser checks of production Index.html/Code.gs on fakes for Banquet & Catering Event Manager.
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

test('catering event manager UI: dashboard → events → menu → tastings → bom → roster → billing → settings → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Dashboard loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Events view
    await u.click('[data-view="events"]');
    await u.waitText('All Banquet Events & Bookings');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-all-events tr").length >= 1'), 'events rows shown');

    // 3. Menu Master view
    await u.click('[data-view="menu"]');
    await u.waitText('Catering Menu Master Catalog');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-menu-items tr").length >= 1'), 'menu rows shown');

    // 4. Tastings view
    await u.click('[data-view="tastings"]');
    await u.waitText('Event Menu Tastings & Customizations');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-event-menu tr").length >= 1'), 'tasting rows shown');

    // 5. Kitchen Prep BOM view
    await u.click('[data-view="bom"]');
    await u.waitText('Kitchen Prep BOM (Bill of Materials)');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-bom-items tr").length >= 1'), 'bom rows shown');

    // 6. Service Staff Roster view
    await u.click('[data-view="roster"]');
    await u.waitText('Service Staff & Kitchen Brigade Roster');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-staff-roster tr").length >= 1'), 'roster rows shown');

    // 7. Night-of Settlement view
    await u.click('[data-view="billing"]');
    await u.waitText('Night-of Event Settlement & Billing Ledger');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-billing tr").length >= 1'), 'billing rows shown');

    // 8. Settings view
    await u.click('[data-view="settings"]');
    await u.waitText('Catering System Administration');

    // 9. Theme toggle
    await u.click('#theme-toggle');
    const theme = await p.eval('document.documentElement.getAttribute("data-theme")');
    assert.ok(theme === 'dark' || theme === 'light', 'theme toggled');

    assert.deepEqual(p.errors, [], 'no uncaught client errors during navigation');
  } finally {
    await p.close();
    await browser.close();
  }
});
