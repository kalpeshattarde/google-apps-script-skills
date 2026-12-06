import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function initApp(role = 'admin') {
  let currentUser = 'director@atelier.com';
  const env = loadGs(FILES, {
    activeUser: () => currentUser,
    effectiveUser: () => 'director@atelier.com'
  });
  env.run('setupDatabase()');
  if (role !== 'admin') {
    const email = 'staff@atelier.com';
    env.run(`Db.create('Users', { email: '${email}', role: '${role}', active: true })`);
    currentUser = email;
    env.run('Auth.invalidate()');
  }
  return env;
}

test('seedSampleData populates orders, CAD, gemstones, metal ledger, and payments', () => {
  const { run } = initApp('admin');
  const res = run('JewelleryModule.seedSampleData({ email: "director@atelier.com", role: "admin" })');
  assert.equal(res.ok, true);

  const orders = run("Db.all('Orders')");
  assert.ok(orders.length >= 3, 'seeded at least 3 bespoke orders');

  const cads = run("Db.all('CADApprovals')");
  assert.ok(cads.length >= 3, 'seeded CAD records');

  const gems = run("Db.all('Gemstones')");
  assert.ok(gems.length >= 1, 'seeded gemstone lots');

  const metal = run("Db.all('MetalLedger')");
  assert.ok(metal.length >= 1, 'seeded metal transactions');

  const payments = run("Db.all('Payments')");
  assert.ok(payments.length >= 3, 'seeded advance payments');
});

test('bespoke order lifecycle: booking, gold rate lock, estimated total, and advance receipt', () => {
  const { run } = initApp('editor');
  const order = run(`JewelleryModule.createOrder({
    customerName: 'Mira Rajput',
    customerPhone: '+919876543210',
    customerEmail: 'mira@example.com',
    ornamentType: 'Diamond Tennis Bracelet',
    metalKarat: '18K Rose Gold',
    lockedGoldRate: 6200,
    estimatedGrossWeight: 18.0,
    estimatedNetGoldWeight: 14.5,
    gemstoneWeight: 3.5,
    gemstoneValuation: 180000,
    diamondQuality: 'VVS-GH',
    makingChargesType: 'Flat',
    makingChargesRate: 35000,
    advancePaid: 100000,
    deliveryPromisedDate: '2026-12-15'
  })`);

  assert.ok(order.id.startsWith('JWL-2026-'), 'order ID generated');
  assert.equal(order.lockedGoldRate, 6200);
  assert.equal(order.estimatedNetGoldWeight, 14.5);
  // Total: (14.5 * 6200) + 35000 + 180000 = 304900, plus 3% GST (9147) = 314047
  assert.equal(order.estimatedTotal, 314047);
  assert.equal(order.advancePaid, 100000);
  assert.equal(order.balanceDue, 214047);
  assert.equal(order.stage, 'Order Booked');

  // Verify auto-created CAD record
  const cads = run(`Db.all('CADApprovals').filter(c => c.orderId === '${order.id}')`);
  assert.equal(cads.length, 1, 'CAD record created');
  assert.equal(cads[0].approvalStatus, 'Pending Review');

  // Verify advance payment receipt
  const pmts = run(`Db.all('Payments').filter(p => p.orderId === '${order.id}')`);
  assert.equal(pmts.length, 1, 'Advance payment logged');
  assert.equal(pmts[0].amount, 100000);
});

test('stage workflow: advancing to Delivered enforces balanceDue <= 0', () => {
  const { run } = initApp('editor');
  const order = run(`JewelleryModule.createOrder({
    customerName: 'Priya Sharma',
    customerPhone: '+919811122233',
    ornamentType: 'Solitaire Ring',
    metalKarat: '18K White Gold',
    lockedGoldRate: 6000,
    estimatedNetGoldWeight: 4.0,
    makingChargesType: 'Flat',
    makingChargesRate: 10000,
    advancePaid: 10000,
    deliveryPromisedDate: '2026-11-30'
  })`);

  assert.ok(order.balanceDue > 0);

  // Weighed and hallmarked first (same weight as estimated, so the balance stays the same)
  run(`JewelleryModule.reconcileWeightsAndFinalize({ orderId: '${order.id}', actualNetGoldWeight: 4.0, hallmarkHuid: 'AB12CD' })`);

  // Attempt to deliver with outstanding balance fails
  assert.throws(() => {
    run(`JewelleryModule.updateOrderStage({ orderId: '${order.id}', nextStage: 'Delivered' })`);
  }, err => err.code === 'PAYMENT_REQUIRED');

  // Clear balance
  run(`JewelleryModule.recordPayment({
    orderId: '${order.id}',
    amount: ${order.balanceDue},
    paymentMode: 'Credit Card',
    notes: 'Final settlement at boutique counter'
  })`);

  // Now delivery succeeds
  const delivered = run(`JewelleryModule.updateOrderStage({ orderId: '${order.id}', nextStage: 'Delivered' })`);
  assert.equal(delivered.stage, 'Delivered');
});

test('CAD 3D review workflow: approval auto-advances order stage to CAD Approved', () => {
  const { run } = initApp('editor');
  const order = run(`JewelleryModule.createOrder({
    customerName: 'Aditi Rao',
    customerPhone: '+919833344455',
    ornamentType: 'Polki Earrings',
    metalKarat: '22K Yellow Gold',
    lockedGoldRate: 7200,
    estimatedNetGoldWeight: 20.0,
    makingChargesType: 'PerGram',
    makingChargesRate: 650,
    advancePaid: 50000,
    deliveryPromisedDate: '2026-12-01'
  })`);

  const cad = run(`Db.all('CADApprovals').find(c => c.orderId === '${order.id}')`);
  assert.ok(cad);

  // Approve CAD
  run(`JewelleryModule.reviewCAD({
    cadId: '${cad.id}',
    approvalStatus: 'Approved for Casting',
    feedbackNotes: 'Stone layout and prongs look exquisite, proceed with casting.'
  })`);

  const updatedOrder = run(`Db.get('Orders', '${order.id}')`);
  assert.equal(updatedOrder.stage, 'CAD Approved');
});

test('weight reconciliation: recalculates total from actual finished gold weight and assigns hallmark HUID', () => {
  const { run } = initApp('editor');
  const order = run(`JewelleryModule.createOrder({
    customerName: 'Sanjay Kapoor',
    customerPhone: '+919822233344',
    ornamentType: 'Gold Kada',
    metalKarat: '22K Yellow Gold',
    lockedGoldRate: 7000,
    estimatedGrossWeight: 40.0,
    estimatedNetGoldWeight: 40.0,
    makingChargesType: 'PerGram',
    makingChargesRate: 500,
    advancePaid: 100000,
    deliveryPromisedDate: '2026-12-10'
  })`);

  // Reconcile with actual finished weight (41.5g vs 40g est) and HUID
  const reconciled = run(`JewelleryModule.reconcileWeightsAndFinalize({
    orderId: '${order.id}',
    actualGrossWeight: 41.5,
    actualNetGoldWeight: 41.5,
    hallmarkHuid: 'HM9944'
  })`);

  assert.equal(reconciled.actualNetGoldWeight, 41.5);
  assert.equal(reconciled.hallmarkHuid, 'HM9944');
  // New total: 41.5 * 7000 + 41.5 * 500 = 290500 + 20750 = 311250, plus 3% GST (9338) = 320588
  assert.equal(reconciled.finalTotal, 320588);
  assert.equal(reconciled.balanceDue, 220588);
  assert.equal(reconciled.stage, 'Ready for Delivery');
});

test('karigar metal ledger and gemstone tracking', () => {
  const { run } = initApp('editor');
  const order = run(`JewelleryModule.createOrder({
    customerName: 'Neha Dhupia',
    customerPhone: '+919877788899',
    ornamentType: 'Solitaire Pendant',
    metalKarat: '18K White Gold',
    lockedGoldRate: 6100,
    estimatedNetGoldWeight: 6.0,
    makingChargesType: 'Flat',
    makingChargesRate: 15000,
    advancePaid: 30000,
    deliveryPromisedDate: '2026-11-25'
  })`);

  // Add Gemstone
  const gem = run(`JewelleryModule.addGemstone({
    orderId: '${order.id}',
    stoneType: 'Natural Diamond',
    shapeCut: 'Pear Shape',
    carats: 1.2,
    piecesCount: 1,
    certLab: 'GIA',
    certNumber: 'GIA-21948201',
    valuation: 220000,
    mountStatus: 'Issued to Karigar'
  })`);
  assert.equal(gem.certLab, 'GIA');
  assert.equal(gem.valuation, 220000);

  // Metal issue and return
  const mtx = run(`JewelleryModule.recordMetalTransaction({
    orderId: '${order.id}',
    txType: 'Finished Intake',
    metalKarat: '18K White Gold',
    weightIssued: 8.0,
    weightReturned: 6.1,
    wastageAllowed: 0.2,
    karigarName: 'Master Artisan Kishan',
    txDate: '2026-11-12'
  })`);
  assert.equal(mtx.actualWastage, 1.9);
  assert.equal(mtx.karigarName, 'Master Artisan Kishan');
});

test('executive dashboard KPIs and WhatsApp message drafts', () => {
  const { run } = initApp('admin');
  run('JewelleryModule.seedSampleData({ email: "director@atelier.com", role: "admin" })');

  const dash = run('JewelleryModule.getDashboard({}, { role: "admin" })');
  assert.ok(dash.kpis.activeOrdersCount >= 3, 'active orders counted');
  assert.ok(dash.kpis.totalNetGoldWeightGrams > 0, 'gold weight calculated');
  assert.ok(dash.upcomingOrders.length > 0, 'upcoming orders listed');

  const orders = run("Db.all('Orders')");
  const templates = run(`JewelleryModule.getWhatsAppTemplates('${orders[0].id}')`);
  assert.ok(templates.booking.includes('https://api.whatsapp.com/send'));
  assert.ok(templates.delivery_ready.includes('https://api.whatsapp.com/send'));
});
