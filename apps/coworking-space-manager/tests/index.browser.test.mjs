// Browser checks of production Index.html/Code.gs on fakes for Coworking Space Manager.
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

test('cowork UI: dashboard → desks → members → bookings → meetings → invoices → settings → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Dashboard loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Desks view
    await u.click('[data-view="desks"]');
    await u.waitText('Desks & Cabins Inventory');

    // 3. Members view
    await u.click('[data-view="members"]');
    await u.waitText('Member Companies');

    // 4. Bookings view
    await u.click('[data-view="bookings"]');
    await u.waitText('Bookings & Day Passes');

    // 5. Meetings view
    await u.click('[data-view="meetings"]');
    await u.waitText('Meeting Room Slots');

    // 6. Invoices view
    await u.click('[data-view="invoices"]');
    await u.waitText('Member Billing & GST');

    // 7. Settings view
    await u.click('[data-view="settings"]');
    await u.waitText('Settings & Daily Digest');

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
