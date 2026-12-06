// Rule tests for AKcelerateHQ Inventory Manager before v0.5.0.
// Verifies faults found during the app pass before sale.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

test('1. PO sequential numbering never collides with existing POs when ScriptProperties is empty', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = run("Db.create('Suppliers', { name: 'Sup A', email: 'sup@example.com' }).id");
  const pid = run("Db.create('Products', { sku: 'SKU-01', name: 'Item 1', price: 100, stock: 0, reorderLevel: 5 }).id");

  // Create PO-00001 and PO-00002
  run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 10 })`);
  run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 5 })`);

  // Simulate a copied spreadsheet: ScriptProperties are empty on a new copy
  run("PropertiesService.getScriptProperties().deleteProperty('SEQ_PO')");

  // Creating a new PO must NOT collide with PO-00001 or fail with duplicate key
  const r3 = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 8 })`);
  assert.equal(r3.ok, true, 'po.create succeeds even after ScriptProperties cleared');
  assert.equal(r3.data.number, 'PO-00003', 'number is PO-00003 (above existing numbers on file)');
});

test('2. WhatsApp texts use businessName_() (never AKcelerateHQ) and do not use em dashes', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = run("Db.create('Suppliers', { name: 'Supplier Co', phone: '+91 98765 43210' }).id");
  const pid = run("Db.create('Products', { sku: 'SKU-02', name: 'Widget Pro', price: 200, stock: 1, reorderLevel: 5 }).id");
  const poId = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 15 })`).data.id;

  const res = run(`api('po.whatsapp', { poId: '${poId}' })`);
  assert.equal(res.ok, true);
  assert.equal(res.data.text.includes('AKcelerateHQ'), false, 'never signs as AKcelerateHQ');
  assert.equal(res.data.text.includes('\u2014'), false, 'no em dash in WhatsApp text');
  assert.ok(res.data.text.includes('our store') || res.data.text.includes('our team'), 'uses neutral fallback or configured name');

  const reorderRes = run(`api('inventory.whatsappReorder', { productId: '${pid}' })`);
  assert.equal(reorderRes.ok, true);
  assert.equal(reorderRes.data.text.includes('AKcelerateHQ'), false, 'reorder text never signs as AKcelerateHQ');
  assert.equal(reorderRes.data.text.includes('\u2014'), false, 'no em dash in reorder text');
});

test('3. WhatsApp routes return text when supplier has no phone instead of crashing', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  // Supplier with no phone
  const supId = run("Db.create('Suppliers', { name: 'No Phone Supplier', email: 'nophone@example.com' }).id");
  const pid = run("Db.create('Products', { sku: 'SKU-03', name: 'Gadget', price: 50, stock: 2, reorderLevel: 5 }).id");
  const poId = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 10 })`).data.id;

  const res = run(`api('po.whatsapp', { poId: '${poId}' })`);
  assert.equal(res.ok, true, 'does not throw when supplier phone is blank');
  assert.equal(res.data.phone, '', 'phone is empty');
  assert.equal(res.data.url, '', 'url is empty');
  assert.ok(res.data.text.includes('Gadget'), 'text is generated so user can copy it');
});

test('4. po.reorder ignores discontinued products', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("Db.create('Products', { sku: 'ACTIVE-LOW', name: 'Active Low', price: 100, stock: 1, reorderLevel: 5, status: 'Active' })");
  run("Db.create('Products', { sku: 'DISC-LOW', name: 'Discontinued Low', price: 100, stock: 0, reorderLevel: 5, status: 'Discontinued' })");

  const res = run("api('po.reorder', {})");
  assert.equal(res.ok, true);
  const skus = res.data.map(p => p.sku);
  assert.ok(skus.includes('ACTIVE-LOW'), 'includes active low stock');
  assert.equal(skus.includes('DISC-LOW'), false, 'excludes discontinued product');
});

test('5. suppliers.summary excludes cancelled POs from totalOrdered', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = run("Db.create('Suppliers', { name: 'Supplier Good', email: 'good@example.com' }).id");
  const pid = run("Db.create('Products', { sku: 'SKU-05', name: 'Widget X', price: 100, stock: 0, reorderLevel: 5 }).id");

  const po1 = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 10 })`).data;
  run(`api('po.receive', { id: '${po1.id}', quantity: 10 })`); // fully received

  const po2 = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 20 })`).data;
  // Cancel po2
  run(`Db.setFields('PurchaseOrders', '${po2.id}', { status: 'Cancelled' })`);

  const summary = run("api('suppliers.summary', {})").data.find(s => s.supplierId === supId);
  assert.ok(summary);
  assert.equal(summary.totalReceived, 10);
  assert.equal(summary.totalOrdered, 10, 'cancelled PO quantity is excluded from totalOrdered');
  assert.equal(summary.fulfillmentRate, 100, 'fulfillment is 100% since only active POs count');
  assert.equal(summary.openPos, 0, 'cancelled PO is not open');
});

test('6. po.cancel closes an open PO and refuses closed POs', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const supId = run("Db.create('Suppliers', { name: 'Sup B', email: 'b@example.com' }).id");
  const pid = run("Db.create('Products', { sku: 'SKU-06', name: 'Widget Y', price: 100, stock: 0, reorderLevel: 5 }).id");

  const po = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 10 })`).data;
  const res = run(`api('po.cancel', { id: '${po.id}' })`);
  assert.equal(res.ok, true, 'po.cancel succeeds');
  assert.equal(res.data.status, 'Cancelled');

  // Cannot receive against cancelled PO
  const rcv = run(`api('po.receive', { id: '${po.id}', quantity: 5 })`);
  assert.equal(rcv.ok, false);
  assert.equal(rcv.error.code, 'VALIDATION');
});

test('7. po.create validates supplierId and rejects fractional quantity', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const pid = run("Db.create('Products', { sku: 'SKU-07', name: 'Item Frac', price: 100, stock: 0, reorderLevel: 5 }).id");

  // Invalid supplierId
  const r1 = run(`api('po.create', { productId: '${pid}', supplierId: 'nonexistent-sup', quantity: 5 })`);
  assert.equal(r1.ok, false, 'rejects nonexistent supplier');
  assert.equal(r1.error.code, 'NOT_FOUND');

  // Fractional quantity
  const supId = run("Db.create('Suppliers', { name: 'Sup Real', email: 'real@example.com' }).id");
  const r2 = run(`api('po.create', { productId: '${pid}', supplierId: '${supId}', quantity: 2.5 })`);
  assert.equal(r2.ok, false, 'rejects fractional quantity');
  assert.equal(r2.error.code, 'VALIDATION');
});

test('8. seedSampleData only seeds into an empty copy', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  // Add a supplier first
  run("Db.create('Suppliers', { name: 'My Own Supplier', email: 'owner@sup.com' })");

  const res = run("api('demo.seed', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.seeded, undefined, 'does not seed when tables already have records');
  assert.ok(res.data.message.includes('already exists') || res.data.message.includes('empty'));
});
