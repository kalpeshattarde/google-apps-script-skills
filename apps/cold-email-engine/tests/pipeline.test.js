/**
 * Tests for src/Pipeline.gs (run: npm test): deal stages after a reply, the "needs your reply"
 * rule for pipeline leads, and the bounce guard that auto-pauses sending.
 */
const test = require('node:test');
const assert = require('node:assert');
const { createGasEnvironment, MockSheet } = require('./gas-mock');

const HEADERS = ['Lead ID', 'Clean Company Name', 'First Name (Extracted)', 'Country (Standardized)', 'Lead Segment / Niche',
  'Email (Standardized)', 'Email 1 Subject', 'Email 1 Body', 'Follow-up: Ignored (Bump)', 'Email 4 Body (Breakup)',
  'Follow-up: Want to know more', 'Follow-up: Said No / Not now', 'Personalized Cold DM (LinkedIn/IG/WhatsApp)'];

const hoursAgo = h => new Date(Date.now() - h * 3600000);

function campaign(n) {
  const env = createGasEnvironment();
  const rows = [HEADERS];
  for (let i = 1; i <= n; i++) {
    rows.push(['LEAD-' + i, 'Company ' + i, '', 'India', 'Packaging', 'owner' + i + '@company' + i + '.in', 'quick question for Company ' + i,
      'hi,\n\nemail one for Company ' + i + '\n\nAlex', 'hi,\n\nbump', 'hi,\n\nlast note', 'hi,\n\nmore info for Company ' + i, 'hi,\n\nno worries', 'hey, dm']);
  }
  env.ss.sheets.push(new MockSheet('Master Leads', rows, HEADERS.length));
  env.exec('setupDatabase_()');
  [['SEND_WINDOW_START', '0'], ['SEND_WINDOW_END', '24'], ['SEND_DAYS', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat'], ['TEST_MODE', 'FALSE']]
    .forEach(([k, v]) => setSetting(env, k, v));
  return env;
}

function setSetting(env, key, value) {
  const row = env.ss.getSheetByName('Settings').data.find(r => r[0] === key);
  assert.ok(row, 'setting ' + key + ' exists');
  row[1] = value;
}

function call(env, action, payload) {
  return JSON.parse(JSON.stringify(env.api(action, payload)));
}

function ok(env, action, payload) {
  const res = call(env, action, payload);
  assert.ok(res.success, action + ' failed: ' + res.error);
  return res.data;
}

function cell(env, leadId, header) {
  const sheet = env.ss.getSheetByName('Master Leads');
  const v = sheet.data.find(r => r[0] === leadId)[sheet.data[0].indexOf(header)];
  return v === undefined ? '' : v;
}

function setCell(env, leadId, header, value) {
  const sheet = env.ss.getSheetByName('Master Leads');
  sheet.data.find(r => r[0] === leadId)[sheet.data[0].indexOf(header)] = value;
}

function reply(env, leadId, body, date) {
  return env.mailbox.injectReply(cell(env, leadId, 'Gmail Thread ID'), {
    from: cell(env, leadId, 'Send To Email'), subject: 'Re: quick question', body: body, date: date || new Date()
  });
}

function bounce(env, leadId) {
  return env.mailbox.injectReply(cell(env, leadId, 'Gmail Thread ID'), {
    from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>', subject: 'Delivery Status Notification (Failure)',
    body: 'Address not found: ' + cell(env, leadId, 'Send To Email'), date: new Date()
  });
}

const needing = env => ok(env, 'getLeads', { statusFilter: 'NEEDS_ACTION' }).leads.map(l => l.id).sort();

test('deal pipeline: stages and values, KPIs and digest, and a new reply flags the lead without changing its stage', () => {
  const env = campaign(5);
  assert.strictEqual(ok(env, 'sendBatch', { batchSize: 4 }).sentCount, 4);
  reply(env, 'LEAD-1', 'Sounds interesting, can we talk Thursday 3pm?', hoursAgo(3));
  reply(env, 'LEAD-2', 'Not interested, thanks.', hoursAgo(3));
  ok(env, 'scanReplies');
  assert.deepStrictEqual(needing(env), ['LEAD-1', 'LEAD-2']);

  // Book the call: stage, value and date saved; the lead is no longer waiting on you.
  const r = ok(env, 'setPipeline', { leadId: 'LEAD-1', stage: 'CALL_BOOKED', value: '₹50,000' });
  assert.deepStrictEqual([r.status, r.dealValue], ['CALL_BOOKED', 50000]);
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'CALL_BOOKED');
  assert.strictEqual(cell(env, 'LEAD-1', 'Deal Value'), 50000);
  assert.strictEqual(Object.prototype.toString.call(cell(env, 'LEAD-1', 'Stage Updated')), '[object Date]');
  assert.deepStrictEqual(needing(env), ['LEAD-2']);
  let o = ok(env, 'getDashboard').overview;
  assert.deepStrictEqual([o.callBooked, o.openValue, o.needsAction, o.positiveRate], [1, 50000, 1, '25.0%']);

  // They write again after the call was booked: still CALL_BOOKED, but back in "Need Your Reply".
  setCell(env, 'LEAD-1', 'Stage Updated', hoursAgo(2));
  reply(env, 'LEAD-1', 'Here is my number: 98200 12345', hoursAgo(1));
  ok(env, 'scanReplies');
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'CALL_BOOKED', 'the scanner never changes a deal stage');
  assert.match(cell(env, 'LEAD-1', 'Response Snippet'), /98200 12345/);
  assert.deepStrictEqual(needing(env), ['LEAD-1', 'LEAD-2']);

  // Answering keeps the stage and clears the flag.
  ok(env, 'sendBranchReply', { leadId: 'LEAD-1', branchType: 'MORE' });
  assert.strictEqual(cell(env, 'LEAD-1', 'Email Status'), 'CALL_BOOKED');
  assert.deepStrictEqual(needing(env), ['LEAD-2']);

  ok(env, 'setPipeline', { leadId: 'LEAD-1', stage: 'PILOT' });
  assert.strictEqual(cell(env, 'LEAD-1', 'Deal Value'), 50000, 'the value is kept when only the stage changes');
  ok(env, 'setPipeline', { leadId: 'LEAD-1', stage: 'WON', value: '120000' });
  ok(env, 'setPipeline', { leadId: 'LEAD-3', stage: 'LOST' });
  o = ok(env, 'getDashboard').overview;
  assert.deepStrictEqual([o.callBooked, o.pilot, o.won, o.lost, o.wonValue, o.openValue], [0, 0, 1, 1, 120000, 0]);
  assert.deepStrictEqual(ok(env, 'getLeads', { statusFilter: 'WON' }).leads.map(l => [l.id, l.dealValue]), [['LEAD-1', 120000]]);

  const sweep = ok(env, 'runDailySweep');
  assert.strictEqual(sweep.success, true);
  const digest = env.mailAppSent[env.mailAppSent.length - 1].htmlBody;
  assert.match(digest, /Deals:<\/b> 0 calls booked · 0 pilots · 1 won \(120,000\) · 1 lost/);
  assert.ok(env.ss.getSheetByName('CampaignSends').data.some(row => row[5] === 'Pipeline: Won'), 'stage changes are logged');

  // A READY lead you reached on WhatsApp can enter the pipeline, and then never gets a cold Email 1.
  ok(env, 'setPipeline', { leadId: 'LEAD-5', stage: 'CALL_BOOKED' });
  assert.strictEqual(ok(env, 'sendBatch', { batchSize: 10 }).sentCount, 0);

  assert.match(call(env, 'setPipeline', { leadId: 'LEAD-4', stage: 'MAYBE' }).error, /Unknown deal stage/);
  assert.match(call(env, 'setPipeline', { leadId: 'LEAD-4', stage: 'PILOT', value: '-5' }).error, /positive number/);
  assert.match(call(env, 'setPipeline', { leadId: 'LEAD-4' }).error, /Pick a stage or enter a deal value/);
  ok(env, 'updateLeadStatus', { leadId: 'LEAD-4', newStatus: 'DO_NOT_CONTACT' });
  assert.match(call(env, 'setPipeline', { leadId: 'LEAD-4', stage: 'PILOT' }).error, /DO_NOT_CONTACT/);
});

test('bounce guard: too many bounces pause all sending, alert you once, and the dashboard says why', () => {
  const env = campaign(25);
  assert.strictEqual(ok(env, 'sendBatch', { batchSize: 25 }).sentCount, 25);
  bounce(env, 'LEAD-1');
  bounce(env, 'LEAD-2');
  const scan = ok(env, 'scanReplies');
  assert.strictEqual(scan.bounces, 2);
  assert.deepStrictEqual([scan.autoPaused.sent, scan.autoPaused.bounced, scan.autoPaused.rate], [25, 2, 8]);

  let s = ok(env, 'getDashboard').settings;
  assert.strictEqual(s.paused, true);
  assert.match(s.pauseReason, /2 of the 25 leads emailed in the last 14 days bounced \(8%\), above the 3% limit/);
  assert.deepStrictEqual(s.bounce, { days: 14, sent: 25, bounced: 2, rate: 8 });
  assert.match(env.mailAppSent[env.mailAppSent.length - 1].subject, /Sending paused: 8% bounce rate/);
  assert.ok(env.ss.getSheetByName('CampaignSends').data.some(row => row[5] === 'Auto-pause: bounce rate'));
  assert.match(ok(env, 'runFollowUps').message, /paused/);

  // You lift the pause: the note goes, and a scan with no new bounces doesn't pause again.
  ok(env, 'updateSetting', { key: 'PAUSED', value: false });
  s = ok(env, 'getDashboard').settings;
  assert.deepStrictEqual([s.paused, s.pauseReason], [false, '']);
  const mails = env.mailAppSent.length;
  assert.strictEqual(ok(env, 'scanReplies').autoPaused, null);
  assert.strictEqual(env.mailAppSent.length, mails);

  // Switched off with BOUNCE_PAUSE_PERCENT = 0.
  setSetting(env, 'BOUNCE_PAUSE_PERCENT', '0');
  bounce(env, 'LEAD-3');
  assert.strictEqual(ok(env, 'scanReplies').bounces, 1);
  assert.strictEqual(ok(env, 'getDashboard').settings.paused, false);
});

test('bounce guard waits for 20 sends before judging the rate', () => {
  const env = campaign(10);
  ok(env, 'sendBatch', { batchSize: 10 });
  ['LEAD-1', 'LEAD-2', 'LEAD-3'].forEach(id => bounce(env, id));
  const scan = ok(env, 'scanReplies');
  assert.strictEqual(scan.bounces, 3);
  assert.strictEqual(scan.autoPaused, null, '3 of 10 is too small a sample to pause on');
  assert.strictEqual(ok(env, 'getDashboard').settings.bounce.rate, 30);
});

test('booking link: added to the "Want to know more" reply above the signature, offered by AI replies, validated in Settings', () => {
  const env = campaign(2);
  ok(env, 'sendBatch', { batchSize: 2 });
  reply(env, 'LEAD-1', 'Sounds good, tell me more about how this works.', hoursAgo(2));
  reply(env, 'LEAD-2', 'Not now, thanks.', hoursAgo(2));
  ok(env, 'scanReplies');
  const LINK = 'https://cal.com/alex/15min';
  const MORE = 'Follow-up: Want to know more';
  setCell(env, 'LEAD-1', MORE, 'hi,\n\nhere is how it works.\n\nwhat time works for a call?\n\nAlex Morgan\n+91 55500 12345');
  const link = text => env.exec('withBookingLink_(' + JSON.stringify(text) + ')');

  assert.strictEqual(link('hi\n\nAlex'), 'hi\n\nAlex', 'no link set: nothing changes');
  assert.match(call(env, 'saveSettings', { values: { BOOKING_LINK: 'http://cal.com/alex' } }).error, /starting with https:\/\//);
  ok(env, 'saveSettings', { values: { BOOKING_LINK: LINK } });

  // The popup previews the reply as it will be sent; the stored template stays as it is.
  const expected = 'hi,\n\nhere is how it works.\n\nwhat time works for a call?\n\nor if it\'s easier, pick a time here: ' + LINK +
    '\n\nAlex Morgan\n+91 55500 12345';
  const d = ok(env, 'getLeadDetail', { leadId: 'LEAD-1' });
  assert.strictEqual(d.more, expected);
  assert.ok(!d.raw.more.includes(LINK));
  ok(env, 'sendBranchReply', { leadId: 'LEAD-1', branchType: 'MORE' });
  assert.strictEqual(env.mailbox.sentLog[env.mailbox.sentLog.length - 1].body, expected);
  ok(env, 'sendBranchReply', { leadId: 'LEAD-2', branchType: 'NO' });
  assert.ok(!env.mailbox.sentLog[env.mailbox.sentLog.length - 1].body.includes(LINK), 'never in the "said no" reply');

  assert.strictEqual(link('book here ' + LINK + '\n\nAlex'), 'book here ' + LINK + '\n\nAlex', 'never added twice');
  assert.strictEqual(link('hi,\n\nno signature here'), 'hi,\n\nno signature here\n\nor if it\'s easier, pick a time here: ' + LINK);

  // AI replies are told to offer it.
  ok(env, 'aiConnect', { provider: 'anthropic', apiKey: env.ai.keys.anthropic });
  env.ai.replies.push('hi,\n\nthanks for getting back to me. the pilot runs on your real workflow, so you see the time it saves before committing. ' +
    'what time works for a 15 minute call this week? you can also pick a slot here: ' + LINK);
  const draft = ok(env, 'aiDraftReply', { leadId: 'LEAD-1' });
  assert.ok(env.ai.completions[0].body.system.includes('booking link so they can pick a time themselves: ' + LINK));
  assert.ok(draft.draft.includes(LINK));
});
