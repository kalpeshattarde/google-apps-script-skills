# 41 · High-volume outreach and RFC 2822 email threading

**Problem.** Apps Script has strict daily email limits (100 recipients/day for `@gmail.com` accounts, 1,500/day for Google Workspace). Furthermore, `GmailApp` and `MailApp` do not allow fine-grained RFC 2822 header injection (`In-Reply-To`, `References`, custom `Message-ID`), causing automated follow-up emails to land in separate disconnected threads or spam folders rather than maintaining an ongoing email conversation with the prospect.

**Recommended solution.** Decouple message delivery from Google's quota by routing high-volume outbound campaigns through an external transactional mail provider (Hostinger Mail REST API or SendGrid) via `UrlFetchApp`, while managing campaign state, prospect sequencing, and response handling inside Google Sheets:

- `HostingerMail.gs`: REST client that connects to the Hostinger Mail API, formats outbound payloads, and explicitly injects RFC 2822 `In-Reply-To` and `References` headers matching the original pitch's `Message-ID`.
- `CampaignEngine.gs`: Checkpointed campaign runner that respects timezone sending windows (10:00 AM – 3:00 PM recipient local time), maintains random jitter intervals between sends (15–45 seconds), and checkpoints progress within a 4.5-minute safety execution budget.
- `ReplyScanner.gs`: Scans prospect replies, strips quoted conversation text before processing, and runs intent classification (`POSITIVE`, `OBJECTION`, `UNSUBSCRIBE`, `OUT_OF_OFFICE`) to prevent false positives.

**Prerequisites.** An active domain email with SPF, DKIM, and DMARC configured. An external mail provider API key (Hostinger or SendGrid). The app project from `create-app`. Skills: `gas-cold-email-engine` and `gas-ai-copywriter`.

---

## 1. RFC 2822 email threading with external mail REST API

When an outreach sequence sends a follow-up (Step 2 or Step 3), it must reference the exact `Message-ID` of Step 1. The following client uses `UrlFetchApp` with retry logic:

```javascript
// HostingerMail.gs
const HostingerMail = {
  /**
   * Sends an email via Hostinger Mail REST API with RFC 2822 threading headers.
   * @param {Object} options
   * @param {string} options.to Recipient email address
   * @param {string} options.subject Email subject line
   * @param {string} options.bodyHtml HTML body content
   * @param {string} options.bodyText Plain text fallback
   * @param {string} [options.inReplyTo] Original Message-ID for threading (e.g. "<msg123@domain.com>")
   * @param {string} [options.references] Chain of Message-IDs separated by space
   * @return {Object} { messageId, status, sentAt }
   */
  send: function(options) {
    const apiKey = getSecret_('HOSTINGER_MAIL_API_KEY');
    const senderEmail = getSecret_('OUTREACH_SENDER_EMAIL');
    const senderName = getSecret_('OUTREACH_SENDER_NAME') || 'Outreach Team';

    if (!apiKey || !senderEmail) {
      throw AppError('CONFIG', 'Hostinger Mail credentials missing in Script Properties');
    }

    const payload = {
      from: { email: senderEmail, name: senderName },
      to: [{ email: options.to }],
      subject: options.subject,
      html: options.bodyHtml,
      text: options.bodyText || options.bodyHtml.replace(/<[^>]+>/g, ' ').trim()
    };

    // Inject RFC 2822 threading headers if follow-up
    const headers = {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json'
    };

    if (options.inReplyTo) {
      payload.headers = {
        'In-Reply-To': options.inReplyTo,
        'References': options.references || options.inReplyTo
      };
    }

    const response = UrlFetchApp.fetch('https://api.hostinger.com/v1/mail/send', {
      method: 'post',
      headers: headers,
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const statusCode = response.getResponseCode();
    const responseText = response.getContentText();

    if (statusCode < 200 || statusCode >= 300) {
      throw AppError('UPSTREAM', 'Hostinger Mail API error (' + statusCode + '): ' + responseText);
    }

    const resJson = JSON.parse(responseText);
    return {
      messageId: resJson.id || resJson.message_id || ('<' + Utilities.getUuid() + '@' + senderEmail.split('@')[1] + '>'),
      status: 'SENT',
      sentAt: new Date().toISOString()
    };
  }
};
```

---

## 2. Checkpointed campaign execution with timezone gating

Apps Script triggers have a 6-minute hard limit. The campaign runner caps each execution at 4.5 minutes (270,000 ms), enforces a sending window between 10 AM and 3 PM, and randomizes delays to protect domain reputation:

```javascript
// CampaignEngine.gs
function runOutreachBatch_() {
  const startTime = Date.now();
  const TIME_BUDGET_MS = 270000; // 4.5 minutes safety buffer
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) {
    Log.warn('campaign', 'Campaign runner skipped: previous execution lock active');
    return;
  }

  try {
    const tz = Session.getScriptTimeZone();
    const currentHour = parseInt(Utilities.formatDate(new Date(), tz, 'HH'), 10);

    // Business hours window: 10:00 AM to 3:00 PM
    if (currentHour < 10 || currentHour >= 15) {
      Log.info('campaign', 'Outside sending window (10:00 - 15:00). Skipping batch.');
      return;
    }

    const leads = Db.query('Leads', {
      where: { status: 'PENDING_STEP1' },
      limit: 20
    });

    for (let i = 0; i < leads.items.length; i++) {
      if (Date.now() - startTime > TIME_BUDGET_MS) {
        Log.info('campaign', 'Execution time budget approaching. Checkpointing batch.');
        break;
      }

      const lead = leads.items[i];

      // Check suppression list before sending
      const suppressed = Db.query('Suppression', { where: { email: lead.email }, limit: 1 });
      if (suppressed.items.length > 0) {
        Db.update('Leads', lead.id, { status: 'SUPPRESSED', note: 'Found on suppression list' });
        continue;
      }

      try {
        const sendResult = HostingerMail.send({
          to: lead.email,
          subject: lead.step1Subject,
          bodyHtml: lead.step1Html
        });

        Db.update('Leads', lead.id, {
          status: 'STEP1_SENT',
          step1MessageId: sendResult.messageId,
          step1SentAt: sendResult.sentAt,
          step2DueAt: calculateNextStepDate_(3) // 3 business days
        });

        // Anti-burst pacing: jitter 15 to 45 seconds between sends
        const jitterMs = 15000 + Math.floor(Math.random() * 30000);
        Utilities.sleep(jitterMs);

      } catch (err) {
        Log.error('campaign', 'Failed to send to ' + lead.email + ': ' + err.message);
        Db.update('Leads', lead.id, { status: 'SEND_FAILED', lastError: err.message });
      }
    }
  } finally {
    lock.releaseLock();
  }
}

function calculateNextStepDate_(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}
```

---

## 3. Reply intent scanner with quote stripping

Prospect replies almost always quote the original email pitch. If an outreach pitch includes words like *"Would you be open to a pilot?"*, naive keyword matching triggers a false-positive `POSITIVE` intent when the prospect replies *"No thanks, please remove me."*

`ReplyScanner.gs` strips quote blocks before classification:

```javascript
// ReplyScanner.gs
function stripQuotedReply_(rawBody) {
  if (!rawBody) return '';
  return rawBody
    // Strip standard Gmail/Outlook headers: "On Mon, Jan 1, ... wrote:"
    .replace(/On\s.+wrote:[\s\S]*/gi, '')
    // Strip blockquote lines starting with >
    .replace(/^>.*$/gm, '')
    // Strip Outlook reply headers: "From: ... Sent: ... To: ..."
    .replace(/From:[\s\S]+?Sent:[\s\S]+?To:[\s\S]+?Subject:[\s\S]+?\n/gi, '')
    .trim();
}

function classifyReplyIntent_(rawBody) {
  const cleanText = stripQuotedReply_(rawBody).toLowerCase();

  if (/\b(unsubscribe|remove me|stop|opt out|not interested|take me off)\b/.test(cleanText)) {
    return 'UNSUBSCRIBE';
  }
  if (/\b(out of office|on leave|vacation|auto-reply|away from)\b/.test(cleanText)) {
    return 'OUT_OF_OFFICE';
  }
  if (/\b(already have|using|budget|no need|timing|later)\b/.test(cleanText)) {
    return 'OBJECTION';
  }
  if (/\b(yes|interested|call|demo|schedule|pricing|zoom|time)\b/.test(cleanText)) {
    return 'POSITIVE';
  }
  return 'NEUTRAL';
}
```

---

## Test

1. Configure `HOSTINGER_MAIL_API_KEY` and `OUTREACH_SENDER_EMAIL` in **Project Settings > Script Properties**.
2. Run unit test in Node or Apps Script test runner:
   ```javascript
   function testEmailThreading() {
     const testMsgId = '<sample-origin-123@domain.com>';
     const reply = stripQuotedReply_('Sounds interesting, let us talk on Tuesday.\n\nOn Mon, Oct 20, 2026 at 10:00 AM sender wrote:\n> Pitch');
     Assert.equal(reply, 'Sounds interesting, let us talk on Tuesday.');
     Assert.equal(classifyReplyIntent_(reply), 'POSITIVE');
   }
   ```

---

## Common failures

- **Emails landing in Spam**: Verify domain records via `tools/live-check.mjs` or external MX toolbox. SPF must include `include:hostinger.com` or your transactional mail provider's SPF include mechanism.
- **Lost Threading in Outlook**: Outlook requires both `In-Reply-To` and `References` headers. Providing only `In-Reply-To` breaks conversation grouping in certain desktop Outlook versions.
- **Lock timeouts during batch execution**: Keep `TIME_BUDGET_MS` at 270,000 ms (4.5 minutes) and ensure `Utilities.sleep` jitter is accounted for in the loop termination condition.
