---
name: gas-api-integrations
description: Connect Apps Script to external services - UrlFetchApp with safe retries/pagination, webhook receivers (doPost inbox pattern, dedupe, URL keys), WhatsApp Cloud API, Razorpay, email, PDF reports, Claude/Gemini AI, an agent JSON-RPC API with MCP bridge, OAuth2 and external frontends (CORS). Use for any third-party API, webhook or messaging work.
---

# External APIs, webhooks and messaging

Kit root: `${CLAUDE_SKILL_DIR}/../..`. Code: `templates/backend/Http.gs`, `Webhook.gs`; `templates/integrations/*`. Recipes 12 (HTTP), 13 (webhooks), 14 (idempotency), 15 (PDF), 16 (email/WhatsApp), 25 (AI/agents), 28 (CORS). Integration catalog: `catalog/integrations.json` / `reference/integrations.md`.

## Outbound HTTP (`Http.gs`)
```js
const res = Http.json('https://api.example.com/v1/items?page=1', { headers: { Authorization: 'Bearer ' + getSecret_('EXAMPLE_TOKEN') } });
const created = Http.request(url, { method: 'post', payload: body, idempotent: false }); // POST: retried only on 429/network
const pages = Http.paginate(cursor => fetchPage(cursor), { deadline: Date.now() + 240000, maxPages: 50 });
const many = Http.all([{ url: a }, { url: b }]);   // UrlFetchApp.fetchAll — parallel
```
- Retries only 408/429/5xx/529 with back-off + `Retry-After`; never 4xx; POSTs not retried unless you mark them idempotent (use the provider's idempotency key).
- Errors carry status + truncated body, never request headers.
- Limits: 20k (consumer) / 100k (Workspace) fetches per day; 50 MB response; 2 KB URL; every call counts against 6 min.
- Secrets in Script Properties via `getSecret_('NAME')`.

## Inbound webhooks (`Webhook.gs`)
Apps Script's `doPost(e)` **cannot read request headers or return status codes**, so header-signed webhooks (HMAC in `X-…-Signature`) cannot be verified directly.
Kit pattern:
1. Provider URL: `…/exec?source=<name>&key=<WEBHOOK_KEY_<NAME>>` (constant-time compare).
2. `doPost` parses, computes an event id, de-dupes via CacheService, appends to `_Inbox` and returns `{ok:true}` fast (even if the lock is busy, the event is kept).
3. `processInbox` trigger (every 5 min) processes rows under a lease with durable de-dupe → `DONE/RETRY/FAILED/DUPLICATE/IGNORED`.
4. Money or security events: **re-fetch from the provider API** (e.g. `Razorpay.fetchPayment`) before acting — the body is untrusted.
Add a source: `const MYSRC_WEBHOOK_SOURCE = { eventId: b => …, type: b => … }` + `MYSRC_INBOX_HANDLERS`, registered in `getWebhookSources_`/`getInboxHandlers_` with `typeof` guards. Need verified HMAC, sub-second acks or high volume? Put a small relay in front (Cloud Run/Functions) — see `research/limitations.md`.

## Ready integrations
| Module | Main calls | Script Properties |
|---|---|---|
| `WhatsApp.gs` (Meta Cloud API) | `WhatsApp.sendTemplate(to, name, lang, params)`, `sendText` (24 h window only), status webhooks | `WABA_TOKEN`, `WABA_PHONE_ID`, `GRAPH_API_VERSION`, `WEBHOOK_VERIFY_TOKEN`, `WEBHOOK_KEY_WHATSAPP` |
| `Razorpay.gs` | `createOrder`, `createPaymentLink`, `fetchPayment`, `verifyCheckoutSignature`, `verifyPaymentLinkCallback` | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `WEBHOOK_KEY_RAZORPAY` |
| `Messaging.gs` | `sendEmail` (quota guard), `render` (escaped `{{x}}`), `notify` (WhatsApp → email fallback) | — |
| `Reports.gs` | `pdfFromDocTemplate`, `pdfFromSheet` (export URL — undocumented, may change) | — |
| `DriveFiles.gs` | `upload` (allowlist + magic bytes), `list`, `trash` | `UPLOAD_FOLDER_ID` |
| `AiClient.gs` | `Ai.generate`, `Ai.json(prompt, schema)`, `Ai.classify(text, labels)`, `Ai.gemini` (Vertex AI advanced service) | `ANTHROPIC_API_KEY`, `AI_MODEL`, `GCP_PROJECT_ID`, `GCP_REGION` |
| `AgentApi.gs` + `mcp-bridge/` | JSON-RPC (`?source=agent`) over allowlisted tables/jobs; stdio MCP server for Claude Code/Desktop | `AGENT_API_KEY`, `AGENT_ROLE` |

Notes:
- WhatsApp numbers: `normalizePhone_` (strips `+`, `00`, trunk `0`, then adds country code); templates must be approved with the exact name + language; check Graph API version expiry.
- Razorpay: amounts in paise (`toSubunits_`); mark paid only after signature/API verification with status, amount and currency checks (`settlePayment_` is idempotent).
- AI: `AiClient.gs` uses `claude-opus-5-5` via raw HTTP with structured JSON output and `fallbacks: 'default'` (server-side fallback beta header) — remove `fallbacks` and the beta header if you don't want automatic fallback. Never send personal data you don't need; treat model output as untrusted input (validate before writing).

## Provider adapters (add your own)
`WhatsApp.gs` and `Razorpay.gs` are templates for any provider (Stripe, Twilio, SendGrid/Mailgun, Slack, HubSpot, …). Add one as a thin module — never scatter `UrlFetchApp` calls through feature code:
1. **One module** `integrations/<Provider>.gs` exposing a few verbs (`send`, `createX`, `fetchX`); all HTTP via `Http.gs` (retries, `Retry-After`, status checks); base URL/version in a constant.
2. **Secrets** only through `getSecret_('<PROVIDER>_KEY')` (Script Properties); document each property in the module header. Never in code, logs or the client.
3. **Outbound idempotency:** pass the provider's idempotency key on POSTs you mark idempotent (e.g. Stripe `Idempotency-Key`), so a retry can't double-charge/double-send.
4. **Inbound webhooks** reuse the inbox pattern: `?source=<provider>&key=…`; add a `<PROVIDER>_WEBHOOK_SOURCE` (`eventId`, `type`) + handlers in `getWebhookSources_`/`getInboxHandlers_` with `typeof` guards. Because `doPost` can't read the signature header, **re-fetch money/security events from the provider API** before acting (as `Razorpay.settlePayment_` does).
5. **Units & formats:** keep provider quirks in the adapter (Stripe/cents, Razorpay/paise, E.164 phone numbers via `normalizePhone_`) so callers pass plain values.
6. **Register, don't expose:** the adapter is called from routes/jobs; never add a new public top-level function. Big sends go through a paced job (`gas-automation-engine`).

Verify each provider's auth, idempotency header and webhook/signature scheme on its official docs; label anything you can't confirm as unverified.

## Third-party OAuth2
Use the open-source `apps-script-oauth2` library (github.com/googleworkspace/apps-script-oauth2): register the library's redirect URI (`https://script.google.com/macros/d/<SCRIPT_ID>/usercallback`, see its README) with the provider; tokens are stored in a properties store you choose (user properties for per-user tokens). Google APIs don't need it: use advanced services or `ScriptApp.getOAuthToken()` with the matching scope in `appsscript.json`.

## External frontends
Site → web app: POST `Content-Type: text/plain` JSON (no preflight), follow the redirect, key/token in the body (recipe 28 — community-verified pattern, test your deployment). For anything heavy, put a real backend in between.

## Checklist
- [ ] Secrets only in Script Properties; nothing in HTML or logs
- [ ] `muteHttpExceptions` + status checks (Http.gs does this)
- [ ] Idempotency on retries and webhook replays
- [ ] Webhook URL key set; provider points at the current `/exec`
- [ ] Quota-aware batching (`fetchAll`, jobs for big sends)
