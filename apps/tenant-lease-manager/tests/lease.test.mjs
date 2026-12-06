import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function initApp(adminUser = 'director@propertyassets.com') {
  const env = loadGs(FILES, {
    activeUser: () => adminUser,
    effectiveUser: () => adminUser
  });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData populates sample properties, leases, rent roll, deposits, and tickets', () => {
  const { run } = initApp();
  const seedRes = run("api('admin.seed', {})");
  assert.equal(seedRes.ok, true, 'Seed execution succeeded');

  const props = run("api('properties.list', {})").data.properties;
  assert.ok(props.length >= 3, 'At least 3 properties seeded');

  const leases = run("api('leases.list', {})").data.leases;
  assert.ok(leases.length >= 2, 'At least 2 leases seeded');

  const rentRoll = run("api('rentroll.list', {})").data.records;
  assert.ok(rentRoll.length >= 2, 'At least 2 rent demands seeded');

  const deposits = run("api('deposits.list', {})").data.deposits;
  assert.ok(deposits.length >= 2, 'At least 2 deposits seeded');

  const tickets = run("api('maintenance.list', {})").data.tickets;
  assert.ok(tickets.length >= 2, 'At least 2 maintenance tickets seeded');

  const dash = run("api('dashboard.get', {})").data;
  assert.ok(dash.kpis.totalUnitsCount >= 3, 'Total units counted');
  assert.ok(dash.kpis.occupiedUnitsCount >= 2, 'Occupied units tracked');
  assert.ok(dash.kpis.occupancyPercent > 50, 'Occupancy percentage calculated');
  assert.ok(dash.kpis.monthlyRentRollDue > 0, 'Rent roll due calculated');
  assert.ok(dash.kpis.mtdRentCollected > 0, 'MTD rent collected calculated');
});

test('property creation, listing, status update, and auto-occupancy on lease execution', () => {
  const { run } = initApp();
  const createRes = run("api('properties.create', " + JSON.stringify({
    propertyName: 'Oberoi Sky Heights',
    unitNumber: 'Penthouse 3201',
    propertyType: 'Residential Apartment',
    address: 'Andheri West, Mumbai',
    ownerLandlord: 'Kishore Advani',
    ownerPhone: '+919820055443',
    monthlyRent: 120000,
    maintenanceCharge: 12000,
    securityDeposit: 360000,
    furnishingStatus: 'Fully Furnished',
    status: 'Vacant'
  }) + ")");

  assert.equal(createRes.ok, true, 'Property created');
  const prop = createRes.data;
  assert.ok(prop.id.startsWith('PROP-'), 'Property ID starts with PROP-');
  assert.equal(prop.status, 'Vacant');
  assert.equal(prop.monthlyRent, 120000);

  // Execute lease on this vacant property
  const leaseRes = run("api('leases.create', " + JSON.stringify({
    propertyId: prop.id,
    tenantName: 'Arman Kapoor',
    tenantPhone: '+91 55500 00101',
    tenantEmail: 'arman.k@example.com',
    leaseStartDate: '2026-01-01',
    monthlyRent: 120000,
    maintenanceDue: 12000,
    securityDepositHeld: 360000
  }) + ")");
  assert.equal(leaseRes.ok, true, 'Lease created');
  const lease = leaseRes.data;
  assert.ok(lease.id.startsWith('LSE-'), 'Lease ID starts with LSE-');
  assert.equal(lease.stage, 'Active In-Force');

  // Verify property is now automatically Occupied
  const propUpdated = run("api('properties.list', {})").data.properties.find(p => p.id === prop.id);
  assert.equal(propUpdated.status, 'Occupied', 'Property auto marked Occupied');

  // Verify Deposit Escrow was automatically created
  const deposits = run("api('deposits.list', {})").data.deposits;
  const dep = deposits.find(d => d.leaseId === lease.id);
  assert.ok(dep, 'Deposit escrow record auto-created');
  assert.equal(dep.totalDepositReceived, 360000);
  assert.equal(dep.netRefundable, 360000);
  assert.equal(dep.status, 'Held in Escrow');
});

test('monthly rent roll generation creates one demand per lease in force next month, unpaid and due', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  // Next month, by the app's own clock: the sample office lease runs for years, so it is always billed.
  const [y, m] = String(run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM')")).split('-').map(Number);
  const billingMonth = m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0');
  const genRes = run("api('rentroll.generate', { billingMonth: '" + billingMonth + "' })");
  assert.equal(genRes.ok, true, 'Rent roll generated');
  assert.ok(genRes.data.count >= 1, 'Generated demands for leases in force');
  assert.equal(run("api('rentroll.generate', { billingMonth: '" + billingMonth + "' })").data.count, 0, 'a second run bills nobody twice');

  const records = run("api('rentroll.list', { billingMonth: '" + billingMonth + "' })").data.records;
  assert.equal(records.length, genRes.data.count);
  for (const r of records) {
    assert.equal(r.billingMonth, billingMonth);
    assert.equal(r.status, 'Pending');
    assert.equal(r.paidAmount, 0);
    assert.equal(r.balanceDue, r.totalDue);
    assert.ok(r.totalDue > 0);
    assert.ok(r.dueDate.startsWith(billingMonth), 'due in its own month');
  }
});

test('rent payment recording updates paidAmount, balanceDue, and status', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const rentList = run("api('rentroll.list', {})").data.records.filter(r => r.balanceDue > 0);
  assert.ok(rentList.length >= 1, 'Found an unpaid rent demand');
  const targetDemand = rentList[0];
  const today = run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')");

  const payRes = run("api('rentroll.recordPayment', " + JSON.stringify({
    rentId: targetDemand.id,
    paidAmount: targetDemand.balanceDue,
    paymentDate: today,
    mode: 'UPI',
    paymentRef: 'UPI/ICICI/2026/994411'
  }) + ")");

  assert.equal(payRes.ok, true, 'Payment recorded: ' + JSON.stringify(payRes.error));
  const updated = payRes.data;
  assert.equal(updated.paidAmount, targetDemand.totalDue);
  assert.equal(updated.balanceDue, 0);
  assert.equal(updated.paymentRef, 'UPI/ICICI/2026/994411');
  assert.ok(updated.status === 'Paid On-Time' || updated.status === 'Paid Late');
  assert.equal(updated.receipt.amount, targetDemand.balanceDue, 'the receipt is kept');
});

test('security deposit settlement after the move-out deducts the rent still due and the damages', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  // The sample tenant on notice hands the keys back today.
  const leaving = run("api('leases.list', { stage: 'Notice Period' })").data.leases[0];
  assert.ok(leaving, 'a sample tenant is on notice');
  const dep = run("api('deposits.list', {})").data.deposits.find(d => d.leaseId === leaving.id);
  assert.equal(dep.canSettle, false, 'not before the move-out');
  assert.equal(run("api('leases.updateStage', " + JSON.stringify({ leaseId: leaving.id, stage: 'Terminated' }) + ")").ok, true);

  const preview = run("api('deposits.preview', " + JSON.stringify({ depositId: dep.id }) + ")").data;
  assert.ok(preview.owedTotal > 0, 'the sample tenant owes rent');
  const damages = 15000;
  const settleRes = run("api('deposits.settle', " + JSON.stringify({
    depositId: dep.id,
    deductionDamages: damages,
    deductionUnpaidRent: 1, // ignored: the rent still due comes from the rent roll, never typed
    refundRef: 'NEFT/HDFC/REFUND/112233'
  }) + ")");

  assert.equal(settleRes.ok, true, 'Deposit settled: ' + JSON.stringify(settleRes.error));
  const settled = settleRes.data;
  const held = dep.totalDepositReceived;
  assert.equal(settled.deductionUnpaidRent, Math.min(held, preview.owedTotal));
  assert.equal(settled.deductionDamages, damages);
  assert.equal(settled.netRefundable, Math.max(0, held - preview.owedTotal - damages));
  assert.equal(settled.status, settled.netRefundable > 0 ? 'Refunded & Closed' : 'Adjusted & Closed');
  assert.equal(run("api('rentroll.list', {})").data.records.filter(r => r.leaseId === leaving.id && r.balanceDue > 0).length, held >= preview.owedTotal ? 0 : 1,
    'the rent the deposit paid is no longer chased');
});

test('facility maintenance requests logging and resolution lifecycle', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  // Create ticket
  const createRes = run("api('maintenance.create', " + JSON.stringify({
    propertyId: 'PROP-001',
    category: 'Electrical',
    description: 'Main MCB trip on power fluctuations',
    vendorName: 'Apex Electric Works',
    repairCost: 1800,
    borneBy: 'Landlord'
  }) + ")");
  assert.equal(createRes.ok, true);
  const ticket = createRes.data;
  assert.ok(ticket.id.startsWith('TKT-'));
  assert.equal(ticket.status, 'Reported');

  // Mark resolved
  const resolveRes = run("api('maintenance.updateStatus', " + JSON.stringify({
    id: ticket.id,
    status: 'Resolved',
    repairCost: 1800
  }) + ")");
  assert.equal(resolveRes.ok, true);
  assert.equal(resolveRes.data.status, 'Resolved');
});

test('lease stage transitions and termination auto-vacates the property unit', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const lease = run("api('leases.list', { stage: 'Active In-Force' })").data.leases[0];
  const propId = lease.propertyId;

  // Verify property is currently Occupied
  let prop = run("api('properties.list', {})").data.properties.find(p => p.id === propId);
  assert.equal(prop.status, 'Occupied');

  // Terminate lease
  const termRes = run("api('leases.updateStage', " + JSON.stringify({
    leaseId: lease.id,
    stage: 'Terminated',
    notes: 'Tenant relocated out of state'
  }) + ")");
  assert.equal(termRes.ok, true);
  assert.equal(termRes.data.stage, 'Terminated');

  // Verify property unit automatically reverted to Vacant
  prop = run("api('properties.list', {})").data.properties.find(p => p.id === propId);
  assert.equal(prop.status, 'Vacant', 'Property returned to Vacant on lease termination');
});

test('getLease returns full linked profile with rent roll, deposit, and tickets', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const lease = run("api('leases.list', {})").data.leases[0];
  const details = run("api('leases.get', { id: '" + lease.id + "' })").data;

  assert.equal(details.lease.id, lease.id);
  assert.ok(details.rentRecords.length >= 1, 'Linked rent roll found');
  assert.ok(details.deposits.length >= 1, 'Linked deposit found');
});

test('whatsapp templates generate proper notice text and phone numbers', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  // The sample tenant on notice owes last month's rent: every message has something true to say but the deposit one.
  const lease = run("api('leases.list', { stage: 'Notice Period' })").data.leases[0];
  const tmplRes = run("api('whatsapp.templates', { leaseId: '" + lease.id + "' })");
  assert.equal(tmplRes.ok, true);
  const t = tmplRes.data;

  assert.ok(t.rentDemand.text.includes(lease.tenantName), 'Tenant name in demand');
  assert.match(t.rentDemand.text, /^Dear .+, rent for \w+ \d{4} for .+: ₹[\d,]+ \(rent ₹[\d,]+ \+ maintenance ₹[\d,]+\), due on \d+ \w{3} \d{4}\./, 'this month\'s demand, as billed');
  assert.ok(t.rentOverdue.available && t.rentOverdue.text.includes('is overdue:'), 'Overdue months listed');
  assert.equal(t.leaseRenewal.available, false, 'no renewal offer to a tenant who has given notice');
  assert.equal(t.paymentConfirm.available, false, 'no receipt before a payment');
  assert.equal(t.depositSettlement.available, false, 'no settlement before the move-out');
  assert.equal(t.rentDemand.phone, '915550000108', 'the lease\'s phone, with the country code');

  // No UPI ID set: the notices ask for payment without naming a made-up one (they go to real tenants)
  for (const k of ['rentDemand', 'rentOverdue']) {
    assert.ok(!/UPI|akceleratehq/i.test(t[k].text), k + ' carries no placeholder UPI ID');
  }
  run("PropertiesService.getScriptProperties().setProperty('UPI_PAYMENT_VPA', 'landlord@okexample')");
  const t2 = run("api('whatsapp.templates', { leaseId: '" + lease.id + "' })").data;
  assert.ok(t2.rentDemand.text.includes('via UPI to landlord@okexample'), 'the owner\'s UPI ID once set');
  assert.ok(t2.rentOverdue.text.includes('via UPI to landlord@okexample'));
});

test('leaseDailyDigest: scheduled at 8 AM, reaches the team once a day', () => {
  const { run, state } = initApp();
  run("api('admin.seed', {})");

  assert.ok(run("Triggers.specs_().some(s => s.handler === 'leaseDailyDigest' && s.type === 'daily' && s.atHour === 8)"), 'Install triggers schedules the digest');

  const digestResult = run('TenantLeaseModule.leaseDailyDigest_()');
  assert.equal(digestResult.ok, true);
  assert.ok(digestResult.totalUnits >= 3, 'Total units tracked');
  assert.ok(digestResult.occupancyRate > 0, 'Occupancy rate tracked');
  assert.equal(digestResult.sent, 1, 'delivered to the one admin');
  assert.equal(run("Db.all('Notifications').length"), 1, 'inbox notification');

  // A retried trigger the same day sends nothing. Any page visitor can call the public handler, so it returns
  // only the outcome, never the portfolio's rent figures.
  const again = run('leaseDailyDigest()');
  assert.equal(again.reason, 'already_sent_today');
  assert.deepEqual(Object.keys(again).sort(), ['reason', 'sent']);
  assert.equal(state.mail.length, 1, 'Email was dispatched once');
  const email = state.mail[0];
  assert.ok(email.subject.includes('8 AM Executive Rental Briefing'), 'Subject contains title');
  assert.ok(email.body.includes('Portfolio Units:'), 'Body contains units count');
  assert.ok(email.body.includes('Rent Collected:'), 'Body contains rent stats');
});
