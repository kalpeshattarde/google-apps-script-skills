// templates/integrations/OpenWA.gs on the in-memory fakes, against a fake OpenWA server that
// follows the documented API (research/sources.md, "OpenWA", v0.25.0): sessions, send-text with
// Idempotency-Key, contacts/check, the message list (newest arrival first, keyset `after`,
// limit 1–100) and webhook deliveries. Numbers use the kit's fake 9100000xxxxx range.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadGs, BACKEND_FILES, ROOT } from './lib/load-gs.mjs';

const SID = '0a941dac-a965-45e7-b318-74ae8be134f0';
const KEY = 'key-123';
const BASE = 'https://wa.example.com';
const CHAT = '910000012345@c.us';
const MIN = 60 * 1000;

function fresh(props = {}) {
  const env = loadGs([...BACKEND_FILES, 'templates/integrations/OpenWA.gs']);
  env.run('setupDatabase()');
  const all = { OPENWA_BASE_URL: BASE, OPENWA_API_KEY: KEY, OPENWA_SESSION_ID: SID, ...props };
  for (const [k, v] of Object.entries(all)) if (v !== null) env.state.scriptProps.set(k, v);
  env.server = fakeServer(env.state);
  env.rows = () => JSON.parse(JSON.stringify(env.run(`Db.all('WaMessages')`)));
  env.err = code => { try { env.run(code); } catch (e) { return { code: e.code, message: e.message, details: JSON.parse(JSON.stringify(e.details || {})) }; } assert.fail('expected an error from ' + code); };
  return env;
}

/** A fake OpenWA server; `server.fail(url, params)` may return a response to override it. */
function fakeServer(state) {
  const server = { messages: [], seenKeys: new Map(), calls: [], fail: null, onWhatsApp: new Set(['910000012345']), n: 0 };
  state.fetchResponder = (url, params) => {
    const u = new URL(url);
    const q = Object.fromEntries(u.searchParams);
    const body = params.payload ? JSON.parse(params.payload) : null;
    server.calls.push({ method: params.method, path: u.pathname, query: q, headers: params.headers, body });
    if (server.fail) { const f = server.fail(u, params); if (f) return f; }
    if (params.headers['X-API-Key'] !== KEY) return { status: 401, body: { statusCode: 401, message: 'Invalid API key', error: 'Unauthorized' } };
    const base = '/api/sessions/' + SID;
    if (u.pathname === base && params.method === 'get') {
      return { status: 200, body: { id: SID, name: 'shop', status: 'ready', phone: '910000099999', pushName: 'Example Shop', connectedAt: '2026-10-26T08:00:00.000Z', lastActive: '2026-10-26T09:00:00.000Z', lastError: null, restriction: null } };
    }
    if (u.pathname === base + '/messages' && params.method === 'get') {
      let list = server.messages.filter(m => !q.direction || m.direction === q.direction)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
      if (q.after) {
        const i = list.findIndex(m => m.id === q.after);
        if (i === -1) return { status: 400, body: { statusCode: 400, message: 'Unknown cursor for this message selection', error: 'Bad Request' } };
        list = list.slice(i + 1);
      }
      const limit = Math.min(Math.max(parseInt(q.limit || '50', 10), 1), 100);
      return { status: 200, body: { messages: list.slice(0, limit), total: list.length } };
    }
    if (u.pathname === base + '/messages/send-text' && params.method === 'post') {
      const key = params.headers['Idempotency-Key'];
      if (key && server.seenKeys.has(key)) {
        const first = server.seenKeys.get(key);
        if (first.body !== params.payload) return { status: 422, body: { statusCode: 422, message: 'Idempotency-Key reused', code: 'IDEMPOTENCY_KEY_REUSED' } };
        return { status: 201, body: first.answer, headers: { 'Idempotent-Replayed': 'true' } };
      }
      const answer = { messageId: 'true_' + body.chatId + '_OUT' + (++server.n), timestamp: Math.floor(Date.now() / 1000) };
      if (key) server.seenKeys.set(key, { body: params.payload, answer });
      return { status: 201, body: answer };
    }
    const check = u.pathname.match(/\/contacts\/check\/(\d+)$/);
    if (check) {
      const exists = server.onWhatsApp.has(check[1]);
      return { status: 200, body: { number: check[1], exists, whatsappId: exists ? check[1] + '@c.us' : null } };
    }
    return { status: 404, body: { statusCode: 404, message: 'Not found' } };
  };
  return server;
}

/** An incoming message as OpenWA lists it: arrived `arrivedMinAgo`, written `writtenMinAgo` (message time). */
function msg(n, arrivedMinAgo, writtenMinAgo = arrivedMinAgo, extra = {}) {
  const now = Date.now();
  return {
    id: 'row-' + String(n).padStart(5, '0'), sessionId: SID, waMessageId: 'false_' + CHAT + '_IN' + n,
    chatId: CHAT, chatName: 'Asha Example', from: CHAT, to: '910000099999@c.us', body: 'Hello ' + n, type: 'text',
    direction: 'incoming', status: 'delivered', timestamp: Math.floor((now - writtenMinAgo * MIN) / 1000),
    createdAt: new Date(now - arrivedMinAgo * MIN).toISOString(), ...extra
  };
}

// ---------------------------------------------------------------- set-up and errors

test('settings: a missing property names itself; http and odd session ids are refused; /api is trimmed', () => {
  const missing = fresh({ OPENWA_API_KEY: null });
  assert.equal(missing.err('OpenWA.status()').code, 'CONFIG');
  assert.match(missing.err('OpenWA.status()').message, /OPENWA_API_KEY/);
  assert.match(fresh({ OPENWA_BASE_URL: 'http://wa.example.com' }).err('OpenWA.status()').message, /https/);
  assert.equal(fresh({ OPENWA_SESSION_ID: '../admin' }).err('OpenWA.status()').code, 'CONFIG');
  const env = fresh({ OPENWA_BASE_URL: BASE + '/api/' });
  const s = env.run('OpenWA.status()');
  assert.deepEqual(JSON.parse(JSON.stringify(s)), { status: 'ready', ready: true, phone: '+910000099999', name: 'Example Shop', lastError: '', restricted: false, connectedAt: '2026-10-26T08:00:00.000Z', lastActive: '2026-10-26T09:00:00.000Z' });
  assert.equal(env.server.calls[0].path, '/api/sessions/' + SID);
  assert.equal(env.server.calls[0].headers['X-API-Key'], KEY);
});

test('errors: OpenWA answers become kit error codes, and the API key never appears in them', () => {
  const env = fresh();
  const cases = [
    [{ status: 401, body: { statusCode: 401, message: 'Invalid API key' } }, 'CONFIG', /OPENWA_API_KEY/],
    [{ status: 403, body: { statusCode: 403, message: 'API key not authorized for this session' } }, 'CONFIG', /scope/],
    [{ status: 404, body: { statusCode: 404, message: 'Session not found' } }, 'NOT_FOUND', /OPENWA_SESSION_ID/],
    [{ status: 409, body: { statusCode: 409, message: 'Session is not ready' } }, 'BUSY', /not connected/],
    [{ status: 409, body: { statusCode: 409, message: 'x', code: 'IDEMPOTENCY_OUTCOME_UNKNOWN' } }, 'UPSTREAM', /may have been sent/],
    [{ status: 409, body: { statusCode: 409, message: 'x', code: 'IDEMPOTENCY_KEY_IN_PROGRESS' } }, 'BUSY', /still being sent/],
    [{ status: 422, body: { statusCode: 422, message: 'x', code: 'IDEMPOTENCY_KEY_REUSED' } }, 'CONFLICT', /already used/],
    [{ status: 429, body: { statusCode: 429, message: 'x', code: 'SEND_PACING_LIMITED', retryAfterSeconds: 3600 } }, 'RATE_LIMIT', /sending limit/],
    [{ status: 400, body: { statusCode: 400, message: ['chatId must be a string'] } }, 'VALIDATION', /chatId must be a string/],
    [{ status: 400, body: { statusCode: 400, message: 'Session shop is not started' } }, 'BUSY', /not started/],
    [new Error('Address unavailable'), 'UPSTREAM', /Could not reach/]
  ];
  for (const [answer, code, re] of cases) {
    env.server.fail = () => answer;
    const e = env.err(`OpenWA.sendText('${CHAT}', 'Hi')`);
    assert.equal(e.code, code, JSON.stringify(answer.body || answer.message));
    assert.match(e.message, re);
    assert.ok(!JSON.stringify(e).includes(KEY), 'the key leaked into an error');
  }
  env.server.fail = () => ({ status: 429, body: { statusCode: 429, message: 'x', code: 'SEND_PACING_LIMITED', retryAfterSeconds: 3600 } });
  assert.equal(env.err(`OpenWA.sendText('${CHAT}', 'Hi')`).details.retryAfterSeconds, 3600);
});

// ---------------------------------------------------------------- sending

test('sendText: documented request, a fresh Idempotency-Key per send, the send recorded once', () => {
  const env = fresh();
  const r = env.run(`OpenWA.sendText('+91 00000 12345', 'Your order is ready', { sentBy: 'staff@example.com' })`);
  const call = env.server.calls[0];
  assert.equal(call.method, 'post');
  assert.equal(call.path, `/api/sessions/${SID}/messages/send-text`);
  assert.deepEqual(call.body, { chatId: CHAT, text: 'Your order is ready' });
  assert.match(call.headers['Idempotency-Key'], /^gas-[0-9a-f-]{36}$/);
  assert.equal(r.replayed, false);
  assert.equal(r.chatId, CHAT);
  env.run(`OpenWA.sendText('${CHAT}', 'Second')`);
  assert.notEqual(env.server.calls[1].headers['Idempotency-Key'], call.headers['Idempotency-Key']);
  const rows = env.rows();
  assert.equal(rows.length, 2);
  assert.deepEqual([rows[0].direction, rows[0].status, rows[0].waId, rows[0].sentBy, rows[0].body], ['outgoing', 'sent', r.messageId, 'staff@example.com', 'Your order is ready']);
  // A group id is used as it is.
  env.run(`OpenWA.sendText('120363000000000001@g.us', 'Team update')`);
  assert.equal(env.server.calls[2].body.chatId, '120363000000000001@g.us');
});

test('sendText: the same key twice is a replay, not a second message, and is stored once', () => {
  const env = fresh();
  const a = env.run(`OpenWA.sendText('${CHAT}', 'Pay link', { idempotencyKey: 'order-42-reminder' })`);
  const b = env.run(`OpenWA.sendText('${CHAT}', 'Pay link', { idempotencyKey: 'order-42-reminder' })`);
  assert.equal(b.replayed, true);
  assert.equal(b.messageId, a.messageId);
  assert.equal(env.rows().length, 1);
  assert.equal(env.err(`OpenWA.sendText('${CHAT}', 'Other text', { idempotencyKey: 'order-42-reminder' })`).code, 'CONFLICT');
});

test('sendText: a 503 or a dropped connection is retried with the same key (no double send)', () => {
  const env = fresh();
  let n = 0;
  env.server.fail = () => (++n === 1 ? { status: 503, body: { statusCode: 503, message: 'lookup timed out' } } : (n === 2 ? new Error('Connection reset') : null));
  env.run(`OpenWA.sendText('${CHAT}', 'Hi')`);
  const sends = env.server.calls.filter(c => c.path.endsWith('/send-text'));
  assert.equal(sends.length, 3);
  assert.equal(new Set(sends.map(c => c.headers['Idempotency-Key'])).size, 1);
  assert.equal(env.rows().length, 1);
});

test('sendText: empty, too long or unusable input never reaches OpenWA', () => {
  const env = fresh();
  assert.equal(env.err(`OpenWA.sendText('${CHAT}', '   ')`).code, 'VALIDATION');
  assert.equal(env.err(`OpenWA.sendText('${CHAT}', 'x'.repeat(4097))`).code, 'VALIDATION');
  assert.equal(env.err(`OpenWA.sendText('not a number', 'Hi')`).code, 'VALIDATION');
  assert.equal(env.err(`OpenWA.sendText('${CHAT}', 'Hi', { idempotencyKey: 'has space' })`).code, 'VALIDATION');
  assert.equal(env.err(`OpenWA.sendMedia('image', '${CHAT}', { url: 'http://example.com/a.png' })`).code, 'VALIDATION');
  assert.equal(env.err(`OpenWA.sendMedia('video', '${CHAT}', { url: 'https://example.com/a.mp4' })`).code, 'VALIDATION');
  assert.equal(env.server.calls.length, 0);
});

test('sendMedia: a Blob goes as base64 with its type and name; a link as url', () => {
  const env = fresh();
  env.server.fail = (u, p) => (u.pathname.endsWith('/send-document') || u.pathname.endsWith('/send-image') ? { status: 201, body: { messageId: 'OUTDOC', timestamp: 1793000000 } } : null);
  env.run(`OpenWA.sendMedia('document', '${CHAT}', { blob: Utilities.newBlob('PDF', 'application/pdf', 'invoice-7.pdf'), caption: 'Invoice 7' })`);
  const doc = env.server.calls[0].body;
  assert.deepEqual([doc.chatId, doc.mimetype, doc.filename, doc.caption, Buffer.from(doc.base64, 'base64').toString()], [CHAT, 'application/pdf', 'invoice-7.pdf', 'Invoice 7', 'PDF']);
  env.server.fail = (u) => (u.pathname.endsWith('/send-image') ? { status: 201, body: { messageId: 'OUTIMG', timestamp: 1793000001 } } : null);
  env.run(`OpenWA.sendMedia('image', '${CHAT}', { url: 'https://example.com/a.png' })`);
  assert.deepEqual(env.server.calls[1].body, { chatId: CHAT, url: 'https://example.com/a.png' });
  assert.deepEqual(env.rows().map(r => r.type).sort(), ['document', 'image']);
});

test('checkNumber: yes, no, and "WhatsApp did not answer" is an error, never a no', () => {
  const env = fresh();
  assert.deepEqual(JSON.parse(JSON.stringify(env.run(`OpenWA.checkNumber('+91 00000 12345')`))), { exists: true, chatId: CHAT });
  assert.deepEqual(JSON.parse(JSON.stringify(env.run(`OpenWA.checkNumber('+91 00000 54321')`))), { exists: false, chatId: null });
  env.server.fail = () => ({ status: 503, body: { statusCode: 503, message: 'WhatsApp did not answer the lookup' } });
  assert.equal(env.err(`OpenWA.checkNumber('+91 00000 12345')`).code, 'UPSTREAM');
});

// ---------------------------------------------------------------- incoming: the poll

test('poll, first run: the last 24 hours in arrival order, no message-time filter, stored once', () => {
  const env = fresh();
  env.server.messages = [msg(1, 5), msg(2, 60), msg(3, 23 * 60), msg(4, 25 * 60), msg(5, 3 * 24 * 60)];
  const r = env.run('OpenWA.poll()');
  assert.deepEqual(JSON.parse(JSON.stringify(r)), { stored: 3, pages: 1, done: true, fromPhone: 0, updated: 0 });
  const q = env.server.calls[0].query;
  assert.deepEqual(q, { direction: 'incoming', limit: '100', inlineMedia: 'false' });
  const rows = env.rows();
  assert.deepEqual(rows.map(x => x.body).sort(), ['Hello 1', 'Hello 2', 'Hello 3']);
  assert.deepEqual([rows[0].direction, rows[0].status, rows[0].chatId, rows[0].name, rows[0].fromId], ['incoming', 'received', CHAT, 'Asha Example', CHAT]);
  assert.equal(env.run('OpenWA.poll()').stored, 0, 'a second run stores nothing new');
  assert.equal(env.rows().length, 3);
});

test('poll: a message that arrives late with an old message time is still found', () => {
  const env = fresh();
  env.server.messages = [msg(1, 30)];
  env.run('OpenWA.poll()');
  // The phone was offline: written two days ago, reached the gateway just now.
  env.server.messages.push(msg(2, 1, 2 * 24 * 60), msg(3, 2));
  assert.equal(env.run('OpenWA.poll()').stored, 2);
  assert.ok(env.rows().some(r => r.body === 'Hello 2'));
  // ...and the walk stopped at the look-back below the last mark: msg 1 was not re-read past it.
  const last = env.server.calls.at(-1).query;
  assert.equal(last.after, undefined);
});

test('poll: a row the gateway stored just under the mark (out of order) is caught by the look-back', () => {
  const env = fresh();
  env.server.messages = [msg(1, 30)];
  env.run('OpenWA.poll()');
  env.server.messages.push(msg(2, 33), msg(3, 60)); // 3 minutes under the mark: found; 30 minutes under: not walked again
  assert.equal(env.run('OpenWA.poll()').stored, 1);
  assert.deepEqual(env.rows().map(r => r.body).sort(), ['Hello 1', 'Hello 2']);
});

test('poll: pages with `after`; a cut-off walk resumes where it stopped and only then moves the mark', () => {
  const env = fresh();
  env.server.messages = Array.from({ length: 250 }, (_, i) => msg(i + 1, 5 + i));
  const first = env.run('OpenWA.poll({ maxPages: 1 })');
  assert.deepEqual(JSON.parse(JSON.stringify(first)), { stored: 100, pages: 1, done: false, fromPhone: 0, updated: 0 });
  const saved = JSON.parse(env.state.scriptProps.get('OPENWA_POLL'));
  assert.equal(saved.walk.after, 'row-00100');
  assert.equal(saved.mark, 0, 'the mark moves only when a walk finishes');
  // New messages arrive meanwhile; the walk goes on from its cursor first.
  env.server.messages.push(msg(900, 1));
  const second = env.run('OpenWA.poll()');
  assert.deepEqual(JSON.parse(JSON.stringify(second)), { stored: 150, pages: 2, done: true, fromPhone: 0, updated: 0 });
  assert.equal(env.server.calls[1].query.after, 'row-00100');
  assert.equal(env.server.calls[2].query.after, 'row-00200');
  // The next walk starts from the top and picks up what arrived during the resumed walk.
  assert.equal(env.run('OpenWA.poll()').stored, 1);
  assert.equal(env.rows().length, 251);
  assert.equal(JSON.parse(env.state.scriptProps.get('OPENWA_POLL')).walk, null);
});

test('poll: a network error mid-walk keeps the pages already read and resumes from the failed page', () => {
  const env = fresh();
  env.server.messages = Array.from({ length: 150 }, (_, i) => msg(i + 1, 5 + i));
  env.server.fail = (u) => (u.searchParams.get('after') === 'row-00100' ? new Error('Connection reset') : null);
  assert.throws(() => env.run('OpenWA.poll()'), /Could not reach/);
  assert.equal(env.rows().length, 100, 'page 1 is stored');
  const saved = JSON.parse(env.state.scriptProps.get('OPENWA_POLL'));
  assert.deepEqual([saved.walk.after, saved.mark, saved.polledAt], ['row-00100', 0, 0], 'resume point kept; no "last checked" for a failed run');
  env.server.fail = null;
  const r = env.run('OpenWA.poll()');
  assert.deepEqual([r.stored, r.done], [50, true]);
  assert.equal(env.server.calls.filter(c => c.query.direction === 'incoming').at(-1).query.after, 'row-00100');
});

test('poll: a cursor OpenWA no longer knows restarts the walk from the newest message', () => {
  const env = fresh();
  env.server.messages = Array.from({ length: 150 }, (_, i) => msg(i + 1, 5 + i));
  env.run('OpenWA.poll({ maxPages: 1 })');
  env.server.messages = env.server.messages.filter(m => m.id !== 'row-00100'); // the cursor row is gone
  const r = env.run('OpenWA.poll()');
  assert.equal(r.done, true);
  assert.deepEqual(env.server.calls.slice(1).filter(c => c.query.direction === 'incoming').map(c => c.query.after), ['row-00100', undefined, 'row-00101']);
  assert.equal(env.rows().length, 150, 'rows 1–100 from the first page, 101–150 after the restart, none twice');
});

test('openwaPoll trigger: a gateway that is down is logged, a set-up error is thrown, runs never overlap', () => {
  const env = fresh();
  env.server.fail = () => new Error('Connection refused');
  assert.doesNotThrow(() => env.run('openwaPoll()'));
  assert.ok(env.rows().length === 0);
  const fetches = env.server.calls.length;
  env.state.scriptProps.set('LEASE_openwa-poll', String(Date.now() + 60000));
  env.run('openwaPoll()');
  assert.equal(env.server.calls.length, fetches, 'a held lease means another run is busy');
  env.state.scriptProps.delete('LEASE_openwa-poll');
  env.server.fail = null;
  env.state.scriptProps.set('OPENWA_API_KEY', 'revoked');
  assert.throws(() => env.run('openwaPoll()'), /OPENWA_API_KEY/);
  assert.equal(env.state.scriptProps.get('LEASE_openwa-poll'), undefined, 'the lease is released after an error');
});

// ---------------------------------------------------------------- incoming: the webhook option

test('webhook option: key checked, deliveries de-duplicated, other sessions ignored, poll does not double rows', () => {
  const env = fresh({ WEBHOOK_KEY_OPENWA: 'hook-key' });
  const m = msg(7, 1);
  const delivery = (id, extra = {}) => ({ event: 'message.received', timestamp: new Date().toISOString(), sessionId: SID, idempotencyKey: id, deliveryId: 'dlv_' + id,
    data: { id: m.waMessageId, from: CHAT, to: m.to, body: 'Hello 7', type: 'text', timestamp: m.timestamp, isGroup: false, fromMe: false, chatId: CHAT, contact: { pushName: 'Asha Example' } }, ...extra });
  const post = (body, key = 'hook-key') => JSON.parse(env.run(`doPost({ parameter: { source: 'openwa', key: ${JSON.stringify(key)} }, postData: { type: 'application/json', contents: ${JSON.stringify(JSON.stringify(body))} } }).getContent()`));
  assert.equal(post(delivery('msg_1'), 'wrong').ok, false);
  assert.equal(post(delivery('msg_1')).ok, true);
  assert.equal(post(delivery('msg_1')).duplicate, true, 'a retried delivery is answered without storing it again');
  post(delivery('msg_1b')); // a second delivery of the same message (another webhook)
  post({ ...delivery('msg_2', { sessionId: 'another-session' }), data: { ...delivery('msg_2').data, id: 'OTHER1', body: 'Other session' } });
  post({ ...delivery('msg_3'), data: { ...delivery('msg_3').data, id: 'OWN1', fromMe: true } }); // our own message
  env.run('processInbox()');
  assert.deepEqual(env.rows().map(r => [r.body, r.name]), [['Hello 7', 'Asha Example']]);
  env.server.messages = [m];
  assert.equal(env.run('OpenWA.poll()').stored, 0, 'the poll finds the same WhatsApp id and skips it');
});

test('pruneWaMessages: rows older than OPENWA_KEEP_DAYS are deleted, newer ones kept', () => {
  const env = fresh({ OPENWA_KEEP_DAYS: '30' });
  env.server.messages = [msg(1, 5), msg(2, 10)];
  env.run('OpenWA.poll()');
  env.run(`Db.createMany('WaMessages', [{ waId: 'OLD1', chatId: '${CHAT}', direction: 'incoming', body: 'old', at: new Date(Date.now() - 40 * 86400000) }])`);
  assert.equal(env.rows().length, 3);
  env.run('pruneWaMessages()');
  assert.deepEqual(env.rows().map(r => r.body).sort(), ['Hello 1', 'Hello 2']);
});

// ---------------------------------------------------------------- the panel: modules/WaPanel.gs

/** OpenWA.gs + WaPanel.gs with users: owner (admin), ed (editor), view (viewer). */
function panel(props = {}) {
  const who = { email: 'owner@example.com' };
  const env = loadGs([...BACKEND_FILES, 'templates/integrations/OpenWA.gs', 'templates/modules/WaPanel.gs'], { activeUser: () => who.email });
  env.run('setupDatabase()');
  env.run(`Db.create('Users', { email: 'ed@example.com', role: 'editor' }); Db.create('Users', { email: 'view@example.com', role: 'viewer' }); Auth.invalidate();`);
  const all = { OPENWA_BASE_URL: BASE, OPENWA_API_KEY: KEY, OPENWA_SESSION_ID: SID, ...props };
  for (const [k, v] of Object.entries(all)) if (v !== null) env.state.scriptProps.set(k, v);
  env.server = fakeServer(env.state);
  env.as = email => { who.email = email; return env; };
  env.api = (action, payload) => JSON.parse(JSON.stringify(env.run(`api(${JSON.stringify(action)}, ${JSON.stringify(payload || {})})`)));
  env.ok = (action, payload) => { const r = env.api(action, payload); assert.equal(r.ok, true, action + ': ' + JSON.stringify(r.error)); return r.data; };
  env.sends = () => env.server.calls.filter(c => c.path.endsWith('/send-text')).length;
  return env.as('ed@example.com');
}
const OTHER = '910000054321@c.us';

test('panel: every wa.* route is for editors and up', () => {
  const env = panel();
  for (const action of ['wa.status', 'wa.chats', 'wa.messages', 'wa.seen', 'wa.send', 'wa.check', 'wa.refresh']) {
    assert.equal(env.as('view@example.com').api(action, {}).error.code, 'FORBIDDEN', action);
  }
  assert.equal(env.server.calls.length, 0);
  env.as('ed@example.com').ok('wa.chats');
});

test('panel status: what is missing, a gateway that is down, a ready session', () => {
  const none = panel({ OPENWA_BASE_URL: null, OPENWA_API_KEY: null, OPENWA_SESSION_ID: null });
  const s0 = none.ok('wa.status');
  assert.deepEqual([s0.configured, s0.missing], [false, ['OPENWA_BASE_URL', 'OPENWA_API_KEY', 'OPENWA_SESSION_ID']]);
  assert.equal(none.server.calls.length, 0);
  const env = panel();
  env.server.fail = () => new Error('Connection refused');
  const s1 = env.ok('wa.status');
  assert.deepEqual([s1.configured, s1.reachable, s1.ready], [true, false, false]);
  assert.match(s1.problem, /Could not reach/);
  env.server.fail = null;
  const s2 = env.ok('wa.status');
  assert.deepEqual([s2.reachable, s2.ready, s2.status, s2.phone, s2.newChatsPerDay, s2.newChatsLeft, s2.polledAt], [true, true, 'ready', '+910000099999', 5, 5, null]);
  env.ok('wa.refresh');
  assert.ok(env.ok('wa.status').polledAt, 'the last check is shown after a poll');
});

test('panel chats and messages: grouped, newest first, unread until seen, searchable', () => {
  const env = panel();
  env.server.messages = [msg(1, 30), msg(2, 20), msg(3, 10, 10, { chatId: OTHER, from: OTHER, chatName: 'Ravi Example', waMessageId: 'X3' })];
  env.ok('wa.refresh');
  env.ok('wa.send', { to: CHAT, text: 'Thanks!', key: 'k-0000001' });
  const chats = env.ok('wa.chats');
  assert.deepEqual(chats.map(c => [c.chatId, c.title, c.number, c.unread, c.contacted, c.count]), [
    [CHAT, 'Asha Example', '+910000012345', 2, true, 3],
    [OTHER, 'Ravi Example', '+910000054321', 1, true, 1]
  ]);
  assert.deepEqual([chats[0].last.direction, chats[0].last.body], ['outgoing', 'Thanks!']);
  assert.deepEqual(env.ok('wa.chats', { search: 'ravi' }).map(c => c.chatId), [OTHER]);
  assert.deepEqual(env.ok('wa.chats', { search: '54321' }).map(c => c.chatId), [OTHER]);
  const thread = env.ok('wa.messages', { chatId: CHAT });
  assert.deepEqual(thread.messages.map(m => [m.direction, m.body, m.sentBy]), [['incoming', 'Hello 1', ''], ['incoming', 'Hello 2', ''], ['outgoing', 'Thanks!', 'ed@example.com']]);
  assert.deepEqual([thread.title, thread.contacted, thread.more], ['Asha Example', true, false]);
  assert.equal(env.ok('wa.seen', { chatId: CHAT }).marked, 2);
  assert.equal(env.ok('wa.seen', { chatId: CHAT }).marked, 0);
  assert.deepEqual(env.ok('wa.chats').map(c => c.unread), [0, 1]);
  assert.equal(env.api('wa.messages', { chatId: 'x@evil' }).error.code, 'VALIDATION');
});

test('panel send: a number that never wrote needs confirmation, and only a few new chats a day', () => {
  const env = panel({ OPENWA_NEW_CHATS_PER_DAY: '2' });
  const cold = (n, extra = {}) => env.api('wa.send', { to: '+91 00000 1000' + n, text: 'Hello', key: 'cold-key-' + n + (extra.k || ''), ...extra });
  const refused = cold(1);
  assert.deepEqual([refused.error.code, refused.error.details.confirmNew], ['VALIDATION', 'needed']);
  assert.equal(env.sends(), 0, 'nothing reaches OpenWA without the confirmation');
  assert.equal(cold(1, { confirmNew: true }).ok, true);
  assert.equal(cold(1, { k: 'c' }).error.details.confirmNew, 'needed', 'still new: they have not written back');
  assert.equal(cold(1, { confirmNew: true, k: 'b' }).ok, true, 'a second message to the same new chat does not count again');
  assert.equal(cold(2, { confirmNew: true }).ok, true);
  const capped = cold(3, { confirmNew: true });
  assert.equal(capped.error.code, 'RATE_LIMIT');
  assert.match(capped.error.message, /OPENWA_NEW_CHATS_PER_DAY/);
  assert.equal(cold(1, { confirmNew: true, k: 'd' }).ok, true, 'at the cap, chats already started today can still get a message');
  assert.equal(env.sends(), 4);
  assert.equal(env.ok('wa.status').newChatsLeft, 0);
  // A chat that wrote to us is not limited.
  env.server.messages = [msg(1, 5)];
  env.ok('wa.refresh');
  assert.equal(env.api('wa.send', { to: CHAT, text: 'Reply', key: 'reply-key-1' }).ok, true);
  const off = panel({ OPENWA_NEW_CHATS_PER_DAY: '0' });
  assert.match(off.api('wa.send', { to: OTHER, text: 'Hi', key: 'off-key-01', confirmNew: true }).error.message, /turned off/);
});

test('panel send: a per-minute cap for the whole app; a retried key is one WhatsApp message', () => {
  const env = panel({ OPENWA_SENDS_PER_MINUTE: '2' });
  env.server.messages = [msg(1, 5)];
  env.ok('wa.refresh');
  const first = env.ok('wa.send', { to: CHAT, text: 'One', key: 'same-key-01' });
  const again = env.ok('wa.send', { to: CHAT, text: 'One', key: 'same-key-01' });
  assert.deepEqual([again.replayed, again.waId], [true, first.waId]);
  assert.equal(env.ok('wa.messages', { chatId: CHAT }).messages.filter(m => m.direction === 'outgoing').length, 1);
  const third = env.api('wa.send', { to: CHAT, text: 'Two', key: 'other-key-1' });
  assert.equal(third.error.code, 'RATE_LIMIT');
  assert.equal(env.sends(), 2);
  assert.equal(env.api('wa.send', { to: CHAT, text: 'x', key: 'short' }).error.code, 'VALIDATION');
  assert.equal(env.api('wa.send', { to: CHAT, text: ' ', key: 'empty-text' }).error.details.text, 'Write a message first.');
});

test('panel refresh: waits for a running poll instead of walking twice; the module installs both triggers', () => {
  const env = panel();
  env.state.scriptProps.set('LEASE_openwa-poll', String(Date.now() + 60000));
  assert.deepEqual(env.ok('wa.refresh'), { stored: 0, pages: 0, done: false, fromPhone: 0, updated: 0, busy: true });
  assert.equal(env.server.calls.length, 0);
  env.state.scriptProps.delete('LEASE_openwa-poll');
  env.server.messages = [msg(1, 5)];
  assert.deepEqual(env.ok('wa.refresh'), { stored: 1, pages: 1, done: true, fromPhone: 0, updated: 0, busy: false });
  const triggers = JSON.parse(JSON.stringify(env.as('owner@example.com').run('Triggers.installAll()')));
  const mine = triggers.filter(t => ['openwaPoll', 'pruneWaMessages'].includes(t.handler)).map(t => t.handler).sort();
  assert.deepEqual(mine, ['openwaPoll', 'pruneWaMessages']);
});

// ---------------------------------------------------------------- recipe 40's example, taken from the Markdown

test('recipe 40: notifyOrderReady_ sends once per order even when it runs twice, and never throws', () => {
  const md = fs.readFileSync(path.join(ROOT, 'recipes/40-whatsapp-openwa-panel.md'), 'utf8');
  const blocks = [...md.matchAll(/```javascript\n([\s\S]*?)```/g)].map(m => m[1]).filter(b => b.includes('notifyOrderReady_'));
  assert.equal(blocks.length, 1, 'one example block in recipe 40');
  const env = fresh();
  env.run(blocks[0]);
  const order = "{ id: 'A17', phone: '+91 00000 12345', name: 'Asha', number: 'ORD-17' }";
  const first = env.run(`notifyOrderReady_(${order})`);
  const again = env.run(`notifyOrderReady_(${order})`);
  assert.equal(again.replayed, true);
  assert.equal(again.messageId, first.messageId);
  assert.equal(env.server.seenKeys.size, 1);
  assert.equal(env.server.calls[0].headers['Idempotency-Key'], 'order-A17-ready');
  assert.equal(env.rows().length, 1);
  assert.equal(env.run("notifyOrderReady_({ id: 'A18', name: 'No phone' })"), null);
  env.server.fail = () => ({ status: 409, body: { statusCode: 409, message: 'x', code: 'IDEMPOTENCY_OUTCOME_UNKNOWN' } });
  assert.equal(env.run(`notifyOrderReady_({ id: 'A19', phone: '+91 00000 12345', name: 'B', number: 'ORD-19' })`), null);
});

// ---------------------------------------------------------------- outgoing: delivery statuses and the phone

const ME = '910000099999@c.us';
/** An outgoing message as OpenWA lists it (sent by the app or typed on the linked phone). */
function out(n, arrivedMinAgo, status, extra = {}) {
  return msg(n, arrivedMinAgo, arrivedMinAgo, { direction: 'outgoing', status, from: ME, to: CHAT, chatName: 'Example Shop', waMessageId: 'true_' + CHAT + '_OUT' + n, body: 'Out ' + n, ...extra });
}

test('statuses: a sent reply becomes delivered, then read, and never goes back; failed only replaces sent', () => {
  const env = fresh();
  const a = env.run(`OpenWA.sendText('${CHAT}', 'Your parcel left')`);
  const b = env.run(`OpenWA.sendText('${CHAT}', 'Second note')`);
  const status = () => Object.fromEntries(env.rows().map(r => [r.waId, r.status]));
  env.server.messages = [out(1, 2, 'delivered', { waMessageId: a.messageId }), out(2, 1, 'pending', { waMessageId: b.messageId })];
  assert.deepEqual(JSON.parse(JSON.stringify(env.run('OpenWA.poll()'))), { stored: 0, pages: 1, done: true, fromPhone: 0, updated: 1 });
  assert.deepEqual(status(), { [a.messageId]: 'delivered', [b.messageId]: 'sent' });
  env.server.messages[0].status = 'read';
  env.server.messages[1].status = 'failed';
  assert.equal(env.run('OpenWA.poll()').updated, 2);
  assert.deepEqual(status(), { [a.messageId]: 'read', [b.messageId]: 'failed' });
  env.server.messages[0].status = 'failed'; // a read message cannot fail afterwards
  assert.equal(env.run('OpenWA.poll()').updated, 0);
  env.server.messages[0].status = 'delivered'; // a late, out-of-order receipt
  env.server.messages[1].status = 'read';
  assert.equal(env.run('OpenWA.poll()').updated, 0);
  assert.deepEqual(status(), { [a.messageId]: 'read', [b.messageId]: 'failed' });
  assert.equal(env.rows().length, 2, 'the app\'s own sends are matched, not stored again');
});

test('the phone: messages typed on the linked phone are stored once, with no sender, and start new chats too', () => {
  const env = panel();
  env.server.messages = [
    out(7, 3, 'read', { chatId: OTHER, to: OTHER, body: 'Typed on the phone' }),
    out(9, 2, 'pending', { chatId: OTHER, to: OTHER, body: 'Still going out' }),
    out(8, 49 * 60, 'read', { chatId: OTHER, to: OTHER, body: 'Two days ago' })
  ];
  const r = env.ok('wa.refresh');
  assert.deepEqual([r.fromPhone, r.updated], [2, 0]);
  assert.equal(env.ok('wa.refresh').fromPhone, 0, 'stored once');
  const thread = env.ok('wa.messages', { chatId: OTHER });
  assert.deepEqual(thread.messages.map(m => [m.direction, m.body, m.sentBy, m.status]), [['outgoing', 'Typed on the phone', '', 'read'], ['outgoing', 'Still going out', '', 'sent']]);
  assert.equal(thread.contacted, false);
  assert.equal(env.ok('wa.status').newChatsLeft, 4, 'a chat started from the phone counts toward the daily limit');
});

test('outgoing pass: 48 hours back at most, 5 pages a poll (1 from the page), skipped while an incoming walk is unfinished', () => {
  const env = fresh();
  env.server.messages = Array.from({ length: 650 }, (_, i) => out(i + 1, 1 + i)); // all within 48 h
  const r = env.run('OpenWA.poll()');
  assert.deepEqual([r.fromPhone, env.server.calls.filter(c => c.query.direction === 'outgoing').length], [500, 5]);
  const p = panel();
  p.server.messages = Array.from({ length: 150 }, (_, i) => out(i + 1, 1 + i));
  p.ok('wa.refresh');
  assert.equal(p.server.calls.filter(c => c.query.direction === 'outgoing').length, 1);
  const cut = fresh();
  cut.server.messages = [...Array.from({ length: 150 }, (_, i) => msg(i + 1, 5 + i)), out(900, 1)];
  const c = cut.run('OpenWA.poll({ maxPages: 1 })');
  assert.deepEqual([c.done, c.fromPhone, cut.server.calls.filter(x => x.query.direction === 'outgoing').length], [false, 0, 0]);
});
