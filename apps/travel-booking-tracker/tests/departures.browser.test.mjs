// "Departure Readiness" on the real page (localindex.html: production Index.html and Code.gs on fakes) in headless
// Chrome. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';

test('departure readiness: a card per trip with its status and issues; the WhatsApp asks for what is missing', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval("document.querySelector('[data-view=\"departures\"]').click()");
    await p.waitFor("document.querySelectorAll('#view-departures .trip-card').length > 0", 10000);
    const trips = JSON.parse(await p.eval("JSON.stringify(__localindex.call('api', ['travel.departures.list', { days: 45 }]).data.trips)"));
    assert.deepEqual(JSON.parse(await p.eval("JSON.stringify([...document.querySelectorAll('#view-departures .trip-card')].map((c) => c.getAttribute('data-booking')))")),
      trips.map((t) => t.bookingId), 'one card per trip, soonest first');
    const withIssues = trips.find((t) => t.canMessage);
    assert.ok(withIssues, 'the sample agency has a trip that needs something from the client');
    const card = `document.querySelector('#view-departures .trip-card[data-booking="${withIssues.bookingId}"]')`;
    assert.match(await p.eval(`${card}.innerText`), new RegExp(withIssues.status, 'i'));
    const cardText = await p.eval(`${card}.textContent`);
    withIssues.issues.forEach((i) => assert.ok(cardText.includes(i.text), 'shows: ' + i.text));
    assert.equal(await p.eval(`${card}.querySelectorAll('.trip-issues li').length`), withIssues.issues.length);

    await p.eval(`document.getElementById('trip-${withIssues.bookingId}').click()`);
    await p.waitFor("document.getElementById('dialog').classList.contains('open') && !!document.getElementById('trip-text')", 8000);
    const text = await p.eval("document.getElementById('trip-text').value");
    assert.match(text, new RegExp('Your ' + withIssues.destination.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' trip leaves on'));
    assert.ok((await p.eval("(document.getElementById('trip-open') || {}).href || ''")).startsWith('https://wa.me/'), 'opens WhatsApp');
    // Copying: "Message copied" only when something was copied. When the browser refuses (it can inside Google's
    // frame), the older copy command is tried on the selected text; if that fails too, the text stays selected for Ctrl+C.
    const copy = (api, legacy) => p.eval(`(async () => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => ${api} ? Promise.resolve() : Promise.reject(new Error('blocked')) } });
      document.execCommand = () => ${legacy};
      [...document.querySelectorAll('#dialog button')].find((b) => b.textContent === 'Copy message').click();
      await new Promise((r) => setTimeout(r, 50));
      const t = document.getElementById('trip-text');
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
