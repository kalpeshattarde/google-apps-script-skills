# Skill & Recipe Guide — AKcelerateHQ Outreach OS

A practical reference mapping operational requirements in cold email and outreach automation to proven Google Apps Script recipes and architectural patterns.

---

## 1. Recipe Catalog for Outreach Systems

| Recipe ID | Problem to Solve | Primary Module | Key Function / Pattern |
|---|---|---|---|
| **REC-01** | Multi-Account Google Drive 404 Error | `Code.gs` | In-Sheet Modal Dialog (`showModalDialog`) & URL Pinning |
| **REC-02** | Maintaining In-Thread Email Continuity | `Mailer.gs` | RFC 2822 MIME Builder (`In-Reply-To`, `References`) |
| **REC-03** | Third-Party MX Delivery (Hostinger API) | `HostingerMail.gs` | REST API Dispatcher with Exponential Backoff |
| **REC-04** | Reply Intent Classification without False Positives | `ReplyScanner.gs` | `stripQuotedReply_()` & Intent Regex Classifier |
| **REC-05** | Local Time Zone Working-Hour Gating | `LeadUtils.gs` | `leadTimeZone_()` & `parseTimeOfDay()` |
| **REC-06** | Anti-AI High-Intent Copy Generation | `lib/copywriter.js` | AST Linting, Zero Em-Dashes, Workflow Pilot Offer |
| **REC-07** | Lean Google Sheet Column Access | `Config.gs` | Column Vector Accessor (`LeadTable_`) |
| **REC-08** | Morning Digest Sweep (optional schedule) | `CampaignEngine.gs` | 24-Hour Funnel Metric Aggregator & Email Digest |
| **REC-09** | Bring-Your-Own AI Model for Cold DMs | `AiWriter.gs` | Key in Script Properties, click-only calls, daily cap, lint + one retry |

---

## 2. Recipe Walkthroughs

### REC-01: Multi-Account In-Sheet Modal Pattern
- **Challenge:** Direct web app links fail with HTTP 404 when the user's active browser profile is not the script owner.
- **Recipe:**
  ```javascript
  function openDashboardInSheet() {
    var html = HtmlService.createHtmlOutputFromFile('WebApp')
      .setWidth(1180)
      .setHeight(760);
    SpreadsheetApp.getUi().showModalDialog(html, 'AKcelerateHQ Outreach OS');
  }
  ```
  *Why it works:* Executes completely inside the authenticated spreadsheet session, bypassing `/u/1/` container resolution entirely.

---

### REC-02: RFC 2822 MIME In-Reply-To Threading
- **Challenge:** GmailApp does not preserve threading for programmatic background sends.
- **Recipe:**
  ```javascript
  function sendThreadedEmail_(lead, subject, htmlBody, messageId, threadId) {
    var mime = [
      'To: ' + lead.sendTo,
      'Subject: ' + (subject.startsWith('Re:') ? subject : 'Re: ' + subject),
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      'In-Reply-To: <' + messageId + '>',
      'References: <' + messageId + '>',
      '',
      htmlBody
    ].join('\r\n');
    
    var raw = Utilities.base64EncodeWebSafe(mime);
    return Gmail.Users.Messages.send({ raw: raw, threadId: threadId }, 'me');
  }
  ```

---

### REC-04: Strip Quoted History Before Reply Scanning
- **Challenge:** Prospect writes "No thanks", but quoted history contains "open to an automation pilot", triggering a false positive.
- **Recipe:**
  ```javascript
  function stripQuotedReply_(body) {
    if (!body) return '';
    return body
      .split(/\r?\n/)
      .filter(function(line) {
        var trimmed = line.trim();
        return !trimmed.startsWith('>') &&
               !trimmed.match(/^On .* wrote:$/i) &&
               !trimmed.match(/^From: .*/i) &&
               !trimmed.match(/^-{2,}/);
      })
      .join('\n')
      .trim();
  }
  ```

---

### REC-07: Column Vector Accessor (`LeadTable_`)
- **Challenge:** Reading 6,000+ rows with `getDataRange().getValues()` transfers megabytes of memory on every dashboard action, exhausting execution memory.
- **Recipe:**
  `LeadTable_` reads only the necessary column slices (e.g. `Email Status`, `Last Contact Date`, `Send To Email`), executes filtering in memory, and batch writes updates back to the sheet.
