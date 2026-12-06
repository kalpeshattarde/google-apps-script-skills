# 13 · Receive webhooks safely (Meta/WhatsApp, Razorpay, n8n, forms)

**Problem.** Providers retry when you're slow, events arrive twice, `doPost` can't see signature headers, and the original pattern dropped events when the lock was busy.

**Recommended solution.** `templates/backend/Webhook.gs`: authenticate with a secret key in the URL, de-duplicate (cache fast path + durable check), append the raw event to `_Inbox`, answer immediately; a `processInbox` trigger runs handlers with retries. Money-moving events are re-verified against the provider API.

**Prerequisites.** Web app deployment (Execute as: Me, Access: Anyone). Script Properties `WEBHOOK_KEY_<SOURCE>` and, for Meta, `WEBHOOK_VERIFY_TOKEN`. Triggers installed (`processInbox` every 5 min).

## Platform facts that shape the design (checked 2026-10-17)
- The event object `e` exposes `parameter`, `parameters`, `pathInfo`, `postData.{contents,type,length}` — **no request headers**. HMAC signature headers cannot be checked here.
- You cannot set HTTP status codes; responses come back through a **302 redirect** to `script.googleusercontent.com`. Your code has already run by then.
- "Execute as me": all requests count against the owner's 30 simultaneous executions.

## Provider URL
```
https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec?source=razorpay&key=<WEBHOOK_KEY_RAZORPAY>
```

## Add a source and a handler (no load-order coupling)

```javascript
// In your integration file:
const ACME_WEBHOOK_SOURCE = {
  eventId: body => body && body.id ? String(body.id) : null,
  type: body => String(body.type || 'event')
};
const ACME_INBOX_HANDLERS = {
  'acme:invoice.paid': (payload, meta) => {
    const verified = Http.json('https://api.acme.example/invoices/' + encodeURIComponent(payload.data.id), { headers: auth });
    if (verified.status !== 'paid') return;                     // never trust the webhook body alone
    Db.setFields('Payments', verified.metadata.rowId, { status: 'Paid', paidAt: new Date(), reference: verified.id });
  }
};
// Then register them in Webhook.gs getWebhookSources_/getInboxHandlers_ (typeof guards keep file order irrelevant):
//   if (typeof ACME_WEBHOOK_SOURCE !== 'undefined') sources.acme = ACME_WEBHOOK_SOURCE;
//   if (typeof ACME_INBOX_HANDLERS !== 'undefined') Object.assign(handlers, ACME_INBOX_HANDLERS);
```

## What doPost does (abridged)
1. `source` must be known; `key` must equal `WEBHOOK_KEY_<SOURCE>` (constant-time compare) → else `{ ok:false, error:'unauthorized' }`.
2. Parse JSON (or form-encoded), delete `key` from the body.
3. If `CacheService` has `wh:<source>:<eventId>` → `{ ok:true, duplicate:true }`.
4. `appendRow([receivedAt, eventId, source, type, payload, 'NEW', 0, '', ''])` (sanitized; ≤45k chars). If the 5 s lock is busy it **still appends** — dropping events is worse.
5. Cache the event id for 6 h (the cache maximum); return `{ ok:true }`.

`processInbox()` holds a lease, skips events already DONE (durable de-dup), runs handlers, marks DONE / RETRY / FAILED (5 attempts) / DUPLICATE / IGNORED in one block write.

## Meta verification (GET)
`doGet` routes `hub.mode=subscribe` to `handleMetaVerification_`, which returns `hub.challenge` as text only when `hub.verify_token` matches.

## Example
POST `{ "id": "evt_1", "type": "invoice.paid" }` with the right key → row NEW; same POST again → `duplicate: true`; after `processInbox` → DONE.

## Test
`tests/backend.test.mjs` → "doPost authenticates, buffers, de-duplicates…", "processInbox runs handlers once…", "Meta verification…"; `tests/integrations.test.mjs` → Razorpay and WhatsApp webhook flows.
Real deployment: `curl -L -X POST "<exec url>?source=generic&key=…" -H "Content-Type: application/json" -d '{"id":"t1","type":"ping"}'` (`-L` follows the 302).

## Common failures
| Symptom | Cause |
|---|---|
| Provider shows failures/retries | It doesn't follow redirects or expects a non-302 response → put a small proxy in front |
| Events processed twice | Handler not idempotent; use event ids and markers |
| Webhook stopped after a code change | Deployment not updated to a new version |
| `unauthorized` | Key mismatch or property name typo (`WEBHOOK_KEY_RAZORPAY`) |

## Security
- URL keys appear in provider dashboards and logs; rotate them, and treat the body as untrusted.
- Payment/status changes: fetch from the provider API before acting (Razorpay.settlePayment_ checks status, amount and currency).

Docs: [Web apps](https://developers.google.com/apps-script/guides/web) · [Content Service (redirects)](https://developers.google.com/apps-script/guides/content)
