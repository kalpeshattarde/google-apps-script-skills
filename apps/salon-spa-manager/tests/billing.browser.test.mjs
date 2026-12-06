// The till on the real page (localindex.html: production Index.html and Code.gs on fakes) in headless Chrome: an
// appointment is billed at its booked amount (shown, not typed) plus extras; "Prepaid package session" pays from the
// client's package; a counter sale keeps its typed amount. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/load-gs.mjs';
import { launch, findBrowser, fileUrl } from './lib/cdp.mjs';

const opts = { skip: findBrowser() ? false : 'no Chrome/Edge found', timeout: 180000 };
const J = JSON.stringify;
const preview = fileUrl(path.join(ROOT, 'localindex.html')) + '?latency=0';

test('the bill form: the booked amount plus extras for an appointment, the package for a prepaid visit, a typed counter sale', opts, async () => {
  const browser = await launch();
  const p = await browser.newPage({ width: 1366, height: 900 });
  const call = (action, payload) => p.eval(`JSON.stringify(__localindex.call('api', [${J(action)}, ${J(payload || {})}]))`).then(JSON.parse);
  const set = (id, v) => p.eval(`(() => { const e = document.getElementById(${J(id)}); e.value = ${J(v)}; e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  const toast = (re) => p.waitFor(`${re}.test([...document.querySelectorAll('#toast-container .toast')].map((t) => t.textContent).join(' '))`, 8000);
  try {
    await p.goto(preview);
    await p.waitFor('window.__localindex && __localindex.ready', 18000);
    const svc = (await call('services.list')).data[0];
    const st = (await call('stylists.list')).data[0];
    const day = (await call('appointments.list')).data.map((a) => a.appointmentDate).sort().pop();
    const booked = await call('appointments.book', { clientName: 'Till Test', clientPhone: '+91 55500 08001', serviceId: svc.id, appointmentDate: day, stylistId: st.id, startTime: '10:40 PM' });
    assert.equal(booked.ok, true, J(booked.error));
    const appt = booked.data;

    // Bill it from the page, with an extra; the amount field is the booked amount and cannot be typed over.
    await p.eval(`openBillForAppt(${J(appt.id)}, ${J(appt.clientId)}, ${J(appt.serviceName)}, ${J(appt.finalAmount)})`);
    assert.equal(await p.eval("document.getElementById('m-bill-total').disabled"), true, 'the booked amount is shown, not typed');
    assert.equal(await p.eval("document.getElementById('m-bill-client').disabled"), true);
    assert.equal(await p.eval("document.getElementById('m-bill-extras-row').style.display"), '', 'extras can be added');
    await set('m-bill-extra', '450');
    await set('m-bill-extra-note', 'Hair serum');
    await set('m-bill-mode', 'Cash');
    await p.eval("submitBill()");
    await toast('/Invoice INV-\\d{4}-\\d{3} generated/');
    const bill = (await call('bills.list', { clientId: appt.clientId })).data[0];
    assert.equal(bill.totalAmount, appt.finalAmount + 450);
    assert.match(bill.itemsSummary, /\+ Hair serum/);

    // A prepaid visit: "Prepaid package session" redeems the client's own package; no bill is made.
    const pkg = await call('packages.buy', { clientId: appt.clientId, packageName: '2x Spa', totalSessions: 2, pricePaid: 3000 });
    assert.equal(pkg.ok, true, J(pkg.error));
    const second = (await call('appointments.book', { clientName: 'Till Test', clientPhone: '+91 55500 08001', serviceId: svc.id, appointmentDate: day, stylistId: st.id, startTime: '11:30 PM' })).data;
    const bills = (await call('bills.list')).data.length;
    await p.eval(`openBillForAppt(${J(second.id)}, ${J(second.clientId)}, ${J(second.serviceName)}, ${J(second.finalAmount)})`);
    await set('m-bill-mode', 'Package Redemption');
    await p.eval("submitBill()");
    await toast(`/Paid from package ${pkg.data.packageCode}: 1 session/`);
    assert.equal((await call('bills.list')).data.length, bills, 'no bill for a prepaid visit');
    assert.equal((await call('appointments.get', { id: second.id })).data.billingStatus, 'Package Redeemed');

    // A counter sale: no appointment, the typed amount, to a client in the form's list.
    const regular = await p.eval("document.querySelector('#m-bill-client option[value]:not([value=\"\"])').value");
    const before = (await call('bills.list')).data.length;
    await p.eval('openBillModal()');
    assert.equal(await p.eval("document.getElementById('m-bill-total').disabled"), false);
    assert.equal(await p.eval("document.getElementById('m-bill-extras-row').style.display"), 'none');
    await set('m-bill-client', regular);
    await set('m-bill-items', 'Shampoo 250 ml');
    await set('m-bill-total', '650');
    await set('m-bill-mode', 'UPI');
    await p.eval("submitBill()");
    await p.waitFor(`__localindex.call('api', ['bills.list', {}]).data.length === ${before + 1}`, 8000);
    const sale = (await call('bills.list', { clientId: regular })).data[0];
    assert.deepEqual([sale.itemsSummary, sale.totalAmount, sale.appointmentId], ['Shampoo 250 ml', 650, '']);
    assert.deepEqual(p.errors, [], 'no script errors');
  } finally {
    await browser.close();
  }
});
