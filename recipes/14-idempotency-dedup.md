# 14 · Prevent duplicate processing (idempotency)

**Problem.** A webhook retried, a user double-clicked, a job crashed after sending but before saving — and a customer gets two messages or two invoices.

**Recommended solution.** Give every unit of work an identity and record "done" in durable storage **in the same step** as the side effect. Use CacheService only as a fast path.

## Layers

| Layer | Tool | Durable? | Use for |
|---|---|---|---|
| Fast path | `CacheService.getScriptCache()` (≤6 h, may evict early) | No | Webhook retries within minutes |
| Durable | A column/row in the sheet (`eventId` status, `remindedOn`, `(campaignId, contactId)` log) | Yes | The real guarantee |
| Natural keys | `unique: true` in SCHEMAS | Yes | Emails, SKUs, invoice numbers |
| Concurrency | `Db.withLock_` | — | Two executions racing on the same key |
| UI | `UI.busy(button, promise)` | — | Double clicks |

## Patterns

**Webhook event ids** — Webhook.gs uses the provider's id, or a SHA-256 of the body for Meta (identical re-deliveries hash the same):

```javascript
const eventId = bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(body))).slice(0, 40);
```

**Side effect + marker in one step** (job step):

```javascript
page.rows.forEach(p => {
  if (p.remindedOn === today) return;              // already done (re-check inside the step)
  WhatsApp.sendTemplate(p.phone, 'payment_due', 'en', [p.name]);
  Db.setFields('Payments', p.id, { remindedOn: today });   // marker right after the send
});
```
If the execution dies between send and marker, one duplicate is possible for that single item — keep batches small and accept/mitigate that window (e.g. provider-side idempotency keys where available).

**Send log for campaigns**

```javascript
// _Sends: campaignId | contactId | status | messageId | at  (unique on campaignId+contactId)
const key = campaignId + ':' + contactId;
if (sent[key]) return;            // sent = Db.indexBy-like map built once per step
```

**Provider idempotency keys** — if an API supports them (e.g. an `Idempotency-Key` header), pass a stable key such as your row id so retried POSTs are safe; then `Http.request(..., { idempotent: true })`.

**Payments** — mark Paid only once: `Razorpay.settlePayment_` returns `already paid` for rows already Paid.

## Test
`tests/backend.test.mjs` → webhook duplicate tests (cache and durable), job retry tests; `tests/integrations.test.mjs` → WhatsApp re-delivery de-dup, Razorpay settle once.

## Common failures
- Relying on CacheService alone ("expiration time is only a suggestion").
- Using row numbers as ids (they shift when rows are deleted or sorted).
- Generating a new UUID on retry (each retry looks new) — derive ids from the input.
