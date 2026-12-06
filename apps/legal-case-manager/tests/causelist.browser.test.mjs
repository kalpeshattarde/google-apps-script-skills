// The Cause List tab on the real page (localindex.html: production Index.html and Code.gs on fakes) in headless
// Chrome. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';

test('cause list: a chosen day by court and item, printable; the next court day by default', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval("document.querySelector('.nav-tab[data-tab=\"cause-list\"]').click()");
    await p.waitFor("/Cause list ·/.test(document.getElementById('cl-title').textContent)", 10000);
    assert.match(await p.eval("document.getElementById('cl-date').value"), /^\d{4}-\d{2}-\d{2}$/, 'a day is chosen by default');

    // Show the day of a sample hearing.
    const h = JSON.parse(await p.eval("JSON.stringify(__localindex.call('api', ['hearings.list', {}]).data[0])"));
    await p.eval(`(() => { const i = document.getElementById('cl-date'); i.value = ${J(h.hearingDate)}; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await p.waitFor(`document.getElementById('cl-body').textContent.includes(${J(h.caseNumber)})`, 10000);
    assert.match(await p.eval("document.querySelector('#cl-body .cl-court').textContent"), /\S/, 'grouped under its court');

    // Print: only the list is printed, and the page is back to normal afterwards.
    await p.eval("window.__printed = 0; window.__printClass = null; window.print = () => { window.__printed++; window.__printClass = document.body.classList.contains('print-cause-list'); };");
    await p.eval("document.getElementById('cl-print').click()");
    assert.deepEqual([await p.eval('window.__printed'), await p.eval('window.__printClass')], [1, true]);
    assert.equal(await p.eval("document.body.classList.contains('print-cause-list')"), false);
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
