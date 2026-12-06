/**
 * Tests for src/Verify.gs (run: npm test): "Check next 100 addresses", the free DNS check that
 * sets aside leads whose email domain can't receive mail, against an in-memory dns.google (MockDns in gas-mock.js).
 */
const test = require('node:test');
const assert = require('node:assert');
const { createGasEnvironment, MockSheet } = require('./gas-mock');

const HEADERS = ['Lead ID', 'Clean Company Name', 'Country (Standardized)', 'Lead Segment / Niche', 'Email (Standardized)',
  'Email 1 Subject', 'Email 1 Body'];

function campaign(leads) {
  const env = createGasEnvironment();
  const rows = [HEADERS].concat(leads.map(([id, email, country]) =>
    [id, 'Company ' + id, country || 'India', 'Packaging', email, 'quick question', 'hi,\n\nemail one\n\nAlex']));
  env.ss.sheets.push(new MockSheet('Master Leads', rows, HEADERS.length));
  env.exec('setupDatabase_()');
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

test('address check: dead domains are set aside before they bounce; failed lookups never mark a lead bad', () => {
  const env = campaign([
    ['LEAD-1', 'owner@good.in'],
    ['LEAD-2', 'info@dead-company.in'],    // domain doesn't exist
    ['LEAD-3', 'info@flaky.in'],           // lookup fails
    ['LEAD-4', 'info@arecord.in'],         // no MX, but an A record: mail still arrives
    ['LEAD-5', 'info@nullmx.in'],          // "null MX": explicitly accepts no mail
    ['LEAD-6', 'info@parked.in'],          // neither MX nor A
    ['LEAD-7', 'someone@gmail.com'],       // free mail: no lookup needed
    ['LEAD-8', 'sales@good.in'],           // same domain as LEAD-1: looked up once
    ['LEAD-9', 'info@dead-company.in'],    // already emailed: not touched
    ['LEAD-10', 'info@dead-two.com.au', 'Australia'] // country switched off: not touched
  ]);
  env.dns.domains = {
    'dead-company.in': 'NXDOMAIN', 'dead-two.com.au': 'NXDOMAIN', 'arecord.in': { A: ['203.0.113.7'] },
    'nullmx.in': { MX: ['0 .'] }, 'parked.in': {}
  };
  env.dns.fail['flaky.in'] = 500;
  setCell(env, 'LEAD-9', 'Email Status', 'SENT_E1');
  ok(env, 'saveTargeting', { skipCountries: ['Australia'], skipNiches: [] });

  const r = ok(env, 'verifyEmails', { limit: 100 });
  assert.deepStrictEqual(
    [r.domainsChecked, r.leadsChecked, r.invalid, r.freemail, r.skippedErrors, r.notCheckedYet, r.stoppedEarly],
    [5, 7, 3, 1, 1, 1, false]);
  const status = id => cell(env, id, 'Email Status') || 'READY'; // a blank status cell is READY (normalizeStatus_)
  assert.deepStrictEqual(['LEAD-2', 'LEAD-5', 'LEAD-6'].map(status), ['INVALID_EMAIL', 'INVALID_EMAIL', 'INVALID_EMAIL']);
  assert.deepStrictEqual(['LEAD-1', 'LEAD-3', 'LEAD-4', 'LEAD-7', 'LEAD-8', 'LEAD-10'].map(status), ['READY', 'READY', 'READY', 'READY', 'READY', 'READY']);
  assert.strictEqual(status('LEAD-9'), 'SENT_E1');
  assert.match(cell(env, 'LEAD-1', 'Email Check'), /^OK \d{4}-\d\d-\d\d$/);
  assert.match(cell(env, 'LEAD-2', 'Email Check'), /^NO_MAIL_SERVER /);
  assert.match(cell(env, 'LEAD-7', 'Email Check'), /^OK \(free mail\) /);
  assert.strictEqual(cell(env, 'LEAD-3', 'Email Check'), '', 'a failed lookup leaves the lead unchecked, to retry later');
  assert.strictEqual(cell(env, 'LEAD-9', 'Email Check'), '');
  assert.strictEqual(cell(env, 'LEAD-10', 'Email Check'), '');

  const asked = env.dns.requests.map(q => q.name + '/' + q.type);
  assert.ok(!asked.some(q => q.startsWith('gmail.com')), 'no lookup for free-mail domains');
  assert.strictEqual(asked.filter(q => q === 'good.in/MX').length, 1, 'one lookup per domain');
  assert.deepStrictEqual(asked.filter(q => q.endsWith('/A')).sort(), ['arecord.in/A', 'parked.in/A'], 'A is only asked when there is no MX');
  assert.strictEqual(ok(env, 'getDashboard').overview.invalidEmail, 3);
  assert.ok(env.ss.getSheetByName('CampaignSends').data.some(row => row[5] === 'Address check' && /3 lead/.test(row[9])));

  // Next click: only what wasn't checked yet (the lookup that failed).
  delete env.dns.fail['flaky.in'];
  env.dns.requests.length = 0;
  const again = ok(env, 'verifyEmails', {});
  assert.deepStrictEqual([again.leadsChecked, again.invalid, again.notCheckedYet], [1, 0, 0]);
  assert.deepStrictEqual(env.dns.requests.map(q => q.name), ['flaky.in']);

  // Set-aside leads are never emailed; you can override a verdict with Reset to READY, and it sticks.
  ['SEND_WINDOW_START', 'SEND_WINDOW_END', 'SEND_DAYS', 'TEST_MODE'].forEach((k, n) => setSetting(env, k, ['0', '24', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat', 'FALSE'][n]));
  ok(env, 'sendBatch', { batchSize: 20 });
  assert.deepStrictEqual(env.mailbox.sentLog.map(m => m.to).sort(), ['info@arecord.in', 'info@flaky.in', 'owner@good.in', 'sales@good.in', 'someone@gmail.com']);
  assert.strictEqual(ok(env, 'bulkAction', { leadIds: ['LEAD-2'], action: 'ready' }).updated, 1);
  ok(env, 'verifyEmails', {});
  assert.strictEqual(status('LEAD-2'), 'READY', 'an address you reset by hand is not re-checked');
});

test('address check: stops at the domain limit and says how many are left', () => {
  const env = campaign([['LEAD-1', 'a@one.in'], ['LEAD-2', 'b@two.in'], ['LEAD-3', 'c@three.in'], ['LEAD-4', 'd@one.in']]);
  const r = ok(env, 'verifyEmails', { limit: 2 });
  assert.deepStrictEqual([r.domainsChecked, r.leadsChecked, r.notCheckedYet], [2, 3, 1]);
  assert.strictEqual(cell(env, 'LEAD-3', 'Email Check'), '');
  assert.strictEqual(ok(env, 'verifyEmails', { limit: 2 }).notCheckedYet, 0);
  assert.strictEqual(ok(env, 'verifyEmails', { limit: 2 }).leadsChecked, 0, 'nothing left to check');
});
