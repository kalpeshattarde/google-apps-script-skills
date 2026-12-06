// What AKcelerateHQ Gym & Studio Membership Manager (src/Code.gs) tells members and keeps on record about money:
// the gym's own name and UPI ID (never one written into the app), no offer the gym did not make, a receipt that is
// issued once and never rewritten, and numbers that do not repeat. Local verification on in-memory fakes, through
// the same api() entry point the page uses; not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

function gym() {
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  env.run('seedSampleData()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const all = (table) => JSON.parse(J(env.run(`Db.all(${J(table)})`)));
  const prop = (k, v) => env.run(`PropertiesService.getScriptProperties().setProperty(${J(k)}, ${J(v)})`);
  return { env, api, ok, all, prop };
}

const INVENTED = /fitnessstudio@|hdfcbank|complimentary|Comeback Rebate|Free Extension|waiver|zero registration|RFID|\d+% /i;

test('renewal and win-back messages: the gym\'s own name and UPI ID, or none; no offer the gym did not make', () => {
  const g = gym();
  const member = g.all('Members')[1];
  const renewal = g.ok('membership.renewals.whatsappReminder', { memberId: member.id }).text;
  assert.doesNotMatch(renewal, INVENTED, 'no UPI ID written into the app, no invented privilege');
  assert.doesNotMatch(renewal, /AKcelerateHQ/, 'the gym\'s name, not ours');
  assert.doesNotMatch(renewal, /UPI ID/, 'no UPI ID set: no UPI line');
  g.prop('SETTING_BUSINESS_NAME', 'Iron Temple Fitness');
  g.prop('UPI_PAYMENT_VPA', 'irontemple@okaxis');
  const set = g.ok('membership.renewals.whatsappReminder', { memberId: member.id }).text;
  assert.match(set, /Iron Temple Fitness/);
  assert.match(set, /irontemple@okaxis/, 'the gym\'s own UPI ID, once it is set');

  const lapsed = g.ok('membership.lapsed.list', { days: 90 }).rows[0];
  const winback = g.ok('membership.lapsed.whatsappWinback', { memberId: lapsed.id }).text;
  assert.doesNotMatch(winback, INVENTED, 'no rebate, free extension or free session the gym never offered');
  assert.match(winback, /Iron Temple Fitness/);
});

test('a payment receipt: issued once, never rewritten; a known member; an amount above zero; the gym\'s name', () => {
  const g = gym();
  const member = g.all('Members')[0];
  const sub = g.all('Subscriptions').filter((s) => s.memberId === member.id)[0];
  const paid = g.ok('membership.payments.save', { record: { memberId: member.id, subscriptionId: sub.subCode, amount: 2500, paymentMode: 'Cash', invoiceNumber: 'INV-1999-001', status: 'Pending' } });
  assert.equal(paid.subscriptionId, sub.id, 'a typed pass code (SUB-…) finds that member\'s pass');
  assert.equal(paid.status, 'Paid', 'a receipt is for money received');
  assert.notEqual(paid.invoiceNumber, 'INV-1999-001', 'the number is the app\'s, not the page\'s');

  const rewrite = g.api('membership.payments.save', { record: { id: paid.id, memberId: member.id, amount: 1 } });
  assert.equal(rewrite.ok, false, 'a receipt is not changed after it is issued');
  assert.equal(g.all('Payments').filter((p) => p.id === paid.id)[0].amount, 2500);

  assert.equal(g.api('membership.payments.save', { record: { memberId: member.id, amount: 0 } }).ok, false);
  assert.equal(g.api('membership.payments.save', { record: { memberId: 'nobody', amount: 500 } }).ok, false);
  const other = g.all('Subscriptions').filter((s) => s.memberId !== member.id)[0];
  const wrong = g.api('membership.payments.save', { record: { memberId: member.id, subscriptionId: other.subCode, amount: 500 } });
  assert.equal(wrong.ok, false, 'another member\'s pass');

  g.prop('SETTING_BUSINESS_NAME', 'Iron Temple Fitness');
  const receipt = g.ok('membership.payments.whatsappReceipt', { paymentId: paid.id }).text;
  assert.match(receipt, /Iron Temple Fitness/);
  assert.doesNotMatch(receipt, /AKcelerateHQ/);
});

test('invoice and pass numbers never repeat, even after a row is removed', () => {
  const g = gym();
  const member = g.all('Members')[0];
  const plan = g.all('Plans')[0];
  const a = g.ok('membership.payments.save', { record: { memberId: member.id, amount: 100 } });
  const b = g.ok('membership.payments.save', { record: { memberId: member.id, amount: 200 } });
  g.env.run(`Db.remove('Payments', ${J(a.id)})`);
  const c = g.ok('membership.payments.save', { record: { memberId: member.id, amount: 300 } });
  assert.notEqual(c.invoiceNumber, b.invoiceNumber, 'the count of rows would repeat ' + b.invoiceNumber);
  const s1 = g.ok('membership.subscriptions.create', { memberId: member.id, planId: plan.id });
  g.env.run(`Db.remove('Subscriptions', ${J(g.all('Subscriptions')[0].id)})`);
  const s2 = g.ok('membership.subscriptions.create', { memberId: member.id, planId: plan.id });
  assert.notEqual(s2.subCode, s1.subCode);
  const invoices = g.all('Payments').map((p) => p.invoiceNumber);
  assert.equal(new Set(invoices).size, invoices.length, 'every invoice number once');
});
