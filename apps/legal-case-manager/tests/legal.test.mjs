import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'lawyer@example.com', role = 'admin') {
  const env = loadGs(FILES, {
    activeUser: () => user,
    effectiveUser: () => 'lawyer@example.com'
  });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData populates matters, hearings, limitations, disbursements and fee notes', () => {
  const { run } = setupApp();
  const res = run('LegalModule.seedSampleData({ email: "lawyer@example.com", role: "admin" })');
  assert.equal(res.matters, 3);
  assert.equal(res.hearings, 2);
  assert.equal(res.limitations, 2);
  assert.equal(res.disbursements, 2);
  assert.equal(res.feeNotes, 1);

  const dash = run('api("dashboard.get")');
  assert.ok(dash.ok);
  assert.equal(dash.data.kpis.totalMatters, 3);
  assert.equal(dash.data.kpis.activeMattersCount, 3);
  assert.ok(dash.data.kpis.todayHearingsCount >= 1);
  assert.ok(dash.data.kpis.unbilledDisbursements > 0);
  assert.ok(dash.data.kpis.pendingFeeNotesBalance > 0);
});

test('matter lifecycle: create, list, get and update', () => {
  const { run } = setupApp();

  const created = run(`api('matters.create', {
    clientName: 'Tata Power Ltd',
    clientPhone: '+919822334455',
    clientEmail: 'legal@tatapower.com',
    caseTitle: 'Tata Power vs State Electricity Board',
    courtForum: 'Appellate Tribunal for Electricity (APTEL)',
    caseNumber: 'Appeal No. 102/2026',
    caseType: 'Corporate',
    benchJudge: 'Court 1 (APTEL)',
    opposingParty: 'SEB',
    stage: 'Admission',
    totalAgreedFee: 400000
  })`);
  assert.ok(created.ok);
  assert.ok(created.data.id.startsWith('MAT-'));
  assert.equal(created.data.clientName, 'Tata Power Ltd');

  const list = run(`api('matters.list', { q: 'APTEL' })`);
  assert.ok(list.ok);
  assert.equal(list.data.length, 1);

  const updated = run(`api('matters.update', {
    id: '${created.data.id}',
    stage: 'Notice Issued'
  })`);
  assert.ok(updated.ok);
  assert.equal(updated.data.stage, 'Notice Issued');

  const detailed = run(`api('matters.get', { id: '${created.data.id}' })`);
  assert.ok(detailed.ok);
  assert.equal(detailed.data.matter.clientName, 'Tata Power Ltd');
});

test('hearing workflow: schedule, list and record outcome with next date', () => {
  const { run } = setupApp();
  run('LegalModule.seedSampleData({ email: "lawyer@example.com", role: "admin" })');

  const scheduled = run(`api('hearings.create', {
    matterId: 'MAT-2026-001',
    hearingDate: '2026-11-20',
    hearingTime: '11:30 AM',
    causeListSerial: 'Item 12',
    courtroom: 'Court 3',
    purpose: 'Oral Arguments on Injunction',
    attendanceCounsel: 'Senior Adv. Sharma'
  })`);
  assert.ok(scheduled.ok);
  assert.ok(scheduled.data.id.startsWith('HRG-'));
  assert.equal(scheduled.data.status, 'Scheduled');

  // Record outcome with a date strictly after today / the seeded hearing date
  const futureDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const outcome = run(`api('hearings.recordOutcome', {
    id: '${scheduled.data.id}',
    outcomeNotes: 'Arguments concluded in part. Interim stay extended.',
    nextHearingDate: '${futureDate}',
    status: 'Attended'
  })`);
  assert.ok(outcome.ok);
  assert.equal(outcome.data.status, 'Attended');
  assert.ok(outcome.data.nextHearingDate);

  // Matter nextHearingDate should be synchronized
  const m = run(`api('matters.get', { id: 'MAT-2026-001' })`);
  assert.ok(m.data.matter.nextHearingDate);
});

test('limitation radar: tracks days remaining and alert level progression', () => {
  const { run } = setupApp();
  run('LegalModule.seedSampleData({ email: "lawyer@example.com", role: "admin" })');

  const lim = run(`api('limitations.create', {
    matterId: 'MAT-2026-002',
    filingType: 'Statutory Appeal under Sec 421',
    limitationExpiryDate: '2026-11-25',
    statutoryDays: 45,
    filingStatus: 'Drafting'
  })`);
  assert.ok(lim.ok);
  assert.ok(lim.data.id.startsWith('LIM-'));

  const list = run(`api('limitations.list')`);
  assert.ok(list.ok);
  assert.ok(list.data.length >= 3);
  const found = list.data.find(l => l.id === lim.data.id);
  assert.ok(found);
  assert.ok(typeof found.daysRemaining === 'number');

  // Advance filing status to Filed in Registry
  const updated = run(`api('limitations.update', {
    id: '${lim.data.id}',
    filingStatus: 'Filed in Registry',
    diaryNumber: 'NCLAT/ND/2026/894'
  })`);
  assert.ok(updated.ok);
  assert.equal(updated.data.filingStatus, 'Filed in Registry');
  assert.equal(updated.data.diaryNumber, 'NCLAT/ND/2026/894');
});

test('disbursements and fee notes: automatic unbilled aggregation and 18% GST', () => {
  const { run } = setupApp();
  run('LegalModule.seedSampleData({ email: "lawyer@example.com", role: "admin" })');

  // Log new disbursement
  const disb = run(`api('disbursements.create', {
    matterId: 'MAT-2026-001',
    category: 'Stenography & Translation',
    amount: 15000,
    receiptRef: 'STENO-04',
    notes: 'Urgent transcript of tribunal recording'
  })`);
  assert.ok(disb.ok);
  assert.equal(disb.data.billedStatus, 'Unbilled');

  // Create Fee Note for MAT-2026-001 with auto-included unbilled disbursements
  const fn = run(`api('feeNotes.create', {
    matterId: 'MAT-2026-001',
    description: 'Final arguments before DIAC Tribunal',
    professionalFee: 100000,
    includeUnbilledDisbursements: true,
    applyGst: true,
    advanceDeducted: 30000
  })`);
  assert.ok(fn.ok);
  assert.ok(fn.data.id.startsWith('FEE-'));
  // Disbursements for MAT-2026-001 were 75000 + 25000 (from seed) + 15000 (new) = 115000
  assert.equal(fn.data.disbursementsAmount, 115000);
  assert.equal(fn.data.subtotal, 215000);
  assert.equal(fn.data.gstAmount, Math.round(215000 * 0.18)); // 38700
  assert.equal(fn.data.totalAmount, 215000 + 38700); // 253700
  assert.equal(fn.data.balanceDue, 253700 - 30000); // 223700
  assert.equal(fn.data.paymentStatus, 'Sent');

  // Record payment
  const paid = run(`api('feeNotes.recordPayment', {
    id: '${fn.data.id}',
    amount: 223700,
    paymentMode: 'NEFT/RTGS'
  })`);
  assert.ok(paid.ok);
  assert.equal(paid.data.paymentStatus, 'Paid');
  assert.equal(paid.data.balanceDue, 0);
});

test('WhatsApp message generator formats hearing updates, fee notes and limitation alerts', () => {
  const { run } = setupApp();
  run('LegalModule.seedSampleData({ email: "lawyer@example.com", role: "admin" })');

  const waHearing = run(`api('whatsapp.template', { refId: 'HRG-001', type: 'hearing' })`);
  assert.ok(waHearing.ok);
  assert.ok(waHearing.data.text.includes('Apex Infrastructure Ltd'));
  assert.ok(waHearing.data.text.includes('ARB/DIAC/452/2025'));

  const waFee = run(`api('whatsapp.template', { refId: 'FEE-2026-001', type: 'fee_note' })`);
  assert.ok(waFee.ok);
  assert.ok(waFee.data.text.includes('Fee Note #FEE-2026-001'));
  assert.ok(waFee.data.text.includes('Balance Due: ₹48,160'));

  const waLim = run(`api('whatsapp.template', { refId: 'LIM-001', type: 'limitation' })`);
  assert.ok(waLim.ok);
  assert.ok(waLim.data.text.includes('URGENT STATUTORY DEADLINE ALERT'));
  assert.ok(waLim.data.text.includes('SLP(C) No. 8921/2026'));
});

test('daily 8 AM digest runs under lock and sends email summary', () => {
  const { run, state } = setupApp();
  run('LegalModule.seedSampleData({ email: "lawyer@example.com", role: "admin" })');

  const digestRes = run('LegalModule.legalDailyDigest_({ email: "lawyer@example.com", role: "admin" })');
  assert.ok(digestRes.success);
  assert.ok(digestRes.hearingsCount >= 1);
  assert.ok(state.mail.length >= 1);
  assert.ok(state.mail[0].subject.includes('Court Diary & Limitation Briefing'));
});
