import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'admin@example.com', role = 'admin') {
  const env = loadGs(FILES, {
    activeUser: () => user,
    effectiveUser: () => 'admin@example.com'
  });
  env.run('setupDatabase()');
  return env;
}

test('vehicles: create, get, search and update vehicle service records', () => {
  const { run } = setupApp();
  const res = run("api('vehicles.save', { regNumber: 'MH-12-AB-9999', ownerName: 'Kunal Shah', ownerPhone: '9822099999', makeModel: 'Honda City', fuelType: 'Petrol' })");
  assert.equal(res.ok, true);
  assert.equal(res.data.regNumber, 'MH-12-AB-9999');
  assert.equal(res.data.ownerName, 'Kunal Shah');

  const getRes = run("api('vehicles.get', { regNumber: 'MH-12-AB-9999' })");
  assert.equal(getRes.ok, true);
  assert.equal(getRes.data.makeModel, 'Honda City');

  const searchRes = run("api('vehicles.list', { search: 'Kunal' })");
  assert.equal(searchRes.ok, true);
  assert.equal(searchRes.data.length, 1);
});

test('mechanics: roster registration and status updates', () => {
  const { run } = setupApp();
  const res = run("api('mechanics.create', { name: 'Dinesh Mane', phone: '9821199999', specialization: 'Engine & Transmission', assignedBay: 'Bay 1 (Lift)' })");
  assert.equal(res.ok, true);
  assert.equal(res.data.id, 'MEC-001');
  assert.equal(res.data.status, 'Available');

  const updateRes = run("api('mechanics.updateStatus', { id: 'MEC-001', status: 'Working on Job' })");
  assert.equal(updateRes.ok, true);
  assert.equal(updateRes.data.status, 'Working on Job');
});

test('parts: inventory registration, stock update and low stock filtering', () => {
  const { run } = setupApp();
  const p1 = run("api('parts.create', { name: 'Synthetic Oil 5W30', unitCost: 400, sellingPrice: 600, stockInHand: 20, minReorderLevel: 5 })");
  assert.equal(p1.ok, true);
  assert.equal(p1.data.id, 'PRT-001');

  const p2 = run("api('parts.create', { name: 'Coolant Radiator (1L)', unitCost: 150, sellingPrice: 250, stockInHand: 2, minReorderLevel: 5 })");
  assert.equal(p2.ok, true);
  assert.equal(p2.data.id, 'PRT-002');

  const lowStock = run("api('parts.list', { lowStockOnly: true })");
  assert.equal(lowStock.ok, true);
  assert.equal(lowStock.data.length, 1);
  assert.equal(lowStock.data[0].id, 'PRT-002');

  // Decrement stock
  const upd = run("api('parts.updateStock', { id: 'PRT-001', delta: -5 })");
  assert.equal(upd.ok, true);
  assert.equal(upd.data.stockInHand, 15);
});

test('jobCards: creation auto-assigns sequential JC number and resolves vehicle', () => {
  const { run } = setupApp();
  const res = run(`api('jobcards.create', {
    regNumber: 'MH-12-XY-1000',
    customerName: 'Nitin Gadgil',
    customerPhone: '9822088888',
    makeModel: 'Maruti Baleno',
    complaints: 'Periodic 20K Service',
    estimatedCost: 4500
  })`);
  assert.equal(res.ok, true);
  assert.ok(res.data.id.startsWith('JC-'));
  assert.equal(res.data.regNumber, 'MH-12-XY-1000');
  assert.equal(res.data.status, 'Checked In');

  // Vehicle should exist in registry
  const veh = run("api('vehicles.get', { regNumber: 'MH-12-XY-1000' })");
  assert.equal(veh.ok, true);
  assert.equal(veh.data.ownerName, 'Nitin Gadgil');
});

test('mechanic floor status synchronization with job card workflow', () => {
  const { run } = setupApp();
  const mec = run("api('mechanics.create', { name: 'Suresh Patil', phone: '9821177777', assignedBay: 'Bay 1 (Lift)' })");
  const jc = run(`api('jobcards.create', {
    regNumber: 'MH-12-ZZ-2000',
    customerName: 'Rahul Mehra',
    customerPhone: '9822077777',
    assignedMechanic: '${mec.data.id}',
    status: 'Checked In'
  })`);

  // Move to In Progress -> mechanic becomes 'Working on Job'
  const progressRes = run(`api('jobcards.updateStatus', { id: '${jc.data.id}', status: 'In Progress' })`);
  assert.equal(progressRes.ok, true);
  assert.equal(progressRes.data.status, 'In Progress');

  const mecCheck1 = run(`({ ok: true, data: Db.get('Mechanics', '${mec.data.id}') })`);
  assert.equal(mecCheck1.data.status, 'Working on Job');

  // Move to Ready for Delivery -> mechanic freed back to 'Available'
  const readyRes = run(`api('jobcards.updateStatus', { id: '${jc.data.id}', status: 'Ready for Delivery' })`);
  assert.equal(readyRes.ok, true);

  const mecCheck2 = run(`({ ok: true, data: Db.get('Mechanics', '${mec.data.id}') })`);
  assert.equal(mecCheck2.data.status, 'Available');
});

test('jobCardItems: adding part decrements inventory and recalculates job card totals; removal restores stock', () => {
  const { run } = setupApp();
  const part = run("api('parts.create', { name: 'Brake Pad Front', unitCost: 800, sellingPrice: 1200, stockInHand: 10, minReorderLevel: 2 })");
  const jc = run(`api('jobcards.create', {
    regNumber: 'MH-12-AA-3000',
    customerName: 'Pooja Nair',
    customerPhone: '9822066666'
  })`);

  // Add Part item (qty 2)
  const addRes = run(`api('jobcards.addItem', {
    jobCardId: '${jc.data.id}',
    itemType: 'Part',
    partId: '${part.data.id}',
    name: 'Brake Pad Front',
    quantity: 2,
    unitRate: 1200
  })`);
  assert.equal(addRes.ok, true);
  assert.equal(addRes.data.item.totalAmount, 2400);
  assert.equal(addRes.data.jobCard.actualPartsTotal, 2400);

  // Check inventory stock reduced from 10 to 8
  const partCheck = run(`({ ok: true, data: Db.get('Parts', '${part.data.id}') })`);
  assert.equal(partCheck.data.stockInHand, 8);

  // Add Labour item (qty 1, rate 800)
  const addLabour = run(`api('jobcards.addItem', {
    jobCardId: '${jc.data.id}',
    itemType: 'Labour',
    name: 'Brake Pad Replacement Labour',
    quantity: 1,
    unitRate: 800
  })`);
  assert.equal(addLabour.ok, true);
  assert.equal(addLabour.data.jobCard.actualLabourTotal, 800);
  // Parts (2400) + Labour (800) = 3200 + 18% GST (576) = 3776
  assert.equal(addLabour.data.jobCard.grandTotal, 3776);

  // Remove the Part item -> stock restored from 8 back to 10
  const remRes = run(`api('jobcards.removeItem', { id: '${addRes.data.item.id}' })`);
  assert.equal(remRes.ok, true);

  const partCheck2 = run(`({ ok: true, data: Db.get('Parts', '${part.data.id}') })`);
  assert.equal(partCheck2.data.stockInHand, 10);
});

test('invoices: generate checkout bill, updates job card, vehicle visits/spend, and frees mechanic', () => {
  const { run } = setupApp();
  const mec = run("api('mechanics.create', { name: 'Ganesh Shinde', phone: '9821155555' })");
  const jc = run(`api('jobcards.create', {
    regNumber: 'MH-12-BB-4000',
    customerName: 'Sunil Rao',
    customerPhone: '9822055555',
    assignedMechanic: '${mec.data.id}',
    status: 'In Progress'
  })`);

  // Add labour 2000
  run(`api('jobcards.addItem', { jobCardId: '${jc.data.id}', itemType: 'Labour', name: 'Engine Tuning', quantity: 1, unitRate: 2000 })`);

  // Create invoice
  const invRes = run(`api('invoices.create', {
    jobCardId: '${jc.data.id}',
    partsTotal: 0,
    labourTotal: 2000,
    discountAmount: 200,
    taxRate: 18,
    paymentMode: 'UPI'
  })`);
  assert.equal(invRes.ok, true);
  assert.ok(invRes.data.id.startsWith('INV-'));
  // (2000 - 200) = 1800 + 18% GST (324) = 2124
  assert.equal(invRes.data.grandTotal, 2124);

  // Job card status is Delivered & Invoiced
  const jcCheck = run(`({ ok: true, data: Db.get('JobCards', '${jc.data.id}') })`);
  assert.equal(jcCheck.data.status, 'Delivered & Invoiced');

  // Mechanic is freed
  const mecCheck = run(`({ ok: true, data: Db.get('Mechanics', '${mec.data.id}') })`);
  assert.equal(mecCheck.data.status, 'Available');

  // Vehicle service stats updated
  const vehCheck = run("api('vehicles.get', { regNumber: 'MH-12-BB-4000' })");
  assert.equal(vehCheck.data.totalVisits, 1);
  assert.equal(vehCheck.data.lifetimeSpend, 2124);
});

test('whatsapp drafts: check-in, estimate approval, vehicle ready and invoice receipt drafts', () => {
  const { run } = setupApp();
  const jc = {
    id: 'JC-2026-001',
    regNumber: 'MH-12-CC-5000',
    customerName: 'Aditya Roy',
    customerPhone: '9822044444',
    promisedDate: '2026-11-15',
    complaints: 'Brake Service',
    actualPartsTotal: 1500,
    actualLabourTotal: 800,
    taxAmount: 414,
    grandTotal: 2714
  };

  const draftInward = run(`api('whatsapp.jobCardCreated', ${JSON.stringify(jc)})`);
  assert.ok(draftInward.data.text.includes('JC-2026-001'));
  assert.ok(draftInward.data.url.includes('919822044444'));

  const draftEst = run(`api('whatsapp.estimateApproval', ${JSON.stringify(jc)})`);
  assert.ok(draftEst.data.text.includes('Total Estimated: ₹2,714'));

  const draftReady = run(`api('whatsapp.vehicleReady', ${JSON.stringify(jc)})`);
  assert.ok(draftReady.data.text.includes('passed quality inspection'));

  const inv = {
    id: 'INV-2026-001',
    regNumber: 'MH-12-CC-5000',
    customerName: 'Aditya Roy',
    customerPhone: '9822044444',
    partsTotal: 1500,
    labourTotal: 800,
    grandTotal: 2714,
    paymentMode: 'UPI'
  };
  const draftReceipt = run(`api('whatsapp.billReceipt', ${JSON.stringify(inv)})`);
  assert.ok(draftReceipt.data.text.includes('INV-2026-001'));
  assert.ok(draftReceipt.data.text.includes('30-day / 1,000 km workshop warranty'));
});

test('garageDailyDigest: executes under script lock and respects daily lease', () => {
  const { run } = setupApp();
  assert.ok(run("Triggers.specs_().some(s => s.handler === 'garageDailyDigest' && s.atHour === 8)"), 'Install triggers schedules the digest');
  const res1 = run('GarageModule.garageDailyDigest()');
  assert.equal(res1.success, true);
  assert.equal(typeof res1.metrics, 'object');
  assert.equal(res1.sent, 1, 'delivered to the one admin (inbox + e-mail)');
  assert.match(run("Db.all('Notifications')[0].body"), /Active Job Cards: \d+/);

  // Second run on same day (the trigger's public handler) sends nothing: once a day. Any page visitor can call
  // the public handler, so it returns only the outcome, never the workshop's metrics or revenue.
  const res2 = run('garageDailyDigest()');
  assert.equal(res2.reason, 'already_sent_today');
  assert.deepEqual(Object.keys(res2).sort(), ['reason', 'sent']);
  assert.equal(run("Db.all('Notifications').length"), 1);
});
