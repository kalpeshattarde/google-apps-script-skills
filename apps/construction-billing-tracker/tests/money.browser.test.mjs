// "Money with Clients" and the RA payment dialog on the real page (localindex.html: production Index.html and Code.gs on
// fakes) in headless Chrome. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const api = (p, action, payload) => p.eval(`JSON.stringify(__localindex.call('api', [${JSON.stringify(action)}, ${JSON.stringify(payload || {})}]).data)`).then(JSON.parse);

test('money with clients: a card per contract in server order; a part payment through the dialog; work completed', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval("window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m)); window.prompt = () => '2026-01-10'; window.confirm = () => true;");
    await p.eval("document.querySelector('[data-view=\"view-money\"]').click()");
    await p.waitFor("document.querySelectorAll('#mw-list .mw-card').length > 0", 10000);
    let board = await api(p, 'money.board');
    assert.deepEqual(JSON.parse(await p.eval("JSON.stringify([...document.querySelectorAll('#mw-list .mw-card')].map((c) => c.getAttribute('data-contract')))")),
      board.cards.map((c) => c.contractId));
    const text = await p.eval("document.getElementById('mw-list').textContent");
    board.cards.flatMap((c) => c.checks).forEach((c) => assert.ok(text.includes(c.text), 'shows: ' + c.text));
    assert.ok(board.totals.unpaid > 0, 'the sample bill is certified and part paid');

    // Record the rest of the sample bill through the dialog: the bill becomes Paid and the board has nothing unpaid.
    const bills = await api(p, 'rabills.list');
    const open = bills.find((b) => b.status === 'Part Paid');
    await p.eval(`document.querySelector('[data-view="view-bills"]').click(); payRA(${JSON.stringify(open.id)});`);
    await p.waitFor("document.getElementById('modal-ra-payment').style.display === 'flex'", 5000);
    const due = Number(await p.eval("document.getElementById('pay-ra-amount').value"));
    assert.equal(due, Math.round(open.netPayable - open.amountReceived - open.tdsDeducted), 'the dialog offers what is still due');
    await p.eval("document.getElementById('pay-ra-ref').value = 'UTR-SAMPLE-1'; document.querySelector('#form-ra-payment button[type=submit]').click();");
    await p.waitFor("document.getElementById('modal-ra-payment').style.display === 'none'", 8000);
    assert.equal((await api(p, 'rabills.list')).find((b) => b.id === open.id).status, 'Paid');
    board = await api(p, 'money.board');
    assert.equal(board.totals.unpaid, 0);

    // Work completed: the retention now has a date to come back.
    const withRetention = board.cards.find((c) => c.retentionHeld > 0 && !c.completedOn);
    await p.eval(`mwComplete(${JSON.stringify(withRetention.contractId)})`);
    await p.waitFor(`__localindex.call('api', ['money.board', {}]).data.cards.find((c) => c.contractId === ${JSON.stringify(withRetention.contractId)}).completedOn === '2026-01-10'`, 8000);
    assert.deepEqual(await p.eval('window.__alerts'), [], 'nothing refused');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
