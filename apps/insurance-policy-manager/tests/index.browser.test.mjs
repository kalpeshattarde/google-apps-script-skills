// Browser checks of production Index.html/Code.gs on fakes for Insurance Policy & Renewal Manager.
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

test('insurance UI: dashboard → policies → renewals → claims → clients → commissions → settings → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Dashboard loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Policies view
    await u.click('[data-view="policies"]');
    await u.waitText('Master Policy Ledger');
    assert.ok(await p.eval('document.querySelectorAll("#policies-table-body tr").length >= 1'), 'policy rows shown');

    // 3. Renewals view
    await u.click('[data-view="renewals"]');
    await u.waitText('Policy Renewal Expiration Radar');

    // 4. Claims view
    await u.click('[data-view="claims"]');
    await u.waitText('Claims Processing Desk');
    assert.ok(await p.eval('document.querySelectorAll("#claims-table-body tr").length >= 1'), 'claim rows shown');

    // 5. Clients view
    await u.click('[data-view="clients"]');
    await u.waitText('Insured Clients & Account Portfolios');
    assert.ok(await p.eval('document.querySelectorAll("#clients-table-body tr").length >= 1'), 'client rows shown');

    // 6. Commissions view
    await u.click('[data-view="commissions"]');
    await u.waitText('Carrier Brokerage & Sub-Agent Commission Ledger');
    assert.ok(await p.eval('document.querySelectorAll("#commissions-table-body tr").length >= 1'), 'commission rows shown');

    // 7. Settings view
    await u.click('[data-view="settings"]');
    await u.waitText('Insurance Agency ERP Settings & WhatsApp Notifications');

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
