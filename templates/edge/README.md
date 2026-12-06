# Edge Webhook Proxy for Google Apps Script

A zero-dependency edge worker template (compatible with **Cloudflare Workers**, **Vercel Edge**, and **Fastly Compute**) that sits between third-party webhook providers (Stripe, Shopify, Slack, Twilio, GitHub, Razorpay) and your Google Apps Script Web App.

---

## Why this is needed

Google Apps Script's `doPost(e)` strips incoming custom HTTP headers:
- `Stripe-Signature`
- `X-Shopify-Hmac-Sha256`
- `X-Slack-Signature`
- `X-Hub-Signature-256`

Without an edge relay or an API re-verification step, Apps Script cannot cryptographically verify these signatures directly.

This proxy:
1. **Validates the HMAC signature** at the edge using Web Crypto API.
2. **Handles Slack's URL verification challenge** instantly (<10ms).
3. **Appends `&verified=true&relayKey=...`** to the target Google Apps Script URL.
4. **Responds in <50ms**, eliminating timeout retry loops from providers like Stripe and Shopify.

---

## Environment Variables

| Variable | Description |
|---|---|
| `GAS_WEBAPP_URL` | The `/exec` deployment URL of your Google Apps Script web app. |
| `RELAY_SECRET` | A shared secret key verified by your Apps Script `doPost`. |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` from Stripe Dashboard. |
| `SHOPIFY_WEBHOOK_SECRET` | Webhook secret from Shopify Admin. |
| `SLACK_WEBHOOK_SECRET` | Signing secret from Slack API app settings. |
| `GITHUB_WEBHOOK_SECRET` | Secret configured on GitHub repository webhook. |
| `RAZORPAY_WEBHOOK_SECRET`| Secret configured on Razorpay Dashboard. |

---

## Quick Deploy on Cloudflare Workers

1. Create a free Cloudflare Worker.
2. Paste the contents of `worker.js`.
3. Add the environment variables above in **Settings → Variables**.
4. Set your third-party webhook URL to `https://your-worker.workers.dev/?source=stripe`.

