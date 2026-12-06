// GST by the kind of cover, renewals that record their premium and commission, each cover's real renewal deadline, and
// the renewal WhatsApp, in AKcelerateHQ Insurance Policy & Renewal Manager (src/Code.gs, InsuranceModule), on in-memory
// fakes through the same api() entry point the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function agency() {
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user, effectiveUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  env.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const today = env.run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')");
  const day = (n) => {
    const p = today.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
  };
  const year = (d) => { const p = d.split('-').map(Number); return new Date(Date.UTC(p[0] + 1, p[1] - 1, p[2])).toISOString().slice(0, 10); };
  const nice = (d) => Number(d.slice(8)) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(d.slice(5, 7)) - 1] + ' ' + d.slice(0, 4);
  let n = 0;
  const policy = (o) => ok('policies.create', Object.assign({
    insuredName: 'Sample Holder ' + (++n), phone: '+91 55500 05' + String(100 + n), carrier: 'Sample Insurer', policyClass: 'Health',
    sumInsured: 500000, netPremium: 20000, commissionPercent: 15, policyStartDate: day(-360), policyExpiryDate: day(5)
  }, o));
  const desk = (id) => ok('renewals.list', {}).renewals.find((r) => r.policyId === id);
  return { env, api, ok, today, day, year, nice, policy, desk, as: (u) => { user = u; } };
}

test('GST follows the kind of cover: none on individual health and life, 18% on motor and the rest; no invented sum insured', () => {
  const a = agency();
  const pick = (p) => [p.gstRate, p.gstAmount, p.grossPremium];
  assert.deepEqual(pick(a.policy({})), [0, 0, 20000], 'individual health: exempt');
  assert.deepEqual(pick(a.policy({ policyClass: 'Term Life' })), [0, 0, 20000]);
  assert.deepEqual(pick(a.policy({ policyClass: 'Motor Comprehensive' })), [18, 3600, 23600]);
  assert.deepEqual(pick(a.policy({ gstRate: 18 })), [18, 3600, 23600], 'a group health policy can say 18%');
  assert.match(a.api('policies.create', { insuredName: 'X', carrier: 'Y', policyClass: 'Health', sumInsured: 100000, netPremium: 5000, gstRate: 5 }).error.message, /18%, or 0/);
  assert.match(a.api('policies.create', { insuredName: 'X', carrier: 'Y', policyClass: 'Health', netPremium: 5000 }).error.message, /sum insured/);
  assert.match(a.api('policies.create', { insuredName: 'X', carrier: 'Y', policyClass: 'Health', sumInsured: 100000 }).error.message, /premium/);
});

test('a renewal records the new premium and its commission; in time it continues the cover, a break-in starts today', () => {
  const a = agency();
  const health = a.policy({});
  const r = a.ok('renewals.pay', { policyId: health.id, renewalPremium: 25000, paymentRef: 'UPI-1' });
  assert.deepEqual([r.grossPremium, r.netPremium, r.commissionAmount, r.policyStartDate, r.policyExpiryDate], [25000, 25000, 3750, a.day(5), a.year(a.day(5))]);
  const ledger = a.ok('commissions.list', {}).commissions.filter((c) => c.policyId === health.id);
  assert.deepEqual(ledger.map((c) => [c.term.split(' ')[0], c.commissionAmount]), [['New', 3000], ['Renewal', 3750]], 'the renewal commission is income too');

  const grace = a.policy({ policyExpiryDate: a.day(-10) });
  assert.deepEqual([a.ok('renewals.pay', { policyId: grace.id }).policyStartDate], [a.day(-10)], 'within the 30-day grace the cover continues');

  const car = a.policy({ policyClass: 'Motor Comprehensive', policyExpiryDate: a.day(-100) });
  const late = a.ok('renewals.pay', { policyId: car.id, renewalPremium: 23600 });
  assert.deepEqual([late.policyStartDate, late.policyExpiryDate, late.netPremium], [a.today, a.year(a.today), 20000]);
  assert.match(late.notes, /break-in renewal: the new term starts .*; no-claim bonus lost \(renewed 100 days after expiry\)/);
});

test('the renewal desk says what is at stake for each kind of cover', () => {
  const a = agency();
  const rows = {
    car: a.policy({ policyClass: 'Motor Comprehensive', policyExpiryDate: a.day(-5) }),
    bike: a.policy({ policyClass: 'Motor Third-Party', policyExpiryDate: a.day(3) }),
    health: a.policy({ policyExpiryDate: a.day(-10) }),
    life: a.policy({ policyClass: 'Term Life', policyExpiryDate: a.day(-40) }),
    shop: a.policy({ policyClass: 'Commercial Fire & Burglary', policyExpiryDate: a.day(40) })
  };
  const got = (k) => { const d = a.desk(rows[k].id); return [d.severity, d.note]; };
  assert.deepEqual(got('car'), ['block', 'Expired 5 days ago: the vehicle is uninsured now. The no-claim bonus is lost after ' + a.nice(a.day(85)) + '.']);
  assert.deepEqual(got('bike'), ['warn', 'Renew by ' + a.nice(a.day(3)) + ': motor insurance has no grace period.']);
  assert.deepEqual(got('health'), ['warn', 'In the grace period until ' + a.nice(a.day(20)) + ': renew to keep the waiting-period credit (no cover until renewed).']);
  assert.deepEqual(got('life'), ['block', 'Grace ended ' + a.nice(a.day(-10)) + ': the policy has lapsed and needs revival.']);
  assert.deepEqual(got('shop'), ['info', 'Renew by ' + a.nice(a.day(40)) + ': the cover ends that day.']);
});

test('the renewal WhatsApp names the deadline that matters, in the agency\'s own name; no made-up phone number', () => {
  const a = agency();
  a.env.run("PropertiesService.getScriptProperties().setProperty('SETTING_BUSINESS_NAME', 'Sample Insurance Advisors')");
  const car = a.policy({ insuredName: 'Ravi Sample', policyClass: 'Motor Comprehensive', policyExpiryDate: a.day(-5) });
  const w = a.ok('renewals.whatsapp', { policyId: car.id });
  assert.match(w.text, /^Dear Ravi Sample,\n\nYour Motor Comprehensive policy POL-\d{4}-\d{3} with Sample Insurer expired on .*, and the vehicle is not insured now\. Please renew today: your no-claim bonus is kept only until /);
  assert.match(w.text, /Thank you,\nSample Insurance Advisors$/);
  assert.equal(w.url, 'https://wa.me/' + w.phone + '?text=' + encodeURIComponent(w.text));
  const health = a.policy({});
  assert.match(a.ok('renewals.whatsapp', { policyId: health.id }).text, /Please renew before then; the last day of the grace period is /);

  const noPhone = a.policy({ phone: '' });
  assert.equal(a.env.run(`InsuranceModule.getWhatsAppTemplates(${J(noPhone.id)}).renewal30d.phone`), '', 'no made-up number to message');

  a.as('viewer@example.com');
  assert.equal(a.api('renewals.whatsapp', { policyId: car.id }).ok, true);
  assert.equal(a.api('renewals.pay', { policyId: car.id }).error.code, 'FORBIDDEN');
});
