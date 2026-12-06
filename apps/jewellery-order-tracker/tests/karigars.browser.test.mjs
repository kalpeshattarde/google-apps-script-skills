// "Gold with Karigars" and the metal, payment and gemstone dialogs on the real page (localindex.html: production
// Index.html and Code.gs on fakes) in headless Chrome. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const api = (p, action, payload) => p.eval(`JSON.stringify(__localindex.call('api', [${JSON.stringify(action)}, ${JSON.stringify(payload || {})}]).data)`).then(JSON.parse);

test('gold with karigars, and the issue-metal, payment and gemstone buttons that used to do nothing', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval('window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m));');

    // The board: a card per karigar in the server order, the piece due soon flagged.
    await p.eval("document.querySelector('.nav-item[data-view=\"karigars\"]').click()");
    await p.waitFor("document.querySelectorAll('#karigar-list .kg-card').length > 0", 10000);
    let board = await api(p, 'karigars.board');
    assert.deepEqual(JSON.parse(await p.eval("JSON.stringify([...document.querySelectorAll('#karigar-list .kg-card')].map((c) => c.getAttribute('data-karigar')))")),
      board.karigars.map((k) => k.karigarName));
    assert.ok(board.karigars.some((k) => k.status === 'At risk'), 'the sample ring is due in 2 days and still at the bench');
    const text = await p.eval("document.getElementById('karigar-list').textContent");
    board.karigars.flatMap((k) => k.open.flatMap((j) => j.checks)).forEach((c) => assert.ok(text.includes(c.text), 'shows: ' + c.text));
    board.karigars.flatMap((k) => k.recover).forEach((r) => assert.ok(text.includes(r.text), 'shows: ' + r.text));

    // Close the ring's job from its card.
    const ring = board.karigars.flatMap((k) => k.open).find((j) => j.checks.some((c) => c.severity === 'block'));
    await p.eval(`document.getElementById('kg-return-${ring.id}').click()`);
    await p.waitFor("document.getElementById('modal-metal-return').classList.contains('active')", 5000);
    await p.eval(`document.getElementById('kg-return-weight').value = '${ring.issued - 0.2}'; document.getElementById('kg-return-complete').checked = true; document.getElementById('kg-return-save').click();`);
    await p.waitFor(`!document.getElementById('kg-return-${ring.id}')`, 8000);
    board = await api(p, 'karigars.board');
    assert.ok(board.karigars.every((k) => k.open.every((j) => j.id !== ring.id)), 'the job is closed');

    // Issue metal: the button opens a dialog, and the new job is on the board.
    await p.eval("document.querySelector('.nav-item[data-view=\"metal\"]').click(); openRecordMetalModal();");
    await p.waitFor("document.getElementById('modal-issue-metal').classList.contains('active') && document.getElementById('mtl-order').options.length > 0", 5000);
    await p.eval("document.getElementById('mtl-weight').value = '12.5'; document.getElementById('mtl-karigar').value = 'Sample Karigar New'; document.getElementById('mtl-allowed').value = '0.3'; document.querySelector('#form-issue-metal button[type=submit]').click();");
    await p.waitFor("!document.getElementById('modal-issue-metal').classList.contains('active')", 8000);
    board = await api(p, 'karigars.board');
    assert.deepEqual(board.karigars.find((k) => k.karigarName === 'Sample Karigar New').open.map((j) => [j.issued, j.held]), [[12.5, 12.5]]);

    // Record a payment: the button opens a dialog with the balance, and the balance goes down.
    const before = (await api(p, 'orders.list')).find((o) => o.balanceDue > 0);
    await p.eval("openRecordPaymentModal();");
    await p.waitFor("document.getElementById('modal-record-payment').classList.contains('active')", 5000);
    await p.eval(`document.getElementById('pay-order').value = ${JSON.stringify(before.id)}; document.getElementById('pay-order').onchange(); document.getElementById('pay-amount').value = '1000'; document.querySelector('#form-record-payment button[type=submit]').click();`);
    await p.waitFor("!document.getElementById('modal-record-payment').classList.contains('active')", 8000);
    assert.equal((await api(p, 'orders.list')).find((o) => o.id === before.id).balanceDue, before.balanceDue - 1000);

    // Add a gemstone lot.
    const gemsBefore = (await api(p, 'records.list', { table: 'Gemstones' })).rows.length;
    await p.eval("openAddGemstoneModal();");
    await p.waitFor("document.getElementById('modal-add-gem').classList.contains('active')", 5000);
    await p.eval("document.getElementById('gem-type').value = 'Natural Ruby'; document.getElementById('gem-carats').value = '0.8'; document.getElementById('gem-value').value = '25000'; document.querySelector('#form-add-gem button[type=submit]').click();");
    await p.waitFor("!document.getElementById('modal-add-gem').classList.contains('active')", 8000);
    assert.equal((await api(p, 'records.list', { table: 'Gemstones' })).rows.length, gemsBefore + 1);

    // A refused delivery says why in words (it used to read "[object Object]").
    const unweighed = (await api(p, 'orders.list')).find((o) => !(o.actualNetGoldWeight > 0));
    await p.eval(`changeOrderStage(${JSON.stringify(unweighed.id)}, 'Delivered')`);
    await p.waitFor('window.__alerts.length > 0', 8000);
    assert.match(await p.eval('window.__alerts[window.__alerts.length - 1]'), /Weigh and finalise the piece first/);
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
