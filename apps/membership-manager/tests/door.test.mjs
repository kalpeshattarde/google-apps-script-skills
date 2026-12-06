// The door check of AKcelerateHQ Gym & Studio Membership Manager (src/Code.gs, MembershipModule) on in-memory fakes,
// through the same api() entry point the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;

/** The sample gym, a desk (editor) and a viewer; helpers for members, plans, passes and "another day". */
function gym() {
  let user = 'owner@example.com';
  const env = loadGs(['src/Code.gs'], { activeUser: () => user });
  env.run('setupDatabase()');
  env.run('seedSampleData()');
  env.run("Db.create('Users', { email: 'desk@example.com', role: 'editor', active: true })");
  env.run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const today = env.run('MembershipModule.today_()');
  const day = (n) => env.run(`MembershipModule.addDays_(${J(today)}, ${n})`);
  let n = 0;
  const member = (name) => ok('membership.members.save', { record: { fullName: name || 'Door Test ' + (++n), phone: '+91 55500 01' + String(100 + n), gender: 'Female' } });
  const plan = (o) => ok('membership.plans.save', { record: Object.assign({ name: 'Plan ' + (++n), category: 'Gym Access', durationDays: 30, sessionCount: 0, price: 1000 }, o) });
  const pass = (m, p, startDate) => ok('membership.subscriptions.create', { memberId: m.id, planId: p.id, startDate: startDate || today });
  const checkIn = (m, zone, extra) => api('membership.attendance.checkin', Object.assign({ memberId: m.id, entryZone: zone || 'Main Gym Floor' }, extra || {}));
  const visits = (m) => env.run(`Db.all('Attendance').filter(function (a) { return a.memberId === ${J(m.id)}; }).length`);
  /** Moves the member's visits to yesterday, so the next scan is a new visit (the desk ignores a second scan within 30 minutes). */
  const nextDay = (m) => env.run(`Db.all('Attendance').filter(function (a) { return a.memberId === ${J(m.id)}; }).forEach(function (a) { Db.update('Attendance', a.id, { checkInDate: ${J(day(-1))} }); })`);
  return { env, api, ok, today, day, member, plan, pass, checkIn, visits, nextDay, as: (u) => { user = u; } };
}

test('door: a session pack is used up visit by visit; the last session is flagged; then the member is stopped', () => {
  const g = gym();
  const m = g.member();
  const yoga = g.plan({ name: 'Yoga 2-Class Pack', category: 'Yoga & Pilates', sessionCount: 2 });
  g.pass(m, yoga);
  const check = g.ok('membership.door.check', { memberId: m.id, entryZone: 'Studio 1 - Yoga' });
  assert.deepEqual([check.allowed, check.pass.sessionsLeft, check.pass.sessionsTotal], [true, 2, 2]);
  assert.match(check.message, /Yoga 2-Class Pack · valid until .* · 2 of 2 sessions left/);
  assert.equal(g.visits(m), 0, 'checking at the door records nothing');

  let r = g.checkIn(m, 'Studio 1 - Yoga').data;
  assert.deepEqual([r.allowed, r.sessionsLeft, r.message], [true, 1, 'Let in on Yoga 2-Class Pack: 1 of 2 sessions left']);
  assert.match(r.warning, /Only 1 session left after this visit/);
  assert.equal(g.checkIn(m, 'Studio 1 - Yoga').data.throttled, true, 'a second scan within 30 minutes is the same visit: no session used');
  g.nextDay(m);
  r = g.checkIn(m, 'Studio 1 - Yoga').data;
  assert.deepEqual([r.allowed, r.sessionsLeft], [true, 0]);
  assert.match(r.warning, /This is the last session of the pack/);
  g.nextDay(m);
  r = g.checkIn(m, 'Studio 1 - Yoga').data;
  assert.deepEqual([r.allowed, r.reason], [false, 'SESSIONS_USED']);
  assert.equal(r.message, 'All 2 sessions of Yoga 2-Class Pack are used. Sell a new pack.');
  assert.equal(g.visits(m), 2, 'the refused visit is not recorded');
});

test('door: with an unlimited pass and a PT pack, the gym floor uses the unlimited pass and the PT studio a PT session', () => {
  const g = gym();
  const m = g.member();
  g.pass(m, g.plan({ name: 'Monthly Unlimited', category: 'Gym Access', sessionCount: 0 }));
  g.pass(m, g.plan({ name: 'PT 3-Session Pack', category: 'Personal Training (PT)', sessionCount: 3 }));
  let r = g.checkIn(m, 'Main Gym Floor').data;
  assert.deepEqual([r.allowed, r.pass.name, r.sessionsLeft], [true, 'Monthly Unlimited', null]);
  g.nextDay(m);
  r = g.checkIn(m, 'PT Studio').data;
  assert.deepEqual([r.allowed, r.pass.name, r.sessionsLeft], [true, 'PT 3-Session Pack', 2]);
  g.nextDay(m);
  r = g.checkIn(m, 'Pool / Spa').data;
  assert.equal(r.pass.name, 'Monthly Unlimited', 'no pool pack: the unlimited pass, not a PT session');
});

test('door: expired, not started yet, no pass and frozen are each refused with the reason, and nothing is recorded', () => {
  const g = gym();
  const lapsed = g.ok('membership.members.list', {}).rows.find((x) => x.memberCode === 'MEM-003');
  let r = g.checkIn(lapsed).data;
  assert.deepEqual([r.allowed, r.reason], [false, 'EXPIRED']);
  assert.match(r.message, /Quarterly Fitness Pass \(3 Months\) ended on \d{1,2} [A-Z][a-z]{2} \d{4}\. Renew it to let them in\./);

  const newcomer = g.member();
  r = g.checkIn(newcomer).data;
  assert.deepEqual([r.allowed, r.reason, r.message], [false, 'NO_PASS', 'No pass yet. Issue one to let them in.']);

  const early = g.member();
  g.pass(early, g.plan({ name: 'Starts Monday' }), g.day(5));
  r = g.checkIn(early).data;
  assert.deepEqual([r.allowed, r.reason], [false, 'NOT_STARTED']);
  assert.match(r.message, /^Starts Monday starts on /);

  const traveller = g.member();
  const sub = g.pass(traveller, g.plan({ name: 'Annual' }));
  g.ok('membership.subscriptions.freeze', { subscriptionId: sub.id, freezeDays: 14, reason: 'Travelling' });
  r = g.checkIn(traveller).data;
  assert.deepEqual([r.allowed, r.reason], [false, 'FROZEN']);
  assert.match(r.message, /^Membership frozen until .* \(Travelling\)\. Unfreeze it if they are back early\.$/);
  assert.deepEqual([lapsed, newcomer, early, traveller].map(g.visits), [0, 0, 0, 0]);
});

test('door: desk staff can let someone in once, with a written reason that is recorded with their e-mail; viewers cannot check in', () => {
  const g = gym();
  const m = g.member();
  g.as('desk@example.com');
  const noReason = g.checkIn(m, 'Main Gym Floor', { override: true, overrideReason: '  ' });
  assert.deepEqual([noReason.ok, noReason.error.details.overrideReason], [false, 'Required.']);
  const r = g.checkIn(m, 'Main Gym Floor', { override: true, overrideReason: 'Paid the ₹300 day fee at the desk' }).data;
  assert.deepEqual([r.allowed, r.overridden], [true, true]);
  const visit = JSON.parse(J(g.env.run(`Db.all('Attendance').filter(function (a) { return a.memberId === ${J(m.id)}; })[0]`)));
  assert.equal(visit.status, 'Let in without a valid pass');
  assert.equal(visit.notes, 'Let in by desk@example.com: Paid the ₹300 day fee at the desk (No pass yet. Issue one to let them in.)');

  g.as('viewer@example.com');
  assert.equal(g.checkIn(m).error.code, 'FORBIDDEN');
  assert.equal(g.api('membership.door.check', { memberId: m.id }).ok, true, 'a viewer may look, not let in');
});

test('freeze: it ends by itself after its days; an early return gives the unused days back; a finished pass cannot be frozen', () => {
  const g = gym();
  const m = g.member();
  const sub = g.pass(m, g.plan({ name: 'Annual', durationDays: 365 }));
  const end = g.env.run(`MembershipModule.toDayString_(${J(sub.expiryDate)})`);
  let f = g.ok('membership.subscriptions.freeze', { subscriptionId: sub.id, freezeDays: 10, reason: 'Surgery' });
  assert.equal(g.env.run(`MembershipModule.toDayString_(${J(f.subscription.frozenUntil)})`), g.day(9), 'frozen today and the next 9 days');
  const back = g.ok('membership.subscriptions.unfreeze', { subscriptionId: sub.id });
  assert.equal(back.daysReturned, 10, 'back on the first day: all 10 days come off again');
  assert.equal(g.env.run(`MembershipModule.toDayString_(${J(back.subscription.expiryDate)})`), end);
  assert.equal(back.subscription.status, 'Active');
  assert.equal(g.checkIn(m).data.allowed, true);

  f = g.ok('membership.subscriptions.freeze', { subscriptionId: sub.id, freezeDays: 5 });
  g.env.run(`Db.update('Subscriptions', ${J(sub.id)}, { frozenUntil: ${J(g.day(-1))} })`); // the freeze ended yesterday
  g.nextDay(m);
  assert.equal(g.checkIn(m).data.allowed, true, 'after the freeze, the member is let in without anyone unfreezing');
  assert.equal(JSON.parse(J(g.env.run(`Db.get('Subscriptions', ${J(sub.id)})`))).status, 'Active');
  assert.match(g.api('membership.subscriptions.unfreeze', { subscriptionId: sub.id }).error.message, /is Active, not frozen/);

  const lapsedSub = JSON.parse(J(g.env.run("Db.all('Subscriptions').filter(function (s) { return s.status === 'Expired'; })[0]")));
  assert.match(g.api('membership.subscriptions.freeze', { subscriptionId: lapsedSub.id, freezeDays: 7 }).error.message, /Only a running pass can be frozen/);
});
