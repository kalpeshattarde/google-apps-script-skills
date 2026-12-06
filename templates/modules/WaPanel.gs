/**
 * WaPanel.gs — the WhatsApp panel for mockups/business/whatsapp-panel.html (→ PageWhatsApp.html):
 * conversations stored in WaMessages, replies through your OpenWA gateway, the session's state and
 * a number check. OpenWA is unofficial (see OpenWA.gs): the server enforces the safe-sending rules
 * below; the page only explains them.
 *
 * Routes (all 'editor': phone numbers and message text are personal data):
 *   wa.status    → { configured, missing, reachable, problem, status, ready, phone, name, lastError,
 *                    restricted, polledAt, newChatsPerDay, newChatsLeft }
 *   wa.chats     { search? } → [{ chatId, title, number, unread, contacted, count, last: { body, type, direction, at } }]
 *                    newest first, at most 200
 *   wa.messages  { chatId } → { chatId, title, number, contacted, more, messages: [{ id, direction, body, type,
 *                    status, at, sentBy, name }] } (oldest first, the last 200; status of an outgoing message:
 *                    sent | delivered | read | failed; sentBy empty = typed on the phone)
 *   wa.seen      { chatId } → { marked }
 *   wa.send      { to, text, key, confirmNew? } → the sent message (key: 8–64 letters, digits or
 *                    dashes, one per message the person writes, so a retry is never sent twice)
 *   wa.check     { phone } → { exists, chatId }
 *   wa.refresh   → { stored, pages, done, fromPhone, updated, busy }
 *
 * Safe-sending rules (OpenWA README, "Safe-sending guidelines"; research/sources.md):
 *   - A chat is "contacted" when it has written to you (an incoming message is stored). A send to
 *     any other chat is a cold message: it needs { confirmNew: true }, and at most
 *     OPENWA_NEW_CHATS_PER_DAY (Script Property, default 5; 0 = never) such chats get one a day —
 *     counting chats started from the linked phone too (the ban risk is the number's).
 *   - At most OPENWA_SENDS_PER_MINUTE (default 6) sends a minute leave the whole app.
 *   A chat whose messages were all pruned (OPENWA_KEEP_DAYS) or arrived before the first poll
 *   (which reads the last 24 hours) counts as not contacted.
 *
 * Triggers: openwaPoll (every 5 minutes) and pruneWaMessages (daily), both in OpenWA.gs.
 * Needs: core backend, OpenWA.gs; SCHEMAS WaMessages (Schemas.gs).
 */
const WaPanelModule = {
  name: 'waPanel',
  tables: ['WaMessages'], // must exist in SCHEMAS (Schemas.gs)
  CHAT_LIMIT: 200,
  MESSAGE_LIMIT: 200,

  routes: {
    'wa.status': { role: 'editor', handler: () => WaPanelModule.status_() },
    'wa.chats': { role: 'editor', handler: p => WaPanelModule.chats_(p) },
    'wa.messages': { role: 'editor', handler: p => WaPanelModule.messages_(p) },
    'wa.seen': { role: 'editor', handler: p => WaPanelModule.seen_(p) },
    'wa.send': { role: 'editor', handler: (p, ctx) => WaPanelModule.send_(p, ctx) },
    'wa.check': { role: 'editor', handler: p => OpenWA.checkNumber(p.phone) },
    'wa.refresh': { role: 'editor', handler: () => WaPanelModule.refresh_() }
  },

  triggers: [
    { handler: 'openwaPoll', type: 'minutes', every: 5 },
    { handler: 'pruneWaMessages', type: 'daily', atHour: 2 }
  ],

  /** Set-up and session state. A gateway that cannot be reached is a `problem`, not an error: the stored chats still open. */
  status_: function () {
    const missing = ['OPENWA_BASE_URL', 'OPENWA_API_KEY', 'OPENWA_SESSION_ID'].filter(k => !getSetting_(k, ''));
    const rules = this.rules_();
    const polledAt = OpenWA.state_().polledAt;
    const out = {
      configured: !missing.length, missing: missing, reachable: false, problem: '',
      status: 'unknown', ready: false, phone: '', name: '', lastError: '', restricted: false,
      polledAt: polledAt ? new Date(polledAt).toISOString() : null,
      newChatsPerDay: rules.newPerDay,
      newChatsLeft: Math.max(0, rules.newPerDay - this.coldChatsToday_(Db.all('WaMessages')).length)
    };
    if (missing.length) return out;
    try {
      Object.assign(out, OpenWA.status(), { reachable: true });
    } catch (err) {
      if (['UPSTREAM', 'BUSY', 'NOT_FOUND', 'CONFIG', 'RATE_LIMIT'].indexOf(err.code) === -1) throw err;
      out.problem = err.message;
    }
    return out;
  },

  chats_: function (p) {
    const term = String((p && p.search) || '').trim().toLowerCase().slice(0, 100);
    const byChat = {};
    Db.all('WaMessages').forEach(m => {
      const c = byChat[m.chatId] || (byChat[m.chatId] = { chatId: m.chatId, name: '', nameT: -1, unread: 0, contacted: false, count: 0, last: null, t: -1 });
      const t = this.time_(m.at);
      c.count++;
      if (m.direction === 'incoming') {
        c.contacted = true;
        if (!m.seenAt) c.unread++;
        if (m.name && t >= c.nameT) { c.name = m.name; c.nameT = t; }
      }
      if (t >= c.t) { c.t = t; c.last = { body: String(m.body || '').slice(0, 120), type: m.type || 'text', direction: m.direction, at: m.at }; }
    });
    return Object.keys(byChat).map(k => byChat[k])
      .map(c => ({ chatId: c.chatId, title: this.title_(c.chatId, c.name), number: this.number_(c.chatId), unread: c.unread, contacted: c.contacted, count: c.count, last: c.last, t: c.t }))
      .filter(c => !term || [c.title, c.number, c.chatId].some(v => String(v).toLowerCase().indexOf(term) !== -1))
      .sort((a, b) => b.t - a.t)
      .slice(0, this.CHAT_LIMIT)
      .map(c => { delete c.t; return c; });
  },

  messages_: function (p) {
    const chatId = this.chatIdParam_(p && p.chatId);
    const rows = Db.all('WaMessages').filter(m => m.chatId === chatId)
      .sort((a, b) => this.time_(a.at) - this.time_(b.at));
    const incoming = rows.filter(m => m.direction === 'incoming');
    const named = incoming.filter(m => m.name);
    return {
      chatId: chatId,
      title: this.title_(chatId, named.length ? named[named.length - 1].name : ''),
      number: this.number_(chatId),
      contacted: incoming.length > 0,
      more: rows.length > this.MESSAGE_LIMIT,
      messages: rows.slice(-this.MESSAGE_LIMIT).map(m => ({
        id: m.id, direction: m.direction, body: m.body, type: m.type || 'text', status: m.status, at: m.at,
        sentBy: m.direction === 'outgoing' ? m.sentBy : '', name: m.direction === 'incoming' ? m.name : ''
      }))
    };
  },

  seen_: function (p) {
    const chatId = this.chatIdParam_(p && p.chatId);
    const now = new Date();
    let marked = 0;
    Db.updateWhere('WaMessages', r => {
      if (r.chatId !== chatId || r.direction !== 'incoming' || r.seenAt) return false;
      r.seenAt = now;
      marked++;
    });
    return { marked: marked };
  },

  send_: function (p, ctx) {
    const text = String(p.text === undefined || p.text === null ? '' : p.text);
    if (!text.trim()) throw new AppError('VALIDATION', 'Write a message first.', { text: 'Write a message first.' });
    const key = String(p.key || '');
    if (!/^[A-Za-z0-9-]{8,64}$/.test(key)) throw new AppError('VALIDATION', 'This message has no send key. Reload the page and try again.');
    const chatId = OpenWA.chatId_(p.to);
    const rules = this.rules_();
    const rows = Db.all('WaMessages');
    const contacted = rows.some(m => m.chatId === chatId && m.direction === 'incoming');
    if (!contacted) {
      if (p.confirmNew !== true) {
        throw new AppError('VALIDATION', 'This number has never written to you. Send only if they expect your message.', { confirmNew: 'needed' });
      }
      const cold = this.coldChatsToday_(rows);
      if (cold.indexOf(chatId) === -1 && cold.length >= rules.newPerDay) {
        throw new AppError('RATE_LIMIT', rules.newPerDay
          ? 'This number has already started ' + cold.length + ' new chats today (from the app or the phone), the daily limit (OPENWA_NEW_CHATS_PER_DAY). Messages to people who never wrote to you are the main reason WhatsApp bans numbers.'
          : 'Starting new chats is turned off for this app (OPENWA_NEW_CHATS_PER_DAY is 0).');
      }
    }
    this.reserveSend_(rules.perMinute);
    const r = OpenWA.sendText(chatId, text, { idempotencyKey: 'gas-' + key, sentBy: ctx.email });
    return { chatId: chatId, waId: r.messageId, direction: 'outgoing', body: text, type: 'text', status: 'sent', at: r.at, sentBy: ctx.email, replayed: r.replayed };
  },

  refresh_: function () {
    if (!acquireLease_('openwa-poll', 2 * 60 * 1000)) return { stored: 0, pages: 0, done: false, fromPhone: 0, updated: 0, busy: true };
    try {
      return Object.assign(OpenWA.poll({ maxPages: 3, statusPages: 1, deadline: Date.now() + 20000 }), { busy: false });
    } finally {
      releaseLease_('openwa-poll');
    }
  },

  // ------------------------------------------------------------------ helpers

  rules_: function () {
    const n = (text, fallback, min) => {
      const v = parseInt(text, 10);
      return isNaN(v) ? fallback : Math.max(min, v);
    };
    // Named in full so create-app lists them as optional settings.
    return {
      newPerDay: n(getSetting_('OPENWA_NEW_CHATS_PER_DAY', '5'), 5, 0),
      perMinute: n(getSetting_('OPENWA_SENDS_PER_MINUTE', '6'), 6, 1)
    };
  },

  /** Chats that never wrote to us and got a message from us today (script time zone). */
  coldChatsToday_: function (rows) {
    const contacted = {};
    rows.forEach(m => { if (m.direction === 'incoming') contacted[m.chatId] = true; });
    const today = formatDate_(new Date(), 'yyyy-MM-dd');
    const out = [];
    rows.forEach(m => {
      if (m.direction !== 'outgoing' || contacted[m.chatId] || out.indexOf(m.chatId) !== -1) return;
      if (formatDate_(new Date(m.at), 'yyyy-MM-dd') === today) out.push(m.chatId);
    });
    return out;
  },

  /** One slot of the per-minute send budget, taken under the lock (no HTTP call inside it). */
  reserveSend_: function (perMinute) {
    const cache = CacheService.getScriptCache();
    const k = 'wa:sends:' + Math.floor(Date.now() / 60000);
    Db.withLock_(() => {
      const n = Number(cache.get(k)) || 0;
      if (n >= perMinute) throw new AppError('RATE_LIMIT', 'Sending pauses for a moment: at most ' + perMinute + ' messages a minute leave this app (OPENWA_SENDS_PER_MINUTE).');
      cache.put(k, String(n + 1), 120);
    });
  },

  chatIdParam_: function (v) {
    const s = String(v || '');
    if (!/^[0-9][0-9-]{4,40}@(c\.us|g\.us|lid)$/.test(s)) throw new AppError('VALIDATION', 'Unknown chat.', { chatId: 'Invalid' });
    return s;
  },

  title_: function (chatId, name) {
    if (/@g\.us$/.test(chatId)) return 'Group ' + chatId.split('@')[0].slice(-6);
    return name || this.number_(chatId) || 'Private number';
  },

  /** '+<digits>' for a phone chat; '' for groups and private (@lid) ids. */
  number_: function (chatId) {
    return /@c\.us$/.test(chatId) ? '+' + chatId.split('@')[0] : '';
  },

  time_: function (v) {
    const t = new Date(v).getTime();
    return isNaN(t) ? 0 : t;
  }
};
