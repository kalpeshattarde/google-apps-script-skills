// Browser checks of production Index.html/Code.gs on fakes for Equipment Rental Tracker.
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

test('equipment rental tracker UI: radar → fleet → rentals → contractors → invoices → maintenance → theme & mobile', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Radar loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Fleet view
    await u.click('[data-view="fleet"]');
    await u.waitText('Equipment Fleet Registry');
    assert.ok(await p.eval('document.querySelectorAll(".fleet-card").length >= 1'), 'fleet cards shown');

    // 3. Rentals view
    await u.click('[data-view="rentals"]');
    await u.waitText('Rental Contracts Pipeline');
    assert.ok(await p.eval('document.querySelectorAll("#rentalsTableBody tr").length >= 1'), 'rental rows shown');

    // 4. Contractors view
    await u.click('[data-view="contractors"]');
    await u.waitText('Contractor & Client Directory');
    assert.ok(await p.eval('document.querySelectorAll("#contractorsTableBody tr").length >= 1'), 'contractor rows shown');

    // 5. Invoices view
    await u.click('[data-view="invoices"]');
    await u.waitText('Invoices & Deposit Reconciliation');
    assert.ok(await p.eval('document.querySelectorAll("#invoicesTableBody tr").length >= 1'), 'invoice rows shown');

    // 6. Maintenance view
    await u.click('[data-view="maintenance"]');
    await u.waitText('Yard Maintenance & Equipment Service');
    assert.ok(await p.eval('document.querySelectorAll("#maintenanceTableBody tr").length >= 1'), 'maintenance rows shown');

    // 7. Theme Toggle
    const initTheme = await p.eval('document.documentElement.getAttribute("data-theme")');
    await p.eval('toggleTheme()');
    const newTheme = await p.eval('document.documentElement.getAttribute("data-theme")');
    assert.notEqual(initTheme, newTheme, 'theme toggled between dark/light');

    // 8. Mobile Viewport (390x844)
    await p.viewport(390, 844, true);
    await u.click('[data-view="dashboard"]');
    assert.ok(await p.eval('document.querySelectorAll(".kpi-card").length >= 1'), 'kpis render on mobile');
    assert.deepEqual(p.errors, [], 'no script errors throughout browser session');
  } finally {
    await p.close();
    await browser.close();
  }
});
