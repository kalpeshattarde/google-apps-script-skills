// Browser checks of production Index.html/Code.gs on fakes. No Google login or real sends.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const ready = 'window.__localindex && __localindex.ready && document.getElementById("status").textContent === ""';

function ui(p) {
  return {
    click: async s => {
      assert.equal(await p.eval(`(() => { const e = document.querySelector(${J(s)}); if (!e) return false; e.click(); return true; })()`), true, s);
    },
    fill: (id, value) => p.eval(`(() => { const e = document.getElementById(${J(id)}); if (!e) return false; e.value = ${J(value)}; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); return true; })()`),
    text: async (text, scope = 'body') => {
      assert.equal(await p.eval(`(() => { const e = [...document.querySelectorAll(${J(scope)}+' button')].find(b => b.textContent.trim() === ${J(text)}); if (!e) return false; e.click(); return true; })()`), true, text);
    },
    row: async (text, button) => {
      await p.waitFor(`(() => { const row = [...document.querySelectorAll('.view-panel.active tbody tr')].find(r => r.textContent.includes(${J(text)})); return !!(row && [...row.querySelectorAll('button')].find(x => x.textContent === ${J(button)})); })()`, 12000);
      assert.equal(await p.eval(`(() => { const row = [...document.querySelectorAll('.view-panel.active tbody tr')].find(r => r.textContent.includes(${J(text)})); const b = row && [...row.querySelectorAll('button')].find(x => x.textContent === ${J(button)}); if (!b) return false; b.click(); return true; })()`), true, text + ': ' + button);
    },
    open: () => p.waitFor('document.getElementById("dialog").classList.contains("open")'),
    closed: () => p.waitFor('!document.getElementById("dialog").classList.contains("open") && document.getElementById("status").textContent === ""', 12000),
    loaded: () => p.waitFor('document.getElementById("status").textContent === ""', 12000)
  };
}

test('staff UI: clients directory → obligation generation → checklist toggle & custom item → WhatsApp chase → tax/challan → ARN mark filed → settings & mobile', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 }), u = ui(p);
  const call = async (action, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api',[${J(action)},${J(payload)}]))`));
  const name = 'Browser Taxpayer <img src=x onerror="window.injected=1">';

  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);

    // 1. Create a client with XSS probe
    await u.click('[data-view=clients]');
    await u.loaded();
    await u.click('#new-client');
    await u.open();
    await u.fill('f-name', name);
    await u.fill('f-pan', 'AABCB1234F');
    await u.fill('f-gstin', '27AABCB1234F1Z3');
    await u.fill('f-phone', '5552011223');
    await u.fill('f-gstApplicable', 'true');
    await u.fill('f-annualFee', '48000');
    await u.click('#form-save');
    await u.closed();

    const clientsRes = await call('compliance.clients.list', { search: 'Browser Taxpayer' });
    assert.ok(clientsRes.data.rows.length >= 1, 'client created');
    assert.equal(await p.eval('!!window.injected || !!document.querySelector(".view-panel.active img")'), false, 'XSS rejected/escaped');

    // 2. Generate monthly filings
    await u.click('[data-view=filings]');
    await u.loaded();
    await u.click('#generate-month-btn');
    await u.open();
    await u.click('#form-save');
    await u.closed();

    const period = await p.eval('document.getElementById("period-filter").value');
    const filingsRes = await call('compliance.filings.list', { period });
    assert.ok(filingsRes.data.rows.length >= 2, 'GSTR filings generated');

    // 3. Open checklist modal and toggle item
    await u.row('Browser Taxpayer', 'Checklist');
    await u.open();
    await p.waitFor('document.querySelectorAll(".chk-item").length > 0', 8000);
    const countBefore = await p.eval('document.querySelectorAll(".chk-item").length');
    // Toggle first checkbox
    await p.eval('document.querySelector(".chk-item input[type=checkbox]").click()');
    await p.waitFor('document.querySelector(".chk-item.done")', 8000);
    // Add custom item
    await p.eval('(() => { const inp = document.querySelector("#dialog input[placeholder*=\'custom\']"); inp.value = "Audited Purchase Journal"; inp.dispatchEvent(new Event("input")); })()');
    await p.eval('(() => { const b = [...document.querySelectorAll("#dialog button")].find(x => x.textContent.includes("Add Item")); b.click(); })()');
    await p.waitFor(`document.querySelectorAll(".chk-item").length > ${countBefore}`, 8000);
    await u.click('#close-dialog');

    // 4. WhatsApp Chase preview
    await u.row('Browser Taxpayer', 'WhatsApp Chase');
    await u.open();
    const waText = await p.eval('document.querySelector("#dialog textarea").value');
    assert.match(waText, /gentle reminder/);
    assert.match(waText, /Browser Taxpayer/);
    await u.click('#close-dialog');

    // 5. Edit filing (tax & challan)
    await u.row('Browser Taxpayer', 'Edit');
    await u.open();
    await u.fill('f-taxPayable', '12500');
    await u.fill('f-challanRef', 'CIN27110099');
    await u.fill('f-feeAmount', '2500');
    await u.fill('f-feeStatus', 'Billed');
    await u.click('#form-save');
    await u.closed();

    // 6. Stage transition: move toward filed with ARN
    await u.row('Browser Taxpayer', 'Stage');
    await u.open();
    await u.click('#confirm-action');
    await u.closed();

    // 7. Test Radar and Settings views
    await u.click('[data-view=radar]');
    await u.loaded();
    const radarTitle = await p.eval('document.getElementById("page-title").textContent');
    assert.equal(radarTitle, 'Compliance Radar');

    await u.click('[data-view=settings]');
    await u.loaded();
    await u.fill('business-name', 'Verma & Associates, CAs');
    await u.click('#view-settings button.btn.primary');
    await u.loaded();
    assert.equal(await p.eval('document.getElementById("practice-name").textContent'), 'Verma & Associates, CAs');

    // 8. Mobile responsive viewport test
    await p.viewport(390, 844, true);
    for (const view of ['radar', 'filings', 'clients', 'settings']) {
      await u.click(`[data-view=${view}]`);
      await u.loaded();
      assert.equal(await p.eval('document.documentElement.scrollWidth <= innerWidth + 1'), true, view + ' has no mobile horizontal overflow');
    }

    // 9. Theme switch
    await u.click('#theme-toggle');
    assert.equal(await p.eval('document.documentElement.dataset.theme'), 'dark');
    assert.ok(['rgb(9, 13, 24)', 'rgb(11, 17, 15)'].includes(await p.eval('getComputedStyle(document.body).backgroundColor')));

    // 10. Verify 0 uncaught script errors and 0 failed server calls
    assert.deepEqual(p.errors, [], 'no browser console errors');
    assert.equal(await p.eval('__localindex.stats.failures + __localindex.stats.apiErrors'), 0, 'zero server failures');

  } finally {
    await p.close();
    await browser.close();
  }
});
