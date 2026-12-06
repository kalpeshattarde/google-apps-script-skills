// Domain unit tests for AKcelerateHQ CA Practice & Compliance Tracker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setup() {
  const user = 'ca.admin@example.com';
  const ctx = loadGs(FILES, { activeUser: () => user, effectiveUser: () => user });
  ctx.run('setupDatabase()');
  return ctx;
}

test('client creation and validation', () => {
  const { run } = setup();

  // Valid client creation
  const res = run(`api('compliance.clients.save', {
    record: {
      name: 'Apex Solutions Pvt Ltd',
      tradeName: 'Apex Solutions',
      entityType: 'Company',
      pan: 'AABCA1234F',
      gstin: '27AABCA1234F1Z8',
      contactName: 'Rohan Sharma',
      contactEmail: 'rohan@apex.example',
      phone: '5552011223',
      gstApplicable: true,
      gstFrequency: 'Monthly',
      tdsApplicable: true,
      auditApplicable: true,
      annualFee: 75000,
      notes: 'Premier corporate client'
    }
  })`);
  assert.equal(res.ok, true, 'client saved');
  assert.equal(res.data.name, 'Apex Solutions Pvt Ltd');
  assert.equal(res.data.pan, 'AABCA1234F');
  assert.equal(res.data.gstin, '27AABCA1234F1Z8');
  assert.equal(res.data.phone, '915552011223');
  assert.equal(res.data.owner, 'ca.admin@example.com');
  assert.equal(res.data.annualFee, 75000);

  // Missing name fails
  const missingName = run(`api('compliance.clients.save', { record: { pan: 'AABCA1234F' } })`);
  assert.equal(missingName.ok, false);
  assert.equal(missingName.error.code, 'VALIDATION');

  // Bad PAN fails
  const badPan = run(`api('compliance.clients.save', { record: { name: 'Invalid PAN', pan: 'INVALID12' } })`);
  assert.equal(badPan.ok, false);
  assert.equal(badPan.error.code, 'VALIDATION');

  // Bad GSTIN fails
  const badGstin = run(`api('compliance.clients.save', { record: { name: 'Invalid GSTIN', gstin: '27AABCA12' } })`);
  assert.equal(badGstin.ok, false);
  assert.equal(badGstin.error.code, 'VALIDATION');

  // Update existing client
  const updateRes = run(`api('compliance.clients.save', {
    id: '${res.data.id}',
    record: {
      name: 'Apex Solutions Ltd',
      annualFee: 90000,
      status: 'Active'
    }
  })`);
  assert.equal(updateRes.ok, true);
  assert.equal(updateRes.data.name, 'Apex Solutions Ltd');
  assert.equal(updateRes.data.annualFee, 90000);

  // List clients with search
  const list = run(`api('compliance.clients.list', { search: 'apex' })`);
  assert.equal(list.ok, true);
  assert.equal(list.data.total, 1);
  assert.equal(list.data.rows[0].name, 'Apex Solutions Ltd');

  // Get client details
  const getRes = run(`api('compliance.clients.get', { id: '${res.data.id}' })`);
  assert.equal(getRes.ok, true);
  assert.equal(getRes.data.client.id, res.data.id);
  assert.ok(Array.isArray(getRes.data.filings));
});

test('filing generation idempotency and checklist creation', () => {
  const { run } = setup();

  // Create two active clients: one GST+TDS, one TDS only
  const c1 = run(`api('compliance.clients.save', {
    record: {
      name: 'GST & TDS Trader',
      pan: 'AAACG1234F',
      gstin: '27AAACG1234F1Z1',
      gstApplicable: true,
      gstFrequency: 'Monthly',
      tdsApplicable: true
    }
  })`).data;

  const c2 = run(`api('compliance.clients.save', {
    record: {
      name: 'TDS Only Firm',
      pan: 'AAACT1234F',
      gstApplicable: false,
      tdsApplicable: true
    }
  })`).data;

  // Generate filings for October (2026-10)
  const gen1 = run(`api('compliance.filings.generate', { period: '2026-10' })`);
  assert.equal(gen1.ok, true);
  // c1 gets GSTR-1, GSTR-3B (period 10 is not quarter-end 03,06,09,12 unless quarterly)
  assert.equal(gen1.data.created, 2, 'GSTR-1 and GSTR-3B generated for GST client');

  // Re-running generation for 2026-10 creates 0 new rows (idempotent)
  const gen2 = run(`api('compliance.filings.generate', { period: '2026-10' })`);
  assert.equal(gen2.ok, true);
  assert.equal(gen2.data.created, 0, 'idempotent re-run creates 0 duplicates');

  // Generate for quarter-end month (2026-09)
  const genQ = run(`api('compliance.filings.generate', { period: '2026-09' })`);
  assert.equal(genQ.ok, true);
  // c1 gets GSTR-1, GSTR-3B, TDS-26Q. c2 gets TDS-26Q -> 4 total
  assert.equal(genQ.data.created, 4, 'Includes TDS-26Q for quarter-end month');

  // Check filings list
  const list = run(`api('compliance.filings.list', { period: '2026-09' })`);
  assert.equal(list.ok, true);
  assert.equal(list.data.total, 4);

  // Verify checklists were generated
  const gstr3b = list.data.rows.find(r => r.returnType === 'GSTR-3B');
  assert.ok(gstr3b, 'GSTR-3B exists');
  const chk = run(`api('compliance.checklist.get', { filingId: '${gstr3b.id}' })`);
  assert.equal(chk.ok, true);
  assert.ok(chk.data.items.length >= 3, 'GSTR-3B default checklist items populated');
  assert.equal(chk.data.items[0].status, 'Pending');
});

test('checklist toggling, custom items, and automatic status transition', () => {
  const { run } = setup();

  const c = run(`api('compliance.clients.save', {
    record: { name: 'Auto Advance Client', gstApplicable: true }
  })`).data;

  run(`api('compliance.filings.generate', { period: '2026-11' })`);
  const filing = run(`api('compliance.filings.list', { clientId: '${c.id}', returnType: 'GSTR-1' })`).data.rows[0];
  assert.equal(filing.status, 'Pending docs');

  const chk = run(`api('compliance.checklist.get', { filingId: '${filing.id}' })`).data;
  assert.ok(chk.items.length > 0);

  // Toggle each checklist item to Received
  for (const item of chk.items) {
    const tog = run(`api('compliance.checklist.toggle', { id: '${item.id}' })`);
    assert.equal(tog.ok, true);
    assert.equal(tog.data.status, 'Received');
  }

  // After all items are received, filing automatically transitions to Docs received
  const refreshed = run(`api('compliance.filings.list', { clientId: '${c.id}', returnType: 'GSTR-1' })`).data.rows[0];
  assert.equal(refreshed.status, 'Docs received', 'auto-advanced to Docs received');

  // Add custom checklist item
  const custom = run(`api('compliance.checklist.add', { filingId: '${filing.id}', title: 'Special export invoice copy' })`);
  assert.equal(custom.ok, true);
  assert.equal(custom.data.title, 'Special export invoice copy');
  assert.equal(custom.data.status, 'Pending');
});

test('filing progression, ARN recording, locking, and billing', () => {
  const { run } = setup();

  const c = run(`api('compliance.clients.save', {
    record: { name: 'Workflow Client', gstApplicable: true }
  })`).data;

  run(`api('compliance.filings.generate', { period: '2026-11' })`);
  const filing = run(`api('compliance.filings.list', { clientId: '${c.id}', returnType: 'GSTR-1' })`).data.rows[0];

  // Move status sequentially
  assert.equal(run(`api('compliance.filings.move', { id: '${filing.id}', to: 'In computation' })`).ok, true);
  assert.equal(run(`api('compliance.filings.move', { id: '${filing.id}', to: 'Challan pending' })`).ok, true);

  // Update tax payable and challan reference
  const taxUpdate = run(`api('compliance.filings.save', {
    id: '${filing.id}',
    record: { taxPayable: 25400, challanRef: 'CIN99881122', feeAmount: 3500, feeStatus: 'Billed' }
  })`);
  assert.equal(taxUpdate.ok, true);
  assert.equal(taxUpdate.data.taxPayable, 25400);
  assert.equal(taxUpdate.data.challanRef, 'CIN99881122');
  assert.equal(taxUpdate.data.feeAmount, 3500);
  assert.equal(taxUpdate.data.feeStatus, 'Billed');

  assert.equal(run(`api('compliance.filings.move', { id: '${filing.id}', to: 'Ready to file' })`).ok, true);

  // Marking Filed without ARN fails validation
  const filedNoArn = run(`api('compliance.filings.move', { id: '${filing.id}', to: 'Filed' })`);
  assert.equal(filedNoArn.ok, false);
  assert.equal(filedNoArn.error.code, 'VALIDATION');

  // Marking Filed with ARN succeeds
  const filedWithArn = run(`api('compliance.filings.move', { id: '${filing.id}', to: 'Filed', ackNumber: 'ARN271126009988' })`);
  assert.equal(filedWithArn.ok, true);
  assert.equal(filedWithArn.data.status, 'Filed');
  assert.equal(filedWithArn.data.ackNumber, 'ARN271126009988');
  assert.ok(filedWithArn.data.filedAt, 'has filedAt date');

  // Fee collection
  const feePaid = run(`api('compliance.filings.save', {
    id: '${filing.id}',
    record: { feeStatus: 'Paid', feeReceiptRef: 'UPI-REC-5544' }
  })`);
  assert.equal(feePaid.ok, true);
  assert.equal(feePaid.data.feeStatus, 'Paid');
  assert.equal(feePaid.data.feeReceiptRef, 'UPI-REC-5544');
});

test('dashboard metrics and due date radar calculations', () => {
  const { run } = setup();

  // Seed sample data
  const seedRes = run("api('demo.seed', {})");
  assert.equal(seedRes.ok, true);
  assert.equal(seedRes.data.clients, 5);
  assert.equal(seedRes.data.filings, 5);

  const dash = run("api('compliance.dashboard', {})");
  assert.equal(dash.ok, true);
  assert.equal(dash.data.activeClients, 5);
  assert.equal(dash.data.filedCount, 1);
  assert.ok(dash.data.openFilings >= 4);
  assert.ok(dash.data.annualFees > 0);
  assert.ok(Array.isArray(dash.data.overdueList));
});

test('daily compliance digest notifications', () => {
  const { run } = setup();

  // Run digest on freshly setup database
  const digestResult = run('complianceDailyDigest_()');
  assert.ok(digestResult, 'digest executed');

  // Seed data and run again
  run("api('demo.seed', {})");
  const seededDigest = run('complianceDailyDigest_()');
  assert.ok(seededDigest !== undefined, 'digest executed with seeded data');
});

test('whatsapp reminders for docs chase, challan alerts, and ARN acknowledgement', () => {
  const { run } = setup();
  run("api('demo.seed', {})");

  const filings = run("api('compliance.filings.list', {})").data.rows;
  const fDocs = filings.find(f => f.status === 'Pending docs');
  const fChallan = filings.find(f => f.status === 'In computation');
  const fArn = filings.find(f => f.status === 'Filed');

  assert.ok(fDocs, 'found pending docs filing');
  assert.ok(fChallan, 'found in-computation filing');
  assert.ok(fArn, 'found filed filing');

  // 1. Auto-detected docs reminder
  const waDocs = run(`api('compliance.whatsapp', { filingId: '${fDocs.id}' })`);
  assert.equal(waDocs.ok, true);
  assert.equal(waDocs.data.type, 'docs');
  assert.ok(waDocs.data.text.includes('gentle reminder'));
  assert.ok(waDocs.data.text.includes(waDocs.data.clientName));
  assert.ok(waDocs.data.url.startsWith('https://wa.me/'));

  // 2. Explicit challan tax alert
  const waChallan = run(`api('compliance.whatsapp', { filingId: '${fChallan.id}', type: 'challan' })`);
  assert.equal(waChallan.ok, true);
  assert.equal(waChallan.data.type, 'challan');
  assert.ok(waChallan.data.text.includes('45,000'));
  assert.ok(waChallan.data.text.includes('CIN2611089923'));
  assert.ok(waChallan.data.url.startsWith('https://wa.me/'));

  // 3. Auto-detected filed ARN confirmation
  const waArn = run(`api('compliance.whatsapp', { filingId: '${fArn.id}' })`);
  assert.equal(waArn.ok, true);
  assert.equal(waArn.data.type, 'arn');
  assert.ok(waArn.data.text.includes('successfully filed'));
  assert.ok(waArn.data.text.includes('AA2711260012345'));
  assert.ok(waArn.data.url.startsWith('https://wa.me/'));
});
