// The OPD queue on the real page (localindex.html: production Index.html + Code.gs on fakes) in headless Chrome:
// "Call next" per doctor, and the waiting-room token screen. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';

test('OPD queue: call the next token per doctor; the waiting-room screen shows token numbers, never names', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const text = (sel) => p.eval(`(document.querySelector(${J(sel)}) || {}).innerText || ''`);
  const click = async (sel) => assert.equal(await p.eval(`(() => { const e = document.querySelector(${J(sel)}); if (!e) return false; e.click(); return true; })()`), true, sel);
  const card = (doctor) => `[...document.querySelectorAll('#opd-strip .opd-doc')].find((c) => c.innerText.includes(${J(doctor)}))`;
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await click('[data-view="queue"]');
    await p.waitFor("document.querySelectorAll('#opd-strip .opd-doc').length === 3", 10000);

    // The sample clinic: Dr. Amitav Ghosh has token 1 checked in and nobody inside; Dr. Shalini Nair's patient has not arrived.
    assert.match(await p.eval(`${card('Amitav Ghosh')}.innerText`), /Waiting:\s*1/);
    assert.equal(await p.eval(`${card('Shalini Nair')}.querySelector('[data-callnext]').disabled`), true, 'nothing to call where nobody has arrived');

    await p.eval(`${card('Amitav Ghosh')}.querySelector('[data-callnext]').click()`);
    await p.waitFor("/can go in to Dr\\. Amitav Ghosh/.test(document.getElementById('opd-status').textContent)", 10000);
    assert.match(await text('#opd-status'), /Token #1 \(Meera Krishnan\) can go in to Dr\. Amitav Ghosh, MS \(Ortho\)\./);
    await p.waitFor(`${card('Amitav Ghosh')}.querySelector('.tok').textContent === '1'`, 10000);
    assert.match(await p.eval(`${card('Amitav Ghosh')}.innerText`), /Waiting:\s*nobody/);

    // The screen for the waiting-room TV.
    await click('#btn-waiting-screen');
    await p.waitFor("document.getElementById('wr-screen').classList.contains('open') && document.querySelectorAll('#wr-grid .wr-doc').length === 3", 10000);
    await p.waitFor("/now serving/i.test(document.getElementById('wr-screen').innerText)", 10000); // after the switch to full screen; the label is drawn in capitals
    const screen = await text('#wr-screen');
    assert.equal(await text('#wr-title'), 'OPD', 'no business name saved in the sample clinic, and no made-up one');
    assert.equal(await p.eval(`[...document.querySelectorAll('#wr-grid .wr-doc')].find((c) => c.innerText.includes('Amitav Ghosh')).querySelector('.now').textContent`), '1');
    for (const name of ['Meera Krishnan', 'Rajesh Sharma', 'Aarav Patel', '9155']) assert.ok(!screen.includes(name), 'not on the public screen: ' + name);
    await p.viewport(390, 844, true);
    assert.equal(await p.eval('document.getElementById("wr-screen").scrollWidth <= innerWidth + 1'), true, 'the screen fits a phone without sideways scrolling');
    await p.eval("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))");
    assert.equal(await p.eval("document.getElementById('wr-screen').classList.contains('open')"), false, 'Escape closes it');

    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
