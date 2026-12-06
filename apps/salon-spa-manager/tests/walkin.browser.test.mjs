// The walk-in board and the double-booking refusal on the real page (localindex.html: production Index.html and
// Code.gs on fakes) in headless Chrome. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';

test('walk-in now: the board shows who is free; "Book walk-in" fills the form; the same slot twice is refused with the next free time', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const val = (id) => p.eval(`document.getElementById(${J(id)}).value`);
  const set = (id, v) => p.eval(`(() => { const e = document.getElementById(${J(id)}); e.value = ${J(v)}; e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  const toasts = () => p.eval("[...document.querySelectorAll('#toast-container .toast')].map((t) => t.textContent).join(' | ')");
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.waitFor("document.querySelectorAll('#walkin-grid .walkin').length === 4", 10000);
    // The sample salon: the nail stylist's only appointment is done, so she is free whatever the time of day;
    // the spa therapist is on a break.
    const card = (name) => `[...document.querySelectorAll('#walkin-grid .walkin')].find((c) => c.innerText.includes(${J(name)}))`;
    const nails = await p.eval("JSON.stringify(__localindex.call('api', ['stylists.list', {}]).data.find((s) => /Nail/.test(s.chairStation)))").then(JSON.parse);
    assert.match(await p.eval(`${card(nails.name)}.innerText`), /free now/i);
    const spa = await p.eval("JSON.stringify(__localindex.call('api', ['stylists.list', {}]).data.find((s) => /Spa/.test(s.chairStation)))").then(JSON.parse);
    assert.match(await p.eval(`${card(spa.name)}.innerText`), /on break/i);
    assert.equal(await p.eval(`!!${card(spa.name)}.querySelector('[data-walkin]')`), false, 'no walk-in button for someone on a break');

    // Book a walk-in from the board: the form gets the stylist, her chair, today and the next five minutes.
    await p.eval(`${card(nails.name)}.querySelector('[data-walkin]').click()`);
    await p.waitFor("document.getElementById('modal-book').classList.contains('active')", 5000);
    assert.equal(await val('m-book-stylist'), nails.id);
    assert.equal(await val('m-book-station'), nails.chairStation);
    assert.match(await val('m-book-time'), /^\d{1,2}:\d{2} (AM|PM)$/);
    const slot = await val('m-book-time');
    await set('m-book-name', 'Walk-in Sample');
    await set('m-book-phone', '+91 55500 03001');
    await p.eval("(() => { const s = document.getElementById('m-book-service'); s.selectedIndex = 1; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await p.eval("document.querySelector('#modal-book .btn-primary').click()");
    await p.waitFor("/booked!/.test([...document.querySelectorAll('#toast-container .toast')].map((t) => t.textContent).join(' '))", 8000);

    // The same stylist at the same time again: refused, with when she is free next.
    await p.eval(`${card(nails.name)}.querySelector('[data-walkin]') ? ${card(nails.name)}.querySelector('[data-walkin]').click() : openBookModal()`);
    await p.waitFor("document.getElementById('modal-book').classList.contains('active')", 5000);
    await set('m-book-stylist', nails.id);
    await set('m-book-time', slot);
    await set('m-book-name', 'Second Walk-in');
    await set('m-book-phone', '+91 55500 03002');
    await p.eval("(() => { const s = document.getElementById('m-book-service'); s.selectedIndex = 1; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
    await p.eval("document.querySelector('#modal-book .btn-primary').click()");
    await p.waitFor("/Next free:/.test([...document.querySelectorAll('#toast-container .toast')].map((t) => t.textContent).join(' '))", 8000);
    assert.match(await toasts(), new RegExp(nails.name + ' is booked .*Next free: \\d{1,2}:\\d{2} (AM|PM)\\.'));
    assert.equal(await p.eval("document.getElementById('modal-book').classList.contains('active')"), true, 'the form stays open to pick another time');

    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
