// "+ Manual Filing", the WhatsApp refusals and the phone width on the real page (localindex.html: production
// Index.html and Code.gs on fakes) in headless Chrome. Found in the pass before sale (v0.4.0). Local verification,
// not a live deployment; no message is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const ready = 'window.__localindex && __localindex.ready && document.getElementById("status").textContent === ""';

test('a manual ITR is created from the page and shown; a refused WhatsApp shows the reason; every view fits a 390 px phone', opts, async () => {
  const browser = await launch(), p = await browser.newPage({ width: 1366, height: 960 });
  const call = async (action, payload = {}) => JSON.parse(await p.eval(`JSON.stringify(__localindex.call('api',[${J(action)},${J(payload)}]))`));
  const click = async (s) => assert.equal(await p.eval(`(() => { const e = document.querySelector(${J(s)}); if (!e) return false; e.click(); return true; })()`), true, s);
  const fill = (id, value) => p.eval(`(() => { const e = document.getElementById(${J(id)}); e.value = ${J(value)}; e.dispatchEvent(new Event('change', {bubbles:true})); })()`);
  const open = () => p.waitFor('document.getElementById("dialog").classList.contains("open")', 8000);
  const closed = () => p.waitFor('!document.getElementById("dialog").classList.contains("open") && document.getElementById("status").textContent === ""', 12000);
  const loaded = () => p.waitFor('document.getElementById("status").textContent === ""', 12000);
  const rowButton = (text, button) => p.eval(`(() => { const row = [...document.querySelectorAll('.view-panel.active tbody tr')].find(r => r.textContent.includes(${J(text)})); const b = row && [...row.querySelectorAll('button')].find(x => x.textContent === ${J(button)}); if (!b) return false; b.click(); return true; })()`);
  try {
    await p.goto(preview);
    await p.waitFor(ready, 18000);
    const c = (await call('compliance.clients.save', { record: { name: 'Iyer Family Trust', phone: '+91 55500 06001', contactName: 'Meera', status: 'Active' } })).data;

    await click('[data-view=filings]');
    await loaded();
    await click('#new-filing');
    await open();
    assert.deepEqual(await p.eval('JSON.stringify([document.getElementById("f-period").value, document.getElementById("f-dueDate").value])').then(JSON.parse), ['', ''],
      'no period or due date made up');
    await p.eval(`(() => { const s = document.getElementById('f-clientId'); s.innerHTML += '<option value="${c.id}">Iyer Family Trust</option>'; })()`);
    await fill('f-clientId', c.id);
    await fill('f-returnType', 'ITR');
    await fill('f-period', 'AY 2026-27');
    await fill('f-dueDate', '2026-12-31');
    await fill('f-feeAmount', '5000');
    await click('#form-save');
    await closed();
    const rows = (await call('compliance.filings.list', { clientId: c.id })).data.rows;
    assert.deepEqual(rows.map((f) => [f.returnType, f.period, f.dueDate, Number(f.feeAmount)]), [['ITR', 'AY 2026-27', '2026-12-31', 5000]], 'created by the page');
    assert.equal(await p.eval('document.getElementById("period-filter").value'), '', 'the month filter is cleared');
    await p.waitFor(`[...document.querySelectorAll('.view-panel.active tbody tr')].some(r => r.textContent.includes('AY 2026-27'))`, 8000);

    // The documents message, then the "Filed ARN" tab on a return not filed: the reason, not a "filed" message.
    assert.equal(await rowButton('Iyer Family Trust', 'WhatsApp Chase'), true);
    await open();
    await p.waitFor('!!document.querySelector("#dialog textarea")', 8000);
    assert.match(await p.eval('document.querySelector("#dialog textarea").value'), /gentle reminder[\s\S]*Form 16/);
    await p.eval(`[...document.querySelectorAll('#dialog button')].find((b) => b.textContent.includes('Filed ARN')).click()`);
    await p.waitFor('!!document.querySelector(".toast")', 8000);
    assert.match(await p.eval('document.querySelector(".toast").textContent'), /not filed yet/);
    assert.doesNotMatch(await p.eval('document.querySelector("#dialog textarea").value'), /successfully filed/);
    await p.eval('(() => { const t = document.querySelector("#dialog textarea"); t.value += "\\nThank you!"; })()');
    await p.eval(`document.querySelector('#dialog a.btn').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))`).catch(() => {});
    assert.match(decodeURIComponent(await p.eval('document.querySelector("#dialog a.btn").href')), /Thank you!$/, 'an edit goes into the WhatsApp link');
    await click('#close-dialog');

    await p.viewport(390, 844, true);
    for (const view of ['radar', 'filings', 'chase', 'clients', 'settings']) {
      await click(`[data-view=${view}]`);
      await loaded();
      assert.equal(await p.eval('document.documentElement.scrollWidth <= innerWidth + 1'), true, view + ' fits a 390 px phone');
    }
    await click('[data-view=filings]');
    await loaded();
    await click('#new-filing');
    await open();
    assert.equal(await p.eval('document.documentElement.scrollWidth <= innerWidth + 1'), true, 'the manual filing form fits a 390 px phone');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
