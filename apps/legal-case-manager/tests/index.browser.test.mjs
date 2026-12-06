// Browser checks of production Index.html/Code.gs on fakes for Legal Case Manager.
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

test('legal case manager UI: dashboard → matters → hearings → limitations → disbursements → fee notes → theme', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Radar loads with 6 KPI cards
    assert.equal(await p.eval('document.querySelectorAll(".kpi-card").length'), 6, '6 KPI cards rendered');

    // 2. Matters view
    await u.click('[data-tab="matters"]');
    await u.waitText('Case Matters Directory');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-matters tbody tr").length >= 1'), 'matter rows shown');

    // 3. Hearings view
    await u.click('[data-tab="hearings"]');
    await u.waitText('All Court Hearings');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-hearings tbody tr").length >= 1'), 'hearing rows shown');

    // 4. Limitations view
    await u.click('[data-tab="limitations"]');
    await u.waitText('Statutory Limitation & Deadline Tracker');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-all-limitations tbody tr").length >= 1'), 'limitation rows shown');

    // 5. Disbursements view
    await u.click('[data-tab="disbursements"]');
    await u.waitText('Case Disbursements & Expenses');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-disbursements tbody tr").length >= 1'), 'disbursement rows shown');

    // 6. Fee notes view
    await u.click('[data-tab="fee-notes"]');
    await u.waitText('Professional Legal Fee Notes');
    assert.ok(await p.eval('document.querySelectorAll("#tbl-fee-notes tbody tr").length >= 1'), 'fee note rows shown');

    // 7. Theme toggle
    await u.click('#theme-toggle');
    const theme = await p.eval('document.documentElement.getAttribute("data-theme")');
    assert.ok(theme === 'dark' || theme === 'light', 'theme toggled');

    assert.deepEqual(p.errors, [], 'no uncaught client errors during navigation');
  } finally {
    await p.close();
    await browser.close();
  }
});
