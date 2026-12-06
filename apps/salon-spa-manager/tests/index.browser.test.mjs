// Browser checks of production Index.html/Code.gs on fakes for Salon & Spa Appointment Manager.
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

test('salon & spa manager UI: overview → appointments → clients → services → stylists → packages → billing → theme & mobile', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Overview loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Appointments & Chairs view
    await u.click('[data-view="appointments"]');
    await u.waitText('Appointments & Chair Timeline');
    assert.ok(await p.eval('document.querySelectorAll("#appts-tbody tr").length >= 1'), 'appointment rows shown');

    // 3. Client Beauty Profiles view
    await u.click('[data-view="clients"]');
    await u.waitText('Pooja Sharma');
    assert.ok(await p.eval('document.querySelectorAll("#clients-tbody tr").length >= 1'), 'client rows shown');

    // 4. Services Treatment Menu view
    await u.click('[data-view="services"]');
    await u.waitText('Keratin Hair Spa');
    assert.ok(await p.eval('document.querySelectorAll("#services-tbody tr").length >= 1'), 'service rows shown');

    // 5. Stylists & Floor view
    await u.click('[data-view="stylists"]');
    await u.waitText('Aanya Sen');
    assert.ok(await p.eval('document.querySelectorAll("#stylists-tbody tr").length >= 1'), 'stylist rows shown');

    // 6. Packages & Passes view
    await u.click('[data-view="packages"]');
    await u.waitText('Bridal Glow');
    assert.ok(await p.eval('document.querySelectorAll("#packages-tbody tr").length >= 1'), 'package rows shown');

    // 7. Invoices & Billing view
    await u.click('[data-view="billing"]');
    await u.waitText('Salon Invoices & Billing Ledger');
    assert.ok(await p.eval('document.querySelectorAll("#bills-tbody tr").length >= 1'), 'bill rows shown');

    // 8. Theme Toggle
    const initTheme = await p.eval('document.documentElement.getAttribute("data-theme")');
    await p.eval('toggleTheme()');
    const newTheme = await p.eval('document.documentElement.getAttribute("data-theme")');
    assert.notEqual(initTheme, newTheme, 'theme toggled between dark/light');

    // 9. Mobile Viewport (390x844)
    await p.viewport(390, 844, true);
    await u.click('[data-view="overview"]');
    assert.ok(await p.eval('document.querySelectorAll(".kpi-card").length >= 1'), 'kpis render on mobile');
    assert.deepEqual(p.errors, [], 'no script errors throughout browser session');
  } finally {
    await p.close();
    await browser.close();
  }
});
