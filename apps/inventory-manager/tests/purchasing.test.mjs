// Purchase-order / receiving tests for AKcelerateHQ Inventory Manager on in-memory fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

const product = (run, sku, stock, reorder) =>
  run("Db.create('Products', { sku: '" + sku + "', name: '" + sku + "', price: 100, stock: " + stock + ", reorderLevel: " + reorder + " }).id");

const supplier = (run, name = 'Supplier 1') =>
  run("Db.create('Suppliers', { name: '" + name + "', email: 'sales@example.com' }).id");

test('po.create assigns a sequential PO number', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = supplier(run);
  const pid = product(run, 'WIDGET-1', 0, 5);
  const r1 = run("api('po.create', { productId: '" + pid + "', supplierId: '" + supId + "', quantity: 10 })");
  assert.equal(r1.ok, true, JSON.stringify(r1.error || ''));
  assert.equal(r1.data.number, 'PO-00001');
  assert.equal(r1.data.status, 'Open');
});

test('receiving increments stock (partial then full) via the Inventory module', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = supplier(run);
  const pid = product(run, 'WIDGET-1', 0, 5);
  const poId = run("api('po.create', { productId: '" + pid + "', supplierId: '" + supId + "', quantity: 10 })").data.id;

  const r1 = run("api('po.receive', { id: '" + poId + "', quantity: 4 })");
  assert.equal(r1.ok, true, JSON.stringify(r1.error || ''));
  assert.equal(r1.data.status, 'Partial');
  assert.equal(r1.data.receivedQty, 4);
  assert.equal(run("Db.get('Products', '" + pid + "').stock"), 4, 'stock bumped to 4');

  const r2 = run("api('po.receive', { id: '" + poId + "', quantity: 6 })");
  assert.equal(r2.data.status, 'Received');
  assert.equal(run("Db.get('Products', '" + pid + "').stock"), 10, 'stock bumped to 10');
});

test('receiving is guarded: no over-receipt, no receiving a closed PO', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = supplier(run);
  const pid = product(run, 'WIDGET-1', 0, 5);
  const poId = run("api('po.create', { productId: '" + pid + "', supplierId: '" + supId + "', quantity: 3 })").data.id;

  const over = run("api('po.receive', { id: '" + poId + "', quantity: 5 })");
  assert.equal(over.ok, false, 'cannot receive more than ordered');
  assert.equal(over.error.code, 'VALIDATION');

  run("api('po.receive', { id: '" + poId + "', quantity: 3 })"); // fully receive
  const closed = run("api('po.receive', { id: '" + poId + "', quantity: 1 })");
  assert.equal(closed.ok, false, 'cannot receive a closed PO');
  assert.equal(closed.error.code, 'VALIDATION');
});

test('po.reorder lists only products at/below their reorder level', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  product(run, 'LOW-1', 2, 5);   // below
  product(run, 'OK-1', 20, 5);   // above
  const res = run("api('po.reorder', {})");
  assert.equal(res.ok, true);
  const skus = res.data.map(p => p.sku).sort();
  assert.deepEqual(skus, ['LOW-1']);
});

test('inventory.stocktake adjusts physical count, records audit movement, and computes delta', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const pid = product(run, 'AUDIT-SKU', 50, 10);

  const res = run(`api('inventory.stocktake', {
    productId: '${pid}',
    counted: 42,
    reason: 'Shrinkage',
    note: 'Cycle count Shelf 3B'
  })`);

  assert.equal(res.ok, true, JSON.stringify(res.error || ''));
  assert.equal(res.data.before, 50);
  assert.equal(res.data.counted, 42);
  assert.equal(res.data.delta, -8);
  assert.equal(run(`Db.get('Products', '${pid}').stock`), 42);

  // Check audit movement logged
  const movements = run(`Db.rows_('StockMovements').records`);
  const mov = movements.find(m => m.productId === pid);
  assert.ok(mov);
  assert.equal(mov.type, 'set');
  assert.equal(mov.before, 50);
  assert.equal(mov.after, 42);
  assert.ok(mov.reason.includes('Shrinkage'));
});

test('inventory.valuation calculates total units, asset value, and stock health', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  product(run, 'VAL-A', 10, 5); // 10 * 100 = 1000
  product(run, 'VAL-B', 5, 5);  // 5 * 100 = 500 (low stock)
  product(run, 'VAL-C', 0, 5);  // 0 * 100 = 0 (out of stock)

  const res = run("api('inventory.valuation')");
  assert.equal(res.ok, true);
  assert.equal(res.data.totalProducts, 3);
  assert.equal(res.data.totalUnits, 15);
  assert.equal(res.data.totalValuation, 1500);
  assert.equal(res.data.healthyCount, 1);
  assert.equal(res.data.lowStockCount, 1);
  assert.equal(res.data.outOfStockCount, 1);
});

test('suppliers.summary calculates procurement fulfillment and open POs', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = run("Db.create('Suppliers', { name: 'Acme Parts', email: 'acme@example.com' }).id");
  const pid = product(run, 'SUP-ITEM', 0, 10);

  const po1 = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 20 })`).data.id;
  run(`api('po.receive', { id: '${po1}', quantity: 15 })`); // Partial

  const summaryRes = run("api('suppliers.summary')");
  assert.equal(summaryRes.ok, true);
  const acme = summaryRes.data.find(s => s.supplierId === supId);
  assert.ok(acme);
  assert.equal(acme.supplierName, 'Acme Parts');
  assert.equal(acme.poCount, 1);
  assert.equal(acme.totalOrdered, 20);
  assert.equal(acme.totalReceived, 15);
  assert.equal(acme.openPos, 1);
  assert.equal(acme.fulfillmentRate, 75);
});

test('po.autoDraft creates draft POs for low-stock products', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  product(run, 'LOW-A', 1, 5); // Needs reorder
  product(run, 'LOW-B', 2, 5); // Needs reorder
  product(run, 'OK-C', 20, 5); // Sufficient stock

  const res = run("api('po.autoDraft', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.count, 2);
  assert.equal(res.data.createdPOs.length, 2);

  // Verify all drafted POs are Open with positive quantity
  res.data.createdPOs.forEach(po => {
    assert.equal(po.status, 'Open');
    assert.ok(po.quantity > 0);
  });
});

test('inventory.categoryValuation groups stock units and value by category', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("Db.create('Products', { sku: 'E1', name: 'Keyboard', category: 'Electronics', price: 2000, stock: 10, reorderLevel: 2 })");
  run("Db.create('Products', { sku: 'E2', name: 'Mouse', category: 'Electronics', price: 500, stock: 20, reorderLevel: 5 })");
  run("Db.create('Products', { sku: 'S1', name: 'Paper', category: 'Stationery', price: 100, stock: 50, reorderLevel: 10 })");

  const res = run("api('inventory.categoryValuation', {})");
  assert.equal(res.ok, true);
  const elec = res.data.find(c => c.category === 'Electronics');
  assert.ok(elec);
  assert.equal(elec.skuCount, 2);
  assert.equal(elec.totalUnits, 30);
  assert.equal(elec.totalValue, 30000); // (10*2000) + (20*500) = 20000 + 10000

  const stat = res.data.find(c => c.category === 'Stationery');
  assert.ok(stat);
  assert.equal(stat.skuCount, 1);
  assert.equal(stat.totalUnits, 50);
  assert.equal(stat.totalValue, 5000);
});

test('seedSampleData populates rich realistic inventory and purchasing data for checking', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('demo.seed', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.seeded.suppliers, 3);
  assert.equal(res.data.seeded.products, 5);
  assert.equal(res.data.seeded.purchaseOrders, 3);

  const prods = run("Db.query('Products', {}).rows");
  assert.equal(prods.length, 5);

  const val = run("api('inventory.valuation', {})");
  assert.equal(val.ok, true);
  assert.ok(val.data.totalUnits > 0);
  assert.ok(val.data.totalValuation > 0);
  assert.ok(val.data.lowStockCount >= 1);
});

test('po.whatsapp formats supplier purchase order draft with SKU and quantity and multi-mode support', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = run("Db.create('Suppliers', { name: 'Apex Industrial', email: 'sales@apex.com', phone: '+91 99887 76655' }).id");
  const pid = run("Db.create('Products', { sku: 'BEARING-6202', name: 'Ball Bearing 6202', price: 120, stock: 2, reorderLevel: 10 }).id");
  const poId = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 50 })`).data.id;

  // 1. WhatsApp PO using supplier phone (order mode)
  const res1 = run(`api('po.whatsapp', { poId: '${poId}' })`);
  assert.equal(res1.ok, true, JSON.stringify(res1.error || ''));
  assert.equal(res1.data.phone, '919988776655');
  assert.ok(res1.data.url.startsWith('https://wa.me/919988776655'));
  assert.ok(res1.data.text.includes('Apex Industrial'));
  assert.ok(res1.data.text.includes('BEARING-6202'));
  assert.ok(res1.data.text.includes('50 units'));

  // 2. WhatsApp PO followup chaser mode
  const resFollow = run(`api('po.whatsapp', { poId: '${poId}', mode: 'followup' })`);
  assert.equal(resFollow.ok, true);
  assert.ok(resFollow.data.text.includes('Following up regarding Purchase Order'));
  assert.ok(resFollow.data.text.includes('PO-00001'));
  assert.ok(resFollow.data.text.includes('dispatch tracking details'));

  // 3. Direct restock message for low-stock product (standard reorder)
  const res2 = run(`api('inventory.whatsappReorder', { productId: '${pid}' })`);
  assert.equal(res2.ok, true);
  assert.equal(res2.data.phone, '919988776655');
  assert.ok(res2.data.text.includes('Ball Bearing 6202'));
  assert.ok(res2.data.text.includes('*Current Stock:* 2 units'));

  // 4. Urgent low-stock restock mode
  const resUrgent = run(`api('inventory.whatsappReorder', { productId: '${pid}', mode: 'urgent' })`);
  assert.equal(resUrgent.ok, true);
  assert.ok(resUrgent.data.text.includes('URGENT RESTOCK REQUEST'));
  assert.ok(resUrgent.data.text.includes('Safety min: 10'));

  // 5. RFQ price quote mode with phone override
  const resRfq = run(`api('inventory.whatsappReorder', { productId: '${pid}', mode: 'rfq', phone: '+91 98111 22334', quantity: 100 })`);
  assert.equal(resRfq.ok, true);
  assert.equal(resRfq.data.phone, '919811122334');
  assert.ok(resRfq.data.text.includes('price quote and availability check'));
  assert.ok(resRfq.data.text.includes('100 units'));

  // 6. WhatsApp PO receiving update mode (after receiving partial shipment)
  run(`api('po.receive', { id: '${poId}', quantity: 20 })`);
  const resRecv = run(`api('po.whatsapp', { poId: '${poId}', mode: 'receiving' })`);
  assert.equal(resRecv.ok, true);
  assert.ok(resRecv.data.text.includes('Goods inward receiving update'));
  assert.ok(resRecv.data.text.includes('20 / 50 units'));
  assert.ok(resRecv.data.text.includes('Pending: 30 units'));
});
