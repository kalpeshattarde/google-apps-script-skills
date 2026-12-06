import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

test('contracts: create, list, get, and update work packages', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'admin@example.com' });
  run('setupDatabase_()');

  const c1 = run(`
    ConstructionModule.contracts.create({
      projectName: 'Metro Viaduct Pillar 42',
      clientName: 'Metro Rail Corp',
      workPackage: 'Substructure Piling & Pier Caps',
      workOrderValue: 6500000,
      retentionRate: 5,
      advanceRecoveryRate: 10
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  assert.ok(c1.id.startsWith('CNT-'));
  assert.equal(c1.projectName, 'Metro Viaduct Pillar 42');
  assert.equal(c1.workOrderValue, 6500000);
  assert.equal(c1.totalBilled, 0);
  assert.equal(c1.totalRetentionHeld, 0);

  const list = run("ConstructionModule.contracts.list({}, { email: 'admin@example.com', role: 'admin' })");
  assert.equal(list.length, 1);

  const details = run(`ConstructionModule.contracts.get({ id: '${c1.id}' }, { email: 'admin@example.com', role: 'admin' })`);
  assert.equal(details.contract.id, c1.id);
  assert.equal(details.mbEntries.length, 0);

  const updated = run(`
    ConstructionModule.contracts.update({
      id: '${c1.id}',
      notes: 'Monsoon shift rescheduled'
    }, { email: 'admin@example.com', role: 'admin' })
  `);
  assert.equal(updated.notes, 'Monsoon shift rescheduled');
});

test('mb: volumetric formula calculation (cum, sqm, rmt), verification, and bulk approve', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'admin@example.com' });
  run('setupDatabase_()');

  const c = run(`
    ConstructionModule.contracts.create({
      projectName: 'Bayline Commercial Complex',
      clientName: 'Bayline Infra Ltd',
      workPackage: 'RCC Framing',
      workOrderValue: 5000000
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  // 1. Concrete (cum): 10 columns * 0.5 * 0.4 * 3.0 = 6.0 cum * 7000 = 42,000
  const mb1 = run(`
    ConstructionModule.mb.create({
      contractId: '${c.id}',
      itemDescription: 'M25 Concrete Columns',
      unit: 'cum',
      nos: 10,
      length: 0.5,
      breadth: 0.4,
      depth: 3.0,
      rate: 7000
    }, { email: 'admin@example.com', role: 'admin' })
  `);
  assert.equal(mb1.quantity, 6.0);
  assert.equal(mb1.amount, 42000);
  assert.equal(mb1.verificationStatus, 'Draft');

  // 2. Shuttering (sqm): 8 panels * 4.0 * 2.5 = 80 sqm * 450 = 36,000
  const mb2 = run(`
    ConstructionModule.mb.create({
      contractId: '${c.id}',
      itemDescription: 'Ply Shuttering for Slab',
      unit: 'sqm',
      nos: 8,
      length: 4.0,
      breadth: 2.5,
      depth: 0,
      rate: 450
    }, { email: 'admin@example.com', role: 'admin' })
  `);
  assert.equal(mb2.quantity, 80.0);
  assert.equal(mb2.amount, 36000);

  // 3. Single Verify
  const verified1 = run(`ConstructionModule.mb.verify({ id: '${mb1.id}', status: 'Approved for Billing' }, { email: 'admin@example.com', role: 'admin' })`);
  assert.equal(verified1.verificationStatus, 'Approved for Billing');

  // 4. Bulk Approve
  const bulkRes = run(`ConstructionModule.mb.bulkApprove({ ids: ['${mb2.id}'] }, { email: 'admin@example.com', role: 'admin' })`);
  assert.equal(bulkRes.count, 1);
  const recheckedMb2 = run(`Db.get('MeasurementBook', '${mb2.id}')`);
  assert.equal(recheckedMb2.verificationStatus, 'Approved for Billing');
});

test('rabills: generation from approved MB, 5% retention, 10% advance recovery, 18% GST, certify & pay', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'admin@example.com' });
  run('setupDatabase_()');

  const c = run(`
    ConstructionModule.contracts.create({
      projectName: 'Prestige Tech Tower',
      clientName: 'Prestige Group',
      workPackage: 'Civil Shell',
      workOrderValue: 10000000,
      retentionRate: 5,
      advanceRecoveryRate: 10,
      mobilisationAdvance: 100000
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  // Approved MB item 1: 50,000
  run(`
    ConstructionModule.mb.create({
      contractId: '${c.id}',
      itemDescription: 'Excavation in Hard Rock',
      unit: 'cum',
      nos: 1,
      length: 10,
      breadth: 5,
      depth: 1,
      rate: 1000,
      verificationStatus: 'Approved for Billing'
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  // Approved MB item 2: 50,000
  run(`
    ConstructionModule.mb.create({
      contractId: '${c.id}',
      itemDescription: 'PCC Foundation 1:4:8',
      unit: 'cum',
      nos: 1,
      length: 10,
      breadth: 5,
      depth: 1,
      rate: 1000,
      verificationStatus: 'Approved for Billing'
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  // Total gross = 1,00,000
  // Retention (5%) = 5,000
  // Advance recovery (10%) = 10,000
  // Basic net payable = 85,000
  // 18% GST on gross = 18,000
  // Net payable with GST = 1,03,000
  const bill = run(`
    ConstructionModule.rabills.generate({
      contractId: '${c.id}',
      billNumber: 'RA-01',
      billPeriod: 'Nov 2026'
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  assert.equal(bill.grossAmount, 100000);
  assert.equal(bill.retentionAmount, 5000);
  assert.equal(bill.advanceDeduction, 10000);
  assert.equal(bill.taxAmount, 18000);
  assert.equal(bill.netBasicPayable, 85000);
  assert.equal(bill.netPayable, 103000);
  assert.equal(bill.mbItemsCount, 2);
  assert.equal(bill.status, 'Submitted');

  // Verify contract totals updated
  const updatedContract = run(`Db.get('SiteContracts', '${c.id}')`);
  assert.equal(updatedContract.totalBilled, 100000);
  assert.equal(updatedContract.totalRetentionHeld, 5000);

  // Certify bill
  const certified = run(`ConstructionModule.rabills.certify({ id: '${bill.id}', consultantName: 'Shroff & Associates' }, { email: 'admin@example.com', role: 'admin' })`);
  assert.equal(certified.status, 'Certified');
  assert.equal(certified.consultantName, 'Shroff & Associates');

  // Pay bill
  const paid = run(`ConstructionModule.rabills.recordPayment({ id: '${bill.id}', paymentReference: 'NEFT-ICICI-1102' }, { email: 'admin@example.com', role: 'admin' })`);
  assert.equal(paid.status, 'Paid');
  assert.equal(paid.paymentReference, 'NEFT-ICICI-1102');
});

test('subcontractors: ledger creation, advances, and net payable balance', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'admin@example.com' });
  run('setupDatabase_()');

  const sub = run(`
    ConstructionModule.subcontractors.create({
      name: 'Omkar Rebar Works',
      trade: 'Steel Bending',
      phone: '+91 55500 00511',
      email: 'omkar.rebar@example.com',
      totalWorkCertified: 500000,
      advancesPaid: 100000,
      retentionHeld: 25000,
      netBalancePayable: 375000
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  assert.ok(sub.id.startsWith('SUB-'));
  assert.equal(sub.netBalancePayable, 375000);

  // Disburse advance of 50,000
  const afterAdv = run(`ConstructionModule.subcontractors.recordAdvance({ id: '${sub.id}', amount: 50000 }, { email: 'admin@example.com', role: 'admin' })`);
  assert.equal(afterAdv.advancesPaid, 150000);
  assert.equal(afterAdv.netBalancePayable, 325000);
});

test('safety: concrete cube compressive strength tests and safety logs', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'admin@example.com' });
  run('setupDatabase_()');

  const c = run(`
    ConstructionModule.contracts.create({
      projectName: 'Coastal Highway Viaduct',
      clientName: 'MSRDC',
      workPackage: 'Pier Construction',
      workOrderValue: 8000000
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  const log1 = run(`
    ConstructionModule.safety.createLog({
      contractId: '${c.id}',
      cubeTestGrade: 'M25 RMC',
      cubeTest7d: 19.2,
      cubeTest28d: 28.1,
      safetyIncident: 'None',
      ppeCompliance: '100% Compliant'
    }, { email: 'admin@example.com', role: 'admin' })
  `);

  assert.equal(log1.cubeStatus, 'Passed');
  assert.equal(log1.cubeTest28d, 28.1);

  const logs = run(`ConstructionModule.safety.list({ contractId: '${c.id}' }, { email: 'admin@example.com', role: 'admin' })`);
  assert.equal(logs.length, 1);
});

test('whatsapp: pre-drafted click-to-chat templates', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'admin@example.com' });
  run('setupDatabase_()');

  const draftMB = run(`
    ConstructionModule.whatsapp.getDraft({
      type: 'measurement_verified',
      contractId: 'CNT-2026-001',
      itemDescription: 'M25 Concrete Pour',
      quantity: 12.5,
      unit: 'cum',
      amount: 87500,
      subcontractorName: 'Shree Ganesh Infra',
      phone: '+91 55500 00501'
    }, { email: 'admin@example.com', role: 'admin' })
  `);
  assert.ok(draftMB.url.includes('wa.me/915550000501'));
  assert.ok(draftMB.text.includes('Shree Ganesh Infra'));
  assert.ok(draftMB.text.includes('87,500'));

  const draftRA = run(`
    ConstructionModule.whatsapp.getDraft({
      type: 'ra_bill_submitted',
      billNumber: 'RA-01',
      billPeriod: 'Nov 2026',
      projectName: 'Skyline Towers',
      clientName: 'Apex Developers',
      grossAmount: 500000,
      retentionAmount: 25000,
      advanceDeduction: 50000,
      taxAmount: 90000,
      netPayable: 515000,
      phone: '+91 55500 00502'
    }, { email: 'admin@example.com', role: 'admin' })
  `);
  assert.ok(draftRA.text.includes('RA-01'));
  assert.ok(draftRA.text.includes('5,15,000'));
});

test('seedSampleData, dashboard radar, and civilDailyDigest execution', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com', effectiveUser: () => 'owner@example.com' });
  run('setupDatabase_()');

  const seedRes = run('seedSampleData()');
  assert.equal(seedRes.ok, true);
  assert.equal(seedRes.seeded.contracts, 2);
  assert.equal(seedRes.seeded.subcontractors, 3);
  assert.equal(seedRes.seeded.mbEntries, 6);
  assert.equal(seedRes.seeded.raBills, 1);
  assert.equal(seedRes.seeded.safetyLogs, 3);

  const dash = run("ConstructionModule.getDashboard({ email: 'admin@example.com', role: 'admin' })");
  assert.equal(dash.radar.activeContracts, 2);
  assert.equal(dash.radar.totalContracts, 2);
  assert.ok(dash.radar.totalWorkOrderValue > 0);
  assert.ok(dash.radar.totalBilled > 0);
  assert.ok(dash.radar.totalRetentionHeld > 0);

  // The 8 AM digest: scheduled by "Install triggers", reaches the one admin, once a day
  assert.ok(run("Triggers.specs_().some(s => s.handler === 'civilDailyDigest' && s.type === 'daily' && s.atHour === 8)"), 'Install triggers schedules the digest');
  const digest = run('civilDailyDigest()');
  assert.equal(digest.sent, 1);
  const inbox = run("Db.all('Notifications')");
  assert.equal(inbox.length, 1);
  assert.match(inbox[0].body, /Active Site Contracts: 2/);
  assert.equal(run('civilDailyDigest()').reason, 'already_sent_today');
  assert.equal(run("Db.all('Notifications').length"), 1);
});
