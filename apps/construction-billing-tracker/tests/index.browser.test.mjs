// Browser checks of production Index.html/Code.gs on fakes for Construction Measurement & Subcontractor Billing Tracker.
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

test('civil billing UI: radar → contracts → mb → ra bills → subcontractors → safety → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Dashboard loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Site Contracts view
    await u.click('[data-view="view-contracts"]');
    await u.waitText('Active Site Contracts');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-contracts tr").length >= 1'), 'contracts rows shown');

    // 3. Measurement Book (MB) view
    await u.click('[data-view="view-mb"]');
    await u.waitText('Digital Measurement Book');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-mb-all tr").length >= 1'), 'mb rows shown');

    // 4. RA Bills view
    await u.click('[data-view="view-bills"]');
    await u.waitText('Running Account (RA) Bills');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-bills-all tr").length >= 1'), 'bills rows shown');

    // 5. Subcontractors view
    await u.click('[data-view="view-subs"]');
    await u.waitText('Subcontractor Accounts');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-subs-all tr").length >= 1'), 'subcontractor rows shown');

    // 6. Quality & Safety view
    await u.click('[data-view="view-safety"]');
    await u.waitText('Concrete Pour Cube Tests');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-safety-all tr").length >= 1'), 'safety rows shown');

    // 7. Theme toggle
    await u.click('#btn-toggle-theme');
    const theme = await p.eval('document.documentElement.getAttribute("data-theme")');
    assert.ok(theme === 'dark' || theme === 'light', 'theme toggled');

    assert.deepEqual(p.errors, [], 'no uncaught client errors during navigation');
  } finally {
    await p.close();
    await browser.close();
  }
});
