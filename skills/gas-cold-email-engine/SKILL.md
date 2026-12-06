---
name: gas-cold-email-engine
description: High-volume cold email outreach and multi-channel drip sequences on Apps Script. RFC 2822 email threading (In-Reply-To/References), Hostinger REST API / SMTP gateway bypass for daily quotas, 2-way reply classification with quote stripping, timezone gating (10 AM-3 PM), warm-up schedule ramp, and lead ingestion. Use for cold outreach, multi-email drip campaigns, and deliverability optimization.
---

# High-Volume Cold Email Outreach Engine

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Operational architecture extracted from the production Outreach OS at `apps/cold-email-engine/`.

## 1. Platform Quotas vs. External Sending Gateways

| Channel | Daily Email Limit | Execution Cap | Threading Support | Best Use Case |
|---|---|---|---|---|
| **Consumer Gmail** (`@gmail.com`) | 100 / day | 6 min / run | Native (`GmailApp`) | Internal testing & personal drafts |
| **Google Workspace** (Business/Enterprise) | 1,500 / day | 6 min / run | Native (`GmailApp` / `Gmail.Users`) | Warm internal domain outreach |
| **External REST Gateway** (Hostinger Mail API / SendGrid / Mailgun) | Provider plan cap (5,000–50,000 / day) | 6 min / run | RFC 2822 MIME headers | High-volume cold outreach (bypasses Google quotas) |

### Execution Safety Guard (`RUN_BUDGET_MS`)
Google Apps Script kills any script running past 6 minutes without saving state. Outreach campaigns must enforce a strict execution deadline:
```javascript
const OUTREACH_CONFIG = {
  RUN_BUDGET_MS: 270000, // 4.5 minutes (leaves a 90-second safety margin)
  DAILY_SEND_LIMIT: 1500,
  BATCH_SIZE: 50
};

function processCampaignBatch(leads, startTime) {
  for (let i = 0; i < leads.length; i++) {
    if (Date.now() - startTime > OUTREACH_CONFIG.RUN_BUDGET_MS) {
      Log.warn('Outreach batch reached time budget; saving cursor for next trigger.');
      break;
    }
    sendOutreachEmail_(leads[i]);
  }
}
```

---

## 2. RFC 2822 Email Threading Architecture

Follow-up sequences (Email 1 $\to$ Follow-up Bump $\to$ Breakup) must appear in a single email thread in the recipient's inbox.

### Gmail API MIME Headers
When sending follow-ups through Gmail, construct raw RFC 2822 messages with explicit headers:
```javascript
function sendGmailFollowUp_(lead, htmlBody, isFollowUp) {
  const rawHeaders = [
    'To: ' + lead.email,
    'Subject: ' + (isFollowUp ? ('Re: ' + lead.subject) : lead.subject),
    'Content-Type: text/html; charset=UTF-8',
    'MIME-Version: 1.0',
    isFollowUp ? ('In-Reply-To: <' + lead.messageId + '>') : '',
    isFollowUp ? ('References: <' + lead.messageId + '>') : '',
    '',
    htmlBody
  ].filter(Boolean).join('\r\n');

  const encoded = Utilities.base64EncodeWebSafe(rawHeaders);
  const resource = { raw: encoded };
  if (isFollowUp && lead.threadId) {
    resource.threadId = lead.threadId;
  }
  return Gmail.Users.Messages.send(resource, 'me');
}
```

### External REST API Threading (Hostinger / Custom Gateway)
When routing through an external REST mail service (`UrlFetchApp.fetch`):
- Pass `inReplyTo: lead.messageId` in the JSON request payload.
- Ensure the original `Message-ID` of the initial pitch is stored in the lead row.

---

## 3. Two-Way Reply Classification & Quote Stripping

Recipients quote your original email when replying. A naive regex search across the entire body misclassifies `"Not interested"` as `"Interested"` because your pitch contained the word `"pilot"`.

### Quote Stripping Heuristic (`stripQuotedReply_`)
Always remove quoted conversation history before classifying prospect intent:
```javascript
function stripQuotedReply_(body) {
  if (!body) return '';
  return body
    .split(/\r?\n/)
    .filter(function(line) {
      const trimmed = line.trim();
      return !trimmed.startsWith('>') &&
             !trimmed.match(/^-{2,}/) &&
             !trimmed.match(/^On .* wrote:$/i) &&
             !trimmed.match(/^From: .*/i);
    })
    .join('\n')
    .trim();
}
```

### Intent Classification Taxonomy
| Category | Match Heuristics | System Action |
|---|---|---|
| `INTERESTED` | "send info", "share pricing", "book call", "open to", "calendar link" | Flip status to `Opportunity`, notify owner on WhatsApp/Slack |
| `SAID_NO` | "not interested", "no budget", "we already use", "wrong person" | Mark `Closed-Lost`, stop all scheduled follow-ups |
| `UNSUBSCRIBE` | "remove me", "unsubscribe", "stop emailing", "opt out" | Add to immutable `NeverContact` sheet; cancel sequence |
| `BOUNCE` | Mailer-Daemon, 550 User Unknown, 554 Delivery Failed | Mark email invalid; protect sender reputation |
| `AUTO_REPLY` | "out of office", "on leave", "automatic reply" | Pause sequence; reschedule next bump after return date |
| `NEEDS_REVIEW` | Ambiguous human text not matching automated patterns | Flag for manual human inbox review in dashboard |

---

## 4. Timezone Gating & Working Hours Window

Sending emails at 2:00 AM damages domain deliverability and open rates.

### Working Hours Gate (10:00 AM – 3:00 PM Local Time)
Evaluate the lead's local time zone prior to sending:
```javascript
function isLeadWithinSendWindow_(lead, startHour = 10, endHour = 15) {
  const tz = resolveLeadTimezone_(lead.city, lead.country);
  const now = new Date();
  const localHour = parseInt(Utilities.formatDate(now, tz, 'HH'), 10);
  const localDay = parseInt(Utilities.formatDate(now, tz, 'u'), 10); // 1 = Monday, 7 = Sunday

  // Restrict to Monday - Saturday, 10:00 AM to 3:00 PM local
  if (localDay === 7) return false;
  return localHour >= startHour && localHour < endHour;
}
```

### Timezone Resolution Priority
1. Direct city override (e.g. `Mumbai` / `Delhi` $\to$ `Asia/Kolkata`, `London` $\to$ `Europe/London`, `New York` $\to$ `America/New_York`).
2. Country capital timezone fallback.
3. Spreadsheet project timezone (`Session.getScriptTimeZone()`).

---

## 5. Linear Warm-Up Ramp Schedule

New sender domains must ramp up slowly to establish IP and domain reputation:
$$\text{Daily Send Allowance} = \min(100 + (\text{Sending Day} - 1) \times 100, \text{MAX\_DAILY\_LIMIT})$$

- **Day 1:** 100 emails/day
- **Day 2:** 200 emails/day
- **Day 5:** 500 emails/day
- **Day 15+:** 1,500 emails/day (Workspace ceiling)

---

## 6. Multi-Account Google Drive 404 Prevention

When users are logged into multiple Google accounts in one browser (`/u/0/`, `/u/1/`), web app links redirect to 404 errors.

### The 3-Layer Solution
1. **Modal In-Sheet Execution:** Serve the dashboard via `HtmlService.createHtmlOutputFromFile('Dashboard').setWidth(1180).setHeight(760)` from the spreadsheet menu `AKcelerateHQ Outreach` $\to$ `Open Dashboard`. Runs inside the active spreadsheet session with zero multi-account redirects.
2. **Spreadsheet ID Pinning:** Pin `SPREADSHEET_ID` in `PropertiesService.getScriptProperties()` on `onOpen`.
3. **Explicit Authuser Deep Links:** Append `?authuser=<OWNER_EMAIL>` to standalone web app links.

---

## 7. Verification Checklist

- [ ] Email threading validated: Follow-up headers contain `In-Reply-To` and `References`.
- [ ] Execution safety budget (`RUN_BUDGET_MS` = 270,000) checked in batch loops.
- [ ] Quoted text stripped with `stripQuotedReply_` prior to reply classification.
- [ ] Timezone gating restricts sends to 10:00 AM – 3:00 PM recipient local time.
- [ ] API keys and tokens (Hostinger, SendGrid) stored strictly in `Script Properties`.
- [ ] Unsubscribe requests instantly written to `NeverContact` suppression list.
