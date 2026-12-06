// Browser checks of production Index.html/Code.gs on fakes for Security Guard & Staffing Manager.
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

test('guard UI: dashboard → guards → sites → deployments → incidents → invoices → settings → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Dashboard loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Guards view
    await u.click('[data-view="guards"]');
    await u.waitText('Guard Force Roster');

    // 3. Sites view
    await u.click('[data-view="sites"]');
    await u.waitText('Client Sites & Posts');

    // 4. Deployments view
    await u.click('[data-view="deployments"]');
    await u.waitText('Daily Shift Muster Roll');

    // 5. Incidents view
    await u.click('[data-view="incidents"]');
    await u.waitText('Security Incidents & Alerts');

    // 6. Invoices view
    await u.click('[data-view="invoices"]');
    await u.waitText('Staffing Billing & GST');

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
