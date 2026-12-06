/**
 * Notifications.gs — in-app inbox and delivery preferences for
 * mockups/navigation/notification-center.html, plus notify() for other code.
 *
 * Routes (role 'customer' = anyone signed in; always filtered by the caller's email):
 *   notifications.list        { show: 'unread'|'all' } → newest first, max 100
 *   notifications.markRead    { ids } | { all: true } → { unread }
 *   notifications.prefs.get   → { event: { inapp, email, whatsapp } }
 *   notifications.prefs.save  { prefs } → cleaned prefs
 * Server helper: NotificationsModule.notify(recipient, event, { title, body, link, kind })
 *   — call it from your own routes (e.g. after an approval decision).
 * Trigger: pruneNotifications (daily) — deletes read notifications older than 90 days.
 *
 * Needs: core backend; SCHEMAS Notifications and NotificationPrefs (Schemas.gs).
 * Optional: Messaging.gs for the email channel.
 * Not implemented: the WhatsApp channel. The preference is stored, but sending
 * needs an approved Meta template per event (business-initiated messages
 * outside the 24-hour window must use templates) — add it per project.
 * No push: the bell updates when the page loads or polls.
 */
const NotificationsModule = {
  name: 'notifications',
  tables: ['Notifications', 'NotificationPrefs'], // must exist in SCHEMAS (Schemas.gs)

  /** Events users can configure, with defaults for people who never saved preferences. */
  EVENTS: {
    payment: { inapp: true, email: false, whatsapp: false },
    approval: { inapp: true, email: true, whatsapp: false },
    jobFailed: { inapp: true, email: true, whatsapp: false },
    booking: { inapp: true, email: false, whatsapp: false },
    lowStock: { inapp: true, email: false, whatsapp: false },  // sent by modules/Inventory.gs
    followup: { inapp: true, email: true, whatsapp: false }    // sent by Followups.gs (lead follow-up reminders)
  },
  CHANNELS: ['inapp', 'email', 'whatsapp'],
  KEEP_READ_DAYS: 90,

  routes: {
    'notifications.list': { role: 'customer', handler: (p, ctx) => NotificationsModule.list_(p.show, ctx) },
    'notifications.markRead': { role: 'customer', handler: (p, ctx) => NotificationsModule.markRead_(p, ctx) },
    'notifications.prefs.get': { role: 'customer', handler: (p, ctx) => NotificationsModule.prefsFor_(ctx.email) },
    'notifications.prefs.save': { role: 'customer', handler: (p, ctx) => NotificationsModule.savePrefs_(p.prefs, ctx) }
  },

  triggers: [{ handler: 'pruneNotifications', type: 'daily', atHour: 4 }],

  /**
   * Notifies one person, respecting their preferences.
   * @param {string} recipient email
   * @param {string} event a key of EVENTS
   * @param {{title:string, body?:string, link?:string, kind?:string}} msg
   * @return {{inapp:boolean, email:string}} email: 'accepted' | 'skipped' | 'failed'
   */
  notify: function (recipient, event, msg) {
    if (!Object.prototype.hasOwnProperty.call(this.EVENTS, event)) throw new AppError('CONFIG', 'Unknown notification event "' + event + '".');
    const email = String(recipient || '').trim().toLowerCase();
    if (!email) throw new AppError('VALIDATION', 'Recipient is required.');
    const prefs = this.prefsFor_(email)[event];
    const link = this.safeLink_(msg.link);
    const out = { inapp: false, email: 'skipped' };
    if (prefs.inapp) {
      Db.create('Notifications', { recipient: email, event: event, kind: msg.kind || 'info', title: msg.title, body: msg.body || '', link: link });
      out.inapp = true;
    }
    if (prefs.email && typeof Messaging !== 'undefined') {
      try {
        // Line breaks survive in the HTML part too (a digest is one line per item); render() has escaped the text.
        Messaging.sendEmail(email, msg.title, Messaging.render('<p>{{body}}</p>', { body: msg.body || msg.title }).replace(/\r?\n/g, '<br>'));
        out.email = 'accepted';
      } catch (err) {
        out.email = 'failed';
        Log.warn('notifications', 'Email notification failed', { event: event, error: String(err.message).slice(0, 200) });
      }
    }
    return out;
  },

  list_: function (show, ctx) {
    return Db.all('Notifications')
      .map((n, i) => Object.assign({ i_: i }, n))
      .filter(n => String(n.recipient).toLowerCase() === ctx.email && (show === 'all' || !n.readAt))
      .sort((a, b) => (new Date(b.at) - new Date(a.at)) || (b.i_ - a.i_)) // same second → later row first
      .slice(0, 100)
      .map(n => ({ id: n.id, title: n.title, body: n.body, link: this.safeLink_(n.link), at: n.at, readAt: n.readAt || null, kind: n.kind || 'info', event: n.event }));
  },

  markRead_: function (p, ctx) {
    const ids = Array.isArray(p.ids) ? p.ids.map(String) : [];
    if (!p.all && !ids.length) throw new AppError('VALIDATION', 'Nothing to mark as read.');
    const now = new Date();
    Db.updateWhere('Notifications', r => {
      // Only the caller's own rows, whatever ids they send.
      if (String(r.recipient).toLowerCase() !== ctx.email || r.readAt) return false;
      if (!p.all && ids.indexOf(String(r.id)) === -1) return false;
      r.readAt = now;
    });
    return { unread: this.list_('unread', ctx).length };
  },

  /** Saved preferences merged over the defaults (missing events/channels keep their default). */
  prefsFor_: function (email) {
    const row = email ? Db.get('NotificationPrefs', String(email).toLowerCase()) : null;
    const parsed = row && row.prefs ? (typeof row.prefs === 'string' ? safeJsonParse_(row.prefs, {}) : row.prefs) : {}; // json fields are stored as text
    const saved = parsed && typeof parsed === 'object' ? parsed : {};
    const out = {};
    Object.keys(this.EVENTS).forEach(ev => {
      out[ev] = {};
      this.CHANNELS.forEach(ch => {
        const v = saved[ev] && saved[ev][ch];
        out[ev][ch] = typeof v === 'boolean' ? v : this.EVENTS[ev][ch];
      });
    });
    return out;
  },

  /** Keeps only known events and channels, as booleans. */
  savePrefs_: function (input, ctx) {
    if (!input || typeof input !== 'object') throw new AppError('VALIDATION', 'Preferences are missing.');
    const clean = {};
    Object.keys(this.EVENTS).forEach(ev => {
      clean[ev] = {};
      this.CHANNELS.forEach(ch => { clean[ev][ch] = !!(input[ev] && input[ev][ch] === true); });
    });
    const text = JSON.stringify(clean);
    Db.withLock_(() => {
      if (Db.get('NotificationPrefs', ctx.email)) Db.setFields('NotificationPrefs', ctx.email, { prefs: text });
      else Db.create('NotificationPrefs', { email: ctx.email, prefs: text });
    });
    return clean;
  },

  /** In-app links only: '#route', '?page=…' or an https URL. Anything else (javascript:, data:, …) is dropped. */
  safeLink_: function (link) {
    const s = String(link || '').trim();
    return /^(#|\?|https:\/\/)/.test(s) ? s.slice(0, 500) : '';
  },

  /** Deletes read notifications older than KEEP_READ_DAYS. Rows are rewritten in one block (system sheet, no formulas). */
  prune_: function () {
    const sheetName = SCHEMAS.Notifications.sheet;
    return Db.withLock_(() => {
      const sheet = getSpreadsheet_().getSheetByName(sheetName);
      if (!sheet || sheet.getLastRow() < 2) return 0;
      const width = sheet.getLastColumn();
      const headers = sheet.getRange(1, 1, 1, width).getValues()[0].map(String);
      const iAt = headers.indexOf('at'), iRead = headers.indexOf('readAt');
      const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, width);
      const rows = range.getValues();
      const cutoff = Date.now() - this.KEEP_READ_DAYS * 86400000;
      const keep = rows.filter(r => !(r[iRead] && new Date(r[iAt]).getTime() < cutoff));
      if (keep.length === rows.length) return 0;
      range.clearContent();
      if (keep.length) sheet.getRange(2, 1, keep.length, width).setValues(keep.map(r => r.map(sanitizeCellValue_)));
      Db.invalidate_('Notifications');
      return rows.length - keep.length;
    });
  }
};

/** Daily trigger (NotificationsModule.triggers). */
function pruneNotifications() {
  const started = Date.now();
  try {
    const n = NotificationsModule.prune_();
    if (n) Log.info('notifications', 'Pruned ' + n + ' read notifications');
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

/**
 * Delivers a product's daily digest at most once per business day (tz_()): an inbox notification for every
 * active editor and admin, plus an e-mail where their "followup" preference allows it (on unless they turned
 * it off). For a product module's daily trigger: a retried or repeated run the same day sends nothing.
 * @param {string} key short name, e.g. 'INSURANCE'. The day it last went out is the Script Property DIGEST_ON_<KEY>.
 * @param {{title:string, lines:string[], link?:string, kind?:string}} digest nothing is sent when lines is empty
 * @return {{sent:number, reason?:string}} reason: 'busy' | 'already_sent_today' | 'nothing_to_do'
 */
function deliverDailyDigest_(key, digest) {
  const name = 'DIGEST_' + String(key).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  // A lease, not the script lock: notify() writes through Db, which takes the script lock itself.
  if (!acquireLease_(name, 5 * 60 * 1000)) return { sent: 0, reason: 'busy' };
  try {
    const props = PropertiesService.getScriptProperties();
    const today = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
    if (props.getProperty(name.replace(/^DIGEST_/, 'DIGEST_ON_')) === today) return { sent: 0, reason: 'already_sent_today' };
    const lines = ((digest && digest.lines) || []).map(l => (l === null || l === undefined ? '' : String(l))).filter(l => l.trim() !== '');
    if (!lines.length) return { sent: 0, reason: 'nothing_to_do' };
    let sent = 0;
    Db.all('Users').filter(u => u.active === true && Auth.atLeast(u.role, 'editor')).forEach(u => {
      try {
        NotificationsModule.notify(u.email, 'followup', { title: digest.title, kind: digest.kind || 'info', link: digest.link || '', body: lines.join('\n') });
        sent++;
      } catch (err) {
        Log.warn('notifications', 'Digest not delivered', { digest: name, error: String(err.message).slice(0, 200) });
      }
    });
    props.setProperty(name.replace(/^DIGEST_/, 'DIGEST_ON_'), today);
    return { sent: sent };
  } finally {
    releaseLease_(name);
  }
}
