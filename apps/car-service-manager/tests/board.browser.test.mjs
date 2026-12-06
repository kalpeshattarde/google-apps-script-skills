// "Delivery Board" on the real page (localindex.html: production Index.html and Code.gs on fakes) in headless Chrome.
// Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';

test('delivery board: cards in server order by group; record an approval; move a promise; message the customer', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval('window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m));');
    await p.eval("document.querySelector('.nav-item[data-view=\"board\"]').click()");
    await p.waitFor("document.querySelectorAll('#board-list .db-card').length > 0", 10000);

    const board = JSON.parse(await p.eval("JSON.stringify(__localindex.call('api', ['garage.board', {}]).data)"));
    assert.deepEqual(JSON.parse(await p.eval("JSON.stringify([...document.querySelectorAll('#board-list .db-card')].map((c) => c.getAttribute('data-jc')))")),
      board.cards.map((c) => c.id), 'one card per open job card, in the server order');
    assert.deepEqual(JSON.parse(await p.eval("JSON.stringify([...document.querySelectorAll('#board-list .db-group')].map((g) => g.getAttribute('data-group')))")),
      board.groups.filter((g) => board.cards.some((c) => c.group === g)), 'groups in order, empty ones left out');

    // Record the customer's approval on a card that has no approved estimate (or is over it).
    const needs = board.cards.find((c) => c.overBy || !c.approved);
    assert.ok(needs, 'the sample has a job card without an approved estimate');
    await p.eval(`document.getElementById('db-approve-${needs.id}').click()`);
    await p.waitFor("document.getElementById('modal-approve-estimate').classList.contains('active')", 5000);
    await p.eval("document.getElementById('approve-amount').value = '9000'; document.getElementById('approve-save').click();");
    await p.waitFor(`(document.querySelector('#board-list .db-card[data-jc="${needs.id}"]') || {}).textContent && document.querySelector('#board-list .db-card[data-jc="${needs.id}"]').textContent.includes('approved ₹9,000')`, 8000);

    // Move a promise date: the card keeps the first promise and counts the move.
    const movable = board.cards.find((c) => c.group !== 'Ready for pickup');
    const day = (n) => { const q = board.today.split('-').map(Number); return new Date(Date.UTC(q[0], q[1] - 1, q[2] + n)).toISOString().slice(0, 10); };
    await p.eval(`document.getElementById('db-promise-${movable.id}').click()`);
    await p.waitFor("document.getElementById('modal-repromise').classList.contains('active')", 5000);
    await p.eval(`document.getElementById('repromise-date').value = '${day(5)}'; document.getElementById('repromise-reason').value = 'Part on order'; document.getElementById('repromise-save').click();`);
    await p.waitFor(`(document.querySelector('#board-list .db-card[data-jc="${movable.id}"]') || {}).textContent && document.querySelector('#board-list .db-card[data-jc="${movable.id}"]').textContent.includes('moved 1 time')`, 8000);
    assert.deepEqual(await p.eval('window.__alerts'), [], 'nothing refused');

    // The customer's WhatsApp, with an edit carried into the link, and honest copying.
    await p.eval(`document.getElementById('db-wa-${movable.id}').click()`);
    await p.waitFor("document.getElementById('modal-board-wa').classList.contains('active') && document.getElementById('board-wa-text').value.length > 0", 8000);
    assert.match(await p.eval("document.getElementById('board-wa-text').value"), /^Dear .+,\n\nYour /);
    assert.ok((await p.eval("document.getElementById('board-wa-open').href")).startsWith('https://wa.me/'));
    await p.eval("(() => { const t = document.getElementById('board-wa-text'); t.value += '\\nCall us anytime.'; t.dispatchEvent(new Event('input', { bubbles: true })); })()");
    assert.match(decodeURIComponent(await p.eval("document.getElementById('board-wa-open').href")), /Call us anytime\.$/);
    const copy = (api, legacy) => p.eval(`(async () => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => ${api} ? Promise.resolve() : Promise.reject(new Error('blocked')) } });
      document.execCommand = () => ${legacy};
      [...document.querySelectorAll('#modal-board-wa button')].find((b) => b.textContent === 'Copy message').click();
      await new Promise((r) => setTimeout(r, 50));
      const t = document.getElementById('board-wa-text');
      return JSON.stringify({ said: document.getElementById('board-wa-status').textContent, selected: document.activeElement === t && t.selectionEnd - t.selectionStart === t.value.length });
    })()`).then(JSON.parse);
    assert.deepEqual(await copy(false, false), { said: 'Copy was blocked: the text is selected, press Ctrl+C', selected: true });
    assert.equal((await copy(false, true)).said, 'Message copied');
    assert.equal((await copy(true, false)).said, 'Message copied');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
