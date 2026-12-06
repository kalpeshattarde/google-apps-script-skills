// The rules a landlord's desk lives by, on AKcelerateHQ Rental Property & Tenant Lease Manager (src/Code.gs) with
// in-memory Google fakes, through the same api() entry point the page uses. The clock is fixed at 10:00 AM on
// 19 November 2026 in India, so every amount below is exact. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function desk({ seed = false } = {}) {
  const T = Date.UTC(2026, 10, 19, 4, 30); // 10:00 AM on 19 November 2026 in Asia/Kolkata
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [T])); }
    static now() { return T; }
    // The fake sheet hands back plain Dates; `instanceof Date` in the app must still see them as dates.
    static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  }
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user });
  env.ctx.Date = FixedDate;
  env.run('setupDatabase()');
  env.run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  if (seed) env.run('seedSampleData()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  let n = 0;
  const unit = (o) => ok('properties.create', Object.assign({ propertyName: 'Sunrise Towers', unitNumber: 'A-' + (++n), propertyType: 'Residential Apartment', monthlyRent: 85000, maintenanceCharge: 7500 }, o));
  const lease = (propertyId, o) => ok('leases.create', Object.assign({ propertyId, tenantName: 'Tenant ' + propertyId, tenantPhone: '+91 55500 00191', monthlyRent: 85000, maintenanceDue: 7500, securityDepositHeld: 170000, rentDueDay: 5 }, o));
  const rows = (month) => ok('rentroll.list', { billingMonth: month }).records;
  const all = (table) => JSON.parse(J(env.run(`Db.all(${J(table)})`)));
  return { env, api, ok, unit, lease, rows, all, as: (u) => { user = u; } };
}

test('one tenancy per unit: a second lease on a let unit is refused; the term is 11 months to the day; no escalation or lock-in is invented', () => {
  const d = desk();
  const flat = d.unit();
  const first = d.lease(flat.id, { tenantName: 'Rahul & Priya Mehra', leaseStartDate: '2026-12-01', escalationPercent: 5, lockInMonths: 6 });
  assert.equal(first.leaseEndDate, '2027-10-31', '11 months from 1 December end on 31 October (not 1 November)');
  assert.equal(d.ok('properties.list', {}).properties.find((p) => p.id === flat.id).status, 'Occupied');

  const second = d.api('leases.create', { propertyId: flat.id, tenantName: 'Someone Else', monthlyRent: 90000, securityDepositHeld: 100000, leaseStartDate: '2027-01-01' });
  assert.equal(second.ok, false, 'a second tenant on a let unit is refused');
  assert.equal(second.error.code, 'CONFLICT');
  assert.match(second.error.message, /is let to Rahul & Priya Mehra until 31 Oct 2027 \(LSE-2026-\d{3}\)\. Record their move-out before a new lease\./);
  assert.equal(d.all('Leases').length, 1, 'nothing was written');

  const shop = d.unit({ propertyType: 'Retail Shop' });
  const plain = d.lease(shop.id, { escalationPercent: 0, lockInMonths: 0, securityDepositHeld: '' });
  assert.deepEqual([plain.escalationPercent, plain.lockInMonths, plain.securityDepositHeld], [0, 0, 0], 'blank or 0 stays 0: no 5% escalation, 6-month lock-in or 2-month deposit made up');
  assert.equal(d.ok('deposits.list', {}).deposits.find((x) => x.leaseId === plain.id).totalDepositReceived, 0, 'the deposit ledger holds only what was received');
});

test('the rent roll: every month a tenancy covers is billed once, pro rata, at the escalated rent; a tenant on notice is billed to the move-out, a future lease not at all; a renewal continues at the new rent', () => {
  const d = desk();
  const onNotice = d.lease(d.unit().id, { tenantName: 'On Notice', leaseStartDate: '2026-01-01', monthlyRent: 30000, maintenanceDue: 3000 });
  assert.equal(onNotice.leaseEndDate, '2026-11-30');
  d.ok('leases.updateStage', { leaseId: onNotice.id, stage: 'Notice Period', noticeDate: '2026-10-21', moveOutDate: '2026-11-20' });
  const office = d.lease(d.unit({ propertyType: 'Commercial Office' }).id, { tenantName: 'CloudWave', leaseStartDate: '2025-11-15', leaseEndDate: '2028-11-14', monthlyRent: 140000, maintenanceDue: 16000, escalationPercent: 8, rentDueDay: 7 });
  const future = d.lease(d.unit().id, { tenantName: 'Starts In December', leaseStartDate: '2026-12-10' });
  const renewing = d.lease(d.unit().id, { tenantName: 'Renewing', leaseStartDate: '2025-12-01', escalationPercent: 5 });
  const renewed = d.ok('leases.renew', { leaseId: renewing.id });
  assert.deepEqual([renewed.lease.leaseStartDate, renewed.lease.leaseEndDate, renewed.lease.monthlyRent, renewed.lease.securityDepositHeld], ['2026-11-01', '2027-09-30', 89250, 170000],
    'the next 11 months from the day after the old end, at 85,000 + 5%, with the same deposit');
  assert.equal(renewed.previous.stage, 'Renewed');
  assert.equal(d.ok('deposits.list', {}).deposits.filter((x) => x.leaseId === renewed.lease.id).length, 1, 'the deposit moved to the new term');

  // A tenant still in after the end date (no renewal yet) is billed month by month; a late renewal does not bill those months again.
  const holding = d.lease(d.unit().id, { tenantName: 'Holding Over', leaseStartDate: '2025-11-01' });
  assert.equal(holding.leaseEndDate, '2026-09-30');

  const gen = d.ok('rentroll.generate', { billingMonth: '2026-11' });
  const nov = Object.fromEntries(d.rows('2026-11').map((r) => [r.leaseId, r]));
  assert.equal(gen.count, 4);
  assert.deepEqual([nov[onNotice.id].rentAmount, nov[onNotice.id].maintenanceAmount, nov[onNotice.id].dueDate, nov[onNotice.id].note], [20000, 2000, '2026-11-05', 'Pro rata: 20 of 30 days'],
    'on notice: billed 1–20 November, the move-out day');
  assert.deepEqual([nov[office.id].rentAmount, nov[office.id].maintenanceAmount, nov[office.id].dueDate], [145973, 16000, '2026-11-07'],
    '14 days at 1,40,000 and 16 days at 1,51,200 (8% from the anniversary on 15 November)');
  assert.match(nov[office.id].note, /Rent ₹1,51,200 from 15 Nov 2026 \(8% escalation\)/);
  assert.equal(nov[future.id], undefined, 'a lease starting in December owes nothing in November');
  assert.equal(nov[renewing.id], undefined, 'the renewed term bills November, not the old lease');
  assert.equal(nov[renewed.lease.id].totalDue, 96750);
  assert.equal(nov[holding.id].totalDue, 92500, 'holding over: billed for November at the last rent');

  const late = d.ok('leases.renew', { leaseId: holding.id });
  assert.equal(late.lease.leaseStartDate, '2026-10-01');
  assert.equal(d.ok('rentroll.generate', { billingMonth: '2026-11' }).count, 0, 'November was billed while holding over: not again for the late renewal, nor twice for anyone');
  assert.equal(d.ok('rentroll.generate', { billingMonth: '2026-10' }).records.filter((r) => r.leaseId === late.lease.id).length, 1, 'October, never billed, is billed on the renewed term');
});

test('payments: never blank, negative, future-dated or more than is still due; part payments keep a receipt each; a paid demand takes no more', () => {
  const d = desk();
  const l = d.lease(d.unit().id, { leaseStartDate: '2026-10-01' });
  d.ok('rentroll.generate', { billingMonth: '2026-11' });
  const demand = d.rows('2026-11')[0];
  assert.deepEqual([demand.totalDue, demand.dueDate], [92500, '2026-11-05']);
  const pay = (o) => d.api('rentroll.recordPayment', Object.assign({ rentId: demand.id, paymentDate: '2026-11-04', mode: 'UPI' }, o));

  let r = pay({ paidAmount: '' });
  assert.equal(r.ok, false, 'a blank amount is refused (it used to record the whole demand as paid)');
  assert.equal(r.error.message, 'Enter the amount received.');
  r = pay({ paidAmount: 100000 });
  assert.equal(r.ok, false, 'more than is due is refused');
  assert.equal(r.error.message, '₹1,00,000 is more than the ₹92,500 still due on ' + demand.id + ' (November 2026). Record ₹92,500 against it.');
  assert.equal(pay({ paidAmount: -500 }).ok, false, 'a negative amount is refused');
  assert.equal(pay({ paidAmount: 500, paymentDate: '2026-11-20' }).ok, false, 'a payment dated after today is refused');

  r = pay({ paidAmount: 50000, paymentRef: 'UPI/TEST/0001' });
  assert.equal(r.ok, true, J(r.error));
  assert.deepEqual([r.data.paidAmount, r.data.balanceDue, r.data.status, r.data.receipt.id], [50000, 42500, 'Overdue', 'RCPT-2026-0001'], 'part paid, and the rest is past its due date');
  r = pay({ paidAmount: 42500, paymentDate: '2026-11-10', paymentRef: 'UPI/TEST/0002' });
  assert.deepEqual([r.data.paidAmount, r.data.balanceDue, r.data.status], [92500, 0, 'Paid Late']);
  r = pay({ paidAmount: 100 });
  assert.equal(r.ok, false);
  assert.equal(r.error.code, 'CONFLICT', 'a demand paid in full takes no more');
  assert.deepEqual(d.all('RentPayments').map((p) => p.amount + ' ' + p.paidOn + ' ' + p.reference), ['50000 2026-11-04 UPI/TEST/0001', '42500 2026-11-10 UPI/TEST/0002'], 'a receipt per payment');
  assert.equal(d.ok('dashboard.get').kpis.mtdRentCollected, 92500, 'received in November');
  assert.ok(l.id);
});

test('overdue is worked out from the due date; dates Google Sheets stored as dates still bill once and still count as overdue', () => {
  const d = desk();
  d.lease(d.unit().id, { leaseStartDate: '2026-09-01', monthlyRent: 38000, maintenanceDue: 3500 });
  d.ok('rentroll.generate', { billingMonth: '2026-10' });
  let [oct] = d.rows('2026-10');
  assert.deepEqual([oct.totalDue, oct.dueDate, oct.status, oct.daysLate], [41500, '2026-10-05', 'Overdue', 45], 'unpaid 45 days after its due date');
  assert.equal(d.ok('rentroll.list', { status: 'Overdue' }).records.length, 1, 'the Overdue filter finds it');

  // Google Sheets reads a typed "2026-10-05" (and "2026-10") as a date: the cells come back as Date objects.
  d.env.run(`(() => {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('RentRoll');
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    sh.getRange(2, head.indexOf('billingMonth') + 1).setValue(new Date(Date.UTC(2026, 8, 30, 18, 30)));
    sh.getRange(2, head.indexOf('dueDate') + 1).setValue(new Date(Date.UTC(2026, 9, 4, 18, 30)));
    Db.cache_ = {};
  })()`);
  assert.equal(d.ok('rentroll.generate', { billingMonth: '2026-10' }).count, 0, 'October is not billed a second time');
  [oct] = d.rows('2026-10');
  assert.deepEqual([oct.billingMonth, oct.dueDate, oct.status], ['2026-10', '2026-10-05', 'Overdue'], 'the page gets the month and the day, not instants');
  const k = d.ok('dashboard.get').kpis;
  assert.deepEqual([k.overdueRentBalance, k.overdueCount], [41500, 1]);
});

test('move-out: the deposit pays the rent still due (oldest month first), then the damages; what it cannot cover stays owed; only after the keys are back, only once', () => {
  const d = desk();
  const flat = d.unit({ monthlyRent: 38000, maintenanceCharge: 3500 });
  const l = d.lease(flat.id, { tenantName: 'Arjun Kapoor', leaseStartDate: '2026-09-01', monthlyRent: 38000, maintenanceDue: 3500, securityDepositHeld: 50000 });
  d.ok('maintenance.create', { propertyId: flat.id, category: 'Carpentry / Lock', description: 'Broken wardrobe hinges', reportedDate: '2026-11-08', repairCost: 6500, borneBy: 'Tenant' });
  d.ok('rentroll.generate', { billingMonth: '2026-10' });
  const dep = d.ok('deposits.list', {}).deposits.find((x) => x.leaseId === l.id);

  let r = d.api('deposits.settle', { depositId: dep.id, deductionDamages: 0 });
  assert.equal(r.ok, false, 'not while the tenant is in');
  assert.equal(r.error.code, 'CONFLICT');

  d.ok('leases.updateStage', { leaseId: l.id, stage: 'Terminated', moveOutDate: '2026-11-10' });
  assert.equal(d.ok('properties.list', {}).properties.find((p) => p.id === flat.id).status, 'Vacant');
  assert.equal(d.ok('rentroll.generate', { billingMonth: '2026-11' }).records[0].totalDue, 13834, '1–10 November: 12,667 rent + 1,167 maintenance');

  const preview = d.ok('deposits.preview', { depositId: dep.id });
  assert.deepEqual([preview.owedTotal, preview.repairsTotal, preview.refund, preview.stillOwed], [55334, 6500, 0, 11834]);
  r = d.ok('deposits.settle', { depositId: dep.id, deductionDamages: 6500 });
  assert.deepEqual([r.deductionUnpaidRent, r.deductionDamages, r.netRefundable, r.tenantStillOwes, r.status], [50000, 6500, 0, 11834, 'Adjusted & Closed']);
  const [oct] = d.rows('2026-10');
  const [nov] = d.rows('2026-11');
  assert.deepEqual([oct.status, oct.balanceDue], ['Paid from Deposit', 0], 'October was paid from the deposit and is no longer chased');
  assert.deepEqual([nov.paidAmount, nov.balanceDue, nov.status], [8500, 5334, 'Overdue'], 'the deposit ran out on November');
  assert.deepEqual(d.all('RentPayments').map((p) => p.mode + ' ' + p.amount + ' ' + p.reference), ['Deposit adjustment 41500 ' + dep.id, 'Deposit adjustment 8500 ' + dep.id]);
  assert.equal(d.ok('dashboard.get').kpis.mtdRentCollected, 0, 'a deposit adjustment is not rent received');
  const msg = d.ok('whatsapp.templates', { leaseId: l.id }).depositSettlement;
  assert.equal(msg.available, true);
  assert.match(msg.text, /deposit ₹50,000; rent dues adjusted ₹50,000; repairs and damages ₹6,500; refund ₹0\. After the deposit, ₹11,834 is still due from you\./);
  assert.equal(d.api('deposits.settle', { depositId: dep.id }).error.code, 'CONFLICT', 'a deposit is settled once');
});

test('sample data and real records never share an id; the generic records.* routes cannot change rent, leases or deposits; samples go only into an empty desk', () => {
  const d = desk({ seed: true });
  const sampleIds = d.all('Properties').map((p) => p.id);
  const flat = d.unit({ propertyName: 'Oberoi Sky Heights', unitNumber: 'Penthouse 3201' });
  assert.equal(sampleIds.indexOf(flat.id), -1, 'a new unit does not take a sample unit\'s id');
  assert.equal(flat.id, 'PROP-005');
  const l = d.lease(flat.id, { tenantName: 'Arman Kapoor', leaseStartDate: '2026-11-01' });
  assert.equal(l.id, 'LSE-2026-004', 'after the three sample leases');
  assert.equal(new Set(d.all('Leases').map((x) => x.id)).size, d.all('Leases').length, 'every lease id is unique');

  d.as('editor@example.com');
  const demand = d.all('RentRoll')[0];
  for (const [action, payload] of [
    ['records.update', { table: 'RentRoll', id: demand.id, patch: { paidAmount: demand.totalDue, balanceDue: 0, status: 'Paid On-Time' } }],
    ['records.update', { table: 'Deposits', id: d.all('Deposits')[0].id, patch: { netRefundable: 1 } }],
    ['records.create', { table: 'Leases', record: { id: 'LSE-X', propertyId: flat.id, propertyName: 'x', tenantName: 'x', leaseStartDate: '2026-11-01', leaseEndDate: '2027-09-30', monthlyRent: 1, stage: 'Active In-Force' } }],
    ['records.list', { table: 'RentPayments' }]
  ]) {
    const r = d.api(action, payload);
    assert.equal(r.ok, false, action + ' on ' + payload.table + ' is refused');
    assert.equal(r.error.code, 'NOT_FOUND');
  }
  d.as('owner@example.com');
  const before = d.all('Properties').length;
  const again = d.ok('admin.seed', {});
  assert.equal(again.ok, false);
  assert.match(again.message, /already has units or leases/);
  assert.equal(d.all('Properties').length, before, 'samples are never mixed into a desk in use');
});

test('the Lease Ends desk: a lease to decide on with its renewal rent, a tenant moving out with the rent still due, the repairs and the expected refund', () => {
  const d = desk({ seed: true });
  const board = d.ok('leaseends.board', {});
  assert.deepEqual(board.cards.map((c) => c.kind + ' ' + c.tenantName), ['moving-out Arjun & Neha Kapoor', 'decide Rahul & Priya Mehra'], 'money waiting first, then by date');
  const [out, decide] = board.cards;
  assert.deepEqual([decide.leaseEndDate, decide.daysLeft, decide.currentRent, decide.renewalRent, decide.renewalStart, decide.renewalEnd], ['2026-11-30', 11, 85000, 89250, '2026-12-01', '2027-10-31']);
  assert.match(decide.next, /^Ends in 11 days \(30 Nov 2026\): renew at ₹89,250 \(5% escalation\), or take the tenant's notice\.$/);
  assert.deepEqual([out.moveOutDate, out.owedTotal, out.repairsTotal, out.depositHeld, out.expectedRefund, out.inLockIn], ['2026-11-29', 81616, 6500, 100000, 11884, false],
    'October 41,500 + November 1–29 (36,733 + 3,383); the wardrobe repair; refund 1,00,000 − 81,616 − 6,500');
  assert.deepEqual([board.totals.decide, board.totals.movingOut, board.totals.settle, board.totals.holdingOver], [1, 1, 0, 0]);

  const renewed = d.ok('leases.renew', { leaseId: decide.leaseId });
  assert.equal(renewed.lease.monthlyRent, 89250);
  assert.equal(d.ok('leaseends.board', {}).cards.filter((c) => c.kind === 'decide').length, 0, 'renewed: nothing left to decide');
});

test('a lease v0.1.0 ended (Terminated, no move-out day on record) is not billed again, shows on Lease Ends to settle, and its deposit settles', () => {
  const d = desk();
  const l = d.lease(d.unit().id, { tenantName: 'Left Before', leaseStartDate: '2026-06-01', securityDepositHeld: 100000 });
  d.ok('rentroll.generate', { billingMonth: '2026-10' });
  d.env.run(`Db.update('Leases', ${J(l.id)}, { stage: 'Terminated' })`); // as v0.1.0's "Vacate" left it: no move-out day
  assert.equal(d.ok('rentroll.generate', { billingMonth: '2026-11' }).count, 0, 'no move-out day: not billed again');
  const card = d.ok('leaseends.board', {}).cards.find((c) => c.leaseId === l.id);
  assert.equal(card.kind, 'settle');
  assert.match(card.next, /^Moved out \(the day was not recorded\): settle the deposit\. Rent still due: ₹92,500\./);
  const s = d.ok('deposits.settle', { depositId: card.depositId, deductionDamages: 0 });
  assert.deepEqual([s.deductionUnpaidRent, s.netRefundable, s.status], [92500, 7500, 'Refunded & Closed']);
});

test('WhatsApp drafts say what is on file: the amount received and the balance left, the overdue months, the lease\'s own escalation and late fee; no made-up phone or lease', () => {
  const d = desk();
  const l = d.lease(d.unit().id, { tenantName: 'Meera Iyer', tenantPhone: '55500 00109', leaseStartDate: '2026-09-01', escalationPercent: 5 });
  d.ok('rentroll.generate', { billingMonth: '2026-10' });
  d.ok('rentroll.generate', { billingMonth: '2026-11' });
  const nov = d.rows('2026-11')[0];
  d.ok('rentroll.recordPayment', { rentId: nov.id, paidAmount: 50000, paymentDate: '2026-11-04', mode: 'UPI', paymentRef: 'UPI/TEST/0009' });
  let t = d.ok('whatsapp.templates', { leaseId: l.id });
  assert.equal(t.paymentConfirm.phone, '915550000109', 'a 10-digit number gets India\'s country code');
  assert.equal(t.paymentConfirm.text, 'Dear Meera Iyer, we have received ₹50,000 on 4 Nov 2026 towards the rent for November 2026 for Sunrise Towers - A-1 (ref UPI/TEST/0009). Balance for November 2026: ₹42,500. Other rent still due: ₹92,500. Thank you.');
  assert.match(t.rentOverdue.text, /overdue: October 2026 ₹92,500 \(due 5 Oct 2026\), November 2026 ₹42,500 \(due 5 Nov 2026\)\. Total due: ₹1,35,000\./);
  assert.doesNotMatch(t.rentOverdue.text, /late fee/, 'no late fee unless the lease has one');
  assert.match(t.leaseRenewal.text, /ends on 31 Jul 2027\. We would be glad to renew it for 11 months from 1 Aug 2027 at ₹89,250 a month \(₹85,000 \+ 5% escalation as per the agreement\)/);
  assert.equal(t.depositSettlement.available, false, 'nothing to say about a deposit not settled');

  const plain = d.lease(d.unit().id, { tenantName: 'No Phone', tenantPhone: '', leaseStartDate: '2026-09-01', escalationPercent: 0, lateFeePerDay: 100 });
  d.ok('rentroll.generate', { billingMonth: '2026-10' });
  t = d.ok('whatsapp.templates', { leaseId: plain.id });
  assert.equal(t.rentOverdue.phone, '', 'no phone on the lease: no number to open, never a made-up one');
  assert.match(t.rentOverdue.text, /As per your agreement, a late fee of ₹100 per day applies after the due date\./);
  assert.match(t.leaseRenewal.text, /at ₹85,000 a month, the same rent/);
  assert.equal(d.api('whatsapp.templates', {}).ok, false, 'no lease, no message: never a sample tenant in Sunshine Heights');
});
