// Browser checks of production Index.html/Code.gs on fakes for Auto Garage Workshop Manager.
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
    waitText: (text, timeout = 10000) => p.waitFor(`document.body.innerText.toLowerCase().includes(${J(text.toLowerCase())})`, timeout)
  };
}

test('auto garage manager UI: radar → job cards → mechanics → spare parts → vehicles → invoices → theme & mobile', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Radar loads with 6 KPI cards and Bay floor
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');
    assert.ok(await p.eval('document.querySelectorAll(".bay-card").length >= 5'), '5 workshop service bays rendered');

    // 2. Job Cards view
    await u.click('[data-view="jobcards"]');
    await u.waitText('Job Cards (Work Orders)');
    assert.ok(await p.eval('document.querySelectorAll("#jobcards-table-body tr").length >= 1'), 'job card rows shown');

    // 3. Mechanics view
    await u.click('[data-view="mechanics"]');
    await u.waitText('Mechanics & Technician Roster');
    assert.ok(await p.eval('document.querySelectorAll("#mechanics-table-body tr").length >= 1'), 'technician rows shown');

    // 4. Spare Parts Inventory view
    await u.click('[data-view="inventory"]');
    await u.waitText('Spare Parts & Consumables Inventory');
    assert.ok(await p.eval('document.querySelectorAll("#parts-table-body tr").length >= 1'), 'spare parts rows shown');

    // 5. Vehicles Registry view
    await u.click('[data-view="vehicles"]');
    await u.waitText('Vehicle Service Registry');
    await u.waitText('Rajesh Sharma');
    assert.ok(await p.eval('document.querySelectorAll("#vehicles-table-body tr").length >= 1'), 'vehicle rows shown');

    // 6. Invoices & Billing view
    await u.click('[data-view="invoices"]');
    await u.waitText('Customer Invoices & Billing');

    // 7. Theme Toggle
    const initTheme = await p.eval('document.documentElement.getAttribute("data-theme")');
    await p.eval('toggleTheme()');
    const newTheme = await p.eval('document.documentElement.getAttribute("data-theme")');
    assert.notEqual(initTheme, newTheme, 'theme toggled between dark/light');

    // 8. Mobile Viewport (390x844)
    await p.viewport(390, 844, true);
    await u.click('[data-view="radar"]');
    assert.ok(await p.eval('document.querySelectorAll(".kpi-card").length >= 1'), 'kpis render on mobile');
    assert.deepEqual(p.errors, [], 'no script errors throughout browser session');
  } finally {
    await p.close();
    await browser.close();
  }
});
