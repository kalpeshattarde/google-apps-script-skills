/**
 * Tests for src/DmTracking.gs (run: npm test): WhatsApp DMs opened from the dashboard are recorded,
 * and one follow-up becomes due DM_FOLLOWUP_DAYS later unless you marked a reply.
 */
const test = require('node:test');
const assert = require('node:assert');
const { createGasEnvironment, MockSheet } = require('./gas-mock');

const HEADERS = ['Lead ID', 'Clean Company Name', 'First Name (Extracted)', 'Country (Standardized)', 'Lead Segment / Niche',
  'Email (Standardized)', 'Phone (Standardized)', 'Email 1 Subject', 'Email 1 Body', 'Personalized Cold DM (LinkedIn/IG/WhatsApp)'];

const lead = (id, company, firstName, email) => [id, company, firstName, 'India', 'Packaging', email, '98200 1234' + id.slice(-1),
  'quick question', 'hi,\n\nemail one\n\nAlex', 'hey, cold dm for ' + company + '\n\nAlex, example.com'];

function campaign() {
  const env = createGasEnvironment();
  env.ss.sheets.push(new MockSheet('Master Leads', [HEADERS,
    lead('LEAD-1', 'Shree Packaging', 'Ravi', 'ravi@shree.in'),
    lead('LEAD-2', 'WhatsApp Only Co', '', ''),          // NO_EMAIL: reachable on WhatsApp only
    lead('LEAD-3', 'Replied By Email', 'Asha', 'asha@reply.in'),
    lead('LEAD-4', 'Do Not Contact Ltd', '', 'x@dnc.in'),
    lead('LEAD-5', 'Slow Settings Co', '', 'y@slow.in')], HEADERS.length));
  env.exec('setupDatabase_()');
  return env;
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

const daysAgo = n => new Date(Date.now() - n * 86400000);
const due = env => ok(env, 'getLeads', { statusFilter: 'DM_DUE' }).leads.map(l => l.id).sort();
const isDate = v => Object.prototype.toString.call(v) === '[object Date]';

test('WhatsApp DMs are recorded, and one follow-up is due a few days later unless they replied', () => {
  const env = campaign();
  assert.strictEqual(ok(env, 'getLeadDetail', { leadId: 'LEAD-2' }).status, 'NO_EMAIL');

  const r = ok(env, 'logDm', { leadId: 'LEAD-1', kind: 'first' });
  assert.deepStrictEqual([r.dmCount, r.warning], [1, '']);
  assert.ok(isDate(cell(env, 'LEAD-1', 'DM Sent')));
  assert.strictEqual(cell(env, 'LEAD-1', 'DM Count'), 1);
  assert.ok(env.ss.getSheetByName('CampaignSends').data.some(row => row[1] === 'LEAD-1' && row[5] === 'WhatsApp DM'));
  assert.deepStrictEqual(due(env), [], 'not due on day one');

  ['LEAD-2', 'LEAD-3', 'LEAD-4', 'LEAD-5'].forEach(id => ok(env, 'logDm', { leadId: id, kind: 'first' }));
  ['LEAD-1', 'LEAD-2', 'LEAD-3', 'LEAD-4'].forEach(id => setCell(env, id, 'DM Sent', daysAgo(4)));
  setCell(env, 'LEAD-3', 'Email Status', 'REPLIED_MORE'); // answered the email instead
  setCell(env, 'LEAD-4', 'Email Status', 'DO_NOT_CONTACT');
  setCell(env, 'LEAD-5', 'DM Sent', daysAgo(2));
  assert.deepStrictEqual(due(env), ['LEAD-1', 'LEAD-2'], 'after DM_FOLLOWUP_DAYS (3), only leads not replied, not stopped');

  // The follow-up text is ready, personal and follows the DM rules.
  const l1 = ok(env, 'getLeads', { statusFilter: 'DM_DUE' }).leads.find(l => l.id === 'LEAD-1');
  assert.strictEqual(l1.dmDue, true);
  assert.match(l1.dmFollowUp, /^hey Ravi, bumping this .*for Shree Packaging.*worth a quick chat\?\n\nAlex, example\.com$/s);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(env.exec('lintAiDm_(' + JSON.stringify(l1.dmFollowUp) + ', "Shree Packaging")'))), []);
  let o = ok(env, 'getDashboard').overview;
  assert.deepStrictEqual([o.dmSent, o.dmDue, o.dmReplied], [5, 2, 0]);

  // Sending the follow-up ends the cadence; a WhatsApp reply also takes the lead off the list.
  ok(env, 'logDm', { leadId: 'LEAD-1', kind: 'followup' });
  assert.strictEqual(cell(env, 'LEAD-1', 'DM Count'), 2);
  assert.ok(env.ss.getSheetByName('CampaignSends').data.some(row => row[1] === 'LEAD-1' && row[5] === 'WhatsApp DM follow-up'));
  ok(env, 'markDmReplied', { leadId: 'LEAD-2' });
  assert.ok(isDate(cell(env, 'LEAD-2', 'DM Replied')));
  assert.deepStrictEqual(due(env), []);
  ok(env, 'setPipeline', { leadId: 'LEAD-2', stage: 'CALL_BOOKED' }); // WhatsApp-only lead goes into the pipeline
  o = ok(env, 'getDashboard').overview;
  assert.deepStrictEqual([o.dmSent, o.dmDue, o.dmReplied, o.callBooked], [5, 0, 1, 1]);

  // The wait is a setting.
  setCell(env, 'LEAD-5', 'DM Sent', daysAgo(5));
  assert.deepStrictEqual(due(env), ['LEAD-5']);
  ok(env, 'saveSettings', { values: { DM_FOLLOWUP_DAYS: '10' } });
  assert.deepStrictEqual(due(env), []);

  // Messaging someone on Do Not Contact is recorded but flagged.
  assert.match(ok(env, 'logDm', { leadId: 'LEAD-4', kind: 'followup' }).warning, /DO_NOT_CONTACT/);

  // The digest reports WhatsApp activity.
  ok(env, 'runDailySweep');
  assert.match(env.mailAppSent[env.mailAppSent.length - 1].htmlBody, /WhatsApp:<\/b> 5 DMed · 1 replied · 0 follow-ups due/);
  const detail = ok(env, 'getLeadDetail', { leadId: 'LEAD-1' });
  assert.deepStrictEqual([detail.dmCount, detail.dmDue], [2, false]);
});
