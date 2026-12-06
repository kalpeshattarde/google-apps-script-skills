# 28 · External frontends calling Apps Script (CORS)

**Problem.** A website on GitHub Pages/Firebase/WordPress needs to submit or read data from Apps Script, and `fetch` fails with CORS errors; `mode: 'no-cors'` "works" but you can't read the response.

**Recommended solution.** Treat the web app as a small JSON API and send CORS **simple requests**: `POST` with `Content-Type: text/plain;charset=utf-8` (no custom headers), JSON in the body. No preflight is sent, the request reaches `doPost`, and the browser can read the JSON response after following the 302 redirect. Authenticate with a key or signed token **in the body**.

> Status: community-verified pattern, not described in the official docs (Apps Script has no `doOptions` to answer preflights). Test with your own deployment.

**Prerequisites.** Web app deployed with Access: Anyone (or Anyone with Google account), Execute as: Me.

## Server — add a source to `doPost` (or reuse AgentApi.gs)

```javascript
// Webhook.gs doPost already routes ?source=agent to handleAgentRequest_ (JSON-RPC with apiKey in the body).
// For a public site form, add a small route:
const SITE_WEBHOOK_SOURCE = { eventId: b => null, type: () => 'lead' };
const SITE_INBOX_HANDLERS = { 'site:lead': (p) => Db.create('Customers', { name: p.name, email: p.email, status: 'Lead' }) };
// register in getWebhookSources_/getInboxHandlers_ with typeof guards, and set WEBHOOK_KEY_SITE.
```
For immediate answers (not buffered), write a dedicated branch in `doPost` that validates and returns `jsonOutput_({ ok: true, … })`.

## Client (external page)

```javascript
async function callAppsScript(payload) {
  const res = await fetch('https://script.google.com/macros/s/AKfy…/exec?source=site&key=PUBLIC_FORM_KEY', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // simple request: no preflight
    body: JSON.stringify(payload),
    redirect: 'follow'
  });
  const data = await res.json();          // response body is JSON produced by ContentService
  if (!data.ok) throw new Error(data.error || 'Request failed');
  return data;
}
```
In `doPost`, read `JSON.parse(e.postData.contents)` — the content type does not matter to Apps Script.

## What does NOT work
- `Content-Type: application/json` or any custom header (e.g. `Authorization`) → browser sends an OPTIONS preflight → Apps Script can't answer → CORS failure.
- Cookies/sessions: none. Put a key or short-lived signed token in the body.
- `mode: 'no-cors'`: the request is sent but the response is opaque (unreadable).

## Keys on public pages
Anything in a public page is public. A "public key" only filters casual noise; protect the endpoint with validation, throttling (CacheService), honeypots and server-side rules. For real user auth, use Google identity (Apps Script UI) or an identity provider + backend.

## When to use a real backend instead
High traffic, custom status codes/headers, user sessions, file streaming, webhook signatures — put Cloud Run / Cloudflare Workers / Supabase Edge Functions in front and keep Apps Script for Google Workspace work.

## Example
`callAppsScript({ name: 'Asha', email: 'asha@example.com' })` → `{ ok: true }` and a NEW row in `_Inbox` processed into Customers.

## Test
Open the external page's DevTools → Network: one POST (no OPTIONS), a 302 to `script.googleusercontent.com`, then 200 JSON.

Docs: [Content Service](https://developers.google.com/apps-script/guides/content) · [Web apps](https://developers.google.com/apps-script/guides/web)
