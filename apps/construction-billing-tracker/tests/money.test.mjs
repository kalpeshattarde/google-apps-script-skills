// Advance recovery, the work-order limit, part payments with TDS, and "Money with clients" in AKcelerateHQ Construction
// Measurement & Subcontractor Billing Tracker (src/Code.gs, ConstructionModule), on in-memory fakes through the same
// api() entry point the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function office() {
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  env.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const today = env.run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')");
  const day = (n) => {
    const p = today.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  };
  let n = 0;
  const contract = (o) => ok('contracts.create', Object.assign({ projectName: 'Sample Site ' + (++n), clientName: 'Sample Developer ' + n, workPackage: 'Civil works',
    workOrderValue: 1000000, retentionRate: 5, advanceRecoveryRate: 10 }, o));
  // One approved measurement worth `amount` (1 no x amount), then an RA bill for it.
  const bill = (c, amount, extra) => {
    ok('mb.create', { contractId: c.id, itemDescription: 'Sample item', unit: 'nos', nos: 1, quantity: 1, rate: amount, verificationStatus: 'Approved for Billing' });
    return ok('rabills.generate', Object.assign({ contractId: c.id }, extra));
  };
  return { env, api, ok, today, day, contract, bill, as: (u) => { user = u; } };
}

test('advance recovery stops at the advance actually given; with no advance, nothing is deducted', () => {
  const o = office();
  const none = o.contract({});
  assert.equal(o.bill(none, 100000).advanceDeduction, 0, 'no advance given: nothing to recover');
  const some = o.contract({ mobilisationAdvance: 15000 });
  assert.deepEqual([o.bill(some, 100000), o.bill(some, 100000), o.bill(some, 100000)].map((b) => b.advanceDeduction), [10000, 5000, 0]);
  const c = o.ok('contracts.get', { id: some.id });
  assert.equal((c.contract || c).advanceRecovered, 15000);
});

test('no billing past the work order until it is amended', () => {
  const o = office();
  const c = o.contract({ workOrderValue: 150000 });
  o.bill(c, 100000);
  const over = o.api('mb.create', { contractId: c.id, itemDescription: 'Extra item', unit: 'nos', nos: 1, quantity: 1, rate: 80000, verificationStatus: 'Approved for Billing' });
  assert.equal(over.ok, true);
  const refused = o.api('rabills.generate', { contractId: c.id });
  assert.equal(refused.error.code, 'CONFLICT');
  assert.equal(refused.error.message, 'This bill (₹80,000) takes the work billed to ₹1,80,000, above the work order of ₹1,50,000. Amend the work order for the extra items first.');
  o.ok('contracts.update', { id: c.id, workOrderValue: 200000 });
  assert.equal(o.ok('rabills.generate', { contractId: c.id }).grossAmount, 80000);
});

test('a bill is paid in parts, with TDS; it is Paid only when it is all in, and never over', () => {
  const o = office();
  const c = o.contract({});
  const b = o.bill(c, 100000); // net payable: 100000 - 5% retention + 18% GST = 113000
  assert.equal(b.netPayable, 113000);
  o.ok('rabills.certify', { id: b.id });
  const part = o.ok('rabills.recordPayment', { id: b.id, amountReceived: 60000, tdsDeducted: 2000, paymentReference: 'NEFT-1' });
  assert.deepEqual([part.status, part.amountReceived, part.tdsDeducted], ['Part Paid', 60000, 2000]);
  assert.match(o.api('rabills.recordPayment', { id: b.id, amountReceived: 60000 }).error.message, /more than the ₹51,000 still due/);
  const rest = o.ok('rabills.recordPayment', { id: b.id, paymentReference: 'NEFT-2' });
  assert.deepEqual([rest.status, rest.amountReceived], ['Paid', 111000]);
  assert.equal(o.api('rabills.recordPayment', { id: b.id, amountReceived: 1 }).error.code, 'CONFLICT');
});

test('money with clients: bills waiting, certified but unpaid, unbilled work, retention due back, advance not recorded', () => {
  const o = office();
  const c = o.contract({ projectName: 'Sample Tower', mobilisationAdvance: 50000 });
  const waiting = o.bill(c, 100000, { submittedDate: o.day(-20) });
  const unpaid = o.bill(c, 200000, { submittedDate: o.day(-80) });
  o.ok('rabills.certify', { id: unpaid.id, certifiedDate: o.day(-65) });
  o.ok('mb.create', { contractId: c.id, itemDescription: 'Approved, not billed', unit: 'nos', nos: 1, quantity: 1, rate: 30000, verificationStatus: 'Approved for Billing' });
  o.ok('contracts.update', { id: c.id, completedOn: o.day(-400), dlpMonths: 12 });

  // A contract from before v0.2.0: no advance amount recorded, so every bill deducts by the rate.
  o.env.run(`Db.create('SiteContracts', { id: 'SC-OLD', projectName: 'Older Site', clientName: 'Sample Developer Old', workPackage: 'Civil works', workOrderValue: 1000000,
    retentionRate: 5, advanceRecoveryRate: 10, totalBilled: 0, totalRetentionHeld: 0, status: 'Active', startDate: '2026-01-01' })`);
  const old = o.bill({ id: 'SC-OLD' }, 100000);
  assert.equal(old.advanceDeduction, 10000, 'as before, for a contract that never recorded its advance');

  const board = o.ok('money.board', {});
  const card = board.cards.find((x) => x.contractId === c.id);
  const done = o.day(-400).split('-').map(Number);
  const due = new Date(Date.UTC(done[0], done[1] - 1 + 12, done[2])).toISOString().slice(0, 10);
  const nice = (d) => Number(d.slice(8)) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(d.slice(5, 7)) - 1] + ' ' + d.slice(0, 4);
  assert.equal(card.status, 'At risk');
  assert.deepEqual(card.checks.map((x) => [x.severity, x.text]), [
    ['warn', waiting.billNumber + ' (₹1,03,000) waiting for certification for 20 days'],
    ['block', unpaid.billNumber + ': ₹2,06,000 certified 65 days ago, not paid'],
    ['warn', '₹30,000 of approved measurements not billed yet'],
    ['block', 'Retention ₹15,000 due for release since ' + nice(due) + ': claim it']
  ]);
  assert.equal(card.advanceNote, 'Advance ₹50,000: ₹20,000 still to recover');
  assert.deepEqual([card.awaiting, card.unpaid, card.retentionHeld, card.readyToBill], [103000, 206000, 15000, 30000]);
  const older = board.cards.find((x) => x.contractId === 'SC-OLD');
  assert.equal(older.checks[0].text, 'Mobilisation advance not recorded: every bill deducts 10% as advance recovery');
  o.ok('contracts.update', { id: 'SC-OLD', mobilisationAdvance: 25000 });
  assert.equal(o.ok('money.board', {}).cards.find((x) => x.contractId === 'SC-OLD').advanceNote, 'Advance ₹25,000: ₹15,000 still to recover', 'what was deducted counts as recovered');

  o.as('viewer@example.com');
  assert.equal(o.api('money.board', {}).ok, true, 'a viewer sees the board');
  assert.equal(o.api('rabills.recordPayment', { id: waiting.id, amountReceived: 1 }).error.code, 'FORBIDDEN');
});
