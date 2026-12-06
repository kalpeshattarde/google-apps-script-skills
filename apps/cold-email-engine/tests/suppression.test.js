/**
 * Tests for src/Suppression.gs (run: npm test): the global do-not-contact list, checked before
 * every Email 1, follow-up and Lead Finder import, and filled automatically by unsubscribes, bounces and Do Not Contact.
 */
const test = require('node:test');
const assert = require('node:assert');
const { createGasEnvironment, MockSheet } = require('./gas-mock');

const HEADERS = ['Lead ID', 'Clean Company Name', 'Country (Standardized)', 'Lead Segment / Niche', 'Email (Standardized)',
  'Email 1 Subject', 'Email 1 Body', 'Follow-up: Ignored (Bump)', 'Email 4 Body (Breakup)', 'Follow-up: Want to know more',
  'Follow-up: Said No / Not now'];

const row = (id, email) => [id, 'Company ' + id, 'India', 'Packaging', email, 'quick question', 'hi,\n\nemail one\n\nAlex',
  'hi,\n\nbump', 'hi,\n\nlast note', 'hi,\n\nmore info\n\nAlex', 'hi,\n\nno worries'];

function campaign(leads) {
  const env = createGasEnvironment();
  env.ss.sheets.push(new MockSheet('Master Leads', [HEADERS].concat(leads.map(l => row(l[0], l[1]))), HEADERS.length));
  env.exec('setupDatabase_()');
  [['SEND_WINDOW_START', '0'], ['SEND_WINDOW_END', '24'], ['SEND_DAYS', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat'], ['TEST_MODE', 'FALSE']].forEach(([k, v]) => {
    env.ss.getSheetByName('Settings').data.find(r => r[0] === k)[1] = v;
  });
  return env;
}

function addLeadRow(env, id, email) {
  const sheet = env.ss.getSheetByName('Master Leads');
  const r = new Array(sheet.data[0].length).fill('');
  row(id, email).forEach((v, c) => { r[sheet.data[0].indexOf(HEADERS[c])] = v; });
  r[sheet.data[0].indexOf('Send To Email')] = email;
  sheet.data.push(r);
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

const status = (env, id) => cell(env, id, 'Email Status') || 'READY';
const listed = env => (env.ss.getSheetByName('Suppression') || { data: [] }).data.slice(1).map(r => r[0]);
const daysAgo = n => new Date(Date.now() - n * 86400000);

test('never-contact list: emails and whole domains get no Email 1 or follow-up; leads already talking to you are left alone', () => {
  const env = campaign([['LEAD-1', 'ann@client.com'], ['LEAD-2', 'bob@mail.competitor.io'], ['LEAD-3', 'carl@ok.in'],
    ['LEAD-4', 'dee@ok2.in'], ['LEAD-5', 'eve@competitor.io']]);
  ok(env, 'sendInitialToLead', { leadId: 'LEAD-4' });
  ok(env, 'sendInitialToLead', { leadId: 'LEAD-5' });
  setCell(env, 'LEAD-5', 'Email Status', 'REPLIED_MORE');

  const r = ok(env, 'addSuppression', { entries: ['Ann@Client.com', '@competitor.io', 'https://www.client2.com/about', 'not a thing', 'ann@client.com', 'dee@ok2.in'] });
  assert.deepStrictEqual([r.added, r.alreadyListed, r.invalid, r.total], [4, 1, ['not a thing'], 4]);
  assert.strictEqual(r.leadsStopped, 3, 'READY (by email and by parent domain) and a lead waiting for its Bump');
  assert.deepStrictEqual(listed(env), ['ann@client.com', 'competitor.io', 'client2.com', 'dee@ok2.in']);
  assert.deepStrictEqual(['LEAD-1', 'LEAD-2', 'LEAD-4', 'LEAD-5'].map(id => status(env, id)), ['DO_NOT_CONTACT', 'DO_NOT_CONTACT', 'DO_NOT_CONTACT', 'REPLIED_MORE']);
  assert.strictEqual(ok(env, 'getDashboard').settings.suppression.total, 4);
  assert.strictEqual(ok(env, 'getLeadDetail', { leadId: 'LEAD-2' }).suppressed, true);

  // A re-imported row with a listed address is caught at send time.
  addLeadRow(env, 'LEAD-6', 'ann@client.com');
  assert.match(call(env, 'sendInitialToLead', { leadId: 'LEAD-6' }).error, /on the do-not-contact list/);
  const sentBefore = env.mailbox.sentLog.length;
  const batch = ok(env, 'sendBatch', { batchSize: 20 });
  assert.deepStrictEqual([batch.sentCount, batch.skippedSuppressed], [1, 1]);
  assert.deepStrictEqual(env.mailbox.sentLog.slice(sentBefore).map(m => m.to), ['carl@ok.in']);
  assert.strictEqual(status(env, 'LEAD-6'), 'DO_NOT_CONTACT');

  // Follow-ups check the list too (here an entry typed straight into the sheet).
  env.ss.getSheetByName('Suppression').appendRow(['carl@ok.in', 'typed in the sheet', new Date()]);
  setCell(env, 'LEAD-3', 'Last Contact Date', daysAgo(4));
  const fu = ok(env, 'runFollowUps');
  assert.deepStrictEqual([fu.bumps, fu.skippedSuppressed], [0, 1]);
  assert.strictEqual(status(env, 'LEAD-3'), 'DO_NOT_CONTACT');

  // You can still answer someone who replied, even on a listed domain.
  assert.strictEqual(ok(env, 'sendBranchReply', { leadId: 'LEAD-5', branchType: 'MORE' }).to, 'eve@competitor.io');

  // The Lead Finder never gets them back.
  const post = body => JSON.parse(env.exec('doPost({ postData: { contents: ' + JSON.stringify(JSON.stringify(body)) + ' } }).getContent()'));
  const key = env.exec('dashboardKey_()');
  const contacts = post({ key: key, action: 'contacts' }).data;
  assert.ok(contacts.emails.includes('dee@ok2.in'));
  assert.deepStrictEqual(contacts.suppressedDomains.sort(), ['client2.com', 'competitor.io']);
  const imported = post({ key: key, action: 'importLeads', leads: [
    { 'Lead ID': 'IM-1', 'Send To Email': 'zed@sales.competitor.io', 'Email 1 Body': 'hi' },
    { 'Lead ID': 'IM-2', 'Send To Email': 'new@fresh.in', 'Email 1 Body': 'hi' }] }).data;
  assert.deepStrictEqual([imported.added, imported.skippedSuppressed], [1, 1]);
});

test('unsubscribes, bounces and Do Not Contact are added automatically, so a re-imported row is never emailed', () => {
  const env = campaign([['LEAD-1', 'one@a.in'], ['LEAD-2', 'two@b.in'], ['LEAD-3', 'three@c.in'], ['LEAD-4', 'four@d.in']]);
  ok(env, 'sendBatch', { batchSize: 4 });
  env.mailbox.injectReply(cell(env, 'LEAD-1', 'Gmail Thread ID'), { from: 'one@a.in', subject: 'Re: quick question', body: 'Please remove me from your list.', date: new Date() });
  env.mailbox.injectReply(cell(env, 'LEAD-2', 'Gmail Thread ID'), { from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>',
    subject: 'Delivery Status Notification (Failure)', body: 'Address not found: two@b.in', date: new Date() });
  ok(env, 'scanReplies');
  ok(env, 'updateLeadStatus', { leadId: 'LEAD-3', newStatus: 'DO_NOT_CONTACT' });
  ok(env, 'bulkAction', { leadIds: ['LEAD-4'], action: 'dnc' });

  const rows = env.ss.getSheetByName('Suppression').data.slice(1);
  assert.deepStrictEqual(rows.map(r => [r[0], r[1]]), [
    ['one@a.in', 'Asked to unsubscribe'], ['two@b.in', 'Bounced'], ['three@c.in', 'Marked Do Not Contact (LEAD-3)'], ['four@d.in', 'Marked Do Not Contact (bulk)']]);

  // The same people come back in a fresh import: nobody is emailed.
  ['one@a.in', 'two@b.in', 'three@c.in', 'four@d.in'].forEach((e, k) => addLeadRow(env, 'NEW-' + k, e));
  const sentBefore = env.mailbox.sentLog.length;
  const batch = ok(env, 'sendBatch', { batchSize: 20 });
  assert.deepStrictEqual([batch.sentCount, batch.skippedSuppressed], [0, 4]);
  assert.strictEqual(env.mailbox.sentLog.length, sentBefore);
});
