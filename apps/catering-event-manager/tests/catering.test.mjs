import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'caterer@example.com') {
  const env = loadGs(FILES, {
    activeUser: () => user,
    effectiveUser: () => 'caterer@example.com'
  });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData populates events, menu items, tastings, BOM, staff, and bills', () => {
  const { run } = setupApp();
  const res = run('CateringModule.seedSampleData({ email: "caterer@example.com", role: "admin" })');
  assert.equal(res.events, 3);
  assert.equal(res.menu, 16);
  assert.equal(res.tastings, 6);
  assert.equal(res.bom, 5);
  assert.equal(res.staff, 5);
  assert.equal(res.bills, 3);

  const dash = run('api("dashboard.get")');
  assert.ok(dash.ok);
  assert.ok(dash.data.kpis.activeEvents >= 2);
  assert.ok(dash.data.kpis.unsettledBalance > 0);
  assert.ok(dash.data.kpis.pendingBOMItems >= 2);
  assert.ok(Array.isArray(dash.data.upcomingEvents));
  assert.ok(Array.isArray(dash.data.pendingBOMList));
});

test('banquet event lifecycle: create, get, list, and auto advance billing', () => {
  const { run } = setupApp();

  const created = run(`api('events.create', {
    hostName: 'Dr. Alok Verma',
    hostPhone: '+919833445566',
    hostEmail: 'alok.verma@gmail.com',
    eventType: 'Wedding Reception',
    eventDate: '2026-12-25',
    venueName: 'Orchid Banquet Lawn, Juhu',
    expectedPax: 300,
    perPlateRate: 1500,
    advancePaid: 200000,
    stage: 'Confirmed',
    notes: 'North Indian Royal Feast'
  })`);

  assert.ok(created.ok);
  assert.ok(created.data.id.startsWith('EVT-'));
  assert.equal(created.data.hostName, 'Dr. Alok Verma');
  assert.equal(created.data.totalAmount, 450000); // 300 * 1500
  assert.equal(created.data.advancePaid, 200000);
  assert.equal(created.data.balanceDue, 250000);
  assert.equal(created.data.stage, 'Confirmed');

  // Verify get with details
  const details = run(`api('events.get', { eventId: '${created.data.id}' })`);
  assert.ok(details.ok);
  assert.equal(details.data.event.hostName, 'Dr. Alok Verma');
  assert.equal(details.data.billing.length, 1);
  assert.equal(details.data.billing[0].amount, 200000);

  // Verify list
  const list = run('api("events.list")');
  assert.ok(list.ok);
  assert.ok(list.data.some(e => e.id === created.data.id));
});

test('stage workflow: advancing to Settled enforces balanceDue <= 0', () => {
  const { run } = setupApp();

  const created = run(`api('events.create', {
    hostName: 'Test Banquet Host',
    hostPhone: '+919811223344',
    eventType: 'Corporate Gala',
    eventDate: '2026-11-20',
    venueName: 'Hotel Sun-n-Sand',
    expectedPax: 100,
    perPlateRate: 1000,
    advancePaid: 50000
  })`);
  assert.ok(created.ok);
  assert.equal(created.data.balanceDue, 50000);

  // Intermediate stage transitions succeed
  const s1 = run(`api('events.updateStage', { eventId: '${created.data.id}', stage: 'In Prep' })`);
  assert.ok(s1.ok);

  const s2 = run(`api('events.updateStage', { eventId: '${created.data.id}', stage: 'Serving' })`);
  assert.ok(s2.ok);

  // Transitioning to Settled fails because balance is still 50,000
  const failRes = run(`api('events.updateStage', { eventId: '${created.data.id}', stage: 'Settled' })`);
  assert.equal(failRes.ok, false);
  assert.ok(failRes.error.message.includes('Cannot settle event with outstanding balance'));

  // Record final payment of 50,000
  const pmt = run(`api('billing.record', {
    eventId: '${created.data.id}',
    billType: 'Night-of-Event Settlement',
    amount: 50000,
    paymentMode: 'UPI / QR Code',
    reference: 'UPI-FINAL-001'
  })`);
  assert.ok(pmt.ok);
  assert.equal(pmt.data.event.balanceDue, 0);

  // Now settling succeeds!
  const settled = run(`api('events.updateStage', { eventId: '${created.data.id}', stage: 'Settled' })`);
  assert.ok(settled.ok);
  assert.equal(settled.data.stage, 'Settled');
});

test('night-of settlement: logActualPaxAndSettle adjusts headcount and extra charges', () => {
  const { run } = setupApp();

  const created = run(`api('events.create', {
    hostName: 'Singhal Reception',
    hostPhone: '+919822334455',
    eventType: 'Wedding Reception',
    eventDate: '2026-12-10',
    venueName: 'Jade Garden',
    expectedPax: 200,
    perPlateRate: 1500,
    advancePaid: 150000
  })`);
  assert.ok(created.ok);
  assert.equal(created.data.totalAmount, 300000);
  assert.equal(created.data.balanceDue, 150000);

  // On event night: 240 guests showed up (+40 extra pax) and ₹10,000 cutlery damages
  const settled = run(`api('events.settle', {
    eventId: '${created.data.id}',
    actualPax: 240,
    extraCharges: 10000,
    notes: 'Extra 40 guests served + 4 chafing dishes damaged'
  })`);
  assert.ok(settled.ok);
  // Total = (240 * 1500) + 10000 = 360000 + 10000 = 370000
  assert.equal(settled.data.totalAmount, 370000);
  // Balance = 370000 - 150000 = 220000
  assert.equal(settled.data.balanceDue, 220000);
});

test('menu management and event tastings with auto stage progression', () => {
  const { run } = setupApp();

  // Create new dish in master
  const dish = run(`api('menu.create', {
    name: 'Kashmiri Gushtaba',
    cuisine: 'Awadhi / Mughlai',
    course: 'Main Course',
    dietary: 'Non-Veg',
    rawCostPerPax: 95
  })`);
  assert.ok(dish.ok);
  assert.ok(dish.data.id.startsWith('MENU-'));

  // Create event in Tasting Scheduled stage
  const event = run(`api('events.create', {
    hostName: 'Chopra Tasting Event',
    hostPhone: '+919811998877',
    eventType: 'Wedding Reception',
    eventDate: '2026-12-12',
    venueName: 'Tasting Studio',
    expectedPax: 150,
    perPlateRate: 2000,
    stage: 'Tasting Scheduled'
  })`);

  // Add dish to event menu
  const evm = run(`api('eventMenu.add', {
    eventId: '${event.data.id}',
    menuItemId: '${dish.data.id}',
    spiceLevel: 'Mild',
    chefNotes: 'Serve with saffron rice'
  })`);
  assert.ok(evm.ok);
  assert.equal(evm.data.tastingStatus, 'Pending');

  // Approve tasting
  const approved = run(`api('eventMenu.updateTasting', {
    evmId: '${evm.data.id}',
    tastingStatus: 'Approved',
    chefNotes: 'Melt-in-mouth meatballs approved by host'
  })`);
  assert.ok(approved.ok);
  assert.equal(approved.data.tastingStatus, 'Approved');

  // Verify event stage auto-advanced to 'Tasting Done'
  const evDetails = run(`api('events.get', { eventId: '${event.data.id}' })`);
  assert.equal(evDetails.data.event.stage, 'Tasting Done');
});

test('generateKitchenBOM converts headcount into bulk ingredient orders', () => {
  const { run } = setupApp();

  const event = run(`api('events.create', {
    hostName: 'BOM Test Event',
    hostPhone: '+919822113344',
    eventType: 'Corporate Gala',
    eventDate: '2026-11-29',
    venueName: 'Grand Hyatt',
    expectedPax: 500,
    perPlateRate: 1200
  })`);

  const bomRes = run(`api('bom.generate', { eventId: '${event.data.id}' })`);
  assert.ok(bomRes.ok);
  assert.ok(bomRes.data.count >= 6);

  // List BOM
  const bomList = run(`api('bom.list', { eventId: '${event.data.id}' })`);
  assert.ok(bomList.ok);
  assert.ok(bomList.data.length >= 6);

  // Rice: 500 * 0.08 = 40 kg
  const rice = bomList.data.find(b => b.rawIngredient.includes('Basmati Rice'));
  assert.ok(rice);
  assert.equal(rice.requiredQuantity, 40);

  // Paneer: 500 * 0.12 = 60 kg
  const paneer = bomList.data.find(b => b.rawIngredient.includes('Paneer'));
  assert.ok(paneer);
  assert.equal(paneer.requiredQuantity, 60);

  // Update BOM status
  const updatedBOM = run(`api('bom.update', {
    bomId: '${paneer.id}',
    procurementStatus: 'Received in Kitchen',
    procuredQty: 60,
    supplierName: 'Amul Dairy Distributor'
  })`);
  assert.ok(updatedBOM.ok);
  assert.equal(updatedBOM.data.procurementStatus, 'Received in Kitchen');
});

test('service staff roster and WhatsApp communications', () => {
  const { run } = setupApp();

  const event = run(`api('events.create', {
    hostName: 'Staff & WhatsApp Event',
    hostPhone: '+919876543210',
    eventType: 'Wedding Reception',
    eventDate: '2026-12-30',
    venueName: 'ITC Maratha Ballroom',
    expectedPax: 350,
    perPlateRate: 1800
  })`);

  // Add staff roster
  const staff = run(`api('staff.add', {
    eventId: '${event.data.id}',
    staffRole: 'F&B Waiters',
    headcount: 20,
    shiftTiming: '16:00 - 01:30',
    ratePerHead: 900,
    captainName: 'Captain Sunil Rao'
  })`);
  assert.ok(staff.ok);
  assert.equal(staff.data.totalPayout, 18000); // 20 * 900
  assert.equal(staff.data.status, 'Scheduled');

  // Update staff status
  const updatedStaff = run(`api('staff.updateStatus', {
    staffId: '${staff.data.id}',
    status: 'Reported on Duty'
  })`);
  assert.ok(updatedStaff.ok);
  assert.equal(updatedStaff.data.status, 'Reported on Duty');

  // Test WhatsApp templates
  const wa = run(`api('whatsapp.templates', { eventId: '${event.data.id}' })`);
  assert.ok(wa.ok);
  assert.ok(wa.data.tastingConfirmation.text.includes('Staff & WhatsApp Event'));
  assert.ok(wa.data.menuApprovalSummary.text.includes('ITC Maratha Ballroom'));
  // The caterer's own name, never ours: neutral until the business name is set in Settings
  assert.ok(wa.data.settlementInvoiceReceipt.text.includes('thank you for choosing us for'));
  assert.ok(!/AKcelerateHQ/.test(wa.data.tastingConfirmation.text + wa.data.settlementInvoiceReceipt.text));
  assert.ok(wa.data.settlementInvoiceReceipt.url.startsWith('https://wa.me/'));
  run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Annapurna Caterers')");
  const named = run(`api('whatsapp.templates', { eventId: '${event.data.id}' })`).data;
  assert.ok(named.settlementInvoiceReceipt.text.includes('thank you for choosing Annapurna Caterers for'));
  assert.ok(named.tastingConfirmation.text.endsWith('— Annapurna Caterers'));
});
