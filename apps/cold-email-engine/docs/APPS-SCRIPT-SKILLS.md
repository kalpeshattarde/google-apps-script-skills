# Google Apps Script Outreach Developer Playbook — Apps Script Skills

A specialized developer playbook for high-volume cold outreach engines, email automation systems, and Google Sheets operational databases on Google Apps Script (V8 runtime).

---

## 1. Platform Rules & Limits for Outreach Systems

### 1.1 Quotas & Execution Constraints
| Resource | Consumer (@gmail.com) | Google Workspace | Hostinger Mail API | Notes |
|---|---|---|---|---|
| **Daily Email Limit** | 100 / day | 1,500 / day | Hostinger plan limit (e.g. 5,000/day) | Workspace quota resets at midnight Pacific Time. Hostinger bypasses Google sending quotas entirely. |
| **Execution Time** | 6 minutes / run | 6 minutes / run | 6 minutes / run | `Config.gs` sets `RUN_BUDGET_MS` = 270,000 (4.5 min), leaving a 1.5-minute safety buffer. |
| **Simultaneous Runs** | 30 / user | 30 / user | 30 / user | The script lock serialises dashboard actions so two sends never overlap. |
| **Triggers per Script** | 20 / user | 20 / user | 20 / user | The engine installs no triggers by itself. The only one it can have is the optional once-a-day `dailyAutomatedSweepAndNotify`, scheduled by the operator. The old 10-minute `autoSendTick` deletes itself if still installed. |
| **Script Properties** | 9 KB / value, 500 KB total | 9 KB / value, 500 KB total | N/A | Used for Hostinger token, pinned Spreadsheet ID, and state checkpoints. |

---

## 2. Multi-Account Google Browser Architecture

### The Multi-Login Drive 404 Problem
When users operate multiple Google profiles in a single Chrome instance, opening `/macros/s/<ID>/exec` causes Google to redirect to `/macros/u/1/s/<ID>/exec`. Google's document resolver checks access against **Account 0** instead of Account 1, resulting in an immediate HTTP 404 error before the script even executes.

### The Proven 3-Layer Fix
1. **Modal In-Sheet Execution:** Opening the dashboard from the spreadsheet menu (`AKcelerateHQ Outreach → Open Dashboard`) renders the web app inside an in-sheet modal dialog (`HtmlService.createHtmlOutput(...).setWidth(1180).setHeight(760)`). Because it runs within the active Sheets session, `/u/N/` redirects never occur.
2. **Spreadsheet ID Pinning:** On spreadsheet open (`onOpen`), `Config.gs` pins `SPREADSHEET_ID` into `PropertiesService.getScriptProperties()`. Triggers and background runs never fail with orphaned sheet errors.
3. **Explicit `?authuser=` Links:** The dashboard "Copy dashboard link" button appends `?authuser=<OWNER_EMAIL>`, directing Google's router to the owner's exact profile.

---

## 3. Email Threading Architecture (RFC 2822 Compliance)

Cold outreach sequences (Email 1 $\to$ Bump $\to$ Breakup) must appear in a single email thread in the recipient's inbox to preserve conversational context.

### Gmail API MIME Headers
`Mailer.gs` crafts raw RFC 2822 MIME messages sent through `Gmail.Users.Messages.send()`:
```javascript
var rawMessage = [
  'To: ' + lead.email,
  'Subject: ' + (isFollowUp ? ('Re: ' + lead.subject) : lead.subject),
  'Content-Type: text/html; charset=UTF-8',
  'MIME-Version: 1.0',
  isFollowUp ? ('In-Reply-To: <' + lead.messageId + '>') : '',
  isFollowUp ? ('References: <' + lead.messageId + '>') : '',
  '',
  lead.htmlBody
].filter(Boolean).join('\r\n');
```
- `In-Reply-To`: Must contain the message ID of Email 1 enclosed in angle brackets `<>`.
- `References`: References the original message ID chain.
- `threadId`: When calling `Gmail.Users.Messages.send()`, pass `{ raw: encodedMessage, threadId: lead.threadId }`.

### Hostinger Mail API Threading
`HostingerMail.gs` sends via `https://api.hostinger.com/v1/mail/messages`:
- Passes `inReplyTo: lead.messageId` in the JSON payload.
- Automatically maintains threading headers across external mail servers (Outlook, Apple Mail, Gmail).

---

## 4. Reply Classifier & Quote Stripping Engine

Traditional reply checkers fail because recipients include the original pitch when replying:
> "Not interested. Thank you.  
> \> On Nov 1, Alex wrote: ...are you open to an automation pilot?..."

If the scanner searches the whole email for "pilot" or "open to", it misclassifies "Not interested" as "Interested".

### Strip Quoted Text Routine (`stripQuotedReply_`)
`LeadUtils.gs` strips all quoted history before classification:
```javascript
function stripQuotedReply_(body) {
  if (!body) return '';
  return body
    .split(/\r?\n/)
    .filter(function(line) {
      var trimmed = line.trim();
      return !trimmed.startsWith('>') &&
             !trimmed.match(/^-{2,}/) &&
             !trimmed.match(/^On .* wrote:$/i) &&
             !trimmed.match(/^From: .*/i);
    })
    .join('\n')
    .trim();
}
```

### Classification Categories
1. `INTERESTED`: Prospect asks for details, calendar link, pricing, or agrees to a pilot.
2. `SAID_NO`: "Not interested", "No budget", "Remove me", "We already have this".
3. `UNSUBSCRIBE`: Requests removal or mentions compliance regulations.
4. `BOUNCE`: Mail delivery subsystem notifications (550, 554, user unknown).
5. `AUTO_REPLY`: Out-of-office autoreplies and support ticketing system autoresponders.
6. `NEEDS_REVIEW`: Human replies that do not cleanly match automated heuristics.

---

## 5. Send Window & Local Time Zone Routing

Sending cold emails at 3 AM in the lead's local time damages deliverability and response rates.

### Dynamic Timezone Resolver (`leadTimeZone_`)
The engine determines the lead's local time zone using city-level overrides, falling back to national capital time:
- India (`IndiaMart`, `Delhi`, `Mumbai`, `Bangalore`): `Asia/Kolkata` (UTC+5:30)
- USA (`New York`, `San Francisco`, `Chicago`, `Austin`): `America/New_York`, `America/Chicago`, `America/Los_Angeles`
- UK (`London`): `Europe/London`
- UAE (`Dubai`): `Asia/Dubai`
- Australia (`Sydney`, `Melbourne`): `Australia/Sydney`

### Local Working Hours Window
- Default Window: 10:00 to 15:00 local time (Monday through Saturday).
- Before sending to any lead, `CampaignEngine.gs` evaluates:
  ```javascript
  var tz = leadTimeZone_(lead.city, lead.country);
  var now = new Date();
  var localHour = parseInt(Utilities.formatDate(now, tz, 'HH'), 10);
  if (localHour < startHour || localHour >= endHour) {
    // Skip lead for now; will be picked up when their window opens
  }
  ```

---

## 6. Warm-Up Schedule Progression

To prevent domain blacklisting and spam filtering, the sending volume follows a linear warm-up ramp:

$$\text{Daily Allowance} = \min(100 + (\text{Sending Day} - 1) \times 100, \text{DAILY\_SEND\_LIMIT})$$

- **Day 1:** 100 emails/day
- **Day 2:** 200 emails/day
- **Day 5:** 500 emails/day
- **Day 15:** 1,500 emails/day (Workspace cap)
- If the campaign is paused for a weekend or holiday, the warm-up counter resumes from its established level without resetting.
