/**
 * gas-mock.js — Minimal in-memory stand-ins for the Apps Script services the engine uses,
 * so the real .gs files can run end-to-end under Node. Not a full emulator: it models
 * exactly the behaviour the engine depends on (grid bounds, Gmail threading headers, etc.).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const zlib = require('zlib');

const GAS_DIR = path.join(__dirname, '..', 'src');
const ME = 'me@akhq.test';

class MockRange {
  constructor(sheet, row, col, numRows, numCols) {
    Object.assign(this, { sheet, row, col, numRows, numCols });
  }
  getValues() {
    const out = [];
    for (let r = 0; r < this.numRows; r++) {
      const src = this.sheet.data[this.row - 1 + r] || [];
      const line = [];
      for (let c = 0; c < this.numCols; c++) {
        const v = src[this.col - 1 + c];
        line.push(v === undefined || v === null ? '' : v);
      }
      out.push(line);
    }
    return out;
  }
  setValues(values) {
    if (values.length !== this.numRows || values.some(r => r.length !== this.numCols)) {
      throw new Error('The number of rows or columns in the data does not match the range.');
    }
    values.forEach((line, r) => {
      const idx = this.row - 1 + r;
      while (this.sheet.data.length <= idx) this.sheet.data.push([]);
      line.forEach((v, c) => { this.sheet.data[idx][this.col - 1 + c] = v; });
    });
    return this;
  }
  setValue(v) { return this.setValues([[v]]); }
  setNumberFormat() { return this; }
  setFontWeight() { return this; }
  setBackground() { return this; }
  setFontColor() { return this; }
}

class MockSheet {
  constructor(name, rows, maxCols) {
    this.name = name;
    this.data = (rows || []).map(r => r.slice()); // copy, like a real sheet: tests must not share row arrays
    this.maxCols = maxCols || Math.max(26, ...this.data.map(r => r.length));
    this.maxRows = Math.max(1000, this.data.length);
  }
  getMaxRows() { return this.maxRows; }
  insertRowsAfter(after, n) { this.maxRows += n; return this; }
  getName() { return this.name; }
  setName(n) { this.name = n; return this; }
  getLastRow() {
    for (let r = this.data.length - 1; r >= 0; r--) {
      if ((this.data[r] || []).some(v => v !== '' && v !== undefined && v !== null)) return r + 1;
    }
    return 0;
  }
  getLastColumn() {
    let max = 0;
    this.data.forEach(r => (r || []).forEach((v, c) => { if (v !== '' && v !== undefined && v !== null) max = Math.max(max, c + 1); }));
    return max;
  }
  getMaxColumns() { return this.maxCols; }
  insertColumnsAfter(after, n) { this.maxCols += n; return this; }
  getRange(a, b, c, d) {
    if (typeof a === 'string') return new MockRange(this, 1, 1, 1, 1); // A1-notation only used for formatting
    const range = new MockRange(this, a, b, c || 1, d || 1);
    if (range.col < 1 || range.row < 1 || range.col + range.numCols - 1 > this.maxCols) {
      throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
    }
    return range;
  }
  appendRow(row) {
    this.data.splice(this.getLastRow(), 0, row.slice());
    this.maxCols = Math.max(this.maxCols, row.length);
    return this;
  }
  setFrozenRows() { return this; }
  clear() { this.data = []; return this; }
  setColumnWidth() { return this; }
}

class MockSpreadsheet {
  constructor(id) { this.sheets = []; this.id = id || 'SPREADSHEET-1'; }
  getId() { return this.id; }
  getUrl() { return 'https://docs.google.com/spreadsheets/d/SPREADSHEET-1/edit'; }
  getSheets() { return this.sheets; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n) { const s = new MockSheet(n, [], 26); this.sheets.push(s); return s; }
  setName(n) { this.title = n; return this; }
}

/** Gmail store shared by GmailApp and the Gmail advanced service mocks. */
class MockMailbox {
  constructor() {
    this.threads = {};
    this.seq = 0;
    this.sentLog = [];
  }
  nextId(prefix) { this.seq++; return prefix + this.seq; }

  addMessage(threadId, msg) {
    const id = this.nextId('msg-');
    const full = Object.assign({ id, labelIds: [], date: new Date(), messageIdHeader: '<' + id + '@mock.mail>', references: '' }, msg);
    if (!threadId || !this.threads[threadId]) {
      threadId = threadId || this.nextId('thread-');
      this.threads[threadId] = { id: threadId, messages: [] };
    }
    this.threads[threadId].messages.push(full);
    return { id, threadId, message: full };
  }

  /** Simulates a lead replying; omit threadId to start a new conversation. */
  injectReply(threadId, msg) {
    return this.addMessage(threadId, Object.assign({ to: ME }, msg));
  }
}

function decodeMime(raw) {
  const mime = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  const split = mime.indexOf('\r\n\r\n');
  const headers = {};
  mime.slice(0, split).split('\r\n').forEach(line => {
    const i = line.indexOf(':');
    headers[line.slice(0, i).toLowerCase()] = line.slice(i + 1).trim();
  });
  const decodeWord = s => s.replace(/=\?UTF-8\?B\?([^?]+)\?=/g, (_, b) => Buffer.from(b, 'base64').toString('utf8'));
  return {
    headers,
    from: headers['from'],
    to: headers['to'],
    subject: decodeWord(headers['subject'] || ''),
    body: Buffer.from(mime.slice(split + 4).replace(/\r\n/g, ''), 'base64').toString('utf8')
  };
}

/** Utilities.formatDate stand-in: like Apps Script, it renders the moment in the given time zone. */
function formatDate(d, tz, pattern) {
  const pad = n => String(n).padStart(2, '0');
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: tz || 'UTC', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'long' }).formatToParts(d).forEach(x => { p[x.type] = x.value; });
  const month = Number(p.month);
  const hour = Number(p.hour) % 24;
  const map = {
    yyyy: p.year, MMMM: months[month - 1], MM: pad(month), dd: pad(p.day), d: Number(p.day),
    EEEE: p.weekday, EEE: p.weekday.slice(0, 3), HH: pad(hour), H: hour,
    mm: pad(p.minute), m: Number(p.minute), ss: pad(p.second)
  };
  return pattern.replace(/yyyy|MMMM|MM|dd|EEEE|EEE|HH|mm|ss|d|H|m/g, t => String(map[t]));
}

/**
 * In-memory Hostinger Mail API (https://api.mail.hostinger.com/api/v1), modelled on the real one:
 * send returns 204 with no IDs and saves a copy to INBOX.Sent; inReplyTo {uid, folder} copies that
 * message's Message-ID into In-Reply-To; search filters subject/from/to are OR-combined substrings.
 */
class MockHostinger {
  constructor(address) {
    this.address = address;
    this.token = 'hm-test-token-0123456789abcdef';
    this.mailboxId = 'MBX-1';
    this.folders = { INBOX: [], 'INBOX.Sent': [] };
    this.uid = 0;
    this.requests = [];
    this.failNext = [];      // status codes to return for the next requests (e.g. [429])
    this.sentCopyDelay = 0;  // searches that miss a new Sent copy before it shows up
  }
  get sent() { return this.folders['INBOX.Sent']; }
  add(folder, m) {
    this.uid++;
    const msg = Object.assign({ uid: this.uid, path: folder, date: new Date().toISOString(), flags: [], subject: '',
      from: { name: '', address: '' }, to: [], messageId: '<hm' + this.uid + '@mock.hostinger>', inReplyTo: null, text: '' }, m);
    this.folders[folder].push(msg);
    return msg;
  }
  /** Simulates mail arriving in the inbox. */
  injectInbound(m) {
    return this.add('INBOX', { from: { name: m.name || '', address: m.from }, to: [{ name: '', address: this.address }],
      subject: m.subject || '', text: m.body || '', inReplyTo: m.inReplyTo || null, date: (m.date || new Date()).toISOString() });
  }
  handle(url, params) {
    const u = new URL(url);
    const method = String(params.method || 'get').toLowerCase();
    const body = params.payload ? JSON.parse(params.payload) : {};
    this.requests.push({ method: method, path: u.pathname, body: body });
    const reply = (code, obj) => ({
      getResponseCode: () => code,
      getContentText: () => (obj === undefined ? '' : JSON.stringify(obj)),
      getHeaders: () => (code === 429 ? { 'Retry-After': '1' } : {})
    });
    const notFound = () => reply(404, { error: 'Resource not found.', code: 'ERR_RESOURCE_NOT_FOUND' });
    if (this.failNext.length) return reply(this.failNext.shift(), { error: 'Too Many Requests', code: 'ERR_TOO_MANY_REQUESTS' });
    if ((params.headers || {}).Authorization !== 'Bearer ' + this.token) return reply(401, { error: 'Unauthenticated.', code: 'ERR_UNAUTHENTICATED' });

    const p = u.pathname.replace(/^\/api\/v1/, '');
    if (p === '/me' && method === 'get') {
      return reply(200, { data: { orderResourceId: 'OR-1', mailboxes: [{ resourceId: this.mailboxId, address: this.address }] } });
    }
    const mb = p.match(/^\/mailboxes\/([^/]+)(\/.*)$/);
    if (!mb || decodeURIComponent(mb[1]) !== this.mailboxId) return reply(403, { error: 'Forbidden.', code: 'ERR_FORBIDDEN' });
    const rest = mb[2];
    if (rest === '/folders' && method === 'get') {
      return reply(200, { data: [{ path: 'INBOX', name: 'INBOX', specialUse: '\\Inbox' }, { path: 'INBOX.Sent', name: 'Sent', specialUse: '\\Sent' }] });
    }
    if (rest === '/quota') {
      return reply(200, { data: { quotas: [{ resourceName: 'MESSAGE', usage: this.uid, limit: 300000 }] } });
    }
    if (rest === '/send' && method === 'post') {
      let inReplyTo = null;
      if (body.inReplyTo) {
        const src = (this.folders[body.inReplyTo.folder] || []).find(x => x.uid === body.inReplyTo.uid);
        if (!src) return notFound();
        inReplyTo = src.messageId;
      }
      const copy = this.add('INBOX.Sent', { from: { name: body.displayName || '', address: this.address },
        to: (body.to || []).map(a => ({ name: '', address: a })), subject: body.subject || '', text: body.text || '', inReplyTo: inReplyTo });
      copy.hiddenFor = this.sentCopyDelay;
      return reply(204);
    }
    const f = rest.match(/^\/folders\/([^/]+)\/messages(\/.*)?$/);
    if (!f) return notFound();
    const list = this.folders[decodeURIComponent(f[1])];
    if (!list) return notFound();
    const sub = f[2] || '';
    if (sub === '/search' && method === 'post') {
      const page = Number(u.searchParams.get('page') || 1);
      const per = Number(u.searchParams.get('perPage') || 25);
      const field = (m, k) => (k === 'from' ? m.from.name + ' ' + m.from.address : k === 'to' ? m.to.map(a => a.address).join(',') : m[k] || '');
      const subs = ['subject', 'from', 'to'].filter(k => body[k]);
      const hits = list.filter(m => {
        if (m.hiddenFor > 0) { m.hiddenFor--; return false; }
        if (body.since && Date.parse(m.date) < Date.parse(body.since + 'T00:00:00Z')) return false;
        return !subs.length || subs.some(k => field(m, k).toLowerCase().indexOf(String(body[k]).toLowerCase()) !== -1);
      }).sort((a, b) => b.uid - a.uid);
      const data = hits.slice((page - 1) * per, page * per).map(m => {
        const out = Object.assign({}, m);
        delete out.text;
        delete out.hiddenFor;
        return out;
      });
      return reply(200, { data: data, pagination: { page: page, perPage: per, total: hits.length } });
    }
    const t = sub.match(/^\/(\d+)\/text$/);
    if (t && method === 'get') {
      const m = list.find(x => x.uid === Number(t[1]));
      return m ? reply(200, { data: { text: m.text, html: '' } }) : notFound();
    }
    return notFound();
  }
}

/**
 * In-memory AI model APIs, shaped like the real ones: Anthropic Messages, OpenAI Chat Completions (also used for
 * the OpenAI-compatible base URL https://llm.example.com/v1) and Gemini generateContent, plus each one's model
 * lookup (GET …/models/{id}). Completions return the texts queued in `replies` (or `reply(request)`), in order.
 */
class MockAi {
  constructor() {
    this.requests = [];
    this.replies = [];
    this.reply = null;
    this.failNext = [];   // status codes for the next requests (e.g. [429])
    this.refuseNext = 0;  // completions to answer with a refusal
    this.keys = { anthropic: 'sk-ant-test-0123456789abcdef', openai: 'sk-openai-test-0123456789', gemini: 'gemini-test-key-0123456789', compatible: 'compat-test-key-0123456789', openrouter: 'sk-or-test-0123456789' };
    this.models = ['claude-opus-5-5', 'claude-haiku-5-5', 'gpt-test', 'gemini-test', 'vendor/model-x', 'xingchen-agi/xing4.0-29b-a4b:free', 'nvidia/nemotron-3.5-lightning:free', 'liquid/lfm-2.5-2.6b:free'];
  }
  handles(url) {
    return /^https:\/\/(api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com|llm\.example\.com|openrouter\.ai)\//.test(String(url));
  }
  get completions() {
    return this.requests.filter(r => r.method === 'post');
  }
  handle(url, params) {
    const u = new URL(url);
    const method = String(params.method || 'get').toLowerCase();
    const headers = params.headers || {};
    const body = params.payload ? JSON.parse(params.payload) : undefined;
    const provider = { 'api.anthropic.com': 'anthropic', 'api.openai.com': 'openai', 'generativelanguage.googleapis.com': 'gemini', 'openrouter.ai': 'openrouter' }[u.host] || 'compatible';
    const req = { provider: provider, url: String(url), path: u.pathname, method: method, headers: headers, body: body };
    this.requests.push(req);
    const reply = (code, obj) => ({
      getResponseCode: () => code,
      getContentText: () => (obj === undefined ? '' : JSON.stringify(obj)),
      getHeaders: () => (code === 429 ? { 'retry-after': '1' } : {})
    });
    if (this.failNext.length) { const c = this.failNext.shift(); return reply(c, { error: { message: 'mock failure ' + c } }); }
    const key = provider === 'anthropic' ? headers['x-api-key'] : provider === 'gemini' ? headers['x-goog-api-key'] : String(headers.Authorization || '').replace(/^Bearer /, '');
    if (key !== this.keys[provider]) return reply(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid api key' } });
    if (method === 'get') {
      if (/\/models$/.test(u.pathname)) return reply(200, { data: this.models.map(id => ({ id: id })) });
      const id = decodeURIComponent(u.pathname.split('/models/')[1] || '');
      return this.models.indexOf(id) !== -1 ? reply(200, { id: id }) : reply(404, { error: { message: 'model: ' + id } });
    }
    const model = provider === 'gemini' ? decodeURIComponent(u.pathname.split('/models/')[1]).replace(/:generateContent$/, '') : body.model;
    if (this.models.indexOf(model) === -1) return reply(404, { error: { message: 'model: ' + model } });
    const refused = this.refuseNext > 0 && this.refuseNext-- > 0;
    const text = refused ? '' : this.replies.length ? this.replies.shift() : this.reply ? this.reply(req) : 'hey, a default mock reply that is long enough to pass every rule easily. worth a quick chat?';
    if (provider === 'anthropic') {
      return reply(200, { type: 'message', model: model, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: text }],
        stop_reason: refused ? 'refusal' : 'end_turn', usage: { input_tokens: 300, output_tokens: 40 } });
    }
    if (provider === 'gemini') {
      return reply(200, { candidates: [{ content: { role: 'model', parts: [{ text: text }] }, finishReason: refused ? 'SAFETY' : 'STOP' }],
        usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 40 } });
    }
    return reply(200, { choices: [{ message: { role: 'assistant', content: text }, finish_reason: refused ? 'content_filter' : 'stop' }],
      usage: { prompt_tokens: 300, completion_tokens: 40 } });
  }
}

/**
 * In-memory Google DNS-over-HTTPS (https://dns.google/resolve?name=…&type=MX|A), shaped like the real JSON API.
 * Unknown domains get a normal MX record. Set domains[name] to 'NXDOMAIN', { MX: [...], A: [...] } (use
 * MX: ['0 .'] for a null MX), or fail[name] = 500 for a failed lookup. Every request is kept in `requests`.
 */
class MockDns {
  constructor() {
    this.domains = {};
    this.fail = {};
    this.requests = [];
  }
  handle(url) {
    const u = new URL(url);
    const name = u.searchParams.get('name');
    const type = u.searchParams.get('type');
    this.requests.push({ name: name, type: type });
    const reply = (code, obj) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(obj), getHeaders: () => ({}) });
    if (this.fail[name]) return reply(this.fail[name], { error: 'mock failure' });
    const rec = this.domains[name] === undefined ? { MX: ['10 mx.' + name + '.'] } : this.domains[name];
    if (rec === 'NXDOMAIN') return reply(200, { Status: 3, Question: [{ name: name + '.', type: type === 'MX' ? 15 : 1 }] });
    const code = type === 'MX' ? 15 : 1;
    const answers = (rec[type] || []).map(data => ({ name: name + '.', type: code, TTL: 300, data: data }));
    return reply(200, Object.assign({ Status: 0, Question: [{ name: name + '.', type: code }] }, answers.length ? { Answer: answers } : {}));
  }
}

function createGasEnvironment(opts) {
  opts = opts || {};
  const ss = new MockSpreadsheet();
  const hostinger = new MockHostinger(opts.hostingerAddress || 'team@akhq.test');
  const ai = new MockAi();
  const dns = new MockDns();
  const mailbox = new MockMailbox();
  const props = {};
  const otherSpreadsheets = {}; // other spreadsheets openById can reach, keyed by ID
  const triggers = [];
  const mailAppSent = [];
  const logs = [];
  let uiAvailable = !!opts.uiAvailable;
  let menusAdded = 0;

  const toThreadView = t => ({ getId: () => t.id, _t: t });
  const toMessageView = m => ({
    getId: () => m.id,
    getFrom: () => m.from,
    getDate: () => m.date,
    getPlainBody: () => m.body,
    getSubject: () => m.subject,
    isDraft: () => (m.labelIds || []).indexOf('DRAFT') !== -1
  });

  const globals = {
    console,
    Logger: { log: msg => logs.push(String(msg)) },
    Session: {
      getEffectiveUser: () => ({ getEmail: () => opts.me || ME }),
      getActiveUser: () => ({ getEmail: () => opts.me || ME }),
      getScriptTimeZone: () => 'Asia/Kolkata'
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => (opts.standalone ? null : ss),
      openById: id => { if (otherSpreadsheets[id]) return otherSpreadsheets[id]; if (opts.standalone && !ss.created) throw new Error('not found'); return ss; },
      create: title => { ss.created = true; ss.title = title; if (!ss.sheets.length) ss.sheets.push(new MockSheet('Sheet1', [], 26)); return ss; },
      flush: () => {},
      getUi: () => {
        if (!uiAvailable) throw new Error('Cannot call SpreadsheetApp.getUi() from this context.');
        const menu = { addItem: () => menu, addSeparator: () => menu, addToUi: () => { menusAdded++; } };
        return { alert: () => 'OK', ButtonSet: { OK: 'OK', YES_NO: 'YES_NO' }, Button: { YES: 'YES' }, createMenu: () => menu };
      }
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => (k in props ? props[k] : null),
        setProperty: (k, v) => { props[k] = String(v); },
        deleteProperty: k => { delete props[k]; },
        getProperties: () => Object.assign({}, props)
      })
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    UrlFetchApp: {
      fetch: (url, params) => {
        if (String(url).indexOf('https://api.mail.hostinger.com/') === 0) return hostinger.handle(url, params || {});
        if (ai.handles(url)) return ai.handle(url, params || {});
        if (String(url).indexOf('https://dns.google/resolve?') === 0) return dns.handle(url);
        throw new Error('Mock UrlFetchApp: no route for ' + url);
      }
    },
    Utilities: {
      Charset: { UTF_8: 'UTF-8' },
      base64Encode: s => Buffer.from(String(s), 'utf8').toString('base64'),
      base64Decode: s => Array.from(Buffer.from(String(s), 'base64')),
      newBlob: (bytes, type) => ({ bytes: Buffer.from(bytes), type: type, getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
      ungzip: blob => { const out = zlib.gunzipSync(blob.bytes); return { getDataAsString: () => out.toString('utf8') }; },
      base64EncodeWebSafe: s => Buffer.from(String(s), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      formatDate,
      sleep: () => {},
      getUuid: () => crypto.randomUUID()
    },
    MailApp: {
      sendEmail: (o, subject, body) => mailAppSent.push(typeof o === 'string' ? { to: o, subject: subject, body: body } : o),
      getRemainingDailyQuota: () => 100
    },
    ScriptApp: {
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1),
      newTrigger: name => {
        const b = { timeBased: () => b, everyDays: () => b, everyMinutes: m => { b.minutes = m; return b; }, atHour: h => { b.hour = h; return b; }, inTimezone: () => b,
          create: () => { const t = { getHandlerFunction: () => name, hour: b.hour, minutes: b.minutes }; triggers.push(t); return t; } };
        return b;
      },
      getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/mock/exec' })
    },
    GmailApp: {
      getAliases: () => [],
      search: (query, start, max) => {
        const days = Number((query.match(/newer_than:(\d+)d/) || [])[1] || 3650);
        const since = Date.now() - days * 86400000;
        const fromQ = String((query.match(/(?:^|\s)from:(\S+)/) || [])[1] || '').toLowerCase(); // not "-from:me"
        return Object.values(mailbox.threads)
          .filter(t => t.messages.some(m => m.from.toLowerCase().indexOf(ME) === -1 && m.date.getTime() >= since &&
            (!fromQ || m.from.toLowerCase().indexOf(fromQ) !== -1)))
          .sort((a, b) => b.messages[b.messages.length - 1].date - a.messages[a.messages.length - 1].date)
          .slice(start, start + max)
          .map(toThreadView);
      },
      getMessagesForThreads: threads => threads.map(t => t._t.messages.map(toMessageView)),
      getMessageById: id => {
        const threads = Object.values(mailbox.threads);
        for (let k = 0; k < threads.length; k++) {
          const m = threads[k].messages.find(x => x.id === id);
          if (m) return toMessageView(m);
        }
        throw new Error('Mock GmailApp: no message ' + id);
      }
    },
    Gmail: {
      Users: {
        getProfile: () => ({ emailAddress: ME, messagesTotal: Object.values(mailbox.threads).reduce((n, t) => n + t.messages.length, 0) }),
        Messages: {
          send: (resource, userId) => {
            if (userId !== 'me') throw new Error('userId must be me');
            const mime = decodeMime(resource.raw);
            if (resource.threadId && !mime.headers['in-reply-to']) {
              throw new Error('Mock: threaded send without In-Reply-To would not thread for the recipient');
            }
            const res = mailbox.addMessage(resource.threadId, {
              from: mime.from, to: mime.to, subject: mime.subject, body: mime.body,
              references: mime.headers['references'] || '', inReplyTo: mime.headers['in-reply-to'] || ''
            });
            mailbox.sentLog.push(Object.assign({ threadId: res.threadId }, mime));
            return { id: res.id, threadId: res.threadId };
          }
        },
        Threads: {
          get: (userId, id) => {
            const t = mailbox.threads[id];
            if (!t) throw new Error('Requested entity was not found.');
            return {
              id: t.id,
              messages: t.messages.map(m => ({
                id: m.id,
                internalDate: String(m.date.getTime()),
                labelIds: m.labelIds,
                payload: { headers: [
                  { name: 'From', value: m.from },
                  { name: 'Subject', value: m.subject },
                  { name: 'Message-ID', value: m.messageIdHeader },
                  { name: 'References', value: m.references }
                ] }
              }))
            };
          }
        }
      }
    },
    HtmlService: {
      createHtmlOutputFromFile: name => htmlOutput(fs.readFileSync(path.join(GAS_DIR, name + '.html'), 'utf8')),
      createHtmlOutput: html => htmlOutput(html)
    },
    ContentService: {
      MimeType: { JSON: 'application/json', TEXT: 'text/plain' },
      createTextOutput: text => {
        const out = { kind: 'text', mime: 'text/plain', getContent: () => String(text), setMimeType: m => { out.mime = m; return out; } };
        return out;
      }
    }
  };

  function htmlOutput(content) {
    const out = { kind: 'html', title: '', getContent: () => content, setTitle: t => { out.title = t; return out; },
      addMetaTag: () => out, setWidth: () => out, setHeight: () => out };
    return out;
  }

  const context = vm.createContext(globals);
  const files = fs.readdirSync(GAS_DIR).filter(f => f.endsWith('.gs')).sort();
  // Parse each file on its own first so syntax errors point at the right file.
  files.forEach(f => new vm.Script(fs.readFileSync(path.join(GAS_DIR, f), 'utf8'), { filename: f }));
  const combined = files.map(f => fs.readFileSync(path.join(GAS_DIR, f), 'utf8')).join('\n;\n');
  vm.runInContext(combined, context, { filename: 'gas-bundle.js' });

  /** Runs code as a fresh Apps Script execution (per-execution caches reset). */
  function exec(code) {
    vm.runInContext('SS_CACHE_ = null; SETTINGS_CACHE_ = null; MY_ADDRESSES_CACHE_ = null;', context);
    return vm.runInContext(code, context);
  }

  return {
    ss, mailbox, hostinger, ai, dns, props, triggers, mailAppSent, logs, context, exec, ME,
    addSpreadsheet: other => { otherSpreadsheets[other.getId()] = other; },
    setUiAvailable: v => { uiAvailable = v; },
    menusAdded: () => menusAdded,
    /** Calls api() the way the dashboard page does: with its private key (opts.key overrides it). */
    api: (action, payload, opts) => {
      const key = opts && 'key' in opts ? opts.key : exec('dashboardKey_()');
      context.__payload = Object.assign({}, payload || {}, { __key: key });
      return exec('api(' + JSON.stringify(action) + ', __payload)');
    }
  };
}

module.exports = { createGasEnvironment, MockSheet, MockSpreadsheet, ME };
