// GST on the bill, the BIS hallmark before handover, refunds, and gold with karigars in AKcelerateHQ Custom Jewellery &
// Made-to-Order Studio Manager (src/Code.gs, JewelleryModule), on in-memory fakes through the same api() entry point
// the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function shop() {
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
  const nice = (d) => Number(d.slice(8)) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(d.slice(5, 7)) - 1] + ' ' + d.slice(0, 4);
  let n = 0;
  // 10 g of 22K at ₹7,000/g with ₹500/g making: ₹75,000 before GST.
  const order = (o) => ok('orders.create', Object.assign({
    customerName: 'Sample Customer ' + (++n), customerPhone: '+91 55500 07' + String(100 + n), ornamentType: 'Sample Bangle',
    metalKarat: '22K Yellow Gold', lockedGoldRate: 7000, estimatedNetGoldWeight: 10, makingChargesType: 'PerGram', makingChargesRate: 500,
    deliveryPromisedDate: day(20)
  }, o));
  return { env, api, ok, today, day, nice, order, as: (u) => { user = u; } };
}

test('the bill carries 3% GST on gold, making and stones; a shop not registered for GST books without it', () => {
  const s = shop();
  const o = s.order({ advancePaid: 20000 });
  assert.deepEqual([o.gstRate, o.gstAmount, o.estimatedTotal, o.balanceDue], [3, 2250, 77250, 57250]);
  assert.equal(s.order({ makingChargesType: 'Percent', makingChargesRate: 10 }).estimatedTotal, Math.round(77000 * 1.03), '10% of the gold value as making');
  assert.equal(s.order({ gstRate: 0 }).estimatedTotal, 75000);
  assert.match(s.api('orders.create', { customerName: 'X', customerPhone: '+91 55500 07999', ornamentType: 'Ring', metalKarat: '22K', lockedGoldRate: 7000, estimatedNetGoldWeight: 5, deliveryPromisedDate: s.day(5), gstRate: 5 }).error.message, /GST on jewellery is 3%/);
  const final = s.ok('orders.reconcileWeights', { orderId: o.id, actualNetGoldWeight: 10.5, hallmarkHuid: 'AB12CD' });
  assert.deepEqual([final.finalTotal, final.balanceDue], [Math.round(78750 * 1.03), Math.round(78750 * 1.03) - 20000], 'final bill on the actual weight, with GST');
});

test('a gold piece is handed over only weighed, hallmarked and paid; a lighter piece leaves a refund due', () => {
  const s = shop();
  const o = s.order({ advancePaid: 80000 }); // more than the final bill will be
  const deliver = () => s.api('orders.updateStage', { orderId: o.id, nextStage: 'Delivered' });
  assert.match(deliver().error.message, /Weigh and finalise the piece first/);
  s.ok('orders.reconcileWeights', { orderId: o.id, actualNetGoldWeight: 9.8 });
  assert.equal(deliver().error.code, 'HALLMARK_REQUIRED');
  assert.match(s.api('orders.reconcileWeights', { orderId: o.id, actualNetGoldWeight: 9.8, hallmarkHuid: 'HM99' }).error.message, /6 letters and digits/);
  const r = s.ok('orders.reconcileWeights', { orderId: o.id, actualNetGoldWeight: 9.8, hallmarkHuid: 'hm9944' });
  const total = Math.round((9.8 * 7000 + 9.8 * 500) * 1.03);
  assert.deepEqual([r.hallmarkHuid, r.finalTotal, r.balanceDue], ['HM9944', total, total - 80000]);
  assert.ok(r.balanceDue < 0, 'the refund due is kept');
  assert.equal(s.ok('orders.updateStage', { orderId: o.id, nextStage: 'Delivered' }).stage, 'Delivered');
  assert.match(s.api('orders.updateStage', { orderId: o.id, nextStage: 'Polishing & Hallmarking' }).error.message, /delivered/);
  assert.match(s.api('orders.updateStage', { orderId: o.id, nextStage: 'Shipped Somewhere' }).error.message, /Unknown stage/);

  const platinum = s.order({ metalKarat: 'PT950 Platinum', advancePaid: 0, gstRate: 0, lockedGoldRate: 3000, makingChargesRate: 0 });
  s.ok('orders.reconcileWeights', { orderId: platinum.id, actualNetGoldWeight: 10 });
  s.ok('payments.record', { orderId: platinum.id, amount: 30000 });
  assert.equal(s.ok('orders.updateStage', { orderId: platinum.id, nextStage: 'Delivered' }).stage, 'Delivered', 'the gold hallmark rule is for gold');
});

test('no made-up design link on a new order, and the promised date in messages is the shop\'s own day', () => {
  const s = shop();
  const o = s.order({ deliveryPromisedDate: s.day(9) });
  const cad = JSON.parse(J(s.env.run("Db.all('CADApprovals')")))[0];
  assert.equal(cad.renderUrl, '', 'no sample link pretending to be the design');
  const t = s.env.run(`JewelleryModule.getWhatsAppTemplates(${J(o.id)})`);
  assert.ok(decodeURIComponent(t.booking).includes(s.day(9)), 'the promised day, not the day before');
  assert.match(s.api('orders.create', { customerName: 'X', customerPhone: '+91 55500 07998', ornamentType: 'Ring', metalKarat: '22K', lockedGoldRate: 7000, estimatedNetGoldWeight: 5 }).error.message, /promised delivery date/);
});

test('gold with karigars: metal stays with the karigar until it comes back; the loss is counted when the job closes', () => {
  const s = shop();
  const soon = s.order({ deliveryPromisedDate: s.day(1) });
  const later = s.order({ deliveryPromisedDate: s.day(30) });
  const issue = (o, karigar, grams, extra) => s.ok('metal.record', Object.assign({ orderId: o.id, txType: 'Issue to Karigar', metalKarat: '22K Yellow Gold', weightIssued: grams, wastageAllowed: 0.25, karigarName: karigar }, extra));
  const ring = issue(soon, 'Sample Karigar A', 10);
  assert.deepEqual([ring.status, ring.actualWastage], ['With Karigar', 0], 'nothing is lost while the piece is at the bench');
  issue(later, 'Sample Karigar B', 20, { txDate: s.day(-20) });

  let board = s.ok('karigars.board', {});
  assert.deepEqual(board.karigars.map((k) => [k.karigarName, k.heldFine, k.status]), [['Sample Karigar B', 18.32, 'Needs attention'], ['Sample Karigar A', 9.16, 'At risk']]);
  const a = board.karigars[1];
  assert.equal(a.open[0].checks[0].text, 'Customer delivery ' + s.nice(s.day(1)) + ': the piece is still with the karigar');
  assert.equal(board.karigars[0].open[0].checks[0].text, 'With the karigar for 20 days');
  assert.deepEqual([board.totals.heldFine, board.totals.openJobs], [27.48, 2]);

  // Back in two parts; the job closes with 0.4 g lost against 0.25 g allowed.
  assert.equal(s.ok('metal.return', { id: ring.id, weight: 6 }).status, 'With Karigar');
  assert.match(s.api('metal.return', { id: ring.id, weight: 4.5 }).error.message, /more than was issued/);
  const closed = s.ok('metal.return', { id: ring.id, weight: 3.6, complete: true });
  assert.deepEqual([closed.status, closed.weightReturned, closed.actualWastage, closed.excessWastage], ['Returned', 9.6, 0.4, 0.15]);
  assert.equal(s.api('metal.return', { id: ring.id, weight: 0.1 }).error.code, 'CONFLICT');
  board = s.ok('karigars.board', {});
  const a2 = board.karigars.find((k) => k.karigarName === 'Sample Karigar A');
  assert.deepEqual([a2.open.length, a2.recover.length, a2.recover[0].value], [0, 1, Math.round(0.15 * 7000)]);
  assert.equal(a2.recover[0].text, soon.id + ': lost 0.4 g against 0.25 g allowed, 0.15 g to recover (₹1,050)');

  // A return entered with the issue closes it at once, as before.
  const oneShot = issue(later, 'Sample Karigar B', 8, { weightReturned: 6.1, wastageAllowed: 0.2 });
  assert.deepEqual([oneShot.status, oneShot.actualWastage, oneShot.excessWastage], ['Returned', 1.9, 1.7]);

  s.as('viewer@example.com');
  assert.equal(s.api('karigars.board', {}).ok, true, 'a viewer sees the board');
  assert.equal(s.api('metal.return', { id: oneShot.id, weight: 1 }).error.code, 'FORBIDDEN');
});
