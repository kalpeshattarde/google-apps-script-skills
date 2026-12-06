/**
 * End-to-end test of the Apps Script engine against in-memory Sheets/Gmail mocks (run: npm test).
 * Walks one campaign through setup → test mode → live batch → bumps → replies → branch reply → breakup → digest.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createGasEnvironment, MockSheet, MockSpreadsheet, ME } = require('./gas-mock');

const HEADERS = ['Lead ID', 'Clean Company Name', 'First Name (Extracted)', 'Country (Standardized)', 'Lead Segment / Niche',
  'Email (Standardized)', 'Phone (Standardized)', 'Email 1 Subject', 'Email 1 Body', 'Follow-up: Ignored (Bump)',
  'Email 4 Body (Breakup)', 'Follow-up: Want to know more', 'Follow-up: Said No / Not now', 'Personalized Cold DM (LinkedIn/IG/WhatsApp)'];

function lead(id, company, country, email, phone) {
  return [id, company, '', country, 'E-commerce & retail', email, phone,
    'quick question for ' + company, 'hey,\n\nemail one for ' + company + '\n\nAlex', 'hey,\n\nquick bump for ' + company,
    'hey,\n\nlast note for ' + company, 'hey,\n\nmore info for ' + company, 'hey,\n\nno worries ' + company, 'hey — dm for ' + company];
}

function isDate(v) {
  return Object.prototype.toString.call(v) === '[object Date]';
}

function assertNoDates(value, where) {
  if (isDate(value)) assert.fail('google.script.run cannot return Date objects (found one in ' + where + ')');
  if (value && typeof value === 'object') Object.keys(value).forEach(k => assertNoDates(value[k], where + '.' + k));
}

/** Calls the router like google.script.run does: no Dates allowed, result serialised. */
function call(env, action, payload) {
  const res = env.api(action, payload);
  assertNoDates(res, action);
  return JSON.parse(JSON.stringify(res));
}

function ok(env, action, payload) {
  const res = call(env, action, payload);
  assert.ok(res.success, action + ' failed: ' + res.error);
  return res.data;
}

function setSetting(env, key, value) {
  const sheet = env.ss.getSheetByName('Settings');
  const row = sheet.data.findIndex(r => r[0] === key);
  assert.ok(row > 0, 'setting ' + key + ' exists');
  sheet.data[row][1] = value;
}

function colOf(env, header) {
  return env.ss.getSheetByName('Master Leads').data[0].indexOf(header);
}

function cell(env, leadId, header) {
  const sheet = env.ss.getSheetByName('Master Leads');
  const row = sheet.data.find(r => r[0] === leadId);
  const v = row[colOf(env, header)];
  return v === undefined ? '' : v; // Sheets returns '' for empty cells
}

function setCell(env, leadId, header, value) {
  const sheet = env.ss.getSheetByName('Master Leads');
  sheet.data.find(r => r[0] === leadId)[colOf(env, header)] = value;
}

const daysAgo = n => new Date(Date.now() - n * 86400000);

test('full campaign lifecycle', () => {
  const env = createGasEnvironment();
  env.ss.sheets.push(new MockSheet('Leads Import', [
    HEADERS,
    lead('LEAD-1', 'Alpha Apparel', 'India', 'support@alpha.in;priya@alpha.in', '919800012345.0'),
    lead('LEAD-2', 'Beta Realty', 'United Arab Emirates', 'info@beta.ae', '+971 4 555 0100'),
    lead('LEAD-3', 'Gamma Group', 'Australia', 'hello@gamma.com.au', ''),
    lead('LEAD-4', 'Delta Foods', 'India', 'Not listed', ''),
    lead('LEAD-5', 'Alpha Apparel Dup', 'India', 'priya@alpha.in', ''),
    lead('LEAD-6', 'Epsilon Tech', 'India', 'ceo@epsilon.in', '')
  ], HEADERS.length)); // grid exactly as wide as the data, like a fresh import

  // --- Setup (run from the editor: no UI available) ---
  env.exec('setupDatabase()');
  allDayWindow(env);
  const leads = env.ss.getSheetByName('Master Leads');
  assert.ok(leads, 'first tab renamed to Master Leads');
  ['Email Status', 'Send To Email', 'WhatsApp Number', 'Gmail Thread ID', 'Branch Reply Sent'].forEach(h =>
    assert.ok(leads.data[0].includes(h), 'tracking column ' + h));
  assert.strictEqual(cell(env, 'LEAD-1', 'Send To Email'), 'priya@alpha.in');
  assert.strictEqual(cell(env, 'LEAD-1', 'WhatsApp Number'), '919800012345');
  assert.strictEqual(cell(env, 'LEAD-4', 'Send To Email'), '');
  assert.ok(env.ss.getSheetByName('Settings') && env.ss.getSheetByName('CampaignSends'));
  assert.strictEqual(env.props.SPREADSHEET_ID, 'SPREADSHEET-1');
  assert.ok(env.logs.some(l => /Setup Complete/.test(l)), 'setup reports via Logger when no UI');

  // Setup is safe to re-run
  env.exec('setupDatabase()');
  assert.strictEqual(leads.data[0].filter(h => h === 'Email Status').length, 1);

  let dash = ok(env, 'getDashboard');
  assert.strictEqual(dash.settings.testMode, true);
  assert.strictEqual(dash.overview.total, 6);
  assert.strictEqual(dash.overview.noEmail, 1);
  assert.deepStrictEqual(dash.countries.sort(), ['Australia', 'India', 'United Arab Emirates']);

  // --- TEST MODE: previews to me only, capped at 3, no state change ---
  let res = ok(env, 'sendBatch', { batchSize: 30 });
  assert.strictEqual(res.sentCount, 3);
  assert.strictEqual(res.testMode, true);
  assert.ok(env.mailbox.sentLog.every(m => m.to === ME));
  assert.ok(env.mailbox.sentLog[0].subject.startsWith('[TEST → priya@alpha.in] quick question for Alpha Apparel'));
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), '');
  assert.strictEqual(env.props[Object.keys(env.props).find(k => k.startsWith('SENT_COUNT_'))], undefined, 'test sends do not use the daily limit');

  const seq = ok(env, 'testSequence');
  assert.strictEqual(seq.threaded, true);
  assert.strictEqual(seq.to, ME);

  // --- Go live ---
  setSetting(env, 'TEST_MODE', 'FALSE');
  env.mailbox.sentLog.length = 0;
  res = ok(env, 'sendBatch', { batchSize: 30 });
  assert.strictEqual(res.sentCount, 4, 'LEAD-1,2,3,6 sent');
  assert.strictEqual(res.skippedDuplicates, 1, 'LEAD-5 shares LEAD-1 address');
  assert.deepStrictEqual(env.mailbox.sentLog.map(m => m.to), ['priya@alpha.in', 'info@beta.ae', 'hello@gamma.com.au', 'ceo@epsilon.in']);
  assert.ok(env.mailbox.sentLog[0].body.includes('email one for Alpha Apparel'));
  assert.ok(/reply "no thanks"/.test(env.mailbox.sentLog[0].body), 'opt-out line appended');
  assert.ok(/^"Alex Morgan \| Example Studio" <me@akhq.test>$/.test(env.mailbox.sentLog[0].from));
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'SENT_E1');
  assert.strictEqual(cell(env, 'LEAD-5', 'Email Status'), 'DUPLICATE');
  assert.ok(isDate(cell(env, 'LEAD-1', 'Last Contact Date')));
  const thread1 = cell(env, 'LEAD-1', 'Gmail Thread ID');
  assert.ok(env.mailbox.threads[thread1]);
  assert.strictEqual(ok(env, 'getDashboard').settings.sendsToday, 4);

  // Nothing READY is left, and nothing is due yet
  assert.strictEqual(ok(env, 'sendBatch', { batchSize: 30 }).sentCount, 0);
  assert.strictEqual(ok(env, 'runFollowUps').dueCount, 0);

  // --- Day 4: Beta replies "not interested" before the scan runs ---
  ['LEAD-1', 'LEAD-2', 'LEAD-3', 'LEAD-6'].forEach(id => setCell(env, id, 'Last Contact Date', daysAgo(4)));
  const thread2 = cell(env, 'LEAD-2', 'Gmail Thread ID');
  env.mailbox.injectReply(thread2, {
    from: 'Omar <info@beta.ae>', subject: 'Re: quick question for Beta Realty', date: daysAgo(1),
    body: 'Not interested, thanks.\n\nOn Mon, 2 Nov 2026 at 9:00 AM Alex <me@akhq.test> wrote:\n> tell me a time where we can talk'
  });

  env.mailbox.sentLog.length = 0;
  res = ok(env, 'runFollowUps');
  assert.strictEqual(res.dueCount, 4);
  assert.strictEqual(res.bumps, 3);
  assert.strictEqual(res.skippedReplied, 1, 'Beta replied, so no bump');
  const bump = env.mailbox.sentLog.find(m => m.to === 'priya@alpha.in');
  assert.strictEqual(bump.threadId, thread1, 'bump is in the Email 1 thread');
  assert.strictEqual(bump.subject, 'Re: quick question for Alpha Apparel');
  assert.strictEqual(bump.headers['in-reply-to'], env.mailbox.threads[thread1].messages[0].messageIdHeader);
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'SENT_BUMP');
  assert.strictEqual(cell(env, 'LEAD-2', 'Email Status'), 'SENT_E1');

  // --- Replies: Beta (no, in thread), Gamma founder (new thread, matched by domain),
  //     Epsilon bounce, Alpha out-of-office ---
  env.mailbox.injectReply(null, {
    from: 'Sam <sam@gamma.com.au>', subject: 'your email', date: daysAgo(0.5),
    body: 'Sounds interesting <b>really</b> — can we talk Thursday 3pm?'
  });
  env.mailbox.injectReply(cell(env, 'LEAD-6', 'Gmail Thread ID'), {
    from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', subject: 'Delivery Status Notification (Failure)',
    date: daysAgo(0.4), body: "Address not found. Your message wasn't delivered to ceo@epsilon.in"
  });
  env.mailbox.injectReply(thread1, {
    from: 'Priya <priya@alpha.in>', subject: 'Automatic reply: quick question for Alpha Apparel', date: daysAgo(0.3),
    body: 'I am out of office until Monday.'
  });

  const scan = ok(env, 'scanReplies');
  assert.strictEqual(scan.repliesFound.length, 2);
  assert.strictEqual(scan.bounces, 1);
  assert.strictEqual(scan.autoReplies, 1);
  assert.strictEqual(cell(env, 'LEAD-2', 'Email Status'), 'REPLIED_NO');
  assert.strictEqual(cell(env, 'LEAD-2', 'Response Snippet'), 'Not interested, thanks.');
  assert.strictEqual(cell(env, 'LEAD-3', 'Email Status'), 'REPLIED_MORE');
  assert.strictEqual(cell(env, 'LEAD-6', 'Email Status'), 'BOUNCED');
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'SENT_BUMP', 'auto-reply does not stop the cadence');
  assert.strictEqual(cell(env, 'LEAD-1', 'Reply Intent'), 'Auto-Reply');

  // Re-scanning never double-counts
  delete env.props.LAST_REPLY_SCAN_MS;
  assert.strictEqual(ok(env, 'scanReplies').repliesFound.length, 0);

  dash = ok(env, 'getDashboard');
  assert.strictEqual(dash.overview.needsAction, 2);
  assert.strictEqual(dash.overview.repliedMore, 1);
  assert.strictEqual(dash.overview.bounced, 1);
  const needs = ok(env, 'getLeads', { statusFilter: 'NEEDS_ACTION' });
  assert.deepStrictEqual(needs.leads.map(l => l.id), ['LEAD-3', 'LEAD-2'], 'newest reply first');

  // --- Branch replies ---
  const bad = call(env, 'sendBranchReply', { leadId: 'LEAD-1', branchType: 'MORE' });
  assert.strictEqual(bad.success, false);
  assert.ok(/only for leads who replied/.test(bad.error));

  env.mailbox.sentLog.length = 0;
  const branch = ok(env, 'sendBranchReply', { leadId: 'LEAD-3', branchType: 'MORE' });
  assert.strictEqual(branch.to, 'sam@gamma.com.au', 'answers the person who actually replied');
  const gammaReplyThread = cell(env, 'LEAD-3', 'Gmail Thread ID');
  assert.strictEqual(env.mailbox.sentLog[0].threadId, gammaReplyThread);
  assert.ok(env.mailbox.sentLog[0].body.includes('more info for Gamma Group'));
  assert.ok(isDate(cell(env, 'LEAD-3', 'Branch Reply Sent')));
  assert.strictEqual(ok(env, 'getDashboard').overview.needsAction, 1);

  // --- Day 13: breakup goes to Alpha despite the (processed) out-of-office ---
  setCell(env, 'LEAD-1', 'Last Contact Date', daysAgo(9));
  env.mailbox.sentLog.length = 0;
  res = ok(env, 'runFollowUps');
  assert.strictEqual(res.breakups, 1);
  assert.strictEqual(env.mailbox.sentLog[0].threadId, thread1);
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'SENT_BREAKUP');

  // --- Lead detail + manual status ---
  const detail = ok(env, 'getLeadDetail', { leadId: 'LEAD-2' });
  assert.strictEqual(detail.status, 'REPLIED_NO');
  assert.ok(detail.threadUrl.includes(thread2));
  assert.strictEqual(call(env, 'updateLeadStatus', { leadId: 'LEAD-4', newStatus: 'SENT_E1' }).success, false);
  assert.strictEqual(ok(env, 'updateLeadStatus', { leadId: 'LEAD-5', newStatus: 'DO_NOT_CONTACT' }).newStatus, 'DO_NOT_CONTACT');

  // --- Daily sweep + digest ---
  const sweep = ok(env, 'runDailySweep');
  assert.strictEqual(sweep.success, true, JSON.stringify(sweep.errors));
  const digest = env.mailAppSent[env.mailAppSent.length - 1];
  assert.strictEqual(digest.to, ME);
  assert.ok(/1 need you/.test(digest.subject), digest.subject);
  assert.ok(digest.htmlBody.includes('Beta Realty'));
  assert.ok(!digest.htmlBody.includes('<b>really</b>'), 'reply text is HTML-escaped in the digest');

  // --- Daily send limit ---
  setSetting(env, 'DAILY_SEND_LIMIT', String(ok(env, 'getDashboard').settings.sendsToday));
  ok(env, 'updateLeadStatus', { leadId: 'LEAD-5', newStatus: 'READY' });
  setCell(env, 'LEAD-5', 'Send To Email', 'other@alpha.in');
  res = ok(env, 'sendBatch', { batchSize: 5 });
  assert.strictEqual(res.sentCount, 0);
  assert.ok(/allowance is used up/i.test(res.message), res.message);

  // --- Nothing was scheduled along the way; the daily digest is opt-in ---
  assert.deepStrictEqual(env.triggers, [], 'no trigger is ever installed without being asked');
  env.exec('installDailyTrigger()');
  env.exec('installDailyTrigger()');
  assert.deepStrictEqual(env.triggers.map(t => t.getHandlerFunction()), ['dailyAutomatedSweepAndNotify'],
    'only the once-a-day digest, and re-scheduling does not duplicate it');
  assert.strictEqual(env.triggers[0].hour, 9);
  assert.strictEqual(env.triggers[0].minutes, undefined, 'no minute-interval trigger');
  assert.strictEqual(ok(env, 'getDashboard').settings.dailySweepScheduled, true);
  env.exec('uninstallTriggers()');
  assert.strictEqual(env.triggers.length, 0);
});

/** Environment with n READY leads (all India, unique addresses), already set up. */
/** Send window open all day, every day, so tests that send live don't depend on the time they run. */
function allDayWindow(env) {
  setSetting(env, 'SEND_WINDOW_START', '0');
  setSetting(env, 'SEND_WINDOW_END', '24');
  setSetting(env, 'SEND_DAYS', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat');
}

function campaignEnv(n, opts) {
  const env = createGasEnvironment();
  const rows = [HEADERS];
  for (let i = 1; i <= n; i++) rows.push(lead('LEAD-' + i, 'Company ' + i, 'India', 'founder' + i + '@company' + i + '.in', ''));
  env.ss.sheets.push(new MockSheet('Master Leads', rows, HEADERS.length));
  env.exec('setupDatabase_()');
  if (!(opts && opts.realWindow)) allDayWindow(env);
  return env;
}

test('warm-up ramp: 100 on day one, +100 per sending day, capped at DAILY_SEND_LIMIT', () => {
  const env = campaignEnv(3);
  let s = ok(env, 'getDashboard').settings;
  assert.strictEqual(s.dailyLimit, 1500);
  assert.strictEqual(s.dailyAllowance, 100);
  assert.strictEqual(s.warmupDay, 1);
  assert.strictEqual(s.warmupActive, true);

  // Three earlier days with sends → day 4 → 400
  env.props.WARMUP_ACTIVE_DAYS = '3';
  env.props.WARMUP_LAST_DAY = '20000101';
  s = ok(env, 'getDashboard').settings;
  assert.strictEqual(s.warmupDay, 4);
  assert.strictEqual(s.dailyAllowance, 400);

  // Sending today counts today once, and doesn't raise today's allowance
  setSetting(env, 'TEST_MODE', 'FALSE');
  ok(env, 'sendBatch', { batchSize: 2 });
  s = ok(env, 'getDashboard').settings;
  assert.strictEqual(env.props.WARMUP_ACTIVE_DAYS, '4');
  assert.strictEqual(s.dailyAllowance, 400);
  assert.strictEqual(s.sendsLeftToday, 398);

  env.props.WARMUP_ACTIVE_DAYS = '40';
  env.props.WARMUP_LAST_DAY = '20000101';
  assert.strictEqual(ok(env, 'getDashboard').settings.dailyAllowance, 1500, 'capped at the account limit');

  setSetting(env, 'WARMUP_START_PER_DAY', '0');
  s = ok(env, 'getDashboard').settings;
  assert.strictEqual(s.dailyAllowance, 1500);
  assert.strictEqual(s.warmupActive, false);
});

test('no timers: the old 10-minute auto-send trigger removes itself, setup cleans it up, and the old setting is retired', () => {
  const env = campaignEnv(4);
  setSetting(env, 'TEST_MODE', 'FALSE');
  const legacy = () => env.exec('ScriptApp.newTrigger("autoSendTick").timeBased().everyMinutes(10).create()');

  // A project upgraded from the old version still has the 10-minute trigger: when it fires it sends nothing and deletes itself.
  legacy();
  const r = env.exec('JSON.parse(JSON.stringify(autoSendTick()))');
  assert.strictEqual(r.ran, false);
  assert.strictEqual(r.removedTriggers, 1);
  assert.deepStrictEqual(env.triggers, []);
  assert.strictEqual(env.mailbox.sentLog.length, 0, 'the old trigger never emails anyone');

  // Setup (also run by the self-test) removes it too, and marks AUTO_SEND_ENABLED as unused in the Settings sheet.
  legacy();
  const settings = env.ss.getSheetByName('Settings');
  settings.appendRow(['AUTO_SEND_ENABLED', 'TRUE', 'TRUE = every 10 minutes…']);
  assert.strictEqual(env.exec('setupDatabase_()').removedTimers, 1);
  assert.deepStrictEqual(env.triggers, []);
  const row = settings.data.find(x => x[0] === 'AUTO_SEND_ENABLED');
  assert.strictEqual(row[1], '');
  assert.match(row[2], /No longer used/);

  // Turning things on and off from the dashboard never schedules anything.
  ok(env, 'updateSetting', { key: 'TEST_MODE', value: true });
  ok(env, 'updateSetting', { key: 'PAUSED', value: true });
  ok(env, 'updateSetting', { key: 'PAUSED', value: false });
  ok(env, 'saveSettings', { values: { DIGEST_HOUR: '8' } });
  assert.deepStrictEqual(env.triggers, [], 'switches and settings never install a trigger');
  assert.strictEqual(ok(env, 'getDashboard').settings.dailySweepScheduled, false);
});

test('dashboard toggles: go live; auto-send is gone; the daily digest is opt-in and can be switched off', () => {
  const env = campaignEnv(2);
  assert.strictEqual(ok(env, 'updateSetting', { key: 'TEST_MODE', value: false }).value, false);
  assert.strictEqual(ok(env, 'getDashboard').settings.testMode, false);
  assert.match(call(env, 'updateSetting', { key: 'AUTO_SEND_ENABLED', value: true }).error, /cannot be changed/);
  assert.strictEqual(call(env, 'updateSetting', { key: 'DAILY_SEND_LIMIT', value: '99999' }).success, false);

  const on = ok(env, 'setDailySweep', { on: true });
  assert.deepStrictEqual(on, { scheduled: true, hour: 9 });
  assert.deepStrictEqual(env.triggers.map(t => [t.getHandlerFunction(), t.hour, t.minutes]), [['dailyAutomatedSweepAndNotify', 9, undefined]]);
  ok(env, 'saveSettings', { values: { DIGEST_HOUR: '7' } });
  assert.strictEqual(env.triggers[0].hour, 7, 'a new digest hour re-schedules the digest you turned on');
  assert.strictEqual(ok(env, 'setDailySweep', { on: false }).scheduled, false);
  assert.deepStrictEqual(env.triggers, []);
});

test('self-test passes end-to-end, writes the SelfTest sheet, and schedules nothing', () => {
  const env = campaignEnv(3);
  const res = ok(env, 'selfTest');
  const failures = res.rows.filter(r => r[1] !== 'PASS');
  assert.deepStrictEqual(failures, [], JSON.stringify(failures));
  const sheet = env.ss.getSheetByName('SelfTest');
  assert.ok(sheet.data.some(r => r[0] === 'Thread headers' && r[1] === 'PASS'));
  assert.ok(sheet.data.some(r => r[0] === 'Scheduled runs' && /Nothing is scheduled/.test(r[2])));
  assert.strictEqual(env.mailbox.sentLog.length, 2, 'only the 2 test emails to me were sent');
  assert.ok(env.mailbox.sentLog.every(m => m.to === ME));
  assert.deepStrictEqual(env.triggers, [], 'the self-test no longer installs triggers');
});

test('manual batch stops cleanly at the run time budget', () => {
  const env = campaignEnv(5);
  setSetting(env, 'TEST_MODE', 'FALSE');
  const res = JSON.parse(JSON.stringify(env.exec('sendInitialEmails_({ batchSize: 5, deadline: Date.now() - 1 })')));
  assert.strictEqual(res.sentCount, 0);
  assert.strictEqual(res.stoppedEarly, true);
  assert.ok(/6-minute/.test(res.message));
});

test('copy update: new copy for uncontacted leads only, matched by Lead ID, tracking untouched', () => {
  const env = campaignEnv(3);
  setCell(env, 'LEAD-2', 'Email Status', 'SENT_E1');
  setCell(env, 'LEAD-2', 'Gmail Thread ID', 'thread-x');

  // Rebuilt sheet: different row order, an extra lead, and no tracking columns.
  const SRC_ID = 'REBUILT-SHEET-0123456789';
  const fresh = id => [id, 'Company', '', 'India', 'E-commerce & retail', 'x@y.in', '', 'quick question for ' + id,
    'hey,\n\nNEW email one for ' + id, 'hey,\n\nquick bump for ' + id, 'hey,\n\nlast note', 'NEW more info for ' + id, 'no worries', 'dm'];
  const src = new MockSpreadsheet(SRC_ID);
  src.sheets.push(new MockSheet('Master Leads', [HEADERS, fresh('LEAD-3'), fresh('LEAD-9'), fresh('LEAD-2'), fresh('LEAD-1')], HEADERS.length));
  env.addSpreadsheet(src);

  const run = arg => JSON.parse(JSON.stringify(env.exec('updateCopyFromSheet_(' + JSON.stringify(arg) + ')')));
  const res = run('https://docs.google.com/spreadsheets/d/' + SRC_ID + '/edit#gid=0');
  assert.strictEqual(res.updated, 2);
  assert.strictEqual(res.skippedContacted, 1);
  assert.strictEqual(res.notInSource, 0);
  assert.ok(res.columns.includes('Email 1 Body') && res.columns.includes('Follow-up: Want to know more'));

  assert.match(cell(env, 'LEAD-1', 'Email 1 Body'), /NEW email one for LEAD-1/);
  assert.match(cell(env, 'LEAD-3', 'Follow-up: Want to know more'), /NEW more info for LEAD-3/);
  assert.match(cell(env, 'LEAD-2', 'Email 1 Body'), /email one for Company 2/, 'contacted lead keeps the copy it was sent');
  assert.strictEqual(cell(env, 'LEAD-2', 'Email Status'), 'SENT_E1');
  assert.strictEqual(cell(env, 'LEAD-2', 'Gmail Thread ID'), 'thread-x');

  const again = run(SRC_ID);
  assert.strictEqual(again.updated, 0);
  assert.strictEqual(again.unchanged, 2);

  env.ss.id = 'LIVE-SHEET-0123456789abcdef';
  assert.throws(() => env.exec('updateCopyFromSheet_("https://docs.google.com/spreadsheets/d/LIVE-SHEET-0123456789abcdef/edit")'), /That's this sheet/);
  assert.throws(() => env.exec('updateCopyFromSheet_("not a link")'), /doesn't look like/);
});

// ---------- send window in each lead's local time ----------

test('send window applies in each lead\'s own time zone: live email only reaches leads inside it', () => {
  const env = createGasEnvironment();
  env.ss.sheets.push(new MockSheet('Master Leads', [HEADERS,
    lead('LEAD-1', 'Mumbai Co', 'India', 'a@mumbai.in', ''),
    lead('LEAD-2', 'Dubai Co', 'United Arab Emirates', 'b@dubai.ae', ''),
    lead('LEAD-3', 'Sydney Co', 'Australia', 'c@sydney.com.au', ''),
    lead('LEAD-4', 'Pune Co', 'India', 'd@pune.in', '')], HEADERS.length));
  env.exec('setupDatabase_()');
  // Window = the current India hour + 1: open in India, closed in Dubai (1.5 h behind) and Sydney (4.5-5.5 h ahead).
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hourCycle: 'h23' }).format(new Date())) % 24;
  setSetting(env, 'SEND_WINDOW_START', String(h));
  setSetting(env, 'SEND_WINDOW_END', String(Math.min(24, h + 2)));
  setSetting(env, 'SEND_DAYS', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat');

  assert.strictEqual(ok(env, 'sendBatch', { batchSize: 3 }).sentCount, 3, 'TEST_MODE previews ignore the window');

  setSetting(env, 'TEST_MODE', 'FALSE');
  env.mailbox.sentLog.length = 0;
  const res = ok(env, 'sendBatch', { batchSize: 10 });
  assert.strictEqual(res.sentCount, 2);
  assert.strictEqual(res.skippedOutsideWindow, 2);
  assert.match(res.message, /2 READY lead\(s\) skipped/);
  assert.deepStrictEqual(env.mailbox.sentLog.map(m => m.to).sort(), ['a@mumbai.in', 'd@pune.in']);

  const one = call(env, 'sendInitialToLead', { leadId: 'LEAD-2' });
  assert.strictEqual(one.success, false);
  assert.match(one.error, /for LEAD-2 \(Asia\/Dubai\)\. Emails go out \d{1,2}:\d\d [AP]M-(\d{1,2}:\d\d [AP]M|24:00) in their time/);

  // Follow-ups wait for the lead's window too.
  setCell(env, 'LEAD-1', 'Last Contact Date', daysAgo(4));
  setCell(env, 'LEAD-3', 'Email Status', 'SENT_E1');
  setCell(env, 'LEAD-3', 'Last Contact Date', daysAgo(4));
  const fu = ok(env, 'runFollowUps');
  assert.strictEqual(fu.bumps, 1);
  assert.strictEqual(fu.skippedOutsideWindow, 1);

  const win = ok(env, 'getDashboard').settings.sendWindow;
  assert.deepStrictEqual(win.zones.map(z => z.label).sort(), ['Dubai', 'Kolkata', 'Sydney']);
  assert.ok(win.zones.find(z => z.label === 'Kolkata').open);
  assert.ok(!win.zones.find(z => z.label === 'Dubai').open && !win.zones.find(z => z.label === 'Sydney').open);
});

test('settings: the old 9-19 window (script time) moves to 10-15 in the lead\'s local time; edited hours are kept', () => {
  const env = campaignEnv(1, { realWindow: true });
  const settings = env.ss.getSheetByName('Settings');
  const row = key => settings.data.find(r => r[0] === key);
  assert.deepStrictEqual([row('SEND_WINDOW_START')[1], row('SEND_WINDOW_END')[1]], ['10:00 AM', '3:00 PM'], 'new sheets start at 10:00 AM-3:00 PM');

  const makeOld = (start, end) => {
    row('SEND_WINDOW_START').splice(1, 2, start, 'Auto-send starts at this hour (0-23, script time zone)');
    row('SEND_WINDOW_END').splice(1, 2, end, 'Auto-send stops at this hour (0-23, script time zone)');
  };
  makeOld('9', '19');
  env.exec('setupDatabase_()');
  assert.deepStrictEqual([row('SEND_WINDOW_START')[1], row('SEND_WINDOW_END')[1]], ['10:00 AM', '3:00 PM']);
  assert.match(row('SEND_WINDOW_START')[2], /LEAD'S local time/);

  makeOld('8', '18');
  env.exec('setupDatabase_()');
  assert.deepStrictEqual([row('SEND_WINDOW_START')[1], row('SEND_WINDOW_END')[1]], ['8', '18'], 'edited hours are kept');
  assert.match(row('SEND_WINDOW_END')[2], /LEAD'S local time/);
});

test('send window can be changed from the dashboard or by typing times in the Settings sheet', () => {
  const env = campaignEnv(1, { realWindow: true });
  const settings = env.ss.getSheetByName('Settings');
  const value = key => settings.data.find(r => r[0] === key)[1];
  let win = ok(env, 'getDashboard').settings.sendWindow;
  assert.deepStrictEqual([win.startText, win.endText, win.startHHMM, win.endHHMM], ['10:00 AM', '3:00 PM', '10:00', '15:00']);
  assert.deepStrictEqual(win.dayList, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);

  // Dashboard: the time pickers send 24-hour "HH:MM"; Settings get friendly text back.
  win = ok(env, 'updateSendWindow', { start: '10:30', end: '14:45', days: ['Fri', 'Mon', 'Wed'] });
  assert.deepStrictEqual([win.startText, win.endText, win.days], ['10:30 AM', '2:45 PM', 'Mon,Wed,Fri']);
  assert.deepStrictEqual([value('SEND_WINDOW_START'), value('SEND_WINDOW_END'), value('SEND_DAYS')], ['10:30 AM', '2:45 PM', 'Mon,Wed,Fri']);
  assert.strictEqual(env.exec('windowText_()'), '10:30 AM-2:45 PM');

  // Bad input is refused and nothing changes.
  [[{ start: '15:00', end: '10:00', days: ['Mon'] }, /start time must be before the end/],
    [{ start: '10:00', end: '15:00', days: [] }, /at least one day/],
    [{ start: 'noon', end: '15:00', days: ['Mon'] }, /times like 10:00 AM/]].forEach(([p, re]) => {
    const res = call(env, 'updateSendWindow', p);
    assert.strictEqual(res.success, false);
    assert.match(res.error, re);
  });
  assert.strictEqual(value('SEND_WINDOW_START'), '10:30 AM');

  // Settings sheet: any of these formats work; nonsense falls back to 10:00 AM-3:00 PM and is flagged.
  setSetting(env, 'SEND_WINDOW_START', '9:15 am');
  setSetting(env, 'SEND_WINDOW_END', '16:00');
  win = ok(env, 'getDashboard').settings.sendWindow;
  assert.deepStrictEqual([win.startText, win.endText, win.valid], ['9:15 AM', '4:00 PM', true]);
  setSetting(env, 'SEND_WINDOW_END', 'later');
  win = ok(env, 'getDashboard').settings.sendWindow;
  assert.deepStrictEqual([win.startText, win.endText, win.valid], ['10:00 AM', '3:00 PM', false]);
});

// ---------- dashboard controls ----------

test('settings editor: every key setting is editable, values are checked, and a bad value changes nothing', () => {
  const env = campaignEnv(1);
  const list = ok(env, 'getSettings');
  ['DAILY_SEND_LIMIT', 'WARMUP_START_PER_DAY', 'DEFAULT_BATCH_SIZE', 'BUMP_DELAY_DAYS', 'BREAKUP_DELAY_DAYS', 'SENDER_NAME', 'OPT_OUT_LINE',
    'DIGEST_HOUR', 'DIGEST_NOTIFY_EMAIL'].forEach(k => assert.ok(list.some(s => s.key === k), k + ' is editable'));
  assert.ok(list.find(s => s.key === 'DAILY_SEND_LIMIT').description.length > 10, 'each comes with its description');

  const saved = ok(env, 'saveSettings', { values: { DAILY_SEND_LIMIT: '250', BUMP_DELAY_DAYS: '4', SENDER_NAME: 'Alex | Example Studio', OPT_OUT_LINE: '' } });
  assert.deepStrictEqual(saved.changed.sort(), ['BUMP_DELAY_DAYS', 'DAILY_SEND_LIMIT', 'OPT_OUT_LINE', 'SENDER_NAME']);
  assert.strictEqual(env.exec('settingNum_("DAILY_SEND_LIMIT")'), 250);
  assert.strictEqual(ok(env, 'getDashboard').settings.bumpDays, 4);

  [[{ DEFAULT_BATCH_SIZE: '500' }, /between 1 and 100/], [{ DIGEST_NOTIFY_EMAIL: 'not-an-email' }, /isn't an email/],
    [{ SENDER_NAME: '' }, /can't be empty/], [{ BUMP_DELAY_DAYS: '3.5' }, /whole number/], [{ TEST_MODE: 'FALSE' }, /cannot be changed here/]]
    .forEach(([values, re]) => {
      const res = call(env, 'saveSettings', { values: Object.assign({ DAILY_SEND_LIMIT: '999' }, values) });
      assert.strictEqual(res.success, false, JSON.stringify(values));
      assert.match(res.error, re);
    });
  assert.strictEqual(env.exec('settingNum_("DAILY_SEND_LIMIT")'), 250, 'nothing saved when any value is bad');

  // A new digest hour re-creates the daily trigger at that hour (when you scheduled it).
  env.exec('scheduleDailySweep_()');
  ok(env, 'saveSettings', { values: { DIGEST_HOUR: '7' } });
  assert.strictEqual(env.triggers.find(t => t.getHandlerFunction() === 'dailyAutomatedSweepAndNotify').hour, 7);
});

test('edit a lead\'s emails in the dashboard: saved to the sheet and used for the next send', () => {
  const env = campaignEnv(2);
  const before = ok(env, 'getLeadDetail', { leadId: 'LEAD-1' });
  assert.strictEqual(before.raw.e1, 'hey,\n\nemail one for Company 1\n\nAlex', 'raw copy without the opt-out line');

  const res = ok(env, 'updateLeadCopy', { leadId: 'LEAD-1', field: 'e1', value: 'hi Priya,\r\n\r\nrewritten by hand — for Company 1\n\nAlex\n\n' });
  assert.match(res.warnings.join(' '), /em\/en dash/);
  assert.strictEqual(cell(env, 'LEAD-1', 'Email 1 Body'), 'hi Priya,\n\nrewritten by hand — for Company 1\n\nAlex');
  ok(env, 'updateLeadCopy', { leadId: 'LEAD-1', field: 'subject', value: 'a better subject' });
  assert.strictEqual(cell(env, 'LEAD-1', 'Email 1 Subject'), 'a better subject');

  [[{ field: 'subject', value: 'two\nlines' }, /one line/], [{ field: 'e1', value: '   ' }, /can't be empty/], [{ field: 'status', value: 'SENT_E1' }, /can't be edited/]]
    .forEach(([p, re]) => assert.match(call(env, 'updateLeadCopy', Object.assign({ leadId: 'LEAD-1' }, p)).error, re));

  ok(env, 'sendBatch', { batchSize: 1 });
  assert.match(env.mailbox.sentLog[0].subject, /a better subject$/);
  assert.match(env.mailbox.sentLog[0].body, /rewritten by hand/);
});

test('pause stops every send to leads (but not replies to people who answered); targeting switches off countries and niches', () => {
  const env = createGasEnvironment();
  const H = HEADERS;
  const row = (id, country, niche, email) => { const r = lead(id, 'Co ' + id, country, email, ''); r[H.indexOf('Lead Segment / Niche')] = niche; return r; };
  env.ss.sheets.push(new MockSheet('Master Leads', [H,
    row('LEAD-1', 'India', 'Travel, events & moving', 'a@one.in'), row('LEAD-2', 'India', 'Real estate', 'b@two.in'),
    row('LEAD-3', 'United Arab Emirates', 'Real estate', 'c@three.ae'), row('LEAD-4', 'Australia', 'Software & IT', 'd@four.au')], H.length));
  env.exec('setupDatabase_()');
  allDayWindow(env);
  setSetting(env, 'TEST_MODE', 'FALSE');

  // Pause
  ok(env, 'updateSetting', { key: 'PAUSED', value: true });
  assert.strictEqual(ok(env, 'getDashboard').settings.paused, true);
  let res = ok(env, 'sendBatch', { batchSize: 10 });
  assert.strictEqual(res.sentCount, 0);
  assert.match(res.message, /paused/);
  assert.match(call(env, 'sendInitialToLead', { leadId: 'LEAD-1' }).error, /paused/);
  assert.strictEqual(ok(env, 'runFollowUps').sentCount, 0);
  assert.strictEqual(env.mailbox.sentLog.length, 0);
  ok(env, 'updateSetting', { key: 'PAUSED', value: false });

  // Targeting: no India, no "Software & IT" (niche names may contain commas, so the list uses ";").
  const t = ok(env, 'saveTargeting', { skipCountries: ['India'], skipNiches: ['Software & IT', 'Travel, events & moving'] });
  assert.deepStrictEqual(t.skipNiches, ['Software & IT', 'Travel, events & moving']);
  const dash = ok(env, 'getDashboard').settings;
  assert.deepStrictEqual(dash.skipCountries, ['India']);
  assert.ok(dash.allNiches.includes('Travel, events & moving'));
  res = ok(env, 'sendBatch', { batchSize: 10 });
  assert.strictEqual(res.sentCount, 1);
  assert.strictEqual(res.skippedNotTargeted, 3);
  assert.deepStrictEqual(env.mailbox.sentLog.map(m => m.to), ['c@three.ae']);
  assert.match(call(env, 'sendInitialToLead', { leadId: 'LEAD-2' }).error, /switched off/);

  // Follow-ups respect targeting too.
  setCell(env, 'LEAD-4', 'Email Status', 'SENT_E1');
  setCell(env, 'LEAD-4', 'Last Contact Date', daysAgo(5));
  const fu = ok(env, 'runFollowUps');
  assert.strictEqual(fu.bumps, 0);
  assert.strictEqual(fu.skippedNotTargeted, 1);
});

test('bulk actions: Do Not Contact, reset to READY, and send Email 1 to the ticked leads only', () => {
  const env = campaignEnv(5);
  let res = ok(env, 'bulkAction', { leadIds: ['LEAD-1', 'LEAD-2', 'NOPE'], action: 'dnc' });
  assert.deepStrictEqual([res.updated, res.notFound], [2, 1]);
  assert.strictEqual(cell(env, 'LEAD-2', 'Email Status'), 'DO_NOT_CONTACT');

  res = ok(env, 'bulkAction', { leadIds: ['LEAD-2', 'LEAD-3'], action: 'ready' });
  assert.deepStrictEqual([res.updated, res.skipped], [1, 1], 'only Do Not Contact / Error / Duplicate leads are reset');
  assert.strictEqual(cell(env, 'LEAD-2', 'Email Status'), 'READY');

  setSetting(env, 'TEST_MODE', 'FALSE');
  res = ok(env, 'bulkAction', { leadIds: ['LEAD-1', 'LEAD-4', 'LEAD-5'], action: 'send' });
  assert.strictEqual(res.sentCount, 2);
  assert.strictEqual(res.skippedNotReady, 1, 'LEAD-1 is Do Not Contact');
  assert.deepStrictEqual(env.mailbox.sentLog.map(m => m.to).sort(), ['founder4@company4.in', 'founder5@company5.in']);
  assert.strictEqual(cell(env, 'LEAD-3', 'Email Status'), '', 'unticked leads untouched');

  const many = Array.from({ length: 201 }, (_, i) => 'LEAD-' + i);
  assert.match(call(env, 'bulkAction', { leadIds: many, action: 'dnc' }).error, /At most 200/);
  assert.match(call(env, 'bulkAction', { leadIds: [], action: 'dnc' }).error, /Tick at least one/);
});

test('Lead Finder endpoint: needs the key, lists campaign contacts, imports new leads as READY without duplicates', () => {
  const env = campaignEnv(2);
  const post = body => env.exec('JSON.parse(doPost({ postData: { contents: ' + JSON.stringify(JSON.stringify(body)) + ' } }).getContent())');
  const key = env.exec('dashboardKey_()');

  assert.match(post({ key: 'wrong', action: 'contacts' }).error, /Wrong or missing key/);
  assert.match(env.exec('doPost({ postData: { contents: "not json" } }).getContent()'), /must be JSON/);

  const contacts = post({ key: key, action: 'contacts' });
  assert.strictEqual(contacts.ok, true);
  assert.ok(contacts.data.emails.includes('founder1@company1.in'));

  const newLead = (id, email, extra) => Object.assign({ 'Lead ID': id, 'Clean Company Name': 'IM Co ' + id, 'Country (Standardized)': 'India',
    'Send To Email': email, 'Email (Standardized)': email, 'Email 1 Subject': 'indiamart enquiries', 'Email 1 Body': 'hi,\n\nemail one for ' + id,
    'Lead Segment / Niche': 'Packaging, Paper & Printing', 'Record Source': 'IndiaMart', 'Email Status': 'SENT_E1', 'Gmail Thread ID': 'x' }, extra);
  const res = post({ key: key, action: 'importLeads', leads: [
    newLead('IM-1', 'buyer@pack.in', { 'Phone (Standardized)': '-9876543210', 'Lead Research Dossier': '=HYPERLINK("x")' }),
    newLead('IM-2', 'founder1@company1.in'), // already in the campaign
    newLead('IM-3', 'buyer@pack.in'), // same address twice in one batch
    newLead('IM-4', 'not-an-email'),
    newLead('LEAD-1', 'fresh@new.in') // Lead ID already used
  ] });
  assert.deepStrictEqual(res.data && [res.data.added, res.data.skippedDuplicates, res.data.invalid, res.data.totalLeads], [1, 3, 1, 3]);
  assert.strictEqual(cell(env, 'IM-1', 'Email Status'), 'READY', 'new leads start READY whatever the finder sent');
  assert.strictEqual(cell(env, 'IM-1', 'Gmail Thread ID'), '', 'tracking columns stay with the engine');
  assert.strictEqual(cell(env, 'IM-1', 'Phone (Standardized)'), '-9876543210');
  assert.strictEqual(cell(env, 'IM-1', 'Record Source'), 'IndiaMart');

  assert.match(post({ key: key, action: 'importLeads', leads: Array.from({ length: 501 }, (_, i) => newLead('X' + i, 'x' + i + '@a.in')) }).error, /at most 500/);

  // The imported lead is a normal READY lead for the engine.
  assert.ok(ok(env, 'getLeads', { page: 1, pageSize: 10, statusFilter: 'READY' }).leads.some(l => l.id === 'IM-1'));
});

// ---------- Hostinger mailbox ----------

function hostingerEnv(n) {
  const env = campaignEnv(n);
  env.exec('connectHostinger_(' + JSON.stringify(env.hostinger.token) + ')');
  return env;
}

const sentTo = (env, addr) => env.hostinger.sent.filter(m => m.to[0].address === addr);

test('hostinger: connect checks the token, finds Inbox/Sent, and the dashboard shows the mailbox', () => {
  const env = campaignEnv(1);
  assert.throws(() => env.exec('connectHostinger_("wrong-token-0123456789abcdef")'), /rejected the API token/);
  assert.throws(() => env.exec('connectHostinger_("short")'), /doesn't look like/);
  const res = JSON.parse(JSON.stringify(env.exec('connectHostinger_("Bearer ' + env.hostinger.token + '")')));
  assert.deepStrictEqual([res.address, res.inbox, res.sent], ['team@akhq.test', 'INBOX', 'INBOX.Sent']);
  assert.strictEqual(env.props.HOSTINGER_TOKEN, env.hostinger.token, 'token kept in Script Properties');
  assert.ok(!env.ss.sheets.some(s => s.data.some(r => r.includes(env.hostinger.token))), 'token never written to the spreadsheet');

  let s = ok(env, 'getDashboard').settings;
  assert.strictEqual(s.provider, 'HOSTINGER');
  assert.strictEqual(s.senderEmail, 'team@akhq.test');

  env.exec('disconnectHostinger_()');
  s = ok(env, 'getDashboard').settings;
  assert.strictEqual(s.provider, 'GMAIL');
  assert.strictEqual(s.senderEmail, ME);
  assert.ok(!('HOSTINGER_TOKEN' in env.props));
});

test('hostinger: previews, live Email 1, threaded bump, replies and bounces, branch reply', () => {
  const env = hostingerEnv(4);
  const hm = env.hostinger;
  const e1 = n => sentTo(env, 'founder' + n + '@company' + n + '.in')[0];

  // TEST MODE: previews come to me from the Hostinger mailbox; nothing through Gmail; no lead marked sent.
  let res = ok(env, 'sendBatch', { batchSize: 10 });
  assert.strictEqual(res.sentCount, 3);
  assert.strictEqual(hm.sent.length, 3);
  assert.ok(hm.sent.every(m => m.to[0].address === ME && m.subject.indexOf('[TEST → founder') === 0));
  assert.strictEqual(hm.sent[0].from.name, 'Alex Morgan | Example Studio');
  assert.strictEqual(cell(env, 'LEAD-1', 'Gmail Thread ID'), '');

  // LIVE: Email 1 from the mailbox; the conversation is stored as hm:<Message-ID>.
  setSetting(env, 'TEST_MODE', 'FALSE');
  res = ok(env, 'sendBatch', { batchSize: 10 });
  assert.strictEqual(res.sentCount, 4);
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'SENT_E1');
  assert.strictEqual(cell(env, 'LEAD-1', 'Gmail Thread ID'), 'hm:' + e1(1).messageId);
  assert.strictEqual(e1(1).subject, 'quick question for Company 1');
  assert.match(e1(1).text, /email one for Company 1/);

  // LEAD-1 answers Email 1; a bounce notice from the mail server quotes LEAD-3's address.
  const r1 = hm.injectInbound({ from: 'founder1@company1.in', subject: 'Re: quick question for Company 1', body: 'Tell me more', inReplyTo: e1(1).messageId });
  hm.injectInbound({ from: 'mailer-daemon@mx.hostinger.test', name: 'Mail Delivery System', subject: 'Undelivered Mail Returned to Sender',
    body: 'Delivery to founder3@company3.in failed: mailbox does not exist.' });
  let scan = ok(env, 'scanReplies');
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'REPLIED_MORE');
  assert.strictEqual(cell(env, 'LEAD-3', 'Email Status'), 'BOUNCED');
  assert.strictEqual(scan.repliesFound.length, 1);
  assert.strictEqual(scan.bounces, 1);

  // Four days later: LEAD-2 gets its bump inside the thread; LEAD-4 replied but isn't scanned yet, so no bump.
  ['LEAD-2', 'LEAD-4'].forEach(id => setCell(env, id, 'Last Contact Date', daysAgo(4)));
  hm.injectInbound({ from: 'founder4@company4.in', subject: 'Re: quick question for Company 4', body: 'Who is this?', inReplyTo: e1(4).messageId });
  const fu = ok(env, 'runFollowUps');
  assert.strictEqual(fu.bumps, 1);
  assert.strictEqual(fu.skippedReplied, 1);
  const bump = sentTo(env, 'founder2@company2.in')[1];
  assert.strictEqual(bump.subject, 'Re: quick question for Company 2');
  assert.strictEqual(bump.inReplyTo, e1(2).messageId, 'bump threads under Email 1');
  assert.strictEqual(cell(env, 'LEAD-2', 'Email Status'), 'SENT_BUMP');
  assert.strictEqual(cell(env, 'LEAD-2', 'Gmail Thread ID'), 'hm:' + e1(2).messageId);

  // A reply to the bump (In-Reply-To = the bump, not Email 1) is matched by address.
  hm.injectInbound({ from: 'founder2@company2.in', subject: 'Re: quick question for Company 2', body: 'Not interested, thanks.', inReplyTo: bump.messageId });
  ok(env, 'scanReplies');
  assert.strictEqual(cell(env, 'LEAD-2', 'Email Status'), 'REPLIED_NO');
  assert.strictEqual(cell(env, 'LEAD-4', 'Email Status'), 'REPLIED_GENERAL');
  assert.strictEqual(ok(env, 'scanReplies').repliesFound.length, 0, 're-scans never double count');

  // The branch reply answers the lead's own message, in the same conversation.
  ok(env, 'sendBranchReply', { leadId: 'LEAD-1', branchType: 'MORE' });
  const branch = sentTo(env, 'founder1@company1.in').pop();
  assert.strictEqual(branch.inReplyTo, r1.messageId);
  assert.strictEqual(branch.subject, 'Re: quick question for Company 1');
  assert.match(branch.text, /more info for Company 1/);

  assert.strictEqual(env.mailbox.sentLog.length, 0, 'nothing was sent through Gmail');
});

test('hostinger sends, Workspace receives: forwarded replies and bounces are found in Gmail, nobody who replied gets bumped', () => {
  const env = hostingerEnv(3);
  setSetting(env, 'TEST_MODE', 'FALSE');
  ok(env, 'sendBatch', { batchSize: 10 });
  const e1 = n => sentTo(env, 'founder' + n + '@company' + n + '.in')[0];
  const hmThread = 'hm:' + e1(1).messageId;

  // Forwarded from Workspace into this account's Gmail, outside any thread the engine started.
  env.mailbox.injectReply(null, { from: 'Founder One <founder1@company1.in>', subject: 'Re: quick question for Company 1',
    body: 'Sounds interesting, can we talk Thursday 3pm?' });
  env.mailbox.injectReply(null, { from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', subject: 'Delivery Status Notification (Failure)',
    body: 'Your message wasn\'t delivered to founder2@company2.in because the address couldn\'t be found.' });
  const scan = ok(env, 'scanReplies');
  assert.strictEqual(scan.repliesFound.length, 1);
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'REPLIED_MORE');
  assert.strictEqual(cell(env, 'LEAD-2', 'Email Status'), 'BOUNCED');
  assert.strictEqual(cell(env, 'LEAD-1', 'Gmail Thread ID'), hmThread, 'keeps the Hostinger conversation');

  // A reply lands after the last scan; running follow-ups by hand refreshes replies first, so no bump goes out.
  setCell(env, 'LEAD-3', 'Last Contact Date', daysAgo(4));
  env.mailbox.injectReply(null, { from: 'founder3@company3.in', subject: 'Re: quick question for Company 3', body: 'Who is this?' });
  env.props.LAST_REPLY_SCAN_MS = String(Date.now() - 10 * 60000);
  const fu = ok(env, 'runFollowUps');
  assert.strictEqual(fu.bumps, 0);
  assert.strictEqual(cell(env, 'LEAD-3', 'Email Status'), 'REPLIED_GENERAL');

  // The branch reply still goes out from the Hostinger mailbox, inside the Email 1 thread.
  ok(env, 'sendBranchReply', { leadId: 'LEAD-1', branchType: 'MORE' });
  const branch = sentTo(env, 'founder1@company1.in').pop();
  assert.strictEqual(branch.inReplyTo, e1(1).messageId);
  assert.match(branch.text, /more info for Company 1/);
  assert.strictEqual(env.mailbox.sentLog.length, 0, 'nothing was sent from the Gmail account');
});

test('hostinger: retries rate limits, waits for a slow Sent copy, and the self-test passes', () => {
  const env = hostingerEnv(2);
  env.hostinger.failNext = [429];
  env.hostinger.sentCopyDelay = 2;
  const seq = ok(env, 'testSequence');
  assert.strictEqual(seq.threaded, true);
  assert.strictEqual(seq.from, 'team@akhq.test');
  const [first, bump] = env.hostinger.sent.slice(-2);
  assert.strictEqual(bump.inReplyTo, first.messageId);

  env.hostinger.sentCopyDelay = 0;
  const st = ok(env, 'selfTest');
  const failures = st.rows.filter(r => r[1] === 'FAIL');
  assert.deepStrictEqual(failures, [], JSON.stringify(failures));
  assert.ok(st.rows.some(r => r[0] === 'Hostinger mailbox (Mail API)' && r[1] === 'PASS'));
  assert.ok(!st.rows.some(r => r[0] === 'Gmail API (advanced service)'));
  assert.strictEqual(env.mailbox.sentLog.length, 0);

  // Still rate-limited after the retries: the batch stops with that reason and no lead is marked ERROR.
  setSetting(env, 'TEST_MODE', 'FALSE');
  env.hostinger.failNext = [429, 429, 429];
  const res = ok(env, 'sendBatch', { batchSize: 2 });
  assert.strictEqual(res.sentCount, 0);
  assert.match(res.message, /rate limit/);
  assert.notStrictEqual(cell(env, 'LEAD-1', 'Email Status'), 'ERROR');
});

test('router rejects unknown actions without throwing', () => {
  const env = createGasEnvironment();
  assert.deepStrictEqual(call(env, 'nope'), { success: false, error: 'Unknown action: nope' });
});

test('WebApp.html script parses', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'WebApp.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.strictEqual(scripts.length, 1);
  assert.doesNotThrow(() => new vm.Script(scripts[0], { filename: 'WebApp.html' }));
});

test('standalone first run: dashboard asks for setup, then setup creates the sheet and imports seeded leads', () => {
  const zlib = require('zlib');
  const env = createGasEnvironment({ standalone: true });
  const before = call(env, 'getDashboard');
  assert.strictEqual(before.success, false);
  assert.match(before.error, /NOT_SET_UP/);

  const rows = [HEADERS, lead('LEAD-1', 'Alpha', 'India', 'priya@alpha.in', '919800012345'), lead('LEAD-2', 'Beta', 'India', 'info@beta.in', '')];
  env.context.__seed = zlib.gzipSync(JSON.stringify(rows)).toString('base64');
  env.exec('function seedData_() { return { rows: 2, data: __seed }; }');

  const res = ok(env, 'selfTest');
  assert.deepStrictEqual(res.rows.filter(r => r[1] !== 'PASS'), [], JSON.stringify(res.rows));
  assert.match(res.rows[0][2], /Imported 2 leads/);
  assert.strictEqual(env.ss.title, 'AKcelerateHQ Outreach OS — Leads');
  const dash = ok(env, 'getDashboard');
  assert.strictEqual(dash.overview.total, 2);
  assert.strictEqual(dash.overview.ready, 2);
  assert.ok(dash.settings.spreadsheetUrl);
  assert.strictEqual(env.mailbox.sentLog.length, 2, 'only the threaded test email pair, to me');
});

test('free Gmail account gets conservative defaults (100/day, warm-up from 50)', () => {
  const env = createGasEnvironment({ me: 'alex.morgan.test@gmail.com' });
  env.ss.sheets.push(new MockSheet('Master Leads', [HEADERS, lead('LEAD-1', 'Alpha', 'India', 'priya@alpha.in', '')], HEADERS.length));
  env.exec('setupDatabase_()');
  const s = ok(env, 'getDashboard').settings;
  assert.strictEqual(s.isWorkspace, false);
  assert.strictEqual(s.dailyLimit, 100);
  assert.strictEqual(s.dailyAllowance, 50);
  assert.strictEqual(s.notifyEmail, 'alex.morgan.test@gmail.com');
});

test('web app access: opening the sheet pins its ID, links are cleaned, and the web app never creates a stray sheet', () => {
  // Bound project reached through the web app before the sheet was ever opened: no active sheet, no pinned ID, no seed.
  const env = createGasEnvironment({ standalone: true });
  env.ss.sheets.push(new MockSheet('Master Leads', [HEADERS, lead('LEAD-1', 'Alpha', 'India', 'priya@alpha.in', '')], HEADERS.length));
  const early = ok(env, 'selfTest');
  assert.strictEqual(early.rows[0][1], 'FAIL');
  assert.match(early.rows[0][2], /open your leads Google Sheet once/);
  assert.ok(!env.ss.created, 'no new spreadsheet was created');

  // Opening the sheet runs onOpen, which pins SPREADSHEET_ID and adds the menu.
  const bound = createGasEnvironment({ uiAvailable: true });
  bound.ss.sheets.push(new MockSheet('Master Leads', [HEADERS, lead('LEAD-1', 'Alpha', 'India', 'priya@alpha.in', '')], HEADERS.length));
  bound.exec('onOpen()');
  assert.strictEqual(bound.props.SPREADSHEET_ID, 'SPREADSHEET-1');
  assert.strictEqual(bound.menusAdded(), 1);

  // Account indexes are stripped, and the dashboard link carries only the private key (no account), since the
  // web app runs as the owner for anyone: whichever Google accounts the browser has doesn't matter.
  assert.strictEqual(bound.exec('cleanAppUrl_("https://script.google.com/macros/u/1/s/ABC/exec?authuser=1")'), 'https://script.google.com/macros/s/ABC/exec');
  bound.exec('doGet()');
  assert.strictEqual(bound.props.WEB_APP_URL, 'https://script.google.com/macros/s/mock/exec');
  const key = bound.props.DASHBOARD_KEY;
  assert.ok(/^[0-9a-f]{40}$/.test(key), 'a 40-character random key is created');
  assert.strictEqual(bound.exec('dashboardUrl_()'), 'https://script.google.com/macros/s/mock/exec?key=' + key);
});

test('web app open to anyone, but only the private link works: no page and no data without the key', () => {
  const env = campaignEnv(2);
  const page = params => env.exec('(function () { const o = doGet(' + JSON.stringify({ parameter: params }) + '); return { kind: o.kind, content: o.getContent() }; })()');
  const key = env.exec('dashboardKey_()');

  // Without the key: plain text (not an HtmlService page, so nothing in it can call the script).
  [{}, { key: 'wrong' }].forEach(p => {
    const res = page(p);
    assert.strictEqual(res.kind, 'text');
    assert.match(res.content, /private or out of date/);
    assert.ok(res.content.indexOf(key) === -1);
  });
  // With the key: the dashboard, with the key built in for its calls.
  const ok1 = page({ key: key });
  assert.strictEqual(ok1.kind, 'html');
  assert.ok(ok1.content.indexOf('window.DASHBOARD_KEY = "' + key + '"') !== -1);
  assert.match(ok1.content, /<head><script>window\.DASHBOARD_KEY/);

  // api() refuses calls without the key, so a stray page can't read leads or send.
  ['', 'wrong'].forEach(k => {
    const res = JSON.parse(JSON.stringify(env.api('getLeads', { page: 1, pageSize: 5 }, { key: k })));
    assert.strictEqual(res.success, false);
    assert.match(res.error, /out of date/);
  });
  assert.strictEqual(ok(env, 'getLeads', { page: 1, pageSize: 5 }).total, 2);

  // Resetting the link invalidates the old key.
  env.props.DASHBOARD_KEY = '';
  delete env.props.DASHBOARD_KEY;
  const fresh = env.exec('dashboardKey_()');
  assert.notStrictEqual(fresh, key);
  assert.strictEqual(page({ key: key }).kind, 'text');
  assert.strictEqual(JSON.parse(JSON.stringify(env.api('getDashboard', {}, { key: key }))).success, false);

  // The manifest is what makes it open in any browser: runs as the owner, open to anyone.
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'appsscript.json'), 'utf8'));
  assert.deepStrictEqual(manifest.webapp, { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' });
});
