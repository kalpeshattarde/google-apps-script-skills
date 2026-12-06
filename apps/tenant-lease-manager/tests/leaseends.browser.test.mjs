// The Lease Ends desk on the real page (localindex.html: production Index.html and Code.gs on fakes) in headless Chrome:
// a tenant on notice moves out and their deposit is settled through the dialogs; a lease to decide on is renewed at its
// escalated rent; a payment larger than the balance is refused in words. Also at phone width. Local, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';
const J = JSON.stringify;
const api = (p, action, payload) => p.eval(`JSON.stringify(__localindex.call('api', [${J(action)}, ${J(payload || {})}]).data)`).then(JSON.parse);
const cardsShown = (p) => p.eval("JSON.stringify([...document.querySelectorAll('#le-list .le-card')].map((c) => c.getAttribute('data-kind') + ' ' + c.getAttribute('data-lease')))").then(JSON.parse);
const toast = (p) => p.eval("document.getElementById('toast-msg').textContent");

test('lease ends: move-out and deposit settlement, renewal at the escalated rent, a refused payment explained', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    await p.eval('window.confirm = () => true;');
    await p.eval("document.querySelector('[data-view=\"leaseends\"]').click()");
    await p.waitFor("document.querySelectorAll('#le-list .le-card').length > 0", 10000);

    let board = await api(p, 'leaseends.board');
    assert.deepEqual(await cardsShown(p), board.cards.map((c) => c.kind + ' ' + c.leaseId), 'a card per tenancy, in the server\'s order');
    const text = await p.eval("document.getElementById('le-list').textContent");
    board.cards.forEach((c) => assert.ok(text.includes(c.next), 'shows: ' + c.next));
    const leaving = board.cards.find((c) => c.kind === 'moving-out');
    const deciding = board.cards.find((c) => c.kind === 'decide');
    assert.ok(leaving && deciding, 'the samples have a tenant on notice and a lease to decide on');

    // The tenant on notice hands the keys back today.
    await p.eval(`document.querySelector('.le-card[data-lease=${J(leaving.leaseId)}] .btn-primary').click()`);
    await p.waitFor("document.getElementById('modal-lease-step').classList.contains('active')", 5000);
    assert.equal(await p.eval("document.getElementById('lease-step-title').textContent"), 'Record Move-out');
    await p.eval("document.querySelector('#form-lease-step button[type=submit]').click()");
    await p.waitFor("!document.getElementById('modal-lease-step').classList.contains('active')", 8000);
    await p.waitFor(`!!document.querySelector('.le-card[data-kind="settle"][data-lease=${J(leaving.leaseId)}]')`, 8000);

    // Settle the deposit: the dialog shows what the server will do, with the tenant's repairs as the damages.
    await p.eval(`document.querySelector('.le-card[data-lease=${J(leaving.leaseId)}] .btn-primary').click()`);
    await p.waitFor("document.getElementById('modal-settle-deposit').classList.contains('active')", 5000);
    const preview1 = await api(p, 'deposits.preview', { depositId: leaving.depositId });
    assert.equal(Number(await p.eval("document.getElementById('settle-dep-damages').value")), preview1.repairsTotal, 'the tenant\'s repairs are offered as the damages');
    const sum = await p.eval("document.getElementById('settle-dep-sum').textContent");
    assert.ok(sum.includes('Refund to the tenant'), sum);
    await p.eval("document.querySelector('#form-settle-deposit button[type=submit]').click()");
    await p.waitFor("!document.getElementById('modal-settle-deposit').classList.contains('active')", 8000);
    const deposit = (await api(p, 'deposits.list')).deposits.find((d) => d.id === leaving.depositId);
    assert.equal(deposit.netRefundable, preview1.refund);
    assert.ok(['Refunded & Closed', 'Adjusted & Closed'].includes(deposit.status), deposit.status);
    const rents = (await api(p, 'rentroll.list')).records.filter((r) => r.leaseId === leaving.leaseId);
    assert.ok(rents.every((r) => r.balanceDue === 0 || preview1.stillOwed > 0), 'the deposit paid the rent still due');
    assert.ok(rents.some((r) => r.status === 'Paid from Deposit'));

    // Renew the lease to decide on: the dialog offers the escalated rent and the next term.
    await p.eval("document.querySelector('[data-view=\"leaseends\"]').click()");
    await p.waitFor(`!!document.querySelector('.le-card[data-lease=${J(deciding.leaseId)}]')`, 8000);
    await p.eval(`document.querySelector('.le-card[data-lease=${J(deciding.leaseId)}] .btn-primary').click()`);
    await p.waitFor("document.getElementById('modal-renew').classList.contains('active')", 5000);
    assert.equal(Number(await p.eval("document.getElementById('renew-rent').value")), deciding.renewalRent);
    assert.equal(await p.eval("document.getElementById('renew-end').value"), deciding.renewalEnd);
    await p.eval("document.querySelector('#form-renew button[type=submit]').click()");
    await p.waitFor("!document.getElementById('modal-renew').classList.contains('active')", 8000);
    board = await api(p, 'leaseends.board');
    assert.equal(board.cards.filter((c) => c.kind === 'decide').length, 0, 'nothing left to decide');
    const next = (await api(p, 'leases.list')).leases.find((l) => l.previousLeaseId === deciding.leaseId);
    assert.equal(next.monthlyRent, deciding.renewalRent);

    // A payment larger than the balance is refused, and the page says why (it used to fail in silence).
    const open = (await api(p, 'rentroll.list')).records.find((r) => r.balanceDue > 0);
    await p.eval("document.querySelector('[data-view=\"rentroll\"]').click()");
    await p.waitFor("document.querySelectorAll('#rentroll-table-body tr').length > 0", 8000);
    await p.eval(`openPayRentModal(${J(open.id)}, ${J(open.tenantName)}, ${open.balanceDue})`);
    assert.equal(await p.eval("document.getElementById('pay-rent-ref').value"), '', 'no invented payment reference');
    await p.eval(`document.getElementById('pay-rent-amount').removeAttribute('max'); document.getElementById('pay-rent-amount').value = ${open.balanceDue + 1000};`);
    await p.eval("document.querySelector('#form-pay-rent button[type=submit]').click()");
    await p.waitFor("document.getElementById('toast-msg').textContent.includes('is more than')", 8000);
    assert.match(await toast(p), /⚠ ₹[\d,]+ is more than the ₹[\d,]+ still due on /);
    assert.equal(await p.eval("document.getElementById('modal-pay-rent').classList.contains('active')"), true, 'the dialog stays open to correct the amount');

    // Phone width: the menu is one row and the page does not scroll sideways.
    await p.viewport(390, 844, true);
    await p.eval("closeModal('modal-pay-rent'); document.querySelector('[data-view=\"leaseends\"]').click()");
    await p.wait(300);
    const phone = JSON.parse(await p.eval("JSON.stringify({ overflow: document.documentElement.scrollWidth - window.innerWidth, menuRow: getComputedStyle(document.querySelector('.nav-menu')).flexDirection })"));
    assert.ok(phone.overflow <= 1, 'no sideways scroll at 390 px: ' + phone.overflow);
    assert.equal(phone.menuRow, 'row');
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
