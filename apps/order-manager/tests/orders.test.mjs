// Order workflow tests for AKcelerateHQ Order Manager (src/Code.gs → OrdersModule) on in-memory fakes of Google
// services. Local verification only: no real Sheet, courier, WhatsApp or e-mail is involved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];
const J = JSON.stringify;

function env(user = 'owner@example.com') {
  const holder = { user };
  const e = loadGs(FILES, { activeUser: () => holder.user, effectiveUser: () => 'owner@example.com' });
  e.run('setupDatabase()');
  e.as = (u) => { holder.user = u; };
  e.api = (route, payload) => e.run(`JSON.parse(JSON.stringify(api(${J(route)}, ${J(payload || {})})))`);
  e.ok = (route, payload) => {
    const r = e.api(route, payload);
    assert.equal(r.ok, true, route + ': ' + J(r.error));
    return r.data;
  };
  e.product = (sku, stock, price = 500, reorderLevel = 2) =>
    e.run(`Db.create('Products', { sku: '${sku}', name: 'Item ${sku}', price: ${price}, stock: ${stock}, reorderLevel: ${reorderLevel} }).id`);
  e.stock = (id) => e.run(`Db.get('Products', '${id}').stock`);
  return e;
}

const buyer = { customerName: 'Test Buyer', phone: '+91 55500 00001', city: 'Pune', pincode: '411001' };

test('orders.create: sequential number, server-side totals, customer upsert, COD needs confirmation', () => {
  const e = env();
  const a = e.product('A-1', 10, 499.5);
  const b = e.product('B-1', 10, 200);
  const o = e.ok('orders.create', { ...buyer, channel: 'Instagram', paymentMode: 'COD', shipping: 60, discount: 10, items: [{ productId: a, qty: 2 }, { productId: b, qty: 1, price: 150 }, { productId: a, qty: 1 }] });
  assert.equal(o.number, 'ORD-00001');
  assert.equal(o.subtotal, 1648.5, '3 × 499.5 + 150 (same product and price merged)');
  assert.equal(o.total, 1698.5);
  assert.equal(o.items.length, 2);
  assert.equal(o.itemCount, 4);
  assert.equal(o.status, 'New');
  assert.equal(o.paymentStatus, 'COD due');
  assert.equal(o.confirmation, 'Pending');
  assert.equal(e.stock(a), 10, 'creating an order does not take stock');
  const second = e.ok('orders.create', { ...buyer, phone: '+91 5550000001', items: [{ productId: b, qty: 1 }] });
  assert.equal(second.number, 'ORD-00002');
  assert.equal(second.paymentStatus, 'Paid', 'prepaid defaults to paid');
  assert.equal(second.customerId, o.customerId, 'the same phone written differently is the same customer');
  assert.equal(e.run("Db.all('Customers').length"), 1);
});

test('orders.create refuses bad input with field messages', () => {
  const e = env();
  const a = e.product('A-1', 10);
  for (const [payload, field] of [
    [{ ...buyer, items: [] }, 'items'],
    [{ ...buyer, items: [{ productId: a, qty: 0 }] }, 'items.0'],
    [{ ...buyer, items: [{ productId: 'nope', qty: 1 }] }, 'items.0'],
    [{ ...buyer, paymentMode: 'Card', items: [{ productId: a, qty: 1 }] }, 'paymentMode'],
    [{ ...buyer, channel: 'Fax', items: [{ productId: a, qty: 1 }] }, 'channel'],
  ]) {
    const r = e.api('orders.create', payload);
    assert.equal(r.ok, false, J(payload));
    assert.equal(r.error.code, 'VALIDATION');
    assert.ok(r.error.details && r.error.details[field], field + ' flagged: ' + J(r.error.details));
  }
  const noPhone = e.api('orders.create', { customerName: 'X', items: [{ productId: a, qty: 1 }] });
  assert.equal(noPhone.ok, false, 'a phone number is required');
  const big = e.api('orders.create', { ...buyer, discount: 9999, items: [{ productId: a, qty: 1 }] });
  assert.equal(big.ok, false, 'discount larger than the order');
  assert.equal(e.run("Db.all('Orders').length"), 0, 'nothing written');
});

test('COD: no answer counts attempts; confirmed moves to Confirmed; cannot skip the confirmation', () => {
  const e = env();
  const a = e.product('A-1', 5);
  const o = e.ok('orders.create', { ...buyer, paymentMode: 'COD', items: [{ productId: a, qty: 1 }] });
  const skip = e.api('orders.advance', { id: o.id, to: 'Confirmed' });
  assert.equal(skip.ok, false);
  assert.match(skip.error.message, /Confirm ORD-00001 with the customer first/);
  const na = e.ok('orders.confirm', { id: o.id, outcome: 'No answer' });
  assert.equal(na.confirmAttempts, 1);
  assert.equal(na.status, 'New');
  const yes = e.ok('orders.confirm', { id: o.id, outcome: 'Confirmed' });
  assert.equal(yes.status, 'Confirmed');
  assert.equal(yes.confirmation, 'Confirmed');
  assert.equal(e.api('orders.confirm', { id: o.id, outcome: 'Confirmed' }).ok, false, 'only once');
});

test('packing takes the stock (all items checked first); shipping needs courier + AWB; delivery collects COD', () => {
  const e = env();
  const a = e.product('A-1', 3);
  const b = e.product('B-1', 1);
  const o = e.ok('orders.create', { ...buyer, paymentMode: 'COD', items: [{ productId: a, qty: 2 }, { productId: b, qty: 2 }] });
  e.ok('orders.confirm', { id: o.id, outcome: 'Confirmed' });
  const short = e.api('orders.advance', { id: o.id, to: 'Packed' });
  assert.equal(short.ok, false);
  assert.match(short.error.message, /Not enough stock to pack ORD-00001\. Item B-1: 1 in stock, 2 needed/);
  assert.equal(e.stock(a), 3, 'no partial stock change when one item is short');
  e.run(`InventoryModule.adjust_({ productId: '${b}', type: 'in', quantity: 4, reason: 'Restock' }, { email: 'owner@example.com' })`);
  e.ok('orders.advance', { id: o.id, to: 'Packed' });
  assert.equal(e.stock(a), 1);
  assert.equal(e.stock(b), 3);
  assert.equal(e.run(`Db.all('StockMovements').filter(m => m.reason === 'Packed ORD-00001').length`), 2, 'audited per item');

  const noAwb = e.api('orders.advance', { id: o.id, to: 'Shipped', courier: 'Delhivery' });
  assert.equal(noAwb.ok, false);
  assert.ok(noAwb.error.details.awb);
  const badUrl = e.api('orders.advance', { id: o.id, to: 'Shipped', courier: 'Delhivery', awb: 'X1', trackingUrl: 'javascript:alert(1)' });
  assert.equal(badUrl.ok, false, 'tracking link must be https');
  const shipped = e.ok('orders.advance', { id: o.id, to: 'Shipped', courier: 'Delhivery', awb: 'AWB123', trackingUrl: 'https://example.com/track/AWB123' });
  assert.equal(shipped.awb, 'AWB123');
  assert.ok(shipped.shippedOn);
  const delivered = e.ok('orders.advance', { id: o.id, to: 'Delivered' });
  assert.equal(delivered.paymentStatus, 'COD collected');
  const back = e.api('orders.advance', { id: o.id, to: 'Packed' });
  assert.equal(back.ok, false, 'no moving backwards');
  assert.match(back.error.message, /it can move to Returned/);
});

test('RTO and returns put stock back (unless damaged); cancel after packing restocks; history is kept', () => {
  const e = env();
  const a = e.product('A-1', 10);
  const make = (mode = 'Prepaid') => {
    const o = e.ok('orders.create', { ...buyer, paymentMode: mode, items: [{ productId: a, qty: 2 }] });
    if (mode === 'COD') e.ok('orders.confirm', { id: o.id, outcome: 'Confirmed' });
    else e.ok('orders.advance', { id: o.id, to: 'Confirmed' });
    e.ok('orders.advance', { id: o.id, to: 'Packed' });
    return o;
  };
  const rto = make('COD');
  e.ok('orders.advance', { id: rto.id, to: 'Shipped', courier: 'DTDC', awb: 'R1' });
  assert.equal(e.stock(a), 8);
  const r = e.ok('orders.advance', { id: rto.id, to: 'RTO', reason: 'Refused' });
  assert.equal(r.paymentStatus, 'Not collected');
  assert.equal(r.restocked, true);
  assert.equal(e.stock(a), 10, 'RTO restocks');

  const ret = make();
  e.ok('orders.advance', { id: ret.id, to: 'Shipped', courier: 'DTDC', awb: 'R2' });
  e.ok('orders.advance', { id: ret.id, to: 'Delivered' });
  assert.equal(e.api('orders.advance', { id: ret.id, to: 'Returned' }).ok, false, 'a return needs a reason');
  const rr = e.ok('orders.advance', { id: ret.id, to: 'Returned', reason: 'Damaged in transit', restock: false, refund: true });
  assert.equal(rr.paymentStatus, 'Refunded');
  assert.equal(rr.restocked, false);
  assert.equal(e.stock(a), 8, 'damaged return does not go back on the shelf');

  const cancel = make();
  assert.equal(e.stock(a), 6);
  e.ok('orders.advance', { id: cancel.id, to: 'Cancelled', reason: 'Customer changed mind' });
  assert.equal(e.stock(a), 8, 'cancel after packing restocks');
  const full = e.ok('orders.get', { id: cancel.id });
  assert.deepEqual(full.events.map(x => x.to), ['New', 'Confirmed', 'Packed', 'Cancelled']);
  assert.deepEqual(full.next, []);
});

test('COD remittance: only collected COD, all or nothing, with a reference; codPending groups by courier', () => {
  const e = env();
  const a = e.product('A-1', 10, 1000);
  const deliver = (courier) => {
    const o = e.ok('orders.create', { ...buyer, paymentMode: 'COD', items: [{ productId: a, qty: 1 }] });
    e.ok('orders.confirm', { id: o.id, outcome: 'Confirmed' });
    e.ok('orders.advance', { id: o.id, to: 'Packed' });
    e.ok('orders.advance', { id: o.id, to: 'Shipped', courier, awb: 'A' + o.number });
    e.ok('orders.advance', { id: o.id, to: 'Delivered' });
    return o;
  };
  const o1 = deliver('Delhivery');
  const o2 = deliver('Delhivery');
  const o3 = deliver('Shiprocket');
  const notYet = e.ok('orders.create', { ...buyer, paymentMode: 'COD', items: [{ productId: a, qty: 1 }] });
  const pending = e.ok('orders.codPending');
  assert.deepEqual(pending.map(g => [g.courier, g.count, g.amount]), [['Delhivery', 2, 2000], ['Shiprocket', 1, 1000]]);
  assert.equal(e.api('orders.remitCod', { ids: [o1.id] }).ok, false, 'needs a reference');
  const mixed = e.api('orders.remitCod', { ids: [o1.id, notYet.id], ref: 'UTR1' });
  assert.equal(mixed.ok, false);
  assert.equal(e.ok('orders.get', { id: o1.id }).paymentStatus, 'COD collected', 'all or nothing');
  const done = e.ok('orders.remitCod', { ids: [o1.id, o2.id], ref: 'UTR-778', date: '2026-11-10' });
  assert.deepEqual(done, { count: 2, amount: 2000, ref: 'UTR-778' });
  assert.equal(e.ok('orders.get', { id: o2.id }).codRemittanceRef, 'UTR-778');
  assert.deepEqual(e.ok('orders.codPending').map(g => g.courier), ['Shiprocket']);
  assert.equal(e.api('orders.remitCod', { ids: [o1.id], ref: 'again' }).ok, false, 'no double remittance');
  void o3;
});

test('dashboard: action counts, RTO rate by channel and pincode, COD owed, committed stock', () => {
  const e = env();
  const a = e.product('A-1', 50, 100, 5);
  e.product('LOW-1', 1, 100, 5);
  const flow = (channel, pincode, end) => {
    const o = e.ok('orders.create', { ...buyer, channel, pincode, paymentMode: 'COD', items: [{ productId: a, qty: 1 }] });
    if (end === 'New') return o;
    e.ok('orders.confirm', { id: o.id, outcome: 'Confirmed' });
    if (end === 'Confirmed') return o;
    e.ok('orders.advance', { id: o.id, to: 'Packed' });
    e.ok('orders.advance', { id: o.id, to: 'Shipped', courier: 'C', awb: o.number });
    e.ok('orders.advance', { id: o.id, to: end });
    return o;
  };
  flow('Instagram', '302017', 'RTO');
  flow('Instagram', '302017', 'RTO');
  flow('Instagram', '400050', 'Delivered');
  flow('Website', '411001', 'Delivered');
  flow('Website', '411001', 'New');
  flow('Website', '411001', 'Confirmed');
  const d = e.ok('orders.dashboard');
  assert.equal(d.totalOrders, 6);
  assert.equal(d.awaitingConfirmation, 1);
  assert.equal(d.toPack, 1);
  assert.equal(d.rto, 2);
  assert.equal(d.rtoRate, 50, '2 RTO of 4 finished shipments');
  assert.equal(d.codOwedCount, 2);
  assert.equal(d.codOwed, 200);
  assert.deepEqual(d.byChannel.map(c => [c.channel, c.orders, c.rtoRate]), [['Instagram', 3, 66.7], ['Website', 3, 0]]);
  assert.deepEqual(d.rtoPincodes, [{ pincode: '302017', shipped: 2, rto: 2 }]);
  assert.equal(d.lowStock, 1);
  assert.equal(d.storeName, '');
  const stock = e.ok('orders.stock');
  const row = stock.find(p => p.sku === 'A-1');
  assert.equal(row.committed, 2, 'New + Confirmed orders not packed yet');
  assert.equal(row.available, row.stock - 2);
});

test('WhatsApp click-to-chat: a wa.me link with the store name and the order status; nothing is sent', () => {
  const e = env();
  const a = e.product('A-1', 5, 1299);
  const o = e.ok('orders.create', { ...buyer, customerName: 'Priya Sharma', paymentMode: 'COD', items: [{ productId: a, qty: 1 }] });
  let w = e.ok('orders.whatsapp', { id: o.id });
  assert.equal(w.phone, '915550000001');
  assert.ok(w.url.startsWith('https://wa.me/915550000001?text='));
  assert.match(w.text, /^Hi Priya, thank you for your order ORD-00001 from our store: 1 × Item A-1, ₹1,299 cash on delivery\. Please reply YES/);
  e.ok('settings.save', { values: { businessName: 'Indigo Threads' } });
  e.ok('orders.confirm', { id: o.id, outcome: 'Confirmed' });
  e.ok('orders.advance', { id: o.id, to: 'Packed' });
  e.ok('orders.advance', { id: o.id, to: 'Shipped', courier: 'Delhivery', awb: 'AWB9', trackingUrl: 'https://example.com/t/AWB9' });
  w = e.ok('orders.whatsapp', { id: o.id });
  assert.match(w.text, /from Indigo Threads has shipped with Delhivery\. Tracking number: AWB9\. Track it here: https:\/\/example\.com\/t\/AWB9 Please keep ₹1,299 ready/);
  assert.equal(decodeURIComponent(w.url.split('?text=')[1]), w.text);

  // Multi-mode tests:
  const wDelivered = e.ok('orders.whatsapp', { id: o.id, mode: 'delivered' });
  assert.ok(wDelivered.text.includes('your order ORD-00001 was delivered'));

  const wDelay = e.ok('orders.whatsapp', { id: o.id, mode: 'delay', phone: '+91 99887 76655' });
  assert.equal(wDelay.phone, '919988776655');
  assert.ok(wDelay.text.includes('reported an attempt/delay'));

  const wConfirm = e.ok('orders.whatsapp', { id: o.id, mode: 'confirm' });
  assert.ok(wConfirm.text.includes('cash on delivery. Please reply YES to confirm'));

  assert.equal(e.state.mail.length, 0, 'no e-mail or message was sent');
  assert.equal(e.run("OrdersModule.money_(129999.5)"), '₹1,29,999.50', 'Indian digit grouping');
});

test('daily digest: once a day, to active editors and admins, only when something needs action', () => {
  const e = env();
  const a = e.product('A-1', 5);
  assert.equal(e.run('ordersDailyDigest().reason'), 'nothing_to_do');
  e.run("Db.create('Users', { email: 'packer@example.com', role: 'editor', active: true })");
  e.run("Db.create('Users', { email: 'watcher@example.com', role: 'viewer', active: true })");
  e.ok('orders.create', { ...buyer, paymentMode: 'COD', items: [{ productId: a, qty: 1 }] });
  const first = e.run('ordersDailyDigest()');
  assert.equal(first.sent, 2, 'owner (admin) + editor, not the viewer');
  const inbox = e.run("JSON.parse(JSON.stringify(Db.all('Notifications')))");
  assert.deepEqual(inbox.map(n => n.recipient).sort(), ['owner@example.com', 'packer@example.com']);
  assert.match(inbox[0].body, /1 COD order\(s\) to confirm with the customer/);
  assert.equal(e.run('ordersDailyDigest().reason'), 'already_sent_today');
  assert.equal(e.run('Triggers.allSpecs_().some(s => s.handler === "ordersDailyDigest" && s.type === "daily")'), true, 'installTriggers installs it');
});

test('roles: viewers read, editors run orders, the Orders tables are closed to records.*', () => {
  const e = env();
  const a = e.product('A-1', 5);
  const o = e.ok('orders.create', { ...buyer, items: [{ productId: a, qty: 1 }] });
  e.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  e.run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  e.as('viewer@example.com');
  assert.equal(e.ok('orders.list').length, 1);
  assert.equal(e.api('orders.advance', { id: o.id, to: 'Confirmed' }).error.code, 'FORBIDDEN');
  assert.equal(e.api('orders.create', { ...buyer, items: [{ productId: a, qty: 1 }] }).error.code, 'FORBIDDEN');
  e.as('editor@example.com');
  e.ok('orders.advance', { id: o.id, to: 'Confirmed' });
  for (const table of ['Orders', 'OrderEvents']) {
    for (const [route, p] of [['records.list', {}], ['records.create', { record: { to: 'New' } }], ['records.update', { id: o.id, record: { total: 1 } }]]) {
      const r = e.api(route, { table, ...p });
      assert.equal(r.ok, false, table + ' is internal');
      assert.equal(r.error.message, 'Unknown table.', route + ' cannot reach ' + table);
    }
  }
  assert.equal(e.api('settings.save', { values: { businessName: 'X' } }).error.code, 'FORBIDDEN', 'store settings are admin-only');
  e.as('stranger@example.com');
  assert.equal(e.api('orders.list').ok, false, 'people not in _Users get nothing');
});

test('sample data: ten orders in every stage, stock consistent with the movements, only into an empty store', () => {
  const e = env();
  const r = e.run('JSON.parse(JSON.stringify(seedSampleData()))');
  assert.equal(r.seeded.orders, 10);
  const statuses = e.ok('orders.list').map(o => o.status).sort();
  assert.deepEqual(statuses, ['Confirmed', 'Delivered', 'Delivered', 'New', 'New', 'New', 'Packed', 'RTO', 'Returned', 'Shipped']);
  const d = e.ok('orders.dashboard');
  assert.equal(d.codOwedCount, 1);
  assert.equal(d.rto, 1);
  const web = d.byChannel.find(c => c.channel === 'Website');
  assert.deepEqual([web.delivered, web.returned, web.revenue], [0, 1, 0], 'a returned order is not counted as delivered revenue');
  const phones = e.ok('orders.list').map(o => o.phone);
  assert.ok(phones.every(p => /^9155500/.test(p)), 'sample phones are not Indian mobile numbers');
  const products = e.run("JSON.parse(JSON.stringify(Db.all('Products')))");
  const moves = e.run("JSON.parse(JSON.stringify(Db.all('StockMovements')))");
  const initial = { 'KRT-IND-M': 24, 'KRT-IND-L': 9, 'DUP-SLK-PNK': 15, 'EAR-JHM-OX': 40, 'BAG-JUT-01': 4, 'CND-SOY-SDL': 18 };
  for (const p of products) {
    const delta = moves.filter(m => m.productId === p.id).reduce((s, m) => s + (m.type === 'in' ? m.quantity : -m.quantity), 0);
    assert.equal(p.stock, initial[p.sku] + delta, p.sku + ' stock = start + movements');
  }
  assert.match(e.run('seedSampleData().message'), /already exists/);
});
