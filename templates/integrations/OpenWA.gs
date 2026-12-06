/**
 * OpenWA.gs — WhatsApp through an OpenWA gateway you host (github.com/rmyndharis/OpenWA, MIT).
 * Apps Script is the control panel and the business logic; OpenWA keeps the WhatsApp session
 * online, which Apps Script cannot do (no browser, no lasting connections, 6-minute runs).
 *
 * Read first (research/sources.md, "OpenWA", read 2026-10-26 at v0.25.0):
 *  - OpenWA is UNOFFICIAL: it drives WhatsApp Web through reverse-engineered clients, not Meta's
 *    Cloud API, and the project says there is always a risk of the number being restricted or
 *    banned. Use a dedicated number, message only people who expect it, keep an email/SMS
 *    fallback, and use the official Cloud API (WhatsApp.gs) for regulated or large-scale use.
 *  - A 201 from a send means "handed to the session", not delivered. The first message to a new
 *    contact sometimes never arrives although the API answers success.
 *
 * Script Properties:
 *   OPENWA_BASE_URL     https address of your server, e.g. https://wa.example.com (no /api)
 *   OPENWA_API_KEY      an operator key, ideally scoped to this session (and to chats)
 *   OPENWA_SESSION_ID   the session's id (a UUID, shown in the OpenWA dashboard)
 *   OPENWA_KEEP_DAYS    optional, days to keep messages in _WaMessages (default 90)
 *   WEBHOOK_KEY_OPENWA  optional, only for the webhook option below
 *   OPENWA_POLL         written by the poll (its position); delete it to start again (last 24 h)
 *
 * Incoming messages: openwaPoll (time-driven trigger, every 5 minutes) reads them from OpenWA's
 * message list into the table WaMessages. The list is ordered by when the gateway stored each
 * message; its `since` filter uses the message's own time, so the poll walks the arrival order
 * instead (a message that arrives late with an old time is still found) and stops a look-back
 * below the newest arrival of the last finished walk. Rows are de-duplicated by WhatsApp message id.
 *
 * Delivery statuses and messages typed on the phone: after a finished walk the poll re-reads the
 * outgoing messages of the last 48 hours. OpenWA moves a message's status forward as WhatsApp's
 * receipts arrive (sent → delivered → read, or failed) and stores messages typed on the linked
 * phone as outgoing too. A stored row's status only moves forward here as well; an outgoing
 * message the app did not send is stored with an empty sentBy ("from the phone").
 *
 * Webhook option (not needed with the poll): OpenWA does not follow redirects, and a web app
 * answers POSTs with one, so OpenWA counts each delivery as failed and retries it; doPost also
 * cannot read the X-OpenWA-Signature header. If you use it anyway, point the webhook at
 *   <web app /exec URL>?source=openwa&key=<WEBHOOK_KEY_OPENWA>
 * with the event message.received: deliveries are de-duplicated by idempotencyKey and message id.
 *
 * Triggers: openwaPoll (every 5 minutes) and pruneWaMessages (daily). modules/WaPanel.gs declares
 * both; without it, add them to TRIGGER_SPECS (Triggers.gs).
 *
 * Needs: core backend; SCHEMAS WaMessages (Schemas.gs). Scope: script.external_request.
 */
const OPENWA_PAGE_SIZE = 100;                  // OpenWA clamps the message list to 1–100 rows
const OPENWA_LOOKBACK_MS = 10 * 60 * 1000;     // rows stored out of order by the gateway's database
const OPENWA_FIRST_RUN_MS = 24 * 60 * 60 * 1000;
const OPENWA_POLL_BUDGET_MS = 3 * 60 * 1000;   // well inside the 6-minute execution limit
const OPENWA_MAX_PAGES = 200;
const OPENWA_TEXT_MAX = 4096;                  // kit limit for text sent and stored
const OPENWA_STATUS_WINDOW_MS = 48 * 60 * 60 * 1000; // outgoing messages whose receipts are followed
const OPENWA_STATUS_PAGES = 5;                 // at most 500 outgoing messages re-read per poll
const OPENWA_STATUS_RANK = { sent: 1, delivered: 2, read: 3 };

const OpenWA = {
  /**
   * The session's state as OpenWA reports it.
   * @return {{status:string, ready:boolean, phone:string, name:string, lastError:string,
   *   restricted:boolean, connectedAt:(string|null), lastActive:(string|null)}}
   *   status: created | initializing | qr_ready | authenticating | ready | disconnected |
   *   action_required | failed
   */
  status: function () {
    const s = this.request_('get', '', {}).json || {};
    const iso = v => (v && !isNaN(new Date(v).getTime()) ? new Date(v).toISOString() : null);
    return {
      status: String(s.status || 'unknown'),
      ready: s.status === 'ready',
      phone: s.phone ? '+' + String(s.phone).replace(/\D/g, '') : '',
      name: String(s.pushName || ''),
      lastError: s.lastError ? String(s.lastError).slice(0, 300) : '',
      restricted: !!s.restriction,
      connectedAt: iso(s.connectedAt),
      lastActive: iso(s.lastActive)
    };
  },

  /**
   * Sends a text message. Safe to retry: the same idempotencyKey within 24 hours replays the
   * first answer instead of sending again.
   * @param {string} to phone number (any format; national numbers get APP.DEFAULT_COUNTRY_CODE) or chat id
   * @param {string} text
   * @param {{idempotencyKey?:string, sentBy?:string}=} opts
   * @return {{messageId:string, chatId:string, at:string, replayed:boolean}}
   */
  sendText: function (to, text, opts) {
    const o = opts || {};
    const body = String(text === undefined || text === null ? '' : text);
    if (!body.trim()) throw new AppError('VALIDATION', 'Write a message first.', { text: 'Required.' });
    if (body.length > OPENWA_TEXT_MAX) throw new AppError('VALIDATION', 'Messages are limited to ' + OPENWA_TEXT_MAX + ' characters.', { text: 'Too long.' });
    const chatId = this.chatId_(to);
    const key = this.sendKey_(o.idempotencyKey);
    const res = this.request_('post', '/messages/send-text', { body: { chatId: chatId, text: body }, idempotencyKey: key });
    return this.sent_(res, chatId, 'text', body, key, o.sentBy);
  },

  /**
   * Sends an image or a document, from an https link the OpenWA server can fetch or from a Blob.
   * @param {string} kind 'image' | 'document'
   * @param {string} to phone number or chat id
   * @param {{url?:string, blob?:GoogleAppsScript.Base.Blob, filename?:string, caption?:string}} media
   * @param {{idempotencyKey?:string, sentBy?:string}=} opts
   */
  sendMedia: function (kind, to, media, opts) {
    if (kind !== 'image' && kind !== 'document') throw new AppError('VALIDATION', 'Choose image or document.');
    const m = media || {};
    const o = opts || {};
    const body = { chatId: this.chatId_(to) };
    if (m.blob) {
      body.base64 = Utilities.base64Encode(m.blob.getBytes());
      body.mimetype = m.blob.getContentType() || 'application/octet-stream';
      const name = m.filename || m.blob.getName();
      if (name) body.filename = String(name).slice(0, 200);
    } else if (m.url) {
      if (!/^https:\/\/\S+$/i.test(String(m.url))) throw new AppError('VALIDATION', 'Use an https:// link.', { url: 'Invalid' });
      body.url = String(m.url);
      if (m.filename) body.filename = String(m.filename).slice(0, 200);
    } else {
      throw new AppError('VALIDATION', 'Attach a file or give an https:// link.');
    }
    const caption = m.caption ? String(m.caption).slice(0, 1024) : '';
    if (caption) body.caption = caption;
    const key = this.sendKey_(o.idempotencyKey);
    const res = this.request_('post', '/messages/send-' + kind, { body: body, idempotencyKey: key });
    return this.sent_(res, body.chatId, kind, caption, key, o.sentBy);
  },

  /**
   * Whether a number has WhatsApp. A lookup WhatsApp does not answer throws UPSTREAM — it is
   * never reported as "no".
   * @return {{exists:boolean, chatId:(string|null)}}
   */
  checkNumber: function (phone) {
    const digits = normalizePhone_(phone);
    if (!digits) throw new AppError('VALIDATION', 'Enter a phone number with country code.', { phone: 'Invalid' });
    const j = this.request_('get', '/contacts/check/' + encodeURIComponent(digits), {}).json || {};
    return { exists: j.exists === true, chatId: j.exists === true && j.whatsappId ? String(j.whatsappId) : null };
  },

  /**
   * Reads incoming messages that arrived since the last finished walk into WaMessages.
   * Call it from openwaPoll (which holds a lease) or with a short deadline from a route.
   * After a finished walk (and time left) it also follows the outgoing messages of the last 48
   * hours: delivery statuses, and messages typed on the phone (syncOutgoing_).
   * @param {{deadline?:number, maxPages?:number, statusPages?:number}=} opts stop by this epoch ms
   *   or after this many pages (default 200; outgoing: 5); an unfinished walk resumes next time
   * @return {{stored:number, pages:number, done:boolean, fromPhone:number, updated:number}}
   *   stored: new incoming messages; fromPhone: outgoing messages the app did not send;
   *   updated: delivery statuses that moved forward
   */
  poll: function (opts) {
    if (!this.hasTable_()) throw new AppError('CONFIG', 'The table WaMessages is missing from SCHEMAS (Schemas.gs). Add it and run setupDatabase().');
    const deadline = (opts && opts.deadline) || Date.now() + OPENWA_POLL_BUDGET_MS;
    const maxPages = Math.min((opts && opts.maxPages) || OPENWA_MAX_PAGES, OPENWA_MAX_PAGES);
    const state = this.state_();
    const floor = state.mark ? state.mark - OPENWA_LOOKBACK_MS : Date.now() - OPENWA_FIRST_RUN_MS;
    let after = state.walk ? state.walk.after : null;
    let top = state.walk ? state.walk.top : 0;
    let restarted = false;
    let pages = 0;
    let done = false;
    let failure = null;
    const found = [];
    while (pages < maxPages && Date.now() < deadline) {
      let list;
      try {
        list = (this.request_('get', '/messages', { query: { direction: 'incoming', limit: OPENWA_PAGE_SIZE, inlineMedia: 'false', after: after || undefined } }).json || {}).messages || [];
      } catch (err) {
        // The cursor row is gone (a chat was cleared): walk again from the newest message.
        if (after && !restarted && err.details && err.details.status === 400) { after = null; top = 0; restarted = true; continue; }
        failure = err; // keep what was read; the walk resumes from this page next time
        break;
      }
      pages++;
      for (let i = 0; i < list.length && !done; i++) {
        const arrived = Date.parse(list[i].createdAt);
        if (!isNaN(arrived)) {
          if (arrived > top) top = arrived;
          if (arrived < floor) { done = true; break; }
        }
        found.push(list[i]);
      }
      if (done || list.length < OPENWA_PAGE_SIZE) { done = true; break; }
      after = String(list[list.length - 1].id);
    }
    const stored = this.store_(found.filter(m => m.direction !== 'outgoing').map(m => this.rowFromList_(m)));
    const polledAt = failure ? state.polledAt : Date.now(); // "last checked" means a check that worked
    this.saveState_(done ? { mark: Math.max(state.mark, top), walk: null, polledAt: polledAt } : { mark: state.mark, walk: { after: after, top: top }, polledAt: polledAt });
    if (failure) throw failure;
    const statusPages = opts && opts.statusPages !== undefined ? opts.statusPages : OPENWA_STATUS_PAGES;
    const out = done && statusPages > 0 && Date.now() < deadline ? this.syncOutgoing_(deadline, statusPages) : { fromPhone: 0, updated: 0 };
    return { stored: stored, pages: pages, done: done, fromPhone: out.fromPhone, updated: out.updated };
  },

  /**
   * Re-reads recent outgoing messages (newest arrival first, OPENWA_STATUS_WINDOW_MS back): moves
   * stored statuses forward and stores outgoing messages the app did not send (typed on the phone).
   * No cursor is kept: each poll reads the window again, so a receipt that arrives late is still seen.
   * A send the app recorded without a message id ('key:…') may show up a second time, "from the phone".
   * @return {{fromPhone:number, updated:number}}
   */
  syncOutgoing_: function (deadline, maxPages) {
    const floor = Date.now() - OPENWA_STATUS_WINDOW_MS;
    const seen = [];
    let after = null;
    let pages = 0;
    while (pages < maxPages && Date.now() < deadline) {
      const list = (this.request_('get', '/messages', { query: { direction: 'outgoing', limit: OPENWA_PAGE_SIZE, inlineMedia: 'false', after: after || undefined } }).json || {}).messages || [];
      pages++;
      let end = false;
      for (let i = 0; i < list.length; i++) {
        const arrived = Date.parse(list[i].createdAt);
        if (!isNaN(arrived) && arrived < floor) { end = true; break; }
        if (list[i].direction !== 'incoming') seen.push(list[i]);
      }
      if (end || list.length < OPENWA_PAGE_SIZE) break;
      after = String(list[list.length - 1].id);
    }
    if (!seen.length) return { fromPhone: 0, updated: 0 };
    return Db.withLock_(() => {
      const known = {};
      Db.all('WaMessages').forEach(r => { known[String(r.waId).toLowerCase()] = r; });
      const changes = {};
      const fresh = [];
      seen.forEach(m => {
        const row = this.rowFromList_(m);
        row.direction = 'outgoing';
        row.status = this.statusOf_(m.status);
        const rec = known[String(row.waId).toLowerCase()];
        if (rec) {
          const next = this.advance_(changes[rec.id] || rec.status, row.status);
          if (next !== rec.status) changes[rec.id] = next;
        } else {
          row.fromId = m.from;
          row.name = '';
          row.sentBy = '';
          fresh.push(row);
          known[String(row.waId).toLowerCase()] = { id: null, status: row.status };
        }
      });
      const ids = Object.keys(changes);
      if (ids.length) Db.updateWhere('WaMessages', r => { if (!changes[r.id]) return false; r.status = changes[r.id]; });
      return { fromPhone: this.store_(fresh), updated: ids.length };
    });
  },

  /** OpenWA's message status as the table's: pending counts as sent (handed to the session). */
  statusOf_: function (s) {
    return s === 'delivered' || s === 'read' || s === 'failed' ? s : 'sent';
  },

  /** Statuses only move forward: sent → delivered → read; failed replaces only sent. */
  advance_: function (current, next) {
    if (next === 'failed') return current === 'sent' ? 'failed' : current;
    const a = OPENWA_STATUS_RANK[current], b = OPENWA_STATUS_RANK[next];
    return a && b && b > a ? next : current;
  },

  // ------------------------------------------------------------------ internals

  config_: function () {
    const base = String(getSecret_('OPENWA_BASE_URL')).trim().replace(/\/+$/, '').replace(/\/api$/i, '');
    if (!/^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$/i.test(base)) {
      throw new AppError('CONFIG', 'OPENWA_BASE_URL must be the https:// address of your OpenWA server, e.g. https://wa.example.com. Plain http is refused: the API key travels with every request.');
    }
    const session = String(getSecret_('OPENWA_SESSION_ID')).trim();
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(session)) throw new AppError('CONFIG', 'OPENWA_SESSION_ID should be the session id from the OpenWA dashboard (letters, digits and dashes).');
    return { base: base, key: getSecret_('OPENWA_API_KEY'), session: session };
  },

  /** One call to /api/sessions/{OPENWA_SESSION_ID}{path}. Errors become AppErrors with { status } in details. */
  request_: function (method, path, opts) {
    const c = this.config_();
    const o = opts || {};
    const query = o.query || {};
    const pairs = Object.keys(query).filter(k => query[k] !== undefined && query[k] !== null && query[k] !== '')
      .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(String(query[k])));
    const url = c.base + '/api/sessions/' + encodeURIComponent(c.session) + path + (pairs.length ? '?' + pairs.join('&') : '');
    const headers = { 'X-API-Key': c.key, Accept: 'application/json' };
    if (o.idempotencyKey) headers['Idempotency-Key'] = o.idempotencyKey;
    try {
      // A keyed send may be retried: OpenWA replays the first answer instead of sending twice.
      const res = Http.request(url, { method: method, headers: headers, payload: o.body, idempotent: method === 'get' || !!o.idempotencyKey, maxAttempts: 3, maxSleepMs: 8000 });
      return { json: res.json, headers: res.headers || {} };
    } catch (err) {
      throw this.error_(err);
    }
  },

  /** OpenWA's error answers ({ statusCode, message, code? }) as the kit's error codes. */
  error_: function (err) {
    if (!err || err.status === undefined) return err; // CONFIG and other errors of our own
    const status = Number(err.status) || 0;
    const body = safeJsonParse_(err.details && err.details.body, null) || {};
    const code = String(body.code || '');
    const said = (Array.isArray(body.message) ? body.message.join('; ') : String(body.message || '')).slice(0, 200);
    const d = { status: status, code: code || undefined };
    if (status === 0) return new AppError('UPSTREAM', 'Could not reach the OpenWA server. Check OPENWA_BASE_URL and that the server is running.', d);
    if (status === 401) return new AppError('CONFIG', 'OpenWA refused the API key (OPENWA_API_KEY is missing, unknown, revoked or expired).', d);
    if (status === 403) return new AppError('CONFIG', 'The OpenWA key may not do this (its role, session or chat scope, or the server\'s IP allow-list).' + (said ? ' ' + said : ''), d);
    if (status === 404) return new AppError('NOT_FOUND', 'OpenWA: ' + (said || 'not found') + '. Check OPENWA_SESSION_ID.', d);
    if (status === 409 && code === 'IDEMPOTENCY_OUTCOME_UNKNOWN') return new AppError('UPSTREAM', 'The message may have been sent. Check the chat before sending it again.', d);
    if (status === 409 && code === 'IDEMPOTENCY_KEY_IN_PROGRESS') return new AppError('BUSY', 'This message is still being sent. Wait a moment.', d);
    if (status === 409) return new AppError('BUSY', 'The WhatsApp session is not connected right now. Try again when it shows Ready.', d);
    if (status === 422) return new AppError('CONFLICT', 'This send was already used for a different message.', d);
    if (status === 429) {
      d.retryAfterSeconds = Number(body.retryAfterSeconds) || null;
      return new AppError('RATE_LIMIT', code === 'SEND_PACING_LIMITED' ? 'This WhatsApp number reached its sending limit for now.' : 'OpenWA is limiting requests. Try again shortly.', d);
    }
    if (status === 400 && /session/i.test(said) && /\bnot\b|inactive|stopped/i.test(said)) return new AppError('BUSY', 'The WhatsApp session is not started. Start it in the OpenWA dashboard.', d);
    if (status === 400) return new AppError('VALIDATION', 'OpenWA refused the request' + (said ? ': ' + said : '.'), d);
    if (status === 503) return new AppError('UPSTREAM', 'WhatsApp did not answer in time. Try again.', d);
    return new AppError('UPSTREAM', 'OpenWA answered HTTP ' + status + (said ? ': ' + said : '.'), d);
  },

  /** A phone number (normalized like every phone in the kit) or a chat id as it is. */
  chatId_: function (to) {
    const s = String(to === undefined || to === null ? '' : to).trim();
    if (/^[0-9][0-9-]{4,40}@(c\.us|g\.us|lid)$/.test(s)) return s;
    const digits = normalizePhone_(s);
    if (!digits) throw new AppError('VALIDATION', 'Enter a phone number with country code, or a chat id.', { to: 'Invalid' });
    return digits + '@c.us';
  },

  sendKey_: function (given) {
    if (given === undefined || given === null || given === '') return 'gas-' + Utilities.getUuid();
    const s = String(given);
    if (!/^[\x21-\x7e]{1,255}$/.test(s)) throw new AppError('VALIDATION', 'Invalid send key.');
    return s;
  },

  /** Records an accepted send (best effort: the message is already on its way). */
  sent_: function (res, chatId, type, text, key, sentBy) {
    const j = res.json || {};
    const messageId = String(j.messageId || '');
    const at = j.timestamp ? new Date(Number(j.timestamp) * 1000) : new Date();
    const h = res.headers || {};
    const replayed = String(h['Idempotent-Replayed'] || h['idempotent-replayed'] || '').toLowerCase() === 'true';
    if (this.hasTable_()) {
      try {
        this.store_([{ waId: messageId || 'key:' + key, chatId: chatId, direction: 'outgoing', type: type, body: text, status: 'sent', at: at, sentBy: sentBy || '' }]);
      } catch (e) {
        Log.warn('openwa', 'Sent, but could not record the message', { error: String(e.message).slice(0, 200) });
      }
    }
    return { messageId: messageId, chatId: chatId, at: at.toISOString(), replayed: replayed };
  },

  rowFromList_: function (m) {
    const arrived = Date.parse(m.createdAt);
    return {
      waId: m.waMessageId ? String(m.waMessageId) : 'row:' + m.id,
      chatId: m.chatId,
      direction: 'incoming',
      fromId: m.author || m.from,
      name: m.chatName,
      type: m.type,
      body: m.body,
      status: 'received',
      at: m.timestamp ? new Date(Number(m.timestamp) * 1000) : (isNaN(arrived) ? new Date() : new Date(arrived))
    };
  },

  /** A message.received webhook delivery for this session → WaMessages. */
  storeFromWebhook_: function (payload) {
    const p = payload || {};
    const m = p.data || {};
    if (String(p.sessionId || '') !== String(getSetting_('OPENWA_SESSION_ID', '')) || !m.id || m.fromMe === true) return 0;
    const contact = m.contact || {};
    return this.store_([{
      waId: String(m.id), chatId: m.chatId || m.from, direction: 'incoming', fromId: m.author || m.from,
      name: contact.name || contact.pushName || '', type: m.type, body: m.body, status: 'received',
      at: m.timestamp ? new Date(Number(m.timestamp) * 1000) : new Date()
    }]);
  },

  /**
   * Appends rows whose waId is not stored yet (checked under the lock, the way Db compares
   * unique values: case-insensitive). Returns how many were added.
   */
  store_: function (rows) {
    if (!rows.length) return 0;
    const clip = (v, n) => String(v === undefined || v === null ? '' : v).slice(0, n);
    return Db.withLock_(() => {
      const known = {};
      Db.all('WaMessages').forEach(r => { known[String(r.waId).toLowerCase()] = true; });
      const fresh = [];
      rows.forEach(r => {
        const k = String(r.waId).toLowerCase();
        if (!r.waId || known[k] || !r.chatId) return;
        known[k] = true;
        fresh.push({
          waId: clip(r.waId, 200), chatId: clip(r.chatId, 120), direction: r.direction, fromId: clip(r.fromId, 120),
          name: clip(r.name, 120), type: clip(r.type || 'text', 30), body: clip(r.body, OPENWA_TEXT_MAX),
          status: r.status, at: r.at, sentBy: r.sentBy || ''
        });
      });
      if (fresh.length) Db.createMany('WaMessages', fresh);
      return fresh.length;
    });
  },

  hasTable_: function () {
    return typeof SCHEMAS !== 'undefined' && !!SCHEMAS.WaMessages;
  },

  state_: function () {
    // Read directly: the poll's own bookkeeping, not a setting (create-app lists getSetting_ names).
    const s = safeJsonParse_(PropertiesService.getScriptProperties().getProperty('OPENWA_POLL'), null) || {};
    const walk = s.walk && s.walk.after ? { after: String(s.walk.after), top: Number(s.walk.top) || 0 } : null;
    return { mark: Number(s.mark) || 0, walk: walk, polledAt: Number(s.polledAt) || 0 };
  },

  saveState_: function (s) {
    PropertiesService.getScriptProperties().setProperty('OPENWA_POLL', JSON.stringify(s));
  },

  /** Deletes messages older than OPENWA_KEEP_DAYS (by message time). One block rewrite (system sheet, no formulas). */
  prune_: function () {
    if (!this.hasTable_()) return 0;
    const days = Math.max(1, parseInt(getSetting_('OPENWA_KEEP_DAYS', '90'), 10) || 90);
    const cutoff = Date.now() - days * 86400000;
    return Db.withLock_(() => {
      const sheet = getSpreadsheet_().getSheetByName(SCHEMAS.WaMessages.sheet);
      if (!sheet || sheet.getLastRow() < 2) return 0;
      const width = sheet.getLastColumn();
      const headers = sheet.getRange(1, 1, 1, width).getValues()[0].map(String);
      const iAt = headers.indexOf('at');
      if (iAt === -1) return 0;
      const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, width);
      const rows = range.getValues();
      const keep = rows.filter(r => !(r[iAt] && new Date(r[iAt]).getTime() < cutoff));
      if (keep.length === rows.length) return 0;
      range.clearContent();
      if (keep.length) sheet.getRange(2, 1, keep.length, width).setValues(keep.map(r => r.map(sanitizeCellValue_)));
      Db.invalidate_('WaMessages');
      return rows.length - keep.length;
    });
  }
};

/** Webhook source for Webhook.gs (the option described above). */
const OPENWA_WEBHOOK_SOURCE = {
  eventId: function (body) { return body && body.idempotencyKey ? String(body.idempotencyKey).slice(0, 200) : null; },
  type: function (body) { return String((body && body.event) || 'event'); }
};

const OPENWA_INBOX_HANDLERS = {
  'openwa:message.received': function (payload) { OpenWA.storeFromWebhook_(payload); },
  openwa: function () {} // other events: nothing to do
};

/**
 * Time-driven trigger (every 5 minutes): incoming messages → WaMessages. A gateway that is down
 * is logged, not thrown, so Google's failure e-mails are kept for set-up problems.
 */
function openwaPoll() {
  const started = Date.now();
  try {
    if (!acquireLease_('openwa-poll', 6 * 60 * 1000)) return;
    try {
      const r = OpenWA.poll({ deadline: started + OPENWA_POLL_BUDGET_MS });
      if (r.stored || r.fromPhone || r.updated) Log.info('openwa', 'Stored ' + r.stored + ' incoming messages', { pages: r.pages, done: r.done, fromPhone: r.fromPhone, statuses: r.updated });
    } finally {
      releaseLease_('openwa-poll');
    }
  } catch (err) {
    if (['UPSTREAM', 'BUSY', 'RATE_LIMIT'].indexOf(err && err.code) === -1) throw err;
    Log.warn('openwa', 'Poll skipped: ' + String(err.message).slice(0, 200));
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

/** Daily trigger: deletes messages older than OPENWA_KEEP_DAYS (default 90). */
function pruneWaMessages() {
  const started = Date.now();
  try {
    const n = OpenWA.prune_();
    if (n) Log.info('openwa', 'Pruned ' + n + ' old WhatsApp messages');
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}
