// Lead follow-up reminder tests for AKcelerateHQ Sales CRM, on in-memory fakes of the Google
// services (tests/lib). Run: node --test "tests/*.test.mjs"  (Node 22+, no Google account).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadGs, ROOT } from './lib/load-gs.mjs';

const FILES = ['src/Code.gs'];

// A yyyy-MM-dd string `offset` days from now, in the project time zone (the server's
// "today" is formatDate_ in Asia/Kolkata). toISOString() gave the UTC date, which is
// still yesterday between 00:00 and 05:30 IST, so day(0) landed in "overdue".
function day(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

const DEALS = [
  { title: 'Website redesign', customerName: 'Acme',    stage: 'Qualified',   owner: 'asha@example.com', nextFollowUp: day(-2) }, // overdue
  { title: 'SEO retainer',     customerName: 'Globex',  stage: 'New',         owner: 'asha@example.com', nextFollowUp: day(0)  }, // today
  { title: 'Logo',            customerName: 'Initech',  stage: 'Proposal',    owner: 'ravi@example.com', nextFollowUp: day(-1) }, // overdue, other owner
  { title: 'Brochure',        customerName: 'Umbrella', stage: 'Negotiation', owner: 'ravi@example.com', nextFollowUp: day(30) }, // future -> not due
  { title: 'Old win',         customerName: 'Stark',    stage: 'Won',         owner: 'asha@example.com', nextFollowUp: day(-3) }, // closed -> excluded
  { title: 'Dead lead',       customerName: 'Wayne',    stage: 'Lost',        owner: 'asha@example.com', nextFollowUp: day(-3) }, // closed -> excluded
  { title: 'No date',         customerName: 'Soylent',  stage: 'New',         owner: 'asha@example.com'                        }  // no date -> excluded
];

// Deal owners are staff: reminders go only to active app users (Followups.gs).
function seed(run) {
  run('setupDatabase()');
  run("Db.create('Users', { email: 'asha@example.com', role: 'editor', active: true })");
  run("Db.create('Users', { email: 'ravi@example.com', role: 'editor', active: true })");
  DEALS.forEach(d => run("Db.create('Deals', " + JSON.stringify(d) + ")"));
}

test('reminders reach each owner with due leads, once, skipping closed/future/dateless', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  seed(run);

  const summary = run('leadFollowupReminders()');
  assert.equal(summary.leads, 3, 'asha 2 + ravi 1 are due');
  assert.equal(summary.owners, 2, 'two distinct owners notified');
  assert.equal(summary.skippedUnassigned, 0);

  // Exactly one in-app notification per owner with due leads.
  const notes = run("Db.all('Notifications')");
  const byRecipient = {};
  notes.forEach(n => { byRecipient[n.recipient] = (byRecipient[n.recipient] || 0) + 1; });
  assert.equal(notes.length, 2, 'one digest per owner, not one per lead');
  assert.equal(byRecipient['asha@example.com'], 1);
  assert.equal(byRecipient['ravi@example.com'], 1);

  // The 'followup' event defaults to email: true, so the fake mailer captured a send per owner.
  assert.ok(state.mail.length >= 2, 'an email per owner was sent');
});

test("followups.due returns only the caller's due leads, most overdue first", () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  seed(run);

  user = 'asha@example.com';
  const res = run("api('followups.due', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.length, 2, 'asha has two due leads');
  assert.ok(res.data.every(d => d.owner === 'asha@example.com'), 'no other owner leaks in');
  assert.equal(res.data[0].overdue, true, 'soonest/most-overdue sorts first');
});

test('an unassigned due lead is counted, not silently notified to nobody', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("Db.create('Deals', { title: 'Orphan', customerName: 'Nobody Inc', stage: 'New', nextFollowUp: '" + day(-1) + "' })");
  const summary = run('leadFollowupReminders()');
  assert.equal(summary.leads, 1);
  assert.equal(summary.owners, 0);
  assert.equal(summary.skippedUnassigned, 1);
});

test('a second run the same day re-notifies nobody (one reminder per owner per day)', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  seed(run);
  const first = run('leadFollowupReminders()');
  assert.equal(first.owners, 2);
  const mailAfterFirst = state.mail.length;

  const second = run('leadFollowupReminders()');
  assert.equal(second.owners, 0, 'nobody re-notified on the same day');
  assert.equal(second.alreadyRemindedToday, 3, 'all three due leads were already reminded today');
  assert.equal(state.mail.length, mailAfterFirst, 'no extra emails on the second run');
});

test('installTriggers() schedules the daily follow-up reminders inside the one hourly automations trigger', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run('installTriggers()');
  const handlers = run("Triggers.list().map(function (t) { return t.handler; })");
  assert.deepEqual([...handlers], ['runAutomations'], 'one trigger; the reminders do not need one of their own');
  const a = run("Automations.list().automations.filter(function (x) { return x.id === 'lead-followups'; })[0]");
  assert.equal(a.on, true, 'the reminders are on');
  assert.equal(a.when, 'Every day at 08:00');
  assert.ok(run("Automations.handlers_()").includes('leadFollowupReminders'), 'runAutomations runs them');
});

test("followups.summary computes leading indicators for caller's open leads", () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  seed(run);

  user = 'asha@example.com';
  const res = run("api('followups.summary', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.totalOpen, 3, 'asha has 3 open deals');
  assert.equal(res.data.overdue, 1, '1 overdue');
  assert.equal(res.data.dueToday, 1, '1 due today');
  assert.equal(res.data.noFollowUp, 1, '1 with no date scheduled');
  assert.equal(res.data.upcoming, 0);
});

test("followups.summary with scope: 'all' returns portfolio metrics for admin", () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  seed(run);
  const res = run("api('followups.summary', { scope: 'all' })");
  assert.equal(res.ok, true);
  assert.equal(res.data.totalOpen, 5, '5 total open deals across all owners');
  assert.equal(res.data.overdue, 2, '2 overdue across asha and ravi');
  assert.equal(res.data.dueToday, 1, '1 due today');
  assert.equal(res.data.noFollowUp, 1, '1 missing next follow-up');
  assert.equal(res.data.upcoming, 1, '1 future follow-up');
  assert.equal(res.data.upcomingWeek, 0, 'the future one is 30 days out, not in the next 7 days');
});

test('followups.summary fills the "Next 7 Days" card (upcomingWeek), which the page reads', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  [1, 7, 8].forEach(n => run("Db.create('Deals', { title: 'In " + n + "', stage: 'New', nextFollowUp: '" + day(n) + "' })"));
  const res = run("api('followups.summary', { scope: 'all' })");
  assert.equal(res.data.upcoming, 3);
  assert.equal(res.data.upcomingWeek, 2, 'tomorrow and day 7 count; day 8 does not');
  const page = fs.readFileSync(path.join(ROOT, 'src', 'Index.html'), 'utf8');
  assert.ok(page.includes('s.upcomingWeek') && page.includes('s.noFollowUp'), 'the page reads the names the server sends');
  assert.ok(!page.includes('s.untracked'), 'no card reads a field the server never sends');
});

test('reminders go only to active app users; other owners are flagged to the admins instead', () => {
  const { run, state } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()'); // owner@example.com is the admin
  run("Db.create('Users', { email: 'left@example.com', role: 'editor', active: false })");
  run("Db.create('Deals', { title: 'Typo owner', customerName: 'Acme', stage: 'New', owner: 'asah@example.com', nextFollowUp: '" + day(-1) + "' })");
  run("Db.create('Deals', { title: 'Former staff', customerName: 'Globex', stage: 'New', owner: 'left@example.com', nextFollowUp: '" + day(0) + "' })");

  const summary = run('leadFollowupReminders()');
  assert.equal(summary.owners, 0, 'nobody outside the active users is reminded');
  assert.equal(summary.skippedUnassigned, 2);
  assert.equal(summary.skippedOwnerNotStaff, 2);
  const recipients = state.mail.map(m => String(m.to || ''));
  assert.ok(!recipients.some(t => /asah@|left@/.test(t)), 'no email to the typo or the former employee');
  const alert = run("Db.all('Notifications')").find(n => n.recipient === 'owner@example.com');
  assert.ok(alert, 'the admin is told');
  assert.match(alert.body, /owner asah@example\.com is not an active user/);
});

test('unassigned due leads alert active admins in leadFollowupReminders()', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()'); // owner@example.com is admin
  run("Db.create('Deals', { title: 'Orphan Lead', customerName: 'Nobody Inc', stage: 'New', nextFollowUp: '" + day(-1) + "' })");
  
  const summary = run('leadFollowupReminders()');
  assert.equal(summary.skippedUnassigned, 1);
  
  const notes = run("Db.all('Notifications')");
  const adminAlert = notes.find(n => n.recipient === 'owner@example.com');
  assert.ok(adminAlert, 'admin received an alert for unassigned due lead');
  assert.equal(adminAlert.kind, 'warning');
  assert.ok(/due lead has no owner/.test(adminAlert.title));
});

test('pipeline.metrics computes revenue forecast and win rate', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("Db.create('Deals', { title: 'Big Deal', value: 100000, probability: 50, stage: 'Qualified' })");
  run("Db.create('Deals', { title: 'Won Deal', value: 50000, stage: 'Won' })");
  run("Db.create('Deals', { title: 'Lost Deal', value: 20000, stage: 'Lost' })");

  const res = run("api('pipeline.metrics', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.openDeals, 1);
  assert.equal(res.data.wonDeals, 1);
  assert.equal(res.data.lostDeals, 1);
  assert.equal(res.data.pipelineValue, 100000);
  assert.equal(res.data.weightedValue, 50000);
  assert.equal(res.data.wonValue, 50000);
  assert.equal(res.data.winRate, 50); // 1 won out of 2 closed = 50%
});

test('leads.capture: staff record an inquiry as customer + lead + note', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  run("Db.create('Users', { email: 'staff@example.com', role: 'editor', active: true })");
  user = 'staff@example.com';

  const res = run(`api('leads.capture', {
    name: 'Karan Mehra',
    email: 'karan@example.com',
    phone: '9820011223',
    title: 'Cloud Migration Inquiry',
    notes: 'Interested in moving from spreadsheets to Apps Script apps'
  })`);

  assert.equal(res.ok, true);
  assert.ok(res.data.dealId, 'deal created');

  // Verify created deal
  const deal = run("Db.get('Deals', '" + res.data.dealId + "', { role: 'admin' })");
  assert.equal(deal.customerName, 'Karan Mehra');
  assert.equal(deal.stage, 'New');

  // Add activity note to this deal as staff editor
  const actRes = run(`api('activities.add', {
    dealId: '${res.data.dealId}',
    type: 'Call',
    note: 'Initial discovery call scheduled for tomorrow'
  })`);
  assert.equal(actRes.ok, true);

  const list = run(`api('activities.list', { dealId: '${res.data.dealId}' })`);
  assert.equal(list.ok, true);
  assert.equal(list.data.length, 2, 'the inquiry note + the call');
  assert.ok(list.data.every(a => a.by === 'staff@example.com'), 'notes are signed by the staff member, not by the visitor');
});

test('leads.capture refuses anyone who is not staff, and writes nothing', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  run("Db.create('Users', { email: 'viewer@example.com', role: 'viewer', active: true })");
  for (const who of ['stranger@example.com', '', 'viewer@example.com']) {
    user = who;
    const res = run("api('leads.capture', { name: 'Spam', email: 'spam@example.com', notes: '=HYPERLINK(\"http://x\")' })");
    assert.equal(res.ok, false, (who || 'anonymous') + ' is refused');
    assert.equal(res.error.code, 'FORBIDDEN');
  }
  assert.equal(run("Db.all('Customers').length"), 0);
  assert.equal(run("Db.all('Deals').length"), 0);
});

test('leads.capture checks every field before writing (no half-saved inquiry)', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  // Before: a note without an email failed AFTER the customer and the deal were saved.
  const noEmail = run("api('leads.capture', { name: 'Walk-in', notes: 'Asked for a quote' })");
  assert.equal(noEmail.ok, true, JSON.stringify(noEmail.error));
  const badPhone = run("api('leads.capture', { name: 'Bad phone', phone: '12', notes: 'x' })");
  assert.equal(badPhone.ok, false);
  assert.equal(badPhone.error.code, 'VALIDATION');
  assert.equal(run("Db.all('Customers').length"), 1, 'only the valid inquiry was saved');
  assert.equal(run("Db.all('Deals').length"), 1);
});

test('activities.add refuses a deal that does not exist', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('activities.add', { dealId: 'no-such-deal', note: 'x' })");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'NOT_FOUND');
});

test('pipeline.lossAnalysis reports win/loss counts, reason breakdown, and average cycle', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  run("Db.create('Deals', { title: 'D1', value: 80000, stage: 'Won' })");
  run("Db.create('Deals', { title: 'D2', value: 40000, stage: 'Lost', lostReason: 'Price too high' })");
  run("Db.create('Deals', { title: 'D3', value: 30000, stage: 'Lost', lostReason: 'Competitor' })");

  const res = run("api('pipeline.lossAnalysis', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.wonCount, 1);
  assert.equal(res.data.lostCount, 2);
  assert.equal(res.data.winRate, 33);
  assert.equal(res.data.wonValue, 80000);
  assert.equal(res.data.lostValue, 70000);
  assert.equal(res.data.lossReasons['Price too high'], 1);
  assert.equal(res.data.lossReasons['Competitor'], 1);
});

test('customers.dealHistory aggregates deal count and lifetime value', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const custId = run("Db.create('Customers', { name: 'Acme Corp', email: 'acme@example.com' }).id");

  run(`Db.create('Deals', { title: 'Phase 1', customerId: '${custId}', value: 60000, stage: 'Won' })`);
  run(`Db.create('Deals', { title: 'Phase 2', customerId: '${custId}', value: 90000, stage: 'Proposal' })`);

  const res = run(`api('customers.dealHistory', { customerId: '${custId}' })`);
  assert.equal(res.ok, true);
  assert.equal(res.data.totalDeals, 2);
  assert.equal(res.data.wonDeals, 1);
  assert.equal(res.data.lifetimeValue, 60000);
  assert.equal(res.data.openPipeline, 90000);
});

test('seedSampleData populates rich realistic demo data for checking', () => {
  const { run } = loadGs(FILES, { activeUser: () => 'owner@example.com' });
  run('setupDatabase()');
  const res = run("api('demo.seed', {})");
  assert.equal(res.ok, true);
  assert.equal(res.data.seeded.customers, 5);
  assert.equal(res.data.seeded.deals, 6);
  assert.equal(res.data.seeded.activities, 4);

  const deals = run("Db.query('Deals', {}).rows");
  assert.equal(deals.length, 6);

  const metrics = run("api('pipeline.metrics')");
  assert.equal(metrics.ok, true);
  assert.ok(metrics.data.pipelineValue > 0);
  assert.equal(metrics.data.wonDeals, 1);

  // Made-up data must not look like (or reach) a real business or person.
  const customers = run("Db.all('Customers')");
  assert.ok(customers.every(c => /\.example$/.test(c.email)), 'demo emails use the reserved .example domain');
  assert.ok(customers.every(c => !c.phone), 'no demo phone numbers');
});

test('demo.seed is for admins only', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');
  run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  user = 'editor@example.com';
  const res = run("api('demo.seed', {})");
  assert.equal(res.ok, false);
  assert.equal(res.error.code, 'FORBIDDEN');
  assert.equal(run("Db.all('Customers').length"), 0);
});

test('web-app visitors cannot run the set-up functions through google.script.run', () => {
  // A fresh install: _Users is still empty. The page can call any global without a trailing "_",
  // and in an "execute as me" web app it runs as the owner (Session.getEffectiveUser).
  let user = 'visitor@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase_()'); // sheets exist, nobody is admin yet
  for (const fn of ['setupDatabase()', 'seedSampleData()', "seedSampleData({ email: 'visitor@example.com', role: 'admin' })", 'installTriggers()']) {
    assert.throws(() => run(fn), /Only the app owner or an admin/, fn + ' is refused for a visitor');
  }
  assert.equal(run("Auth.roleFor('visitor@example.com')"), 'none', 'the visitor did not make themselves admin');
  assert.equal(run("Db.all('Customers').length"), 0, 'no demo data written');

  user = ''; // Google hides the email of most "execute as me" visitors
  assert.throws(() => run('setupDatabase()'), /Only the app owner or an admin/);

  user = 'owner@example.com'; // the owner, in the editor or the spreadsheet menu
  run('setupDatabase()');
  assert.equal(run("Auth.roleFor('owner@example.com')"), 'admin', 'the owner becomes the first admin');
  run("Db.create('Users', { email: 'editor@example.com', role: 'editor', active: true })");
  user = 'editor@example.com';
  assert.throws(() => run('installTriggers()'), /Only the app owner or an admin/, 'an editor is refused too');
});

test('followups.whatsapp formats pre-drafted click-to-chat links with custom phone or customer phone', () => {
  let user = 'owner@example.com';
  const { run } = loadGs(FILES, { activeUser: () => user });
  seed(run);
  const cust = run("Db.create('Customers', { name: 'Priya Sharma', email: 'priya@example.com', phone: '+91 98765 43210' })");
  const deal = run("Db.create('Deals', { title: 'Cloud CRM Suite', customerId: '" + cust.id + "', value: 150000, stage: 'Proposal' })");

  user = 'asha@example.com';
  const res = run("api('followups.whatsapp', { dealId: '" + deal.id + "' })");
  assert.equal(res.ok, true);
  assert.equal(res.data.phone, '919876543210');
  assert.match(res.data.text, /Hello Priya/);
  assert.match(res.data.text, /Cloud CRM Suite/);
  assert.match(res.data.text, /1,50,000/);
  assert.match(res.data.url, /^https:\/\/wa\.me\/919876543210\?text=/);

  // Custom phone override and stage
  const res2 = run("api('followups.whatsapp', { dealId: '" + deal.id + "', phone: '+91 99999 88888', kind: 'intro' })");
  assert.equal(res2.ok, true);
  assert.equal(res2.data.phone, '919999988888');
  assert.match(res2.data.text, /convenient time today/);
});
