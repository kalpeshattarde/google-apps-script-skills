/**
 * Webhook.gs — receive webhooks safely: authenticate, de-duplicate, buffer,
 * acknowledge fast, process later in processInbox().
 *
 * Platform facts that shape this design (checked 2026-10-17):
 *  - The doPost event object exposes query parameters and the body
 *    (e.postData.contents/type) but NOT request headers. Header-based HMAC
 *    signatures (Stripe-Signature, X-Hub-Signature-256, X-Razorpay-Signature)
 *    cannot be verified here. Use a secret key in the webhook URL instead and
 *    re-verify money-moving events by calling the provider's API
 *    (see templates/integrations/Razorpay.gs). If you need header signatures,
 *    put a small proxy (Cloud Run / Cloudflare Worker) in front.
 *  - ContentService responses are delivered through a 302 redirect to a
 *    one-time script.googleusercontent.com URL. Your code has already run by
 *    then; clients that do not follow redirects see a 302. Test each provider.
 *  - You cannot choose the HTTP status code: errors are returned as JSON with
 *    status 200, so providers will NOT retry on our "errors". Never drop an
 *    event you could have stored.
 *  - "Execute as: Me" web apps count every request against the owner's
 *    30 simultaneous executions — another reason to do minimal work here.
 *
 * Webhook URL format:  <web app /exec URL>?source=whatsapp&key=<secret>
 * Script Properties:   WEBHOOK_KEY_<SOURCE> (e.g. WEBHOOK_KEY_WHATSAPP),
 *                      WEBHOOK_VERIFY_TOKEN (Meta GET verification)
 */
const INBOX_HEADERS = ['receivedAt', 'eventId', 'source', 'type', 'payload', 'status', 'attempts', 'error', 'processedAt'];
const INBOX_MAX_ATTEMPTS = 5;
const INBOX_PAYLOAD_MAX = 45000; // a cell holds at most 50,000 characters

/**
 * Webhook sources, built at call time (not at load time) so integration
 * files can add sources without depending on file order.
 * Each source: { eventId(body, params) → string|null, type(body, params) → string }
 */
function getWebhookSources_() {
  const sources = {
    generic: {
      eventId: (body) => body && (body.id || body.eventId || body.event_id) ? String(body.id || body.eventId || body.event_id) : null,
      type: (body) => String((body && (body.type || body.event)) || 'event')
    }
  };
  if (typeof WHATSAPP_WEBHOOK_SOURCE !== 'undefined') sources.whatsapp = WHATSAPP_WEBHOOK_SOURCE;
  if (typeof RAZORPAY_WEBHOOK_SOURCE !== 'undefined') sources.razorpay = RAZORPAY_WEBHOOK_SOURCE;
  if (typeof STRIPE_WEBHOOK_SOURCE !== 'undefined') sources.stripe = STRIPE_WEBHOOK_SOURCE;
  if (typeof SHOPIFY_WEBHOOK_SOURCE !== 'undefined') sources.shopify = SHOPIFY_WEBHOOK_SOURCE;
  if (typeof SLACK_WEBHOOK_SOURCE !== 'undefined') sources.slack = SLACK_WEBHOOK_SOURCE;
  if (typeof TWILIO_WEBHOOK_SOURCE !== 'undefined') sources.twilio = TWILIO_WEBHOOK_SOURCE;
  if (typeof OPENWA_WEBHOOK_SOURCE !== 'undefined') sources.openwa = OPENWA_WEBHOOK_SOURCE;
  return sources;
}

/**
 * Inbox handlers keyed "source:type" or "source". A handler receives the
 * parsed payload and { eventId, source, type, receivedAt }. Throw to retry.
 */
function getInboxHandlers_() {
  const handlers = {
    generic: (payload, meta) => Log.info('inbox', 'Generic event ' + meta.type, { eventId: meta.eventId })
  };
  if (typeof WHATSAPP_INBOX_HANDLERS !== 'undefined') Object.assign(handlers, WHATSAPP_INBOX_HANDLERS);
  if (typeof RAZORPAY_INBOX_HANDLERS !== 'undefined') Object.assign(handlers, RAZORPAY_INBOX_HANDLERS);
  if (typeof STRIPE_INBOX_HANDLERS !== 'undefined') Object.assign(handlers, STRIPE_INBOX_HANDLERS);
  if (typeof SHOPIFY_INBOX_HANDLERS !== 'undefined') Object.assign(handlers, SHOPIFY_INBOX_HANDLERS);
  if (typeof SLACK_INBOX_HANDLERS !== 'undefined') Object.assign(handlers, SLACK_INBOX_HANDLERS);
  if (typeof TWILIO_INBOX_HANDLERS !== 'undefined') Object.assign(handlers, TWILIO_INBOX_HANDLERS);
  if (typeof OPENWA_INBOX_HANDLERS !== 'undefined') Object.assign(handlers, OPENWA_INBOX_HANDLERS);
  return handlers;
}

/** Web app POST entry point. */
function doPost(e) {
  try {
    if (typeof pinAppIds_ === 'function') { try { pinAppIds_(); } catch (pErr) {} }
    const params = (e && e.parameter) || {};
    const source = String(params.source || 'generic').toLowerCase();

    // Synchronous JSON API for agents/tools (templates/integrations/AgentApi.gs).
    if (source === 'agent' && typeof handleAgentRequest_ === 'function') {
      return jsonOutput_(handleAgentRequest_(e));
    }

    // Web App Relay pattern (multi-account browser conflict fallback & host execution):
    // Allows clients or integrations to call API routes via POST when google.script.run is blocked.
    if ((source === 'api' || source === 'relay') && typeof handleRequest_ === 'function') {
      const raw = e && e.postData ? String(e.postData.contents || '') : '';
      const body = safeJsonParse_(raw, null) || Object.assign({}, params);
      const action = body.action || params.action || '';
      const payload = body.payload || body;
      const token = body.sessionToken || params.sessionToken || '';
      if (!action) return jsonOutput_({ ok: false, error: 'missing_action' });
      return jsonOutput_(handleRequest_(action, payload, null, token));
    }

    const sources = getWebhookSources_();
    if (!Object.prototype.hasOwnProperty.call(sources, source)) return jsonOutput_({ ok: false, error: 'unknown_source' });

    const expected = getSetting_('WEBHOOK_KEY_' + source.toUpperCase(), '');
    if (!expected || !safeEqual_(params.key, expected)) {
      Log.warn('webhook', 'Rejected request with missing or invalid key', { source: source });
      return jsonOutput_({ ok: false, error: 'unauthorized' });
    }

    const raw = e && e.postData ? String(e.postData.contents || '') : '';
    const type = e && e.postData ? String(e.postData.type || '') : '';
    const body = /json/i.test(type) || /^\s*[{[]/.test(raw) ? safeJsonParse_(raw, null) : Object.assign({}, params);
    if (body === null) return jsonOutput_({ ok: false, error: 'invalid_json' });
    delete body.key; // never store the secret
    if (body.type === 'url_verification' && body.challenge) return jsonOutput_({ challenge: body.challenge });

    const def = sources[source];
    const eventId = def.eventId(body, params);
    const eventType = def.type(body, params);

    // Fast path de-duplication; processInbox() repeats the check durably.
    const cache = CacheService.getScriptCache();
    const cacheKey = eventId ? ('wh:' + source + ':' + eventId).slice(0, 250) : null;
    if (cacheKey && cache.get(cacheKey)) return jsonOutput_({ ok: true, duplicate: true });

    let payload = JSON.stringify(body);
    if (payload.length > INBOX_PAYLOAD_MAX) {
      Log.warn('webhook', 'Payload truncated', { source: source, eventId: eventId, length: payload.length });
      payload = payload.slice(0, INBOX_PAYLOAD_MAX);
    }

    const row = [new Date(), eventId || '', source, eventType, sanitizeCellValue_(payload), 'NEW', 0, '', ''];
    const lock = LockService.getScriptLock();
    const locked = lock.tryLock(5000);
    try {
      // If the lock is busy we still append: dropping an event is worse
      // than the small risk of concurrent appendRow interleaving.
      ensureSheet_(APP.INBOX_SHEET, INBOX_HEADERS).appendRow(row);
      if (locked) SpreadsheetApp.flush();
    } finally {
      if (locked) lock.releaseLock();
    }
    if (cacheKey) cache.put(cacheKey, '1', 21600); // 6 h = CacheService maximum
    return jsonOutput_({ ok: true });
  } catch (err) {
    Log.error('webhook', 'doPost failed', err);
    return jsonOutput_({ ok: false, error: 'server_error' });
  } finally {
    Log.flush();
  }
}

/** Meta (WhatsApp / Instagram / Messenger) GET verification handshake. */
function handleMetaVerification_(params) {
  const expected = getSetting_('WEBHOOK_VERIFY_TOKEN', '');
  if (params['hub.mode'] === 'subscribe' && expected && safeEqual_(params['hub.verify_token'], expected)) {
    return ContentService.createTextOutput(String(params['hub.challenge'] || '')).setMimeType(ContentService.MimeType.TEXT);
  }
  return ContentService.createTextOutput('forbidden').setMimeType(ContentService.MimeType.TEXT);
}

/**
 * Time-driven processor for the inbox (installed by Triggers.installAll).
 * Holds a lease, not the script lock, while handlers run.
 */
function processInbox() {
  const started = Date.now();
  const deadline = started + 4 * 60 * 1000;
  if (!acquireLease_('inbox', 7 * 60 * 1000)) return;
  try {
    const sheet = getSpreadsheet_().getSheetByName(APP.INBOX_SHEET);
    if (!sheet || sheet.getLastRow() < 2) return;
    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, INBOX_HEADERS.length).getValues();
    const col = {};
    INBOX_HEADERS.forEach((h, i) => { col[h] = i; });
    const handlers = getInboxHandlers_();

    const seen = {};
    values.forEach(r => { if (r[col.status] === 'DONE' && r[col.eventId]) seen[r[col.source] + ':' + r[col.eventId]] = true; });

    const updates = {}; // index → [status, attempts, error, processedAt]
    for (let i = 0; i < values.length; i++) {
      if (Date.now() > deadline) break;
      const r = values[i];
      const status = r[col.status];
      const attempts = Number(r[col.attempts]) || 0;
      if (status !== 'NEW' && !(status === 'RETRY' && attempts < INBOX_MAX_ATTEMPTS)) continue;

      const key = r[col.source] + ':' + r[col.eventId];
      if (r[col.eventId] && seen[key]) { updates[i] = ['DUPLICATE', attempts, '', new Date()]; continue; }

      const handler = handlers[r[col.source] + ':' + r[col.type]] || handlers[r[col.source]];
      if (!handler) { updates[i] = ['IGNORED', attempts, 'No handler', new Date()]; continue; }

      try {
        handler(safeJsonParse_(r[col.payload], {}), { eventId: r[col.eventId], source: r[col.source], type: r[col.type], receivedAt: r[col.receivedAt] });
        updates[i] = ['DONE', attempts + 1, '', new Date()];
        if (r[col.eventId]) seen[key] = true;
      } catch (err) {
        const n = attempts + 1;
        updates[i] = [n >= INBOX_MAX_ATTEMPTS ? 'FAILED' : 'RETRY', n, sanitizeCellValue_(String(err.message || err).slice(0, 500)), new Date()];
        Log.error('inbox', 'Handler failed for ' + key, err);
      }
    }

    const idx = Object.keys(updates).map(Number);
    if (!idx.length) return;
    const min = Math.min.apply(null, idx);
    const max = Math.max.apply(null, idx);
    const block = values.slice(min, max + 1).map(r => [r[col.status], r[col.attempts], sanitizeCellValue_(r[col.error]), r[col.processedAt]]);
    idx.forEach(i => { block[i - min] = updates[i]; });
    // Rows only shift during pruning, which skips the inbox while this lease is held.
    sheet.getRange(min + 2, col.status + 1, block.length, 4).setValues(block);
  } finally {
    releaseLease_('inbox');
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started); // shown by ops.quota (Ops.gs)
  }
}

/** JSON TextOutput helper. */
function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
