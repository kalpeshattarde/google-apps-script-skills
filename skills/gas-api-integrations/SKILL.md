---
name: gas-api-integrations
description: Connect Google Apps Script to third-party apps with advance level APIs and webhooks — Stripe, Shopify, Meta WhatsApp, Slack, Twilio, HubSpot, Razorpay, GitHub, Zapier/Make/n8n. Covers outbound API authentication (Bearer, API keys, OAuth2, signed JWT), safe retries with jitter and Retry-After, Idempotency-Key headers, cursor pagination, parallel fetchAll, 2-tier async inbound webhook ingestion (<300ms ACK, CacheService dedupe, DLQ), HMAC signature verification via edge proxy relays or API re-verification, handshakes (Meta hub.challenge, Slack url_verification), and outbound signed webhooks.
---

# Advance level third-party APIs, webhooks and integrations

Kit root: `${CLAUDE_SKILL_DIR}/../..`. Code: `templates/backend/Http.gs`, `Webhook.gs`, `Api.gs`, `WebApp.gs`; `templates/integrations/*`. Recipes: `recipes/12-http-retries-pagination.md`, `recipes/13-webhook-ingestion.md`, `recipes/14-idempotency-dedup.md`, `recipes/15-pdf-reports.md`, `recipes/16-email-whatsapp-messaging.md`, `recipes/25-ai-features.md`, `recipes/28-external-frontend-cors.md`. Integration catalog: `catalog/integrations.json` / `reference/integrations.md`.

---

## 1. Outbound APIs: connecting to third-party platforms (`Http.gs`)

Apps Script interacts with external SaaS and third-party APIs via `UrlFetchApp` wrapped by `Http.gs` (which handles retries, rate limits, status error envelopes, and timeout budgeting).

### Authentication schemes with third parties
Store all credentials in Script Properties via `getSecret_('NAME')`. Never hard-code tokens or credentials.
1. **Bearer / API Key in headers (Stripe, OpenAI, Anthropic, HubSpot):**
   ```js
   const res = Http.json('https://api.stripe.com/v1/customers', {
     headers: { Authorization: 'Bearer ' + getSecret_('STRIPE_SECRET_KEY') }
   });
   ```
2. **Basic Auth (Twilio, Mailgun):**
   ```js
   const auth = 'Basic ' + Utilities.base64Encode(getSecret_('TWILIO_SID') + ':' + getSecret_('TWILIO_AUTH_TOKEN'));
   const res = Http.json('https://api.twilio.com/2010-04-01/Accounts/' + getSecret_('TWILIO_SID') + '/Messages.json', {
     method: 'post',
     headers: { Authorization: auth },
     payload: { From: '+1234567890', To: '+1987654321', Body: 'Alert message' }
   });
   ```
3. **OAuth2 3-Legged User Flows (HubSpot, Salesforce, QuickBooks, Google APIs):**
   Use the open-source `apps-script-oauth2` library. Register redirect URI `https://script.google.com/macros/d/<SCRIPT_ID>/usercallback` with the third-party provider. The library automatically handles token exchange, storage in `UserProperties` or `ScriptProperties`, and transparent token refresh when calling `service.getAccessToken()`.
4. **OAuth2 2-Legged Service Account (RS256 JWT Assertion):**
   For server-to-server Google Cloud, DocuSign, or Salesforce APIs without user redirection: construct a JWT header and claims set, sign with the service account private key via `Utilities.computeRsaSha256Signature`, and exchange for a short-lived access token.

### Outbound idempotency & double-operation prevention
When interacting with payment processors or transactional third-party systems (Stripe, Razorpay, PayPal, Square, Shopify):
- **Network timeouts do not mean failure:** A request might time out while the payment or order was created on the provider's server.
- **Always pass idempotency keys on POST/PUT:**
  ```js
  const idempotencyKey = 'pay_' + paymentId + '_' + attemptNumber;
  const charge = Http.request('https://api.stripe.com/v1/charges', {
    method: 'post',
    payload: { amount: 2000, currency: 'usd', customer: customerId },
    headers: {
      Authorization: 'Bearer ' + getSecret_('STRIPE_KEY'),
      'Idempotency-Key': idempotencyKey
    },
    idempotent: true // allows Http.gs to safely retry 429/network errors
  });
  ```
- `Http.gs` will never retry a POST request unless marked `idempotent: true`.

### Smart retries, rate limits, and jittered backoff
- **429 (Rate Limit) and 5xx (Server Error):** `Http.gs` automatically sleeps and retries with exponential backoff and randomized jitter to avoid thundering herd problems.
- **`Retry-After` header:** If the third party returns `Retry-After: 30`, `Http.gs` honors the delay up to a safe threshold.
- **4xx errors fail fast:** HTTP 400, 401, 403, 404, 422 throw immediately as `{ code: 'UPSTREAM', details: { status, body } }` without wasteful retries.

### Pagination across third-party API styles
Never fetch unbounded pages in a single execution. Apps Script has a 6-minute hard timeout. Use `Http.paginate()` with a deadline:
```js
function syncThirdPartyContacts() {
  const props = PropertiesService.getScriptProperties();
  const savedCursor = props.getProperty('SYNC_CURSOR');
  const deadline = Date.now() + 240000; // 4-minute execution budget

  const result = Http.paginate(cursor => {
    // Example: Cursor pagination (Stripe, Slack, HubSpot)
    const url = 'https://api.provider.com/v1/contacts?limit=100' + (cursor ? '&starting_after=' + encodeURIComponent(cursor) : '');
    const page = Http.json(url, { headers: { Authorization: 'Bearer ' + getSecret_('API_KEY') } });
    return {
      items: page.data,
      next: page.has_more ? page.data[page.data.length - 1].id : null
    };
  }, { deadline: deadline, cursor: savedCursor });

  // Batch-upsert into Sheet in one write
  Db.importRows('Contacts', result.items);

  if (result.complete) {
    props.deleteProperty('SYNC_CURSOR');
  } else {
    props.setProperty('SYNC_CURSOR', result.next); // resume next trigger run
  }
}
```

### High-throughput parallel requests (`UrlFetchApp.fetchAll`)
When calling third parties for multiple independent resources:
```js
const requests = customerIds.map(id => ({
  url: 'https://api.thirdparty.com/v1/customers/' + encodeURIComponent(id),
  headers: { Authorization: 'Bearer ' + token },
  muteHttpExceptions: true
}));
// Executes parallel HTTP requests in native C++ layer
const responses = Http.all(requests);
```
Batch requests in groups of 10 to 25 to respect memory limits and third-party rate limits.

---

## 2. Inbound webhooks: receiving events from third-party apps (`Webhook.gs`)

### The 3 platform hurdles in Google Apps Script
1. **No request headers in `doPost(e)`:** Third parties (Shopify, Stripe, GitHub, Slack, Twilio, Svix) place HMAC signatures in HTTP headers (`X-Hub-Signature-256`, `Stripe-Signature`, `X-Shopify-Hmac-Sha256`, `X-Twilio-Signature`). Apps Script's `e` event object does not expose headers.
2. **Strict webhook timeouts:** Third-party senders require immediate HTTP 200/204 ACKs (Stripe: 3s, Shopify: 5s, Slack: 3s, Meta: 3s). Processing database operations or API calls inside `doPost` leads to webhook delivery timeouts, repetitive retries, and disabled webhooks.
3. **Redirect delivery & status codes:** Apps Script delivers web app responses via a **302 redirect** to `script.googleusercontent.com` and cannot emit custom HTTP status codes (200 only).

### Pattern 1: Direct URL Secret + API Re-verification (Zero external infrastructure)
This is the recommended, self-contained pattern for payment and transactional webhooks (Stripe, Razorpay, PayPal, Shopify):
1. **Configure Webhook URL in Provider Dashboard:**
   `https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec?source=stripe&key=<WEBHOOK_KEY_STRIPE>`
2. **Tier 1: Instant Ingestion in `doPost(e)` (<300ms):**
   - Verify URL secret using constant-time string comparison (`safeEqual_`).
   - Extract event ID (`body.id` or `body.event_id`).
   - Fast de-dupe via `CacheService.getScriptCache()` (`wh:stripe:evt_123`). If seen, immediately return `{ ok: true, duplicate: true }`.
   - Append raw event to `_Inbox` sheet (`status: 'NEW'`). Even if sheet lock is busy, append anyway so events are never dropped.
   - Cache event ID for 6 hours; return `{ ok: true }` immediately.
3. **Tier 2: Background Asynchronous Processing (`processInbox`):**
   - Runs every 5 minutes (or via one-shot kick trigger `after(1000)`).
   - Acquires atomic lease (`acquireLease_('inbox_runner', 300000)`).
   - **API Re-verification:** Before fulfilling orders or marking payments paid, **fetch the resource directly from the third party's official REST API**:
     ```js
     // Inside inbox handler:
     const verified = Http.json('https://api.stripe.com/v1/charges/' + encodeURIComponent(payload.data.object.id), {
       headers: { Authorization: 'Bearer ' + getSecret_('STRIPE_SECRET_KEY') }
     });
     if (verified.status !== 'succeeded') return; // never trust unverified webhook payload alone
     Db.setFields('Payments', verified.metadata.rowId, { status: 'Paid', paidAt: new Date(), ref: verified.id });
     ```
   - This completely eliminates spoofing risks without needing header signatures.

### Pattern 2: Lightweight Edge Proxy Relay (Cloudflare Worker / Cloud Run)
When third parties strictly mandate header HMAC verification or reject HTTP 302 redirects (e.g. GitHub, Shopify strict mode, Slack events):
Deploy a 25-line Cloudflare Worker (free tier) in front of Google Apps Script:
```js
export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const signature = request.headers.get('X-Hub-Signature-256') || request.headers.get('X-Shopify-Hmac-Sha256');
    const rawBody = await request.text();

    // Verify HMAC-SHA256 signature using Web Crypto API
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const sigBytes = hexToBytes(signature.replace(/^sha256=/, ''));
    const isValid = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(rawBody));
    if (!isValid) return new Response('Invalid signature', { status: 401 });

    // Forward verified payload to Apps Script Web App
    const gasUrl = env.GAS_EXEC_URL + '?source=' + env.SOURCE_NAME + '&key=' + env.GAS_SECRET_KEY;
    const gasRes = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // simple request: no CORS preflight
      body: JSON.stringify({ verified: true, data: JSON.parse(rawBody) }),
      redirect: 'follow'
    });
    return new Response(await gasRes.text(), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
};
```

### Pattern 3: Third-party verification handshakes (GET & POST)
Third-party platforms require automated handshake verification before enabling webhooks:
- **Meta (WhatsApp / Messenger / Instagram):** Sends GET request with `hub.mode=subscribe`, `hub.verify_token`, and `hub.challenge`. `WebApp.gs` handles this in `handleMetaVerification_`:
  ```js
  if (params['hub.mode'] === 'subscribe' && safeEqual_(params['hub.verify_token'], getSecret_('WEBHOOK_VERIFY_TOKEN'))) {
    return ContentService.createTextOutput(params['hub.challenge']);
  }
  ```
- **Slack Events API:** Sends POST request with `{ "type": "url_verification", "challenge": "3eZbr..." }`. `doPost` returns:
  ```js
  if (body.type === 'url_verification') {
    return ContentService.createTextOutput(JSON.stringify({ challenge: body.challenge })).setMimeType(ContentService.MimeType.JSON);
  }
  ```
- **Microsoft Graph / Teams:** Sends POST/GET with `validationToken` query parameter; must return the token in plain text.

### Pattern 4: Dead-Letter Queue (DLQ) & poison message isolation
When third-party payloads cause handlers to throw:
- `_Inbox` table tracks `status` (`NEW`, `DONE`, `RETRY`, `FAILED`, `DUPLICATE`, `IGNORED`) and `attempts`.
- Handlers retry up to `INBOX_MAX_ATTEMPTS` (5 attempts) with exponential backoff (`attempts * 60s`).
- After 5 failures: Row transitions to `FAILED` with the exact error message and timestamp in the `error` column.
- Poisoned rows remain in `_Inbox` for debugging without stalling subsequent incoming events.
- Administrative alerts: `dailyMaintenance` trigger emails or logs any `FAILED` webhook rows.

---

## 3. Third-party provider adapters (add your own)

Standardize integrations by writing thin, self-contained modules in `templates/integrations/<Provider>.gs`. Never scatter `UrlFetchApp` calls throughout business logic.

### Universal adapter pattern
```js
/**
 * Stripe.gs — Stripe API & Webhook adapter.
 * Script Properties: STRIPE_SECRET_KEY, WEBHOOK_KEY_STRIPE.
 */
const Stripe = {
  api_: function (endpoint, options) {
    const opts = options || {};
    const url = 'https://api.stripe.com/v1/' + endpoint;
    const headers = Object.assign({ Authorization: 'Bearer ' + getSecret_('STRIPE_SECRET_KEY') }, opts.headers || {});
    return Http.json(url, Object.assign({}, opts, { headers: headers }));
  },

  createCharge: function (customerId, amountCents, idempotencyKey) {
    return this.api_('charges', {
      method: 'post',
      payload: { customer: customerId, amount: amountCents, currency: 'usd' },
      headers: { 'Idempotency-Key': idempotencyKey },
      idempotent: true
    });
  },

  fetchCharge: function (chargeId) {
    return this.api_('charges/' + encodeURIComponent(chargeId));
  }
};

// Webhook source definition for Webhook.gs
const STRIPE_WEBHOOK_SOURCE = {
  eventId: (body) => body && body.id ? String(body.id) : null,
  type: (body) => body && body.type ? String(body.type) : 'event'
};

// Inbox handler (runs asynchronously under processInbox)
const STRIPE_INBOX_HANDLERS = {
  'stripe:charge.succeeded': (payload, meta) => {
    const charge = Stripe.fetchCharge(payload.data.object.id); // Re-verification
    if (charge.status !== 'succeeded') return;
    Db.setFields('Payments', charge.metadata.orderId, { status: 'Paid', paidAt: new Date() });
  }
};
```
Register the adapter in `Webhook.gs` `getWebhookSources_()` and `getInboxHandlers_()` using `typeof` guards so load order is irrelevant.

---

## 4. Third-party triggers & automation orchestration

When automating third-party workflows in Apps Script:
1. **Immediate Webhook Kick Triggers:**
   When a third-party webhook arrives in `doPost`, create a transient one-shot trigger (`ScriptApp.newTrigger('processInbox').timeBased().after(1000).create()`) to start background processing within seconds rather than waiting for the 5-minute recurring cron.
2. **Polling Fallback Triggers (for APIs without webhooks):**
   For third parties lacking webhooks (or when webhooks fail):
   - Set up an installable time trigger running every 15 minutes.
   - Store watermark timestamp (`LAST_SYNC_TIME`) in `PropertiesService`.
   - Query endpoint with `?updated_after=` or `?modified_since=`.
   - Update watermark only after rows are committed to the Sheet.
3. **Rate-Limit Paced Outbound Senders (`Jobs.gs`):**
   When sending bulk notifications to third-party endpoints (e.g. WhatsApp: 80 msg/sec, Twilio: 1 msg/sec, SendGrid: 100 msg/batch):
   - Do not loop synchronous HTTP calls in a web request.
   - Enqueue jobs into `_Jobs` table.
   - Run via `Jobs.gs` in bounded batches with pauses (`Utilities.sleep`) between chunks to strictly respect provider rate limits.

---

## 5. Checklist: third-party APIs and webhooks
- [ ] Credentials & API keys stored strictly in Script Properties (`getSecret_`); never in code or frontend HTML.
- [ ] Third-party outbound POST/PUT calls include unique `Idempotency-Key` headers.
- [ ] Outbound requests wrapped with `Http.gs` for automatic exponential backoff, jitter, and `Retry-After` compliance.
- [ ] Multi-page fetches use cursor pagination with a 4-minute deadline budget (`Date.now() + 240000`).
- [ ] Inbound webhooks acknowledge in <300ms by appending to `_Inbox` table and returning `{ ok: true }`.
- [ ] Inbound webhook URLs protected with secret keys compared in constant time (`safeEqual_`).
- [ ] Financial or critical inbound webhooks re-verified against third-party REST API before taking action.
- [ ] Header-signed webhooks (GitHub, Shopify strict, Slack) routed through lightweight Edge Proxy Relay (Cloudflare Worker).
- [ ] Handshakes implemented for providers requiring verification (Meta `hub.challenge`, Slack `url_verification`).
- [ ] Dead-letter queue captures poisoned webhook events after 5 attempts and triggers administrative alerts.
