/**
 * WhatsApp.gs — WhatsApp Business Cloud API (Meta Graph API) send + webhook.
 *
 * Script Properties: WABA_TOKEN (system-user access token), WABA_PHONE_ID,
 *   optional GRAPH_API_VERSION, WEBHOOK_VERIFY_TOKEN, WEBHOOK_KEY_WHATSAPP.
 *
 * Graph API versions (developers.facebook.com, checked 2026-10-17):
 *   v25.0 released 2026-02-18, available until 2028-07-29; v26.0 released
 *   2026-07-29. The original playbook pinned v21.0 (available until 2027-01-21).
 *   Pin a version and review the changelog before it expires.
 *
 * Messaging rules you must design around (not enforceable from code):
 *   - Business-initiated messages outside the 24-hour customer service window
 *     must use an approved template; free text works only inside the window.
 *   - Template name AND language code must match the approved template
 *     exactly (e.g. "en" vs "en_US").
 *   - A 200 response means "accepted", not "delivered". Delivery/read/failed
 *     statuses arrive later on the webhook — this file records them.
 *
 * Webhook: in Meta App → WhatsApp → Configuration set the callback URL to
 *   <web app /exec URL>?source=whatsapp&key=<WEBHOOK_KEY_WHATSAPP>
 * and the verify token to WEBHOOK_VERIFY_TOKEN. Apps Script returns POST
 * responses via a 302 redirect; if Meta keeps re-delivering events, put a
 * small proxy in front. Events are de-duplicated either way.
 */
const WA_DEFAULT_VERSION = 'v25.0';
const WA_MESSAGES_SHEET = '_WhatsApp';
const WA_MESSAGES_HEADERS = ['sentAt', 'to', 'template', 'messageId', 'status', 'statusAt', 'error'];

const WhatsApp = {
  /**
   * Sends an approved template. Not retried on 5xx (a retry could double-send).
   * @param {string} to phone in any format; normalized to E.164 digits
   * @param {string} templateName
   * @param {string} languageCode exactly as approved, e.g. 'en_US'
   * @param {string[]=} bodyParams values for {{1}}, {{2}}, …
   * @param {{headerImageUrl?: string, headerDocumentUrl?: string, headerText?: string}=} options
   * @return {string} WhatsApp message id (wamid…)
   */
  sendTemplate: function (to, templateName, languageCode, bodyParams, options) {
    const phone = normalizePhone_(to);
    if (!phone) throw new AppError('VALIDATION', 'Invalid phone number.', { to: 'Invalid' });
    const o = options || {};
    const components = [];
    if (o.headerImageUrl) components.push({ type: 'header', parameters: [{ type: 'image', image: { link: o.headerImageUrl } }] });
    else if (o.headerDocumentUrl) components.push({ type: 'header', parameters: [{ type: 'document', document: { link: o.headerDocumentUrl } }] });
    else if (o.headerText) components.push({ type: 'header', parameters: [{ type: 'text', text: String(o.headerText) }] });
    if (bodyParams && bodyParams.length) {
      components.push({ type: 'body', parameters: bodyParams.map(p => ({ type: 'text', text: String(p === null || p === undefined ? '' : p) })) });
    }
    const body = {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: { name: templateName, language: { code: languageCode }, components: components }
    };
    return this.post_(body, phone, templateName);
  },

  /** Free-form text; only valid inside the 24-hour customer service window. */
  sendText: function (to, text) {
    const phone = normalizePhone_(to);
    if (!phone) throw new AppError('VALIDATION', 'Invalid phone number.', { to: 'Invalid' });
    return this.post_({ messaging_product: 'whatsapp', to: phone, type: 'text', text: { body: String(text).slice(0, 4096) } }, phone, '(text)');
  },

  post_: function (body, phone, label) {
    const url = 'https://graph.facebook.com/' + getSetting_('GRAPH_API_VERSION', WA_DEFAULT_VERSION) + '/' + getSecret_('WABA_PHONE_ID') + '/messages';
    let messageId = '';
    try {
      const res = Http.json(url, { method: 'post', headers: { Authorization: 'Bearer ' + getSecret_('WABA_TOKEN') }, payload: body });
      messageId = res && res.messages && res.messages[0] ? res.messages[0].id : '';
      this.record_([new Date(), phone, label, messageId, 'accepted', new Date(), '']);
      return messageId;
    } catch (err) {
      const detail = err.details && err.details.body ? String(err.details.body).slice(0, 300) : String(err.message);
      this.record_([new Date(), phone, label, '', 'error', new Date(), sanitizeCellValue_(detail)]);
      throw err;
    }
  },

  record_: function (row) {
    try {
      ensureSheet_(WA_MESSAGES_SHEET, WA_MESSAGES_HEADERS).appendRow(row);
    } catch (e) {
      Log.warn('whatsapp', 'Could not record message', { error: String(e.message) });
    }
  },

  /** Applies delivery statuses from a webhook payload to the _WhatsApp sheet. */
  applyStatuses_: function (payload) {
    const statuses = [];
    (payload.entry || []).forEach(entry => (entry.changes || []).forEach(ch => {
      ((ch.value && ch.value.statuses) || []).forEach(s => statuses.push(s));
    }));
    if (!statuses.length) return 0;
    const sheet = getSpreadsheet_().getSheetByName(WA_MESSAGES_SHEET);
    if (!sheet || sheet.getLastRow() < 2) return 0;
    const idCol = WA_MESSAGES_HEADERS.indexOf('messageId') + 1;
    const ids = sheet.getRange(2, idCol, sheet.getLastRow() - 1, 1).getValues().map(r => String(r[0]));
    let applied = 0;
    statuses.forEach(s => {
      const i = ids.lastIndexOf(String(s.id));
      if (i === -1) return;
      const err = s.errors && s.errors[0] ? (s.errors[0].code + ' ' + (s.errors[0].title || '')) : '';
      const when = s.timestamp ? new Date(Number(s.timestamp) * 1000) : new Date();
      sheet.getRange(i + 2, idCol + 1, 1, 3).setValues([[s.status, when, sanitizeCellValue_(err)]]);
      applied++;
    });
    return applied;
  }
};

/**
 * Webhook source for Webhook.gs. Meta re-delivers identical bodies, so a hash
 * of the body is a reliable event id (one POST can batch several messages).
 */
const WHATSAPP_WEBHOOK_SOURCE = {
  eventId: function (body) {
    return bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(body))).slice(0, 40);
  },
  type: function (body) {
    const v = body && body.entry && body.entry[0] && body.entry[0].changes && body.entry[0].changes[0] && body.entry[0].changes[0].value;
    if (v && v.statuses) return 'status';
    if (v && v.messages) return 'message';
    return 'other';
  }
};

const WHATSAPP_INBOX_HANDLERS = {
  'whatsapp:status': function (payload) {
    WhatsApp.applyStatuses_(payload);
  },
  'whatsapp:message': function (payload) {
    // Inbound customer messages open the 24-hour window. Store or route them here.
    (payload.entry || []).forEach(entry => (entry.changes || []).forEach(ch => {
      ((ch.value && ch.value.messages) || []).forEach(m => {
        Log.info('whatsapp', 'Inbound ' + m.type + ' message', { from: m.from, id: m.id });
      });
    }));
  },
  'whatsapp:other': function () {}
};
