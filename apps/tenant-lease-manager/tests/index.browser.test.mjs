// Browser checks of production Index.html/Code.gs on fakes for Tenant Lease Manager.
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

test('rental property UI: dashboard → properties → leases → rentroll → deposits → maintenance → settings → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Dashboard loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Properties view
    await u.click('[data-view="properties"]');
    await u.waitText('Master Properties & Rental Units Directory');
    assert.ok(await p.eval('document.querySelectorAll("#properties-table-body tr").length >= 1'), 'property rows shown');

    // 3. Leases view
    await u.click('[data-view="leases"]');
    await u.waitText('Tenant Lease Agreements');
    assert.ok(await p.eval('document.querySelectorAll("#leases-table-body tr").length >= 1'), 'lease rows shown');

    // 3b. Lease Ends view: the sample tenancies at their end, one card each
    await u.click('[data-view="leaseends"]');
    await u.waitText('Lease Ends: Renewals, Move-outs & Deposits');
    await p.waitFor('document.querySelectorAll("#le-list .le-card").length >= 1', 10000);

    // 4. Rent Roll view
    await u.click('[data-view="rentroll"]');
    await u.waitText('Monthly Rent Roll & Collection Ledger');
    assert.ok(await p.eval('document.querySelectorAll("#rentroll-table-body tr").length >= 1'), 'rent roll rows shown');

    // 5. Deposits view
    await u.click('[data-view="deposits"]');
    await u.waitText('Security Deposit Escrow Desk');
    assert.ok(await p.eval('document.querySelectorAll("#deposits-table-body tr").length >= 1'), 'deposit rows shown');

    // 6. Maintenance view
    await u.click('[data-view="maintenance"]');
    await u.waitText('Facility Maintenance & Repair Desk');
    assert.ok(await p.eval('document.querySelectorAll("#maintenance-table-body tr").length >= 1'), 'maintenance rows shown');

    // 7. Settings view
    await u.click('[data-view="settings"]');
    await u.waitText('Property Desk Settings & WhatsApp Notifications');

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
