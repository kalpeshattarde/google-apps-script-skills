// The rules an insurance agency lives by, on AKcelerateHQ Insurance Policy & Renewal Manager (src/Code.gs,
// InsuranceModule) with in-memory Google fakes, through the same api() entry point the page uses. The clock is fixed at
// 12:00 noon on Friday 20 November 2026 in India, and moved a year on where a test says so. Found in the pass before
// sale (v0.3.0): each test fails on v0.2.0. Local verification, not a live deployment; no message is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;
const NOON = (y, m, d) => Date.UTC(y, m - 1, d, 6, 30); // 12:00 noon in Asia/Kolkata
const HTML = readFileSync(new URL('../src/Index.html', import.meta.url), 'utf8');

function agency() {
  let now = NOON(2026, 11, 20);
  class FixedDate extends Date {
    constructor(...a) { super(...(a.length ? a : [now])); }
    static now() { return now; }
    // The fake sheet hands back plain Dates; `instanceof Date` in the app must still see them as dates.
    static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; }
  }
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com', effectiveUser: () => 'owner@example.com' });
  env.ctx.Date = FixedDate;
  env.run('setupDatabase()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  let n = 0;
  const policy = (o) => ok('policies.create', Object.assign({
    insuredName: 'Holder ' + (++n), phone: '+91 55500 05' + String(100 + n), carrier: 'Sample Insurer', policyClass: 'Health',
    sumInsured: 500000, netPremium: 20000, commissionPercent: 15, policyStartDate: '2025-11-26', policyExpiryDate: '2026-11-25'
  }, o));
  const signature = () => env.run("businessName_('our team')");
  return { env, api, ok, policy, signature, setNow: (y, m, d) => { now = NOON(y, m, d); } };
}

test('a policy renewed in the app is due again next year: dashboard, briefing and both renewal automations', () => {
  const a = agency();
  const p = a.policy({});
  const renewed = a.ok('renewals.pay', { policyId: p.id, renewalPremium: 21000, paymentRef: 'UPI 123' });
  assert.equal(renewed.policyExpiryDate, '2027-11-25');
  assert.notEqual(renewed.stage, 'Renewed', 'the new term is in force; the renewal itself is in the renewal history');

  a.setNow(2027, 11, 10); // 15 days before the new expiry
  const dash = a.ok('dashboard.get', {});
  assert.equal(dash.kpis.expiring30DaysCount, 1, 'next year\'s renewal is counted');
  assert.ok(dash.upcomingRenewals.some((r) => r.id === p.id), 'and listed on the dashboard');
  assert.equal(a.env.run('InsuranceModule.insuranceDailyDigest_().exp30dCount'), 1, 'and in the morning briefing');

  // A copy that renewed policies on v0.2.0 holds them as "Renewed": they are due again too.
  a.env.run(`Db.update('Policies', ${J(p.id)}, { stage: 'Renewed' })`);
  assert.equal(a.ok('dashboard.get', {}).kpis.expiring30DaysCount, 1, 'an old "Renewed" stage still counts');
  for (const id of ['renewals', 'expired']) {
    const matches = a.env.run(`Automations.matches_(Db.get('Policies', ${J(p.id)}), APP_AUTOMATIONS.filter(function (x) { return x.id === ${J(id)}; })[0].watch)`);
    assert.equal(matches, true, 'the "' + id + '" automation skips a policy renewed once');
  }
});

test('"Renewed" is not set by hand: it needs the renewal itself (new premium, new expiry)', () => {
  const a = agency();
  const p = a.policy({});
  const r = a.api('policies.updateStage', { id: p.id, stage: 'Renewed' });
  assert.equal(r.ok, false, 'a policy marked "Renewed" with no renewal drops off every renewal list');
  assert.match(r.error.message, /Renew/);
  assert.doesNotMatch(HTML.slice(HTML.indexOf("prompt('Enter new policy stage")).slice(0, 200), /Renewed/, 'the page does not offer it');
});

test('money is what the agency enters: no 15% commission assumed, no 40/60 agent split, gross worked out on the server', () => {
  const a = agency();
  const noRate = a.api('policies.create', { insuredName: 'X', carrier: 'Y', policyClass: 'Motor Comprehensive', sumInsured: 600000, netPremium: 10000, phone: '+91 55500 05999', policyStartDate: '2026-11-01', policyExpiryDate: '2027-10-31' });
  assert.equal(noRate.ok, false, 'a commission rate nobody entered (15%)');
  const p = a.policy({ policyClass: 'Motor Comprehensive', netPremium: 10000, commissionPercent: 0, grossPremium: 99999 });
  assert.deepEqual([p.gstAmount, p.grossPremium, p.commissionAmount], [1800, 11800, 0], 'the gross is net + GST, whatever the page sends');
  const row = a.ok('commissions.list', {}).commissions[0];
  assert.equal('subAgentShare' in row || 'netAgencyIncome' in row, false, 'a 40% sub-agent share nobody set');
  assert.doesNotMatch(HTML, /Agent Share|Agency Retained|subAgentShare/, 'the commission page shows no made-up split');
  assert.doesNotMatch(HTML, /id="pol-comm-rate"[^>]*value="15"/, 'the form does not fill in 15%');
});

test('WhatsApp templates say only what is on file: no made-up policy, no "7 days" on a 20-day policy, no payment or claim not recorded', () => {
  const a = agency();
  const none = a.api('whatsapp.templates', {});
  assert.equal(none.ok, false, 'with no policy it made up "HDFC ERGO" and ₹18,500');

  const p = a.policy({ policyExpiryDate: '2026-12-10' }); // 20 days from today
  let t = a.ok('whatsapp.templates', { policyId: p.id });
  for (const k of ['renewal30d', 'renewal7d']) {
    assert.match(t[k].text, /10 Dec 2026/, k + ': the expiry day in words');
    assert.doesNotMatch(t[k].text, /in 7 days|renewal premium is|No Claim Bonus/i, k + ': ' + t[k].text);
    assert.ok(t[k].text.endsWith(a.signature()), k + ': signed with the business name');
  }
  assert.equal(t.claimIntimation.text, '', 'no claim on this policy');
  assert.equal(t.paymentConfirm.text, '', 'no renewal recorded: "we have received your renewal premium" is not true');

  a.ok('claims.create', { policyId: p.id, claimType: 'Hospitalisation', dateOfLoss: '2026-11-12', claimedAmount: 85000 });
  a.ok('renewals.pay', { policyId: p.id, renewalPremium: 21500, paymentRef: 'UPI 9' });
  t = a.ok('whatsapp.templates', { policyId: p.id });
  assert.match(t.claimIntimation.text, /Hospitalisation/);
  assert.match(t.claimIntimation.text, /12 Nov 2026/);
  assert.doesNotMatch(t.claimIntimation.text, /coordinating/, 'no claims desk at work that the app knows of');
  assert.match(t.paymentConfirm.text, /₹21,500/);
  assert.match(t.paymentConfirm.text, /10 Dec 2027/, 'the renewed cover\'s end');
  assert.doesNotMatch(t.paymentConfirm.text, /delivered shortly/, 'no promise the app cannot keep');
});

test('sample data: never into a working agency, and real records never take a sample\'s number', () => {
  const a = agency();
  a.ok('admin.seed', {});
  const sampleIds = a.ok('policies.list', {}).policies.map((p) => p.id);
  const p = a.policy({});
  assert.equal(sampleIds.includes(p.id), false, p.id + ' is a sample policy\'s number');
  const c = a.ok('claims.create', { policyId: p.id, claimType: 'Hospitalisation', dateOfLoss: '2026-11-12', claimedAmount: 5000 });
  assert.equal(a.ok('claims.list', {}).claims.filter((x) => x.id === c.id).length, 1, c.id + ' is a sample claim\'s number');
  assert.equal(a.ok('clients.list', {}).clients.filter((x) => x.id === a.ok('clients.list', {}).clients.slice(-1)[0].id).length, 1, 'client numbers do not repeat');
  const again = a.api('admin.seed', {});
  assert.equal(again.ok, false, 'samples loaded into an agency with records');
});

test('claims: a date of loss and an amount are entered, not assumed; approved never above claimed; settled has an amount', () => {
  const a = agency();
  const p = a.policy({});
  for (const [o, why] of [
    [{ claimedAmount: 5000 }, 'no date of loss (it became today)'],
    [{ claimedAmount: 5000, dateOfLoss: '2026-11-21' }, 'a loss tomorrow'],
    [{ dateOfLoss: '2026-11-12' }, 'a claim of nothing'],
    [{ dateOfLoss: '2026-11-12', claimedAmount: -5 }, 'a negative claim']
  ]) {
    const r = a.api('claims.create', Object.assign({ policyId: p.id, claimType: 'Hospitalisation' }, o));
    assert.equal(r.ok, false, why);
  }
  const c = a.ok('claims.create', { policyId: p.id, claimType: 'Hospitalisation', dateOfLoss: '2026-11-12', claimedAmount: 85000 });
  assert.equal(a.api('claims.updateStatus', { id: c.id, status: 'Approved / Cashless', approvedAmount: 90000 }).ok, false, 'approved above the claim');
  assert.equal(a.api('claims.updateStatus', { id: c.id, status: 'Approved / Cashless', approvedAmount: -1 }).ok, false, 'a negative approval');
  assert.equal(a.api('claims.updateStatus', { id: c.id, status: 'Settled' }).ok, false, 'settled with no amount');
  assert.equal(a.ok('claims.updateStatus', { id: c.id, status: 'Settled', approvedAmount: 80000 }).approvedAmount, 80000);
});

test('client totals follow the policies: a lapsed policy drops out, a renewal counts at its new premium', () => {
  const a = agency();
  const p1 = a.policy({ insuredName: 'Meera Iyer' });
  a.policy({ insuredName: 'Meera Iyer', policyClass: 'Term Life', netPremium: 12000 });
  a.ok('renewals.pay', { policyId: p1.id, renewalPremium: 25000 });
  let meera = a.ok('clients.list', {}).clients.find((c) => c.clientName === 'Meera Iyer');
  assert.deepEqual([Number(meera.totalPolicies), Number(meera.totalAnnualPremium)], [2, 37000], 'the renewal\'s new premium');
  a.ok('policies.updateStage', { id: p1.id, stage: 'Lapsed' });
  meera = a.ok('clients.list', {}).clients.find((c) => c.clientName === 'Meera Iyer');
  assert.deepEqual([Number(meera.totalPolicies), Number(meera.totalAnnualPremium)], [1, 12000], 'a lapsed policy is not premium');
});
