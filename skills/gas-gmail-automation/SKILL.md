---
name: gas-gmail-automation
description: Automate Gmail from Apps Script - send and reply with MailApp/GmailApp, search and process threads, apply labels, build drafts, read attachments, and use the advanced Gmail service for Gmail-API features - with the daily recipient quota and formula/HTML-escaping rules the kit enforces. Use for mailbox processing, auto-replies, label workflows and templated sending.
---

# Gmail automation

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/integrations/Messaging.gs` (`sendEmail` with a recipient-quota guard, `render` with escaped `{{x}}`, `notify` WhatsApp→email fallback). Recipe 16 (email/WhatsApp). Docs: `mailApp`, `gmailApp`, `gmailAdvanced`, `quotas`, `scopes`. Inbound email (Gmail add-on panel) → `gas-workspace-addons`.

## 1. Which API
| Need | Use |
|---|---|
| Send a one-off / notification email | `MailApp.sendEmail` — simplest; **use the kit's `Messaging.sendEmail`** (quota guard + escaping) |
| Read/search threads, labels, drafts, replies, attachments | `GmailApp` (`search`, `getMessagesForThreads`, `createLabel`, `createDraft`) |
| Gmail-API-only features (history, batch, raw message detail) | Advanced **Gmail** service (`Gmail.Users.*`) — enable first (`gmailAdvanced`) |

`MailApp` only sends. `GmailApp` reads and manages the mailbox and needs a broader scope. Pick the narrowest that works (`scopes`).

## 2. Send (through the kit)
`Messaging.sendEmail({ to, subject, body, htmlBody?, name?, replyTo? })`:
- Checks `MailApp.getRemainingDailyQuota()` before sending and refuses past the limit (so a batch stops cleanly instead of throwing mid-run).
- Templating: `Messaging.render(template, data)` escapes `{{values}}` — **never build HTML email by concatenating untrusted data**; escape it (`escapeHtml_`). A spoofed link or `<script>` in a name must not render.
- Sender name and reply-to default from the Settings screen (`gas-app-branding`).

## 3. Process a mailbox (search → act → label)
```js
function processInboxLabels_() {
  const threads = GmailApp.search('label:to-process newer_than:7d', 0, 50); // page; cap the batch
  const done = GmailApp.createLabel('processed');
  threads.forEach(t => {
    t.getMessages().forEach(m => handleMessage_(m.getPlainBody(), m.getFrom()));
    t.addLabel(done).removeLabel(GmailApp.getUserLabelByName('to-process'));
  });
}
```
- Drive the whole thing from an **installable time trigger** (`gas-automation-engine`), bounded to a batch size so one run stays under 6 minutes; resume next run.
- **Idempotency:** label or mark threads as processed so a re-run never double-handles them (the kit's dedupe thinking, `gas-api-integrations` recipe 14).
- Treat message bodies and sender addresses as untrusted input; validate before writing to sheets (formula-injection guard for `= + - @`).

## 4. Attachments and drafts
- `message.getAttachments()` → `blob`; check size and type before saving (reuse `DriveFiles.gs` allowlist thinking). Store with `gas-docs-drive-automation`.
- `GmailApp.createDraft(to, subject, body, { htmlBody, attachments })` for review-before-send flows; the user or an approver sends it.

## 5. Quotas and identity (verify live — `gas-performance-quotas`)
- **Recipient quota (documented):** MailApp/GmailApp send to **100 recipients/day on consumer accounts, 1,500 on Google Workspace** (`quotas`). `getRemainingDailyQuota()` is the live number; the kit reads it. Big sends → pace with a job and fall back across channels (`Messaging.notify`).
- "From" is the executing account; you cannot send as an arbitrary address (aliases/send-as only if configured on the account). Simple triggers can't send as the user reliably — use installable triggers.
- **Unverified here (needs a real account):** exact quota reset timing, how `getRemainingDailyQuota` reports for Workspace vs consumer in practice, send-as alias behaviour. Confirm before a production send.

## 6. Checklist
- [ ] Sends go through `Messaging.sendEmail` (quota guard) — not raw `MailApp` in a loop.
- [ ] All data in HTML email is escaped; no untrusted HTML concatenation.
- [ ] Mailbox processing is batched under an installable trigger and idempotent (labels mark done).
- [ ] Attachments size/type-checked before storing.
- [ ] Narrowest Gmail scope chosen; quota behaviour confirmed live.
