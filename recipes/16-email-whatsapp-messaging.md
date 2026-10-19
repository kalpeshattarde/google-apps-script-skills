# 16 · Email and WhatsApp messaging (with quotas and failover)

**Problem.** Emails silently stop at the daily quota, WhatsApp templates are rejected for wrong phone formats or language codes, "delivered" is reported when the API merely accepted the request, and HTML emails render customer input unescaped.

**Recommended solution.** `templates/integrations/Messaging.gs` + `WhatsApp.gs`: MailApp with recipient-quota guard and escaped templates; WhatsApp Cloud API template sends with E.164 normalization, no 5xx retry (avoids double sends), statuses recorded from the webhook; `Messaging.notify` tries WhatsApp then email and reports which channel **accepted** the message.

**Prerequisites.**
- Script Properties: `WABA_TOKEN` (system-user token), `WABA_PHONE_ID`, optional `GRAPH_API_VERSION` (default `v25.0`), `WEBHOOK_VERIFY_TOKEN`, `WEBHOOK_KEY_WHATSAPP`.
- Approved WhatsApp templates (name + exact language code).
- Scopes: `script.send_mail`, `script.external_request`.

## Send

```javascript
// Email (MailApp: narrow scope; GmailApp would need https://mail.google.com/)
const html = Messaging.render('<p>Hi {{name}},</p><p>Your session is on {{when}}.</p>', { name: c.name, when: '18 Oct, 10:00' }); // values HTML-escaped
Messaging.sendEmail(c.email, 'Session reminder', html, { name: 'Kit Wellness', replyTo: 'hello@example.com' });

// WhatsApp template
const messageId = WhatsApp.sendTemplate(c.phone, 'session_reminder', 'en_US', [c.name.split(' ')[0], '18 Oct, 10:00'], { headerImageUrl: 'https://example.com/banner.png' });

// Either, with failover
const result = Messaging.notify({ phone: c.phone, email: c.email }, {
  template: 'session_reminder', lang: 'en_US', params: [c.name, '18 Oct, 10:00'],
  emailSubject: 'Session reminder', emailHtml: html
}); // → { channel: 'WHATSAPP'|'EMAIL', status: 'accepted', messageId?, failover? }
```

## Delivery statuses
Configure the Meta webhook to `…/exec?source=whatsapp&key=<WEBHOOK_KEY_WHATSAPP>` with your verify token. `WHATSAPP_INBOX_HANDLERS['whatsapp:status']` updates the `_WhatsApp` sheet (`messageId → status, statusAt, error`).

## Bulk sends
Never loop hundreds of sends in one request: use a job (recipe 10) with batches of 10–30 and a per-recipient marker.

## Example
`WhatsApp.sendTemplate('098765 43210', 'payment_reminder', 'en_US', ['Asha', 1499])` posts to `https://graph.facebook.com/v25.0/<PHONE_ID>/messages` with `to: '919876543210'` and returns `wamid.…`.

## Test
`tests/integrations.test.mjs` → request shape, no retry on 5xx, status webhook, escaping, quota guard, failover. Real test: send to your own number with an approved template.

## Common failures
| Error / symptom | Cause |
|---|---|
| `(#132001) Template name does not exist in the translation` | Wrong name or language code (`en` vs `en_US`) |
| `(#131030) Recipient phone number not in allowed list` | Test numbers only in development mode |
| Free-text rejected | Outside the 24-hour customer service window — use a template |
| `Service invoked too many times for one day: email` | MailApp recipient quota (100 consumer / 1,500 Workspace) |

## Quotas & versions (checked 2026-10-17)
MailApp: recipients/day 100 (consumer) / 1,500 (Workspace); 50 recipients/message; body 200 KB / 400 KB. Graph API: v25.0 available until 2028-07-29; v26.0 released 2026-07-29 — pin a version and review the changelog before it expires.

## Security & compliance
Only message contacts who opted in; honour STOP/opt-out replies (handle inbound messages); escape all template data; never log tokens (Log.gs redacts `token`/`authorization` keys).

Docs: [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) · [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api) · [Graph API versions](https://developers.facebook.com/docs/graph-api/changelog/versions)
