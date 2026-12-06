// "Documents to chase" on the real page (localindex.html: production Index.html and Code.gs on fakes) in headless
// Chrome. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';

test('documents to chase: one card per client, soonest first; one WhatsApp with the whole list', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval("document.querySelector('[data-view=\"chase\"]').click()");
    await p.waitFor("document.querySelectorAll('#view-chase .chase-card').length > 0", 10000);
    const rows = JSON.parse(await p.eval("JSON.stringify(__localindex.call('api', ['compliance.chase.list', {}]).data.rows)"));
    assert.equal(await p.eval("document.querySelectorAll('#view-chase .chase-card').length"), rows.length, 'a card per client');
    assert.deepEqual(await p.eval("JSON.stringify([...document.querySelectorAll('#view-chase .chase-card')].map((c) => c.getAttribute('data-client')))").then(JSON.parse),
      rows.map((r) => r.clientId), 'in the order of the server: soonest due first');
    assert.equal(await p.eval('document.getElementById("period-filter").hidden'), true, 'the list covers every open return, not one month');

    // The full list for the first client, ready in WhatsApp.
    const first = rows[0];
    await p.eval(`document.getElementById('chase-${first.clientId}').click()`);
    await p.waitFor("document.getElementById('dialog').classList.contains('open') && !!document.getElementById('chase-text')", 8000);
    const text = await p.eval("document.getElementById('chase-text').value");
    assert.match(text, new RegExp('needs these documents for ' + first.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    first.filings[0].missing.forEach((m) => assert.ok(text.includes('- ' + m), 'lists ' + m));
    const href = await p.eval("(document.getElementById('chase-open') || {}).href || ''");
    assert.ok(href.startsWith('https://wa.me/'), 'opens WhatsApp: ' + href.slice(0, 40));
    await p.eval("(() => { const t = document.getElementById('chase-text'); t.value += '\\nThank you!'; t.dispatchEvent(new Event('input', { bubbles: true })); })()");
    assert.match(decodeURIComponent(await p.eval("document.getElementById('chase-open').href")), /Thank you!$/, 'an edit goes into the WhatsApp link');
    // Copying: "Message copied" only when something was copied. When the browser refuses (it can inside Google's
    // frame), the older copy command is tried on the selected text; if that fails too, the text stays selected for Ctrl+C.
    const copy = (api, legacy) => p.eval(`(async () => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => ${api} ? Promise.resolve() : Promise.reject(new Error('blocked')) } });
      document.execCommand = () => ${legacy};
      [...document.querySelectorAll('#dialog button')].find((b) => b.textContent === 'Copy message').click();
      await new Promise((r) => setTimeout(r, 50));
      const t = document.getElementById('chase-text');
      return JSON.stringify({ toast: (document.querySelector('.toast') || {}).textContent, selected: document.activeElement === t && t.selectionEnd - t.selectionStart === t.value.length });
    })()`).then(JSON.parse);
    assert.deepEqual(await copy(false, false), { toast: 'Copy was blocked: the text is selected, press Ctrl+C', selected: true }, 'both refused: selected for Ctrl+C');
    assert.deepEqual(await copy(false, true), { toast: 'Message copied', selected: true }, 'the older copy command still copies');
    assert.equal((await copy(true, false)).toast, 'Message copied');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
