// The renewal desk on the real page (localindex.html: production Index.html and Code.gs on fakes) in headless Chrome.
// Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const api = (p, action, payload) => p.eval(`JSON.stringify(__localindex.call('api', [${JSON.stringify(action)}, ${JSON.stringify(payload || {})}]).data)`).then(JSON.parse);

test('renewal desk: what is at stake on each row, the WhatsApp reminder, and a renewal that keeps its new premium', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1440, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval('window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m));');
    await p.eval("document.querySelector('.nav-item[data-view=\"renewals\"]').click()");
    await p.waitFor("document.querySelectorAll('#renewals-table-body .rn-note').length > 0", 10000);
    const desk = (await api(p, 'renewals.list')).renewals;
    const shown = JSON.parse(await p.eval("JSON.stringify([...document.querySelectorAll('#renewals-table-body .rn-note')].map((td) => td.textContent))"));
    assert.deepEqual(shown, desk.map((r) => r.note), 'every row says what is at stake, in the server order');

    // The reminder: text, link, an edit carried into the link, honest copying.
    const first = desk[0];
    await p.eval(`document.getElementById('rn-wa-${first.policyId}').click()`);
    await p.waitFor("document.getElementById('modal-renewal-wa').classList.contains('show') && document.getElementById('rn-wa-text').value.length > 0", 8000);
    assert.match(await p.eval("document.getElementById('rn-wa-text').value"), new RegExp('^Dear ' + first.insuredName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ','));
    if (first.phone) {
      await p.eval("(() => { const t = document.getElementById('rn-wa-text'); t.value += '\\nSee you soon.'; t.dispatchEvent(new Event('input', { bubbles: true })); })()");
      assert.match(decodeURIComponent(await p.eval("document.getElementById('rn-wa-open').href")), /See you soon\.$/);
    }
    const copy = (apiOk, legacy) => p.eval(`(async () => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => ${apiOk} ? Promise.resolve() : Promise.reject(new Error('blocked')) } });
      document.execCommand = () => ${legacy};
      [...document.querySelectorAll('#modal-renewal-wa button')].find((b) => b.textContent === 'Copy message').click();
      await new Promise((r) => setTimeout(r, 50));
      return document.getElementById('rn-wa-status').textContent;
    })()`);
    assert.equal(await copy(false, false), 'Copy was blocked: the text is selected, press Ctrl+C');
    assert.equal(await copy(false, true), 'Message copied');
    assert.equal(await copy(true, false), 'Message copied');
    await p.eval("closeModal('modal-renewal-wa')");

    // Renew through the form with a new premium: the policy keeps it, and the renewal commission is in the ledger.
    await p.eval(`openRenewalModal(${JSON.stringify(first.policyId)}, ${JSON.stringify(first.insuredName)}, ${JSON.stringify(first.grossPremium)})`);
    await p.eval("document.getElementById('ren-amount').value = '31000'; document.getElementById('ren-ref').value = 'UPI-SAMPLE'; document.getElementById('form-record-renewal').requestSubmit();");
    await p.waitFor(`__localindex.call('api', ['policies.get', { id: ${JSON.stringify(first.policyId)} }]).data && JSON.stringify(__localindex.call('api', ['policies.get', { id: ${JSON.stringify(first.policyId)} }]).data).includes('31000')`, 8000);
    const ledger = (await api(p, 'commissions.list')).commissions.filter((c) => c.policyId === first.policyId);
    assert.ok(ledger.some((c) => String(c.term).startsWith('Renewal')), 'the renewal earns its own commission');
    assert.deepEqual(await p.eval('window.__alerts'), [], 'nothing refused');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
