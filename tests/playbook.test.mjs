// Runs every ```javascript block of "App Script Skills.md" (the v2 playbook)
// against the kit's in-memory Apps Script fakes, so the playbook cannot drift.
// Each block is loaded as its own "file" in REVERSE order: that proves the
// blocks have no top-level cross-block references.
// Results are compared through JSON because values come from another V8 realm.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createGasEnvironment } from './lib/gas-mocks.mjs';
import { ROOT } from './lib/load-gs.mjs';

const md = fs.readFileSync(path.join(ROOT, 'App Script Skills.md'), 'utf8').replace(/\r\n/g, '\n');
const blocks = [...md.matchAll(/```javascript\n([\s\S]*?)```/g)].map(m => m[1]);
const plain = v => JSON.parse(JSON.stringify(v));

function env(opts) {
  const { globals, state } = createGasEnvironment(opts);
  const ctx = vm.createContext({ ...globals, Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, Promise, Map, Set, isFinite, isNaN, parseInt, parseFloat });
  [...blocks].reverse().forEach((b, i) => vm.runInContext(b, ctx, { filename: `playbook-block-${blocks.length - i}.gs` }));
  return { run: c => vm.runInContext(c, ctx), state };
}

test('playbook has its javascript blocks', () => {
  assert.ok(blocks.length >= 10, `expected at least 10 javascript blocks, found ${blocks.length}`);
});

test('playbook utilities', () => {
  const { run } = env();
  assert.equal(run(`normalizePhone_('09876543210', '91', 10)`), '919876543210');
  assert.equal(run(`normalizePhone_('+44 20 7946 0000', '91', 10)`), '442079460000');
  assert.equal(run(`normalizePhone_('0091 98765 43210', '91', 10)`), '919876543210');
  assert.equal(run(`normalizePhone_('123', '91', 10)`), '');
  assert.equal(run(`sanitizeCellValue_('=SUM(A1)')`), "'=SUM(A1)");
  assert.equal(run(`escapeHtml_('<b>"x"</b>')`), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
  assert.equal(run(`JSON.stringify(toClientSafe_({ d: new Date('2026-10-17T00:00:00Z'), f: function(){} }))`), '{"d":"2026-10-17T00:00:00.000Z","f":null}');
  assert.equal(run(`safeEqual_('abc','abc') && !safeEqual_('abc','abd') && !safeEqual_(null,'x')`), true);
  assert.ok(run(`parseDateInput_('2026-10-17') instanceof Date`));
  assert.equal(run(`parseDateInput_('17/10/2026')`), null);
});

test('playbook module 2: data access', () => {
  const { run } = env();
  run(`getOrCreateSheet_('Tasks', ['id', 'title', 'status'])`);
  run(`insertRecord_(getSpreadsheet_().getSheetByName('Tasks'), { id: 'T1', title: '=HACK()', status: 'open', bogus: 1 })`);
  run(`insertRecord_(getSpreadsheet_().getSheetByName('Tasks'), { id: 'T2', title: 'Two', status: 'open' })`);
  const t = run(`readTable_(getSpreadsheet_().getSheetByName('Tasks'))`);
  assert.equal(t.rows.length, 2);
  assert.equal(t.rows[0].title, '=HACK()', 'apostrophe-stored text reads back as text, not a formula');
  assert.equal(run(`updateByKey_(getSpreadsheet_().getSheetByName('Tasks'), 'id', 'T2', { status: 'done' })`), 3);
  assert.equal(run(`readTable_(getSpreadsheet_().getSheetByName('Tasks')).rows[1].status`), 'done');
  assert.throws(() => run(`updateByKey_(getSpreadsheet_().getSheetByName('Tasks'), 'id', 'T9', { status: 'x' })`), /NOT_FOUND/);
  assert.throws(() => run(`updateByKey_(getSpreadsheet_().getSheetByName('Tasks'), 'id', 'T1', { nope: 1 })`), /Unknown field/);
});

test('playbook module 1: checkpointed job', () => {
  const { run } = env();
  run(`const d = getOrCreateSheet_('Data', ['a', 'b', 'c', 'd', 'status']); for (let i = 0; i < 450; i++) d.appendRow(['x', i, '', '', i < 10 ? 'DONE' : '']);`);
  run(`runSyncJob()`); // no job pending → nothing happens
  assert.equal(run(`getSpreadsheet_().getSheetByName('Data').getRange(20, 5).getValue()`), '');
  run(`startSyncJob(); runSyncJob()`);
  assert.equal(run(`readTable_(getSpreadsheet_().getSheetByName('Data')).rows.filter(r => r.status === 'DONE').length`), 450);
  assert.equal(run(`PropertiesService.getScriptProperties().getProperty('CURSOR_syncRows')`), null, 'finished job clears its cursor');
  assert.equal(run(`PropertiesService.getScriptProperties().getProperty('LEASE_syncRows')`), null, 'lease released');
  run(`runSyncJob()`);
  assert.equal(run(`PropertiesService.getScriptProperties().getProperty('CURSOR_syncRows')`), null, 'does not restart by itself');
});

test('playbook module 3: webhook inbox', () => {
  const { run, state } = env();
  const post = (key, body) => JSON.parse(run(`doPost({ parameter: { key: ${JSON.stringify(key)} }, postData: { contents: ${JSON.stringify(body)}, type: 'application/json' } })`).getContent());
  assert.equal(post('k', '{"id":"e1"}').error, 'unauthorized', 'fails closed when WEBHOOK_KEY is unset');
  state.scriptProps.set('WEBHOOK_KEY', 'secret');
  assert.equal(post('bad', '{"id":"e1"}').error, 'unauthorized');
  assert.equal(post('secret', 'not json').error, 'invalid_json');
  assert.equal(post('secret', 'x'.repeat(46000)).error, 'too_large');
  assert.equal(post('secret', '{"id":"e1"}').ok, true);
  assert.equal(post('secret', '{"id":"e1"}').duplicate, true);
  state.cache.clear(); // eviction → the durable check must catch the replay
  assert.equal(post('secret', '{"id":"e1"}').ok, true);
  assert.equal(post('secret', '{"type":"no-id"}').ok, true);
  run(`var HANDLED = []; handleEvent_ = function (e) { HANDLED.push(e.id || e.type); }`);
  run(`processInbox()`);
  assert.deepEqual(plain(run(`readTable_(getSpreadsheet_().getSheetByName('_Inbox')).rows.map(r => r.status)`)), ['DONE', 'DUPLICATE', 'DONE']);
  assert.deepEqual(plain(run('HANDLED')), ['e1', 'no-id']);
  run(`handleEvent_ = function () { throw new Error('downstream'); }`);
  assert.equal(post('secret', '{"id":"e2"}').ok, true);
  run(`processInbox()`);
  assert.equal(run(`readTable_(getSpreadsheet_().getSheetByName('_Inbox')).rows[3].status`), 'RETRY');
  state.scriptProps.set('WEBHOOK_VERIFY_TOKEN', 'vt');
  assert.equal(run(`doGet({ parameter: { 'hub.mode': 'subscribe', 'hub.verify_token': 'vt', 'hub.challenge': '42' } }).getContent()`), '42');
  assert.equal(run(`doGet({ parameter: { 'hub.mode': 'subscribe', 'hub.verify_token': 'no', 'hub.challenge': '42' } }).getContent()`), 'forbidden');
  assert.equal(JSON.parse(run(`doGet({ parameter: {} }).getContent()`)).ok, true);
});

test('playbook module 4: HTTP retries', () => {
  const { run, state } = env();
  state.fetchResponder = (u, p, n) => (n < 3 ? { status: 503, body: '', headers: { 'Retry-After': '2' } } : { status: 200, body: { ok: 1 } });
  assert.deepEqual(plain(run(`fetchJson_('https://api.example.com/x')`)), { ok: 1 });
  assert.equal(state.fetchCalls.length, 3);
  state.fetchCalls.length = 0;
  state.fetchResponder = () => ({ status: 404, body: 'nope' });
  assert.throws(() => run(`fetchJson_('https://api.example.com/x?token=abc')`), /HTTP 404 from https:\/\/api\.example\.com\/x: nope/);
  assert.equal(state.fetchCalls.length, 1, '4xx not retried');
  state.fetchCalls.length = 0;
  state.fetchResponder = () => ({ status: 500, body: '' });
  assert.throws(() => run(`fetchJson_('https://api.example.com/pay', { method: 'post', payload: { a: 1 } })`), /HTTP 500/);
  assert.equal(state.fetchCalls.length, 1, 'POST not retried on 5xx');
  state.fetchCalls.length = 0;
  state.fetchResponder = (u, p, n) => (n < 2 ? { status: 429, body: '' } : { status: 200, body: { done: true } });
  assert.deepEqual(plain(run(`fetchJson_('https://api.example.com/pay', { method: 'post', payload: { a: 1 } })`)), { done: true });
  assert.equal(state.fetchCalls[0].params.contentType, 'application/json');
});

test('playbook module 5: api() with roles and client-safe values', () => {
  let user = 'owner@example.com';
  const { run, state } = env({ activeUser: () => user });
  run(`getOrCreateSheet_('Tasks', ['id', 'title', 'due']).appendRow(['T1', 'One', new Date('2026-10-20T00:00:00Z')])`);
  assert.equal(run(`api('tasks.list')`).error.code, 'FORBIDDEN');
  state.scriptProps.set('USER_ROLES', JSON.stringify({ 'owner@example.com': 'viewer' }));
  const res = run(`api('tasks.list')`);
  assert.equal(res.ok, true);
  assert.equal(res.data[0].due, '2026-10-20T00:00:00.000Z', 'dates become ISO strings');
  assert.equal(run(`api('nope')`).error.code, 'NOT_FOUND');
  assert.equal(run(`api('session.get')`).data.role, 'viewer');
  user = '';
  assert.equal(run(`api('session.get')`).data.role, 'none');
  run(`ROUTES['bad.route'] = { role: 'superuser', handler: () => 1 }`);
  assert.equal(run(`api('bad.route')`).error.code, 'INTERNAL', 'unknown route role fails closed');
  assert.ok(run(`typeof include === 'function' && typeof doGetPage_ === 'function' && typeof showSidebar === 'function'`));
});

test('playbook module 6: WhatsApp and email messaging', () => {
  const { run, state } = env();
  state.scriptProps.set('WABA_PHONE_ID', '123'); state.scriptProps.set('WABA_TOKEN', 't');
  state.fetchResponder = () => ({ status: 200, body: { messages: [{ id: 'wamid.1' }] } });
  assert.equal(run(`sendWhatsAppTemplate_('09876543210', 'reminder', 'en', ['Asha', 500])`), 'wamid.1');
  assert.equal(JSON.parse(state.fetchCalls[0].params.payload).to, '919876543210');
  assert.match(state.fetchCalls[0].url, /graph\.facebook\.com\/v25\.0\/123\/messages/);
  state.fetchResponder = () => ({ status: 500, body: 'down' });
  const r = run(`notify_({ phone: '9876543210', email: 'a@example.com' }, { template: 't', lang: 'en', params: [], subject: 'Hi', html: '<p>{{name}}</p>', data: { name: '<script>' } })`);
  assert.equal(r.channel, 'EMAIL');
  assert.equal(state.fetchCalls.length, 2, 'WhatsApp send not retried');
  assert.equal(state.mail[0].htmlBody, '<p>&lt;script&gt;</p>');
  state.mailQuota = 0;
  assert.throws(() => run(`sendEmail_('a@example.com', 's', 'x', {})`), /RATE_LIMIT/);
  assert.throws(() => run(`notify_({}, {})`), /no reachable channel/);
});

test('playbook module 7: idempotent triggers', () => {
  const { run, state } = env();
  run(`installTriggers(); installTriggers();`);
  assert.equal(state.triggers.length, 3, 'idempotent');
  run(`TRIGGER_SPECS.push({ fn: 'x', everyMinutes: 7 })`);
  assert.throws(() => run(`installTriggers()`), /everyMinutes must be/);
  assert.equal(state.triggers.length, 3, 'validation happens before anything is deleted');
});

test('playbook module 8: logging redacts secrets', () => {
  const { run } = env();
  run(`AppLog.info('auth', 'login', { user: 'a', apiKey: 'SECRET', nested: { token: 'T' } }); AppLog.error('x', '=bad', { password: 'p' }); AppLog.flush();`);
  const rows = plain(run(`readTable_(getSpreadsheet_().getSheetByName('_Logs')).rows`));
  assert.equal(rows.length, 2);
  assert.ok(!/SECRET|"T"|"p"/.test(JSON.stringify(rows)), 'secrets redacted');
  assert.equal(rows[1].message, '=bad', 'formula-like message stored as text');
});

test('playbook module 9: agent endpoint', () => {
  const { run, state } = env();
  run(`getOrCreateSheet_('Tasks', ['title', 'status', 'due', 'secretNotes']).appendRow(['A', 'open', '', 'private'])`);
  assert.equal(run(`handleAgent_({ apiKey: 'x', method: 'records.list', params: { table: 'Tasks' } })`).error, 'unauthorized');
  state.scriptProps.set('AGENT_API_KEY', 'agentkey');
  assert.equal(run(`handleAgent_({ apiKey: 'agentkey', method: 'records.list', params: { table: '_Logs' } })`).error, 'unknown_table');
  const res = run(`handleAgent_({ apiKey: 'agentkey', method: 'records.list', params: { table: 'Tasks' } })`);
  assert.deepEqual(plain(Object.keys(res.rows[0])), ['title', 'status', 'due']);
  assert.equal(run(`handleAgent_({ apiKey: 'agentkey', method: 'callFunction', params: { table: 'Tasks' } })`).error, 'unknown_method');
});
