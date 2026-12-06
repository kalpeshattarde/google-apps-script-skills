// "Final count & countdown" on the real page (localindex.html: production Index.html and Code.gs on fakes) in headless
// Chrome. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';

test('countdown: a card per event in server order; lock a final count; message the host; refusals in words', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval('window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m));');
    await p.eval("document.querySelector('.nav-item[data-view=\"countdown\"]').click()");
    await p.waitFor("document.querySelectorAll('#countdown-list .cd-card').length > 0", 10000);

    const board = JSON.parse(await p.eval("JSON.stringify(__localindex.call('api', ['events.countdown', { days: 14 }]).data.events)"));
    assert.deepEqual(JSON.parse(await p.eval("JSON.stringify([...document.querySelectorAll('#countdown-list .cd-card')].map((c) => c.getAttribute('data-event')))")),
      board.map((t) => t.eventId), 'one card per event, soonest first');
    assert.deepEqual(board.map((t) => t.status).sort(), ['At risk', 'Needs attention', 'On track'], 'the sample shows all three');
    const risky = board.find((t) => t.status === 'At risk');
    const card = `document.querySelector('#countdown-list .cd-card[data-event="${risky.eventId}"]')`;
    const text = await p.eval(`${card}.textContent`);
    risky.checks.forEach((c) => assert.ok(text.includes(c.text), 'shows: ' + c.text));
    assert.equal(await p.eval(`${card}.querySelectorAll('.cd-checks li.block').length`), risky.checks.filter((c) => c.severity === 'block').length);

    // Lock its final count from the card.
    await p.eval(`document.getElementById('cd-lock-${risky.eventId}').click()`);
    await p.waitFor("document.getElementById('modal-lock-count').classList.contains('active')", 5000);
    await p.eval("document.getElementById('inp-lock-pax').value = '130'; document.getElementById('form-lock-count').requestSubmit();");
    await p.waitFor(`(${card} || {}).textContent && ${card}.textContent.includes('Final count 130 guests')`, 8000);
    assert.equal(await p.eval(`document.getElementById('cd-lock-${risky.eventId}').textContent`), 'Raise final count');

    // Lowering it is refused, and the reason is shown in words (it used to read "[object Object]").
    await p.eval(`document.getElementById('cd-lock-${risky.eventId}').click()`);
    await p.waitFor("document.getElementById('modal-lock-count').classList.contains('active')", 5000);
    await p.eval("document.getElementById('inp-lock-pax').min = 1; document.getElementById('inp-lock-pax').value = '100'; document.getElementById('form-lock-count').requestSubmit();");
    await p.waitFor('window.__alerts.length > 0', 8000);
    assert.match(await p.eval('window.__alerts[window.__alerts.length - 1]'), /locked at 130 guests and can only go up/);
    await p.eval("closeModal('modal-lock-count')");

    // The host's WhatsApp: the text, the link, an edit carried into the link, and honest copying.
    await p.eval(`document.getElementById('cd-wa-${risky.eventId}').click()`);
    await p.waitFor("document.getElementById('modal-cd-wa').classList.contains('active') && document.getElementById('cd-wa-text').value.length > 0", 8000);
    assert.match(await p.eval("document.getElementById('cd-wa-text').value"), /is confirmed: 130 guests at/);
    assert.ok((await p.eval("document.getElementById('cd-wa-open').href")).startsWith('https://wa.me/'));
    await p.eval("(() => { const t = document.getElementById('cd-wa-text'); t.value += '\\nSee you soon!'; t.dispatchEvent(new Event('input', { bubbles: true })); })()");
    assert.match(decodeURIComponent(await p.eval("document.getElementById('cd-wa-open').href")), /See you soon!$/);
    const copy = (api, legacy) => p.eval(`(async () => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => ${api} ? Promise.resolve() : Promise.reject(new Error('blocked')) } });
      document.execCommand = () => ${legacy};
      [...document.querySelectorAll('#modal-cd-wa button')].find((b) => b.textContent === 'Copy message').click();
      await new Promise((r) => setTimeout(r, 50));
      const t = document.getElementById('cd-wa-text');
      return JSON.stringify({ said: document.getElementById('cd-wa-status').textContent, selected: document.activeElement === t && t.selectionEnd - t.selectionStart === t.value.length });
    })()`).then(JSON.parse);
    assert.deepEqual(await copy(false, false), { said: 'Copy was blocked: the text is selected, press Ctrl+C', selected: true });
    assert.equal((await copy(false, true)).said, 'Message copied');
    assert.equal((await copy(true, false)).said, 'Message copied');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
