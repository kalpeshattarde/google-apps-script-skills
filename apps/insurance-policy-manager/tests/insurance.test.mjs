import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function initApp(adminUser = 'principal@insurancebroker.in') {
  const env = loadGs(FILES, {
    activeUser: () => adminUser,
    effectiveUser: () => adminUser
  });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData populates sample clients, policies, and claims', () => {
  const { run } = initApp();
  const seedRes = run("api('admin.seed', {})");
  assert.equal(seedRes.ok, true, 'Seed execution succeeded');

  const clients = run("api('clients.list', {})").data.clients;
  assert.ok(clients.length >= 3, 'At least 3 clients seeded');

  const policies = run("api('policies.list', {})").data.policies;
  assert.ok(policies.length >= 4, 'At least 4 policies seeded');

  const claims = run("api('claims.list', {})").data.claims;
  assert.ok(claims.length >= 2, 'At least 2 claims seeded');

  const dash = run("api('dashboard.get', {})").data;
  assert.ok(dash.kpis.activePoliciesCount >= 3, 'Active policies counted');
  assert.ok(dash.kpis.totalGrossWrittenPremium > 0, 'Total GWP summed');
  assert.ok(dash.kpis.totalClientsCount >= 3, 'Total clients counted');
  assert.ok(dash.kpis.pendingClaimsCount >= 1, 'Pending claims tracked');
});

test('policy creation calculates 18% GST, gross premium, and broker commission', () => {
  const { run } = initApp();
  const netPremium = 50000;
  const commissionPercent = 15;
  const expectedGst = Math.round(netPremium * 0.18); // 9000
  const expectedGross = netPremium + expectedGst; // 59000
  const expectedCommission = Math.round(netPremium * (commissionPercent / 100)); // 7500

  const res = run("api('policies.create', " + JSON.stringify({
    insuredName: 'Shri Ram Enterprises',
    clientType: 'Corporate',
    phone: '+91 55500 00101',
    email: 'finance@example.com',
    carrier: 'Tata AIG General Insurance',
    policyClass: 'Commercial Fire & Burglary',
    sumInsured: 10000000,
    netPremium: netPremium,
    commissionPercent: commissionPercent,
    policyStartDate: '2026-04-01',
    policyExpiryDate: '2027-03-31',
    stage: 'Active In-Force'
  }) + ")");

  assert.equal(res.ok, true, 'Policy created');
  const policy = res.data;
  assert.ok(policy.id.startsWith('POL-'), 'Policy ID starts with POL-');
  assert.equal(policy.netPremium, netPremium);
  assert.equal(policy.gstAmount, expectedGst);
  assert.equal(policy.grossPremium, expectedGross);
  assert.equal(policy.commissionPercent, commissionPercent);
  assert.equal(policy.commissionAmount, expectedCommission);
  assert.ok(policy.clientId.startsWith('CLI-'), 'Client linked');

  // Verify client was created/updated
  const clientList = run("api('clients.list', {})").data.clients;
  const client = clientList.find(c => c.clientName === 'Shri Ram Enterprises');
  assert.ok(client, 'Client record exists');
  assert.equal(client.totalPolicies, 1);
  assert.equal(client.totalAnnualPremium, expectedGross);
});

test('policy filtering by stage, carrier, and search query', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");

  const byCarrier = run("api('policies.list', { carrier: 'Care Health Insurance' })").data.policies;
  assert.ok(byCarrier.length >= 1, 'Filtered by carrier');
  assert.ok(byCarrier.every(p => p.carrier === 'Care Health Insurance'));

  const byStage = run("api('policies.list', { stage: 'Expiring Soon' })").data.policies;
  assert.ok(byStage.length >= 1, 'Filtered by stage');
  assert.ok(byStage.every(p => p.stage === 'Expiring Soon'));

  const bySearch = run("api('policies.list', { search: 'Mercedes' })").data.policies;
  assert.ok(bySearch.length >= 0);

  const bySearchClient = run("api('policies.list', { search: 'Anand' })").data.policies;
  assert.ok(bySearchClient.length >= 1, 'Search finds client name');
});

test('policy stage updates and validation', () => {
  const { run } = initApp();
  const createRes = run("api('policies.create', " + JSON.stringify({
    insuredName: 'Deepak Verma',
    carrier: 'HDFC ERGO General Insurance',
    policyClass: 'Health',
    sumInsured: 1000000,
    netPremium: 25000,
    commissionPercent: 12,
    policyStartDate: '2026-01-01',
    policyExpiryDate: '2026-12-31'
  }) + ")");
  assert.equal(createRes.ok, true);
  const polId = createRes.data.id;

  const updateRes = run("api('policies.updateStage', " + JSON.stringify({
    policyId: polId,
    stage: 'Expiring Soon',
    notes: 'Renewal notice sent via WhatsApp'
  }) + ")");
  assert.equal(updateRes.ok, true);
  assert.equal(updateRes.data.stage, 'Expiring Soon');

  // Invalid stage fails
  const invalidRes = run("api('policies.updateStage', " + JSON.stringify({
    policyId: polId,
    stage: 'NonExistentStage'
  }) + ")");
  assert.equal(invalidRes.ok, false);
  assert.equal(invalidRes.error.code, 'VALIDATION_FAILED');
});

test('renewal tracking and payment recording advances expiry date by 1 year', () => {
  const { run } = initApp();
  // Dates from today (a fixed expiry date would drift past the grace period and turn into a break-in renewal).
  const today = run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')");
  const shift = (d, days, years) => { const p = d.split('-').map(Number); return new Date(Date.UTC(p[0] + (years || 0), p[1] - 1, p[2] + days)).toISOString().slice(0, 10); };
  const expiry = shift(today, 3);
  const createRes = run("api('policies.create', " + JSON.stringify({
    insuredName: 'Kavita Nair',
    carrier: 'Star Health & Allied Insurance',
    policyClass: 'Health',
    sumInsured: 500000,
    netPremium: 15000,
    commissionPercent: 15,
    policyStartDate: shift(today, -362),
    policyExpiryDate: expiry
  }) + ")");
  assert.equal(createRes.ok, true);
  const pol = createRes.data;

  // Check renewal list
  const renewals = run("api('renewals.list', {})").data.renewals;
  const r = renewals.find(item => item.policyId === pol.id);
  assert.ok(r, 'Renewal item found');
  assert.equal(r.insuredName, 'Kavita Nair');

  // Record renewal payment
  const payRes = run("api('renewals.pay', " + JSON.stringify({
    policyId: pol.id,
    paymentRef: 'UPI/HDFC/20261114/9988'
  }) + ")");
  assert.equal(payRes.ok, true);
  assert.equal(payRes.data.stage, 'Active In-Force', 'the new term is in force (a "Renewed" stage kept it off next year\'s renewal lists)');
  assert.equal(payRes.data.policyExpiryDate, shift(expiry, 0, 1), 'Expiry extended by 1 year');
});

test('claims intimation, status progression, and policy detail integration', () => {
  const { run } = initApp();
  const createRes = run("api('policies.create', " + JSON.stringify({
    insuredName: 'Mehra Logistics',
    carrier: 'ICICI Lombard General Insurance',
    policyClass: 'Motor Comprehensive',
    sumInsured: 2000000,
    netPremium: 40000,
    commissionPercent: 10,
    policyStartDate: '2026-02-01',
    policyExpiryDate: '2027-01-31'
  }) + ")");
  const polId = createRes.data.id;

  // Intimate claim
  const claimRes = run("api('claims.create', " + JSON.stringify({
    policyId: polId,
    claimType: 'Motor Accidental Damage',
    dateOfLoss: '2026-06-15',
    claimedAmount: 75000,
    deductibleAmount: 2000,
    tpaName: 'ICICI In-house Surveyor',
    notes: 'Rear bumper and tailgate collision on expressway'
  }) + ")");
  assert.equal(claimRes.ok, true);
  const claim = claimRes.data;
  assert.ok(claim.id.startsWith('CLM-'));
  assert.equal(claim.status, 'Intimated');
  assert.equal(claim.claimedAmount, 75000);

  // Update claim status to Approved / Cashless
  const statusRes1 = run("api('claims.updateStatus', " + JSON.stringify({
    id: claim.id,
    status: 'Approved / Cashless',
    approvedAmount: 68000,
    notes: 'Surveyor inspected, cashless garage approved'
  }) + ")");
  assert.equal(statusRes1.ok, true);
  assert.equal(statusRes1.data.status, 'Approved / Cashless');
  assert.equal(statusRes1.data.approvedAmount, 68000);

  // Settle claim
  const statusRes2 = run("api('claims.updateStatus', " + JSON.stringify({
    id: claim.id,
    status: 'Settled',
    notes: 'Claim payment disbursed to authorized dealer'
  }) + ")");
  assert.equal(statusRes2.ok, true);
  assert.equal(statusRes2.data.status, 'Settled');

  // Verify getPolicy returns the policy and its claims
  const polDetails = run("api('policies.get', { id: '" + polId + "' })").data;
  assert.equal(polDetails.policy.id, polId);
  assert.equal(polDetails.claims.length, 1);
  assert.equal(polDetails.claims[0].id, claim.id);
});

test('client creation, listing, and multi-policy accumulation', () => {
  const { run } = initApp();

  const cRes = run("api('clients.create', " + JSON.stringify({
    clientName: 'Sanjay Deshmukh',
    clientType: 'Individual',
    phone: '+919988776655',
    email: 'sanjay.d@yahoo.com',
    panGstin: 'ABCPD1234E'
  }) + ")");
  assert.equal(cRes.ok, true);
  const client = cRes.data;
  assert.ok(client.id.startsWith('CLI-'));
  assert.equal(client.clientName, 'Sanjay Deshmukh');

  // Add 1st policy for Sanjay
  run("api('policies.create', " + JSON.stringify({
    insuredName: 'Sanjay Deshmukh',
    carrier: 'Care Health Insurance',
    policyClass: 'Health',
    sumInsured: 1000000,
    netPremium: 30000,
    commissionPercent: 10,
    policyStartDate: '2026-03-01',
    policyExpiryDate: '2027-02-28'
  }) + ")");

  // Add 2nd policy for Sanjay
  run("api('policies.create', " + JSON.stringify({
    insuredName: 'Sanjay Deshmukh',
    carrier: 'HDFC ERGO General Insurance',
    policyClass: 'Motor Comprehensive',
    sumInsured: 800000,
    netPremium: 15000,
    commissionPercent: 10,
    policyStartDate: '2026-05-01',
    policyExpiryDate: '2027-04-30'
  }) + ")");

  const clients = run("api('clients.list', {})").data.clients;
  const sanjay = clients.find(c => c.clientName === 'Sanjay Deshmukh');
  assert.equal(sanjay.totalPolicies, 2, '2 policies accumulated');
  const expectedGwp1 = 30000; // individual health insurance: no GST since 22 September 2025

  const expectedGwp2 = 15000 + Math.round(15000 * 0.18);
  assert.equal(sanjay.totalAnnualPremium, expectedGwp1 + expectedGwp2, 'Annual premium accumulated');
});

test('commissions ledger: the commission on the premium, with no split nobody set', () => {
  const { run } = initApp();
  const netPremium = 100000;
  const commPercent = 15;
  const commAmount = Math.round(netPremium * (commPercent / 100)); // 15000

  run("api('policies.create', " + JSON.stringify({
    insuredName: 'Vikas Sharma',
    carrier: 'New India Assurance',
    policyClass: 'Commercial Fire & Burglary',
    sumInsured: 25000000,
    netPremium: netPremium,
    commissionPercent: commPercent,
    policyStartDate: '2026-01-01',
    policyExpiryDate: '2027-01-01'
  }) + ")");

  const commRes = run("api('commissions.list', {})");
  assert.equal(commRes.ok, true);
  const commissions = commRes.data.commissions;
  assert.ok(commissions.length >= 1);
  const comm = commissions.find(c => c.insuredName === 'Vikas Sharma');
  assert.ok(comm, 'Commission record found');
  assert.equal(comm.commissionAmount, commAmount);
  assert.equal('subAgentShare' in comm || 'netAgencyIncome' in comm, false, 'no 40% / 60% split made up (v0.3.0)');
});

test('whatsapp templates generate proper notice text and phone numbers', () => {
  const { run } = initApp();
  run("api('admin.seed', {})");
  const pol = run("api('policies.list', {})").data.policies[0];

  const tmplRes = run("api('whatsapp.templates', { policyId: '" + pol.id + "' })");
  assert.equal(tmplRes.ok, true);
  const t = tmplRes.data;
  assert.ok(t.renewal30d.text.includes(pol.carrier), 'Carrier name in 30d notice');
  assert.ok(t.renewal30d.text.includes(pol.id), 'Policy ID in 30d notice');
  assert.equal(t.renewal7d.text, t.renewal30d.text, 'one renewal reminder, by the real date (it said "7 days" whatever the date)');
  assert.ok(t.claimIntimation.text.includes('We have noted your'), 'the sample policy has a claim');
  assert.equal(t.paymentConfirm.text, '', 'no renewal recorded on the sample: no "received your renewal premium" (v0.3.0)');
});

test('insuranceDailyDigest: scheduled at 8 AM, reaches the team once a day', () => {
  const { run, state } = initApp();
  run("api('admin.seed', {})");

  assert.ok(run("Triggers.specs_().some(s => s.handler === 'insuranceDailyDigest' && s.type === 'daily' && s.atHour === 8)"), 'Install triggers schedules the digest');

  const digestResult = run('insuranceDailyDigest()');
  assert.equal(digestResult.ok, true);
  assert.ok(digestResult.activeCount >= 3, 'Active policies tracked');
  assert.equal(digestResult.sent, 1, 'delivered to the one admin');

  // Inbox notification + e-mail (the followup preference is on by default)
  const inbox = run("Db.all('Notifications')");
  assert.equal(inbox.length, 1);
  assert.match(inbox[0].title, /8 AM Executive Renewal Briefing/);
  assert.equal(state.mail.length, 1, 'Email was dispatched');
  const email = state.mail[0];
  assert.ok(email.subject.includes('8 AM Executive Renewal Briefing'), 'Subject contains title');
  assert.ok(email.body.includes('Active In-Force Policies:'), 'Body contains active count');
  assert.ok(email.body.includes('Gross Written Premium'), 'Body contains GWP');

  // A retried trigger the same day sends nothing
  const again = run('insuranceDailyDigest()');
  assert.equal(again.reason, 'already_sent_today');
  assert.equal(state.mail.length, 1);
});
