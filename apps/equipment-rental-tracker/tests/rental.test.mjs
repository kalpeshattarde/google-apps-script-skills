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

test('equipment: create, get, list, and update machinery records', () => {
  const { run } = setupApp();
  const res = run("api('equipment.create', { name: 'Komatsu PC210 Hydraulic Excavator', category: 'Earthmoving', dailyRate: 8500, weeklyRate: 50000, securityDeposit: 40000, location: 'Yard Bay 1' })");
  assert.equal(res.ok, true);
  assert.equal(res.data.id, 'EQ-001');
  assert.equal(res.data.status, 'Available');
  assert.equal(res.data.dailyRate, 8500);

  const getRes = run("api('equipment.get', { id: 'EQ-001' })");
  assert.equal(getRes.ok, true);
  assert.equal(getRes.data.name, 'Komatsu PC210 Hydraulic Excavator');

  const listRes = run("api('equipment.list', { category: 'Earthmoving' })");
  assert.equal(listRes.ok, true);
  assert.equal(listRes.data.length, 1);

  const updRes = run("api('equipment.update', { id: 'EQ-001', location: 'Yard Bay 3', condition: 'Excellent' })");
  assert.equal(updRes.ok, true);
  assert.equal(updRes.data.location, 'Yard Bay 3');
  assert.equal(updRes.data.condition, 'Excellent');
});

test('customers: contractor registration and directory lookup', () => {
  const { run } = setupApp();
  const res = run("api('customers.create', { name: 'L&T Heavy Civil Infra Ltd', contactPerson: 'Arun Nair', phone: '9820055443', siteAddress: 'Coastal Road Project Section 2, Worli', gstin: '27AAACL1234D1Z1' })");
  assert.equal(res.ok, true);
  assert.equal(res.data.id, 'CUST-001');
  assert.equal(res.data.name, 'L&T Heavy Civil Infra Ltd');

  const getRes = run("api('customers.get', { id: 'CUST-001' })");
  assert.equal(getRes.ok, true);
  assert.equal(getRes.data.contactPerson, 'Arun Nair');

  const listRes = run("api('customers.list', {})");
  assert.equal(listRes.ok, true);
  assert.equal(listRes.data.length, 1);
});

test('rentals: dispatch workflow, equipment status locking, and conflict prevention', () => {
  const { run } = setupApp();
  // 1. Create equipment & customer
  run("api('equipment.create', { name: 'Honda 5kVA Silent Generator', category: 'Power Generation', dailyRate: 1500, weeklyRate: 9000, securityDeposit: 8000 })");
  run("api('customers.create', { name: 'Shree Ram Construction Co', phone: '5551122334' })");

  // 2. Dispatch rental
  const rentRes = run("api('rentals.create', { equipmentId: 'EQ-001', customerId: 'CUST-001', startDate: '2026-11-15', expectedEndDate: '2026-11-20', rateType: 'daily', rate: 1500, securityDepositReceived: 8000, dispatchNotes: 'Included 2 fuel jerrycans & exhaust pipe' })");
  assert.equal(rentRes.ok, true);
  assert.ok(rentRes.data.id.startsWith('RC-'));
  assert.equal(rentRes.data.status, 'Active');
  assert.equal(rentRes.data.totalDays, 5);
  assert.equal(rentRes.data.estimatedAmount, 7500);

  // 3. Equipment is now locked to On Rent
  const eqRes = run("api('equipment.get', { id: 'EQ-001' })");
  assert.equal(eqRes.data.status, 'On Rent');
  assert.equal(eqRes.data.currentRentalId, rentRes.data.id);

  // 4. Double-booking is refused with CONFLICT
  const conflictRes = run("api('rentals.create', { equipmentId: 'EQ-001', customerId: 'CUST-001', startDate: '2026-11-16', expectedEndDate: '2026-11-18', rateType: 'daily' })");
  assert.equal(conflictRes.ok, false);
  assert.equal(conflictRes.error.code, 'CONFLICT');
});

test('rentals: return inspection, overtime late fees, and asset release', () => {
  const { run } = setupApp();
  run("api('equipment.create', { name: 'JCB 3DX Backhoe', category: 'Earthmoving', dailyRate: 5000, securityDeposit: 25000 })");
  run("api('customers.create', { name: 'Metro Civils', phone: '5552233445' })");
  const rent = run("api('rentals.create', { equipmentId: 'EQ-001', customerId: 'CUST-001', startDate: '2026-11-01', expectedEndDate: '2026-11-05', rateType: 'daily', rate: 5000, securityDepositReceived: 25000 })");

  // Return equipment 2 days late on 2026-11-07
  const retRes = run(`api('rentals.return', { id: '${rent.data.id}', actualEndDate: '2026-11-07', returnCondition: 'Good', returnNotes: 'Checked hydraulics, all clean' })`);
  assert.equal(retRes.ok, true);
  assert.equal(retRes.data.status, 'Returned');
  assert.equal(retRes.data.totalDays, 6);
  assert.equal(retRes.data.lateFeeCharges, 10000); // 2 days * 5000
  assert.equal(retRes.data.finalRentalAmount, 30000); // 6 days * 5000

  // Equipment is freed back to Available
  const eq = run("api('equipment.get', { id: 'EQ-001' })");
  assert.equal(eq.data.status, 'Available');
  assert.equal(eq.data.currentRentalId, '');
  assert.equal(eq.data.totalRentals, 1);
  assert.equal(eq.data.totalEarnings, 30000);
});

test('rentals: damaged return transitions equipment into Under Maintenance', () => {
  const { run } = setupApp();
  run("api('equipment.create', { name: 'Bosch Rotary Hammer Drill', category: 'Power Tools', dailyRate: 500, securityDeposit: 3000 })");
  run("api('customers.create', { name: 'Patel Electricals', phone: '9822011223' })");
  const rent = run("api('rentals.create', { equipmentId: 'EQ-001', customerId: 'CUST-001', startDate: '2026-11-10', expectedEndDate: '2026-11-12', rateType: 'daily', rate: 500, securityDepositReceived: 3000 })");

  // Return damaged
  const retRes = run(`api('rentals.return', { id: '${rent.data.id}', actualEndDate: '2026-11-12', returnCondition: 'Damaged', returnNotes: 'Chuck barrel cracked and cord frayed', damageCharges: 1200 })`);
  assert.equal(retRes.ok, true);
  assert.equal(retRes.data.damageCharges, 1200);

  // Equipment status is now Under Maintenance
  const eq = run("api('equipment.get', { id: 'EQ-001' })");
  assert.equal(eq.data.status, 'Under Maintenance');
  assert.equal(eq.data.condition, 'Damaged');
});

test('invoicing: tax calculation, security deposit adjustment, and contract settlement', () => {
  const { run } = setupApp();
  run("api('equipment.create', { name: 'Honda Generator 5kVA', category: 'Power Generation', dailyRate: 1500, securityDeposit: 10000 })");
  run("api('customers.create', { name: 'Apex Builders', phone: '5550011223' })");
  const rent = run("api('rentals.create', { equipmentId: 'EQ-001', customerId: 'CUST-001', startDate: '2026-11-01', expectedEndDate: '2026-11-04', rateType: 'daily', rate: 1500, securityDepositReceived: 10000 })");
  run(`api('rentals.return', { id: '${rent.data.id}', actualEndDate: '2026-11-04', returnCondition: 'Good', damageCharges: 0, lateFeeCharges: 0 })`);

  // Generate tax invoice: baseRental = 4500 (3 days * 1500)
  // Subtotal = 4500, GST 18% = 810, Total = 5310
  // Security deposit received = 10000
  // Deposit adjusted = 5310, Net Payable = 0, Deposit refund due = 4690
  const invRes = run(`api('invoices.create', { rentalId: '${rent.data.id}' })`);
  assert.equal(invRes.ok, true);
  assert.ok(invRes.data.id.startsWith('INV-'));
  assert.equal(invRes.data.baseRental, 4500);
  assert.equal(invRes.data.taxAmount, 810);
  assert.equal(invRes.data.totalAmount, 5310);
  assert.equal(invRes.data.depositAdjusted, 5310);
  assert.equal(invRes.data.netPayable, 0);
  assert.equal(invRes.data.depositRefundDue, 4690);
  assert.equal(invRes.data.paymentStatus, 'Pending Refund');

  // Rental is now Closed
  const closedRent = run(`api('rentals.get', { id: '${rent.data.id}' })`);
  assert.equal(closedRent.data.status, 'Closed');
  assert.equal(closedRent.data.invoiceId, invRes.data.id);
  assert.equal(closedRent.data.depositRefunded, 4690);

  // Customer lifetime spend updated
  const cust = run("api('customers.get', { id: 'CUST-001' })");
  assert.equal(cust.data.totalHires, 1);
  assert.equal(cust.data.lifetimeSpend, 5310);
});

test('maintenance: logging repairs and completing work restores equipment availability', () => {
  const { run } = setupApp();
  run("api('equipment.create', { name: 'Scaffolding Tower Set', category: 'Scaffolding & Access', dailyRate: 1200, securityDeposit: 15000 })");

  // Create maintenance log
  const mnt = run("api('maintenance.create', { equipmentId: 'EQ-001', serviceType: 'Safety Inspection & Clamp Replacement', cost: 2400, technician: 'Apex Rigging Works' })");
  assert.equal(mnt.ok, true);
  assert.equal(mnt.data.id, 'MNT-001');
  assert.equal(mnt.data.status, 'Scheduled');

  // Equipment is Under Maintenance
  let eq = run("api('equipment.get', { id: 'EQ-001' })");
  assert.equal(eq.data.status, 'Under Maintenance');

  // Complete maintenance
  const comp = run("api('maintenance.complete', { id: 'MNT-001' })");
  assert.equal(comp.ok, true);
  assert.equal(comp.data.status, 'Completed');

  // Equipment is restored to Available
  eq = run("api('equipment.get', { id: 'EQ-001' })");
  assert.equal(eq.data.status, 'Available');
});

test('whatsapp: pre-drafted message templates for dispatch, return reminder, and settlement', () => {
  const { run } = setupApp();
  run("api('equipment.create', { name: 'Caterpillar 320D Excavator', category: 'Earthmoving', dailyRate: 7500, securityDeposit: 35000 })");
  run("api('customers.create', { name: 'Western Highway Projects', phone: '9820099887' })");
  const rent = run("api('rentals.create', { equipmentId: 'EQ-001', customerId: 'CUST-001', startDate: '2026-11-10', expectedEndDate: '2026-11-15', rateType: 'daily', rate: 7500, securityDepositReceived: 35000 })");

  // 1. Dispatch template
  const dispatchWA = run(`api('whatsapp.template', { rentalId: '${rent.data.id}', type: 'dispatch' })`);
  assert.equal(dispatchWA.ok, true);
  assert.ok(dispatchWA.data.text.includes('Dispatch Receipt'));
  assert.ok(dispatchWA.data.text.includes('Caterpillar 320D Excavator'));
  assert.ok(dispatchWA.data.url.includes('https://wa.me/919820099887'));

  // 2. Return reminder template
  const reminderWA = run(`api('whatsapp.template', { rentalId: '${rent.data.id}', type: 'reminder' })`);
  assert.equal(reminderWA.ok, true);
  assert.ok(reminderWA.data.text.includes('Return Notice'));

  // 3. Settlement template
  run(`api('rentals.return', { id: '${rent.data.id}', actualEndDate: '2026-11-15', returnCondition: 'Good' })`);
  const settlementWA = run(`api('whatsapp.template', { rentalId: '${rent.data.id}', type: 'settlement' })`);
  assert.equal(settlementWA.ok, true);
  assert.ok(settlementWA.data.text.includes('Return & Settlement Receipt'));
});

test('seedSampleData and dashboard radar calculations', () => {
  const { run } = setupApp();
  const seed = run('seedSampleData()');
  assert.equal(seed.equipment, 6);
  assert.equal(seed.customers, 3);
  assert.equal(seed.rentals, 3);

  const dash = run("api('rental.dashboard', {})");
  assert.equal(dash.ok, true);
  assert.ok(dash.data.kpis.totalEquipment >= 6);
  assert.ok(dash.data.kpis.activeRentals >= 2);
  assert.ok(dash.data.kpis.inMaintenance >= 1);
  assert.ok(dash.data.kpis.utilizationPct > 0);
  assert.ok(Array.isArray(dash.data.urgentAlerts));
  assert.ok(Array.isArray(dash.data.equipmentList));
});
