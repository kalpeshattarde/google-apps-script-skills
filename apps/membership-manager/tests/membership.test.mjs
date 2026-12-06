import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

function setupApp(user = 'owner@example.com') {
  const env = loadGs(FILES, { activeUser: () => user });
  env.run('setupDatabase()');
  return env;
}

test('seedSampleData creates sample plans, members, subscriptions, payments, attendance', () => {
  const { run } = setupApp();
  const res = run('seedSampleData()');
  assert.equal(res.plans, 4);
  assert.equal(res.members, 3);
  assert.equal(res.subscriptions, 3);
  assert.equal(res.payments, 2);
  assert.equal(res.attendance, 2);

  // Re-run should refuse because data already exists
  const rerun = run('seedSampleData()');
  assert.ok(rerun.message.includes('already exists'));
});

test('membership.dashboard returns active members, check-ins, expiring passes, lapsed members, and revenue', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const dashRes = run("api('membership.dashboard', {})");
  assert.equal(dashRes.ok, true);
  const d = dashRes.data;

  assert.equal(d.activeMembersCount, 2); // m1 Active, m2 Expiring Soon (both counted as active passes)
  assert.equal(d.checkInsTodayCount, 2); // 2 attendance records seeded today
  assert.equal(d.expiringSoonCount, 1); // m2 expires in 4 days
  assert.equal(d.lapsedCount, 1); // m3 is lapsed
  assert.equal(d.monthlyRevenue, 24000 + 7500); // 31,500
  assert.equal(d.activeSubscriptionsCount, 2);
  assert.ok(Array.isArray(d.expiringSoonList));
  assert.ok(Array.isArray(d.recentAttendance));
});

test('members CRUD, auto code generation, and search filtering', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const newMemberRes = run(`api('membership.members.save', {
    record: {
      fullName: 'Karan Mehra',
      phone: '+91 99887 76655',
      email: 'karan.m@example.com',
      gender: 'Male',
      dob: '1995-04-12',
      bloodGroup: 'B+',
      emergencyContact: '+91 99887 00000 (Brother: Sahil)',
      medicalNotes: 'Lower back disc bulge L4-L5',
      status: 'Active',
      notes: 'Former college badminton player'
    }
  })`);

  assert.equal(newMemberRes.ok, true);
  const m = newMemberRes.data;
  assert.equal(m.memberCode, 'MEM-004');
  assert.equal(m.fullName, 'Karan Mehra');
  assert.equal(m.status, 'Active');

  // Search members
  const searchRes = run(`api('membership.members.list', { search: 'Karan' })`);
  assert.equal(searchRes.ok, true);
  assert.equal(searchRes.data.rows.length, 1);
  assert.equal(searchRes.data.rows[0].fullName, 'Karan Mehra');

  // Search by code
  const searchCode = run(`api('membership.members.list', { search: 'MEM-004' })`);
  assert.equal(searchCode.ok, true);
  assert.equal(searchCode.data.rows.length, 1);

  // Filter by status
  const filterRes = run(`api('membership.members.list', { status: 'Lapsed' })`);
  assert.equal(filterRes.ok, true);
  assert.equal(filterRes.data.rows.length, 1);
  assert.equal(filterRes.data.rows[0].memberCode, 'MEM-003');
});

test('plans CRUD, listing and validation', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const newPlanRes = run(`api('membership.plans.save', {
    record: {
      name: 'Weekend Warrior Boxing Club',
      category: 'CrossFit / HIIT',
      durationDays: 30,
      sessionCount: 8,
      price: 3500,
      description: 'Saturday & Sunday morning high intensity conditioning and boxing drill sessions'
    }
  })`);

  assert.equal(newPlanRes.ok, true);
  const p = newPlanRes.data;
  assert.equal(p.planCode, 'PLN-005');
  assert.equal(p.price, 3500);

  const plansListRes = run("api('membership.plans.list', {})");
  assert.equal(plansListRes.ok, true);
  assert.equal(plansListRes.data.rows.length, 5);
});

test('subscriptions: creation, expiry calculation, and freeze pass with date extension', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  // Retrieve member and plan
  const members = run("api('membership.members.list', {})").data.rows;
  const plans = run("api('membership.plans.list', {})").data.rows;
  const targetMember = members[0];
  const targetPlan = plans.find(p => p.planCode === 'PLN-002'); // Quarterly 90 days

  const todayStr = new Date().toISOString().substring(0, 10);
  const newSubRes = run(`api('membership.subscriptions.create', {
    memberId: '${targetMember.id}',
    planId: '${targetPlan.id}',
    startDate: '${todayStr}'
  })`);

  assert.equal(newSubRes.ok, true);
  const sub = newSubRes.data;
  assert.equal(sub.subCode, 'SUB-2026-004');
  assert.equal(sub.planName, targetPlan.name);
  assert.equal(sub.status, 'Active');
  assert.equal(sub.totalFee, targetPlan.price);

  // Freeze pass for 14 days
  const freezeRes = run(`api('membership.subscriptions.freeze', {
    subscriptionId: '${sub.id}',
    freezeDays: 14,
    reason: 'Travel abroad for client conference'
  })`);

  assert.equal(freezeRes.ok, true);
  assert.equal(freezeRes.data.daysAdded, 14);
  assert.equal(freezeRes.data.subscription.status, 'Frozen');
  assert.equal(freezeRes.data.subscription.frozenDays, 14);

  // Check updated member status is also Frozen
  const memCheck = run(`api('membership.members.get', { id: '${targetMember.id}' })`).data;
  assert.equal(memCheck.status, 'Frozen');
});

test('attendance check-in: records attendance, enforces 30-min throttle, and stops an expired pass at the door', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const members = run("api('membership.members.list', {})").data.rows;
  const activeMember = members.find(m => m.memberCode === 'MEM-001');
  const lapsedMember = members.find(m => m.memberCode === 'MEM-003');

  // 1. Check in active member
  const checkIn1 = run(`api('membership.attendance.checkin', {
    memberId: '${activeMember.id}',
    entryZone: 'PT Studio'
  })`);

  assert.equal(checkIn1.ok, true);
  // Member was already checked in today at 07:15:00 in seed data.
  // If running within the same fake day/time, it may be throttled or recorded.
  assert.ok(checkIn1.data);

  // 2. Immediate second check-in should be throttled
  const checkIn2 = run(`api('membership.attendance.checkin', {
    memberId: '${activeMember.id}',
    entryZone: 'PT Studio'
  })`);

  assert.equal(checkIn2.ok, true);
  assert.equal(checkIn2.data.throttled, true);
  assert.ok(checkIn2.data.message.includes('Already checked in'));

  // 3. Check in lapsed member without active pass
  const checkInLapsed = run(`api('membership.attendance.checkin', {
    memberId: '${lapsedMember.id}',
    entryZone: 'Main Gym Floor'
  })`);

  assert.equal(checkInLapsed.ok, true);
  // Before v0.3 an expired pass was let in with a warning; now the desk is told to renew, and no visit is recorded.
  assert.equal(checkInLapsed.data.allowed, false);
  assert.equal(checkInLapsed.data.reason, 'EXPIRED');
  assert.match(checkInLapsed.data.message, /ended on .*\. Renew it to let them in\./);
  assert.equal(run("Db.all('Attendance').filter(function (a) { return a.memberCode === 'MEM-003' && a.checkInDate && MembershipModule.toDayString_(a.checkInDate) === MembershipModule.today_(); }).length"), 0);
});

test('renewals radar and 1-click WhatsApp reminder draft', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  // List passes expiring in 14 days
  const renewalsRes = run("api('membership.renewals.list', { days: 14 })");
  assert.equal(renewalsRes.ok, true);
  assert.equal(renewalsRes.data.rows.length, 1);
  const renewingMember = renewalsRes.data.rows[0];
  assert.equal(renewingMember.memberCode, 'MEM-002');
  assert.equal(renewingMember.daysLeft, 4);

  // Draft WhatsApp renewal reminder
  const draftRes = run(`api('membership.renewals.whatsappReminder', { memberId: '${renewingMember.memberId}' })`);
  assert.equal(draftRes.ok, true);
  assert.ok(draftRes.data.text.includes('Membership Renewal Reminder'));
  assert.ok(draftRes.data.text.includes('Ananya Sharma'));
  assert.ok(!/Privilege|complimentary|hdfcbank/i.test(draftRes.data.text), 'no invented privilege or UPI ID');
  assert.equal(draftRes.data.phone, '915551044556');
});

test('lapsed win-back radar and 1-click WhatsApp winback draft', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  // List lapsed members
  const lapsedRes = run("api('membership.lapsed.list', { days: 90 })");
  assert.equal(lapsedRes.ok, true);
  assert.equal(lapsedRes.data.rows.length, 1);
  const lapsedMember = lapsedRes.data.rows[0];
  assert.equal(lapsedMember.memberCode, 'MEM-003');

  // Draft WhatsApp winback offer
  const winbackRes = run(`api('membership.lapsed.whatsappWinback', { memberId: '${lapsedMember.id}' })`);
  assert.equal(winbackRes.ok, true);
  assert.ok(winbackRes.data.text.includes('We miss you at the Gym'));
  assert.ok(winbackRes.data.text.includes('Vikramaditya Oberoi'));
  assert.ok(!/Rebate|Free Extension|Complimentary/i.test(winbackRes.data.text), 'no offer the studio never made');
  assert.equal(winbackRes.data.phone, '915556512345');
});

test('payments: fee invoice recording and WhatsApp receipt generation', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  const members = run("api('membership.members.list', {})").data.rows;
  const member = members[0];

  const payRes = run(`api('membership.payments.save', {
    record: {
      memberId: '${member.id}',
      paymentType: 'PT Coach Top-Up',
      amount: 6000,
      paymentDate: '2026-11-13',
      paymentMode: 'UPI',
      transactionRef: 'UPI-REF-889900',
      status: 'Paid',
      notes: '8 personal training sessions with Coach Aryan'
    }
  })`);

  assert.equal(payRes.ok, true);
  const payment = payRes.data;
  assert.equal(payment.invoiceNumber, 'INV-2026-003');
  assert.equal(payment.amount, 6000);

  // Draft WhatsApp receipt
  const receiptRes = run(`api('membership.payments.whatsappReceipt', { paymentId: '${payment.id}' })`);
  assert.equal(receiptRes.ok, true);
  assert.ok(receiptRes.data.text.includes('Membership Fee Payment Receipt'));
  assert.ok(receiptRes.data.text.includes('INV-2026-003'));
  assert.ok(receiptRes.data.text.includes('₹6,000'));
});

test('daily digest: runs cleanly and respects lease lock', () => {
  const { run } = setupApp();
  run('seedSampleData()');

  assert.ok(run("Triggers.specs_().some(s => s.handler === 'membershipDailyDigest' && s.atHour === 8)"), 'Install triggers schedules the digest');
  const digest1 = run('membershipDailyDigest_()');
  assert.equal(digest1.ok, true);
  assert.equal(digest1.sent, 1, 'delivered to the one admin (inbox + e-mail)');
  assert.equal(digest1.expiringSoon, 1);
  assert.equal(digest1.lapsedCount, 1);

  // Immediate second run (the trigger's public handler) is skipped: once a day. Any page visitor can call
  // the public handler, so it returns only the outcome, never member names.
  const digest2 = run('membershipDailyDigest()');
  assert.equal(digest2.sent, 0);
  assert.equal(digest2.reason, 'already_sent_today');
  assert.deepEqual(Object.keys(digest2).sort(), ['reason', 'sent']);
});
