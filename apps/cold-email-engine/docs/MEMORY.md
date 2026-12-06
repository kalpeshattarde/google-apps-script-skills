# Architectural Memory & Engineering Lessons — AKcelerateHQ Outreach OS

> **Scope:** Durable facts, root cause analyses (RCAs), platform edge cases, and permanent architectural decisions discovered while building and scaling the AKcelerateHQ Outreach OS.

---

## 1. Multi-Account Google Browser Conflicts & The Drive 404 Error

### The Incident
When users with multiple Google accounts logged into the same browser session (e.g., personal `@gmail.com` as Account 0 and Workspace developer account as Account 1) clicked the Web App URL (`https://script.google.com/macros/s/<ID>/exec`), Google redirected to `/macros/u/1/s/<ID>/exec` and threw an immediate Google Drive 404 error:
> *"Google Drive: Sorry, unable to open the file at present. Please check the address and try again."*
The Apps Script backend `doGet(e)` was never reached.

### Root Cause Analysis (RCA)
Google Drive's internal container resolver verifies script container access against **Account 0 (the browser's default profile)** instead of Account 1. If the underlying Google Sheet or Script is restricted to the Workspace account, Account 0 is denied access, throwing a 404 before script invocation.

### Permanent Solution
1. **The In-Sheet Modal Pattern:** The primary interface is launched from the Google Sheet custom menu (**AKcelerateHQ Outreach $\to$ Open Dashboard**), rendering via `HtmlService.createHtmlOutput(...).setWidth(1180).setHeight(760)`. Running inside the authenticated Google Sheets session eliminates cross-profile redirects completely.
2. **Spreadsheet ID Pinning:** On `onOpen`, `Config.gs` calls `PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId())`. Background time-driven triggers always locate the correct spreadsheet without needing active session context.
3. **Explicit `?authuser=` Links:** The Web App dashboard link appends `?authuser=<OWNER_EMAIL>`, routing multi-account browsers directly to the owner profile.

---

## 2. In-Thread Email Continuity (RFC 2822 Headers)

### The Incident
Initial versions sent follow-up emails (Bump and Breakup) using standard `GmailApp.sendEmail()`. Prospects received Bumps as separate new emails, cluttering their inboxes and losing the context of Email 1.

### Root Cause Analysis (RCA)
`GmailApp.sendEmail()` does not set RFC 2822 headers (`In-Reply-To` and `References`) unless invoked on a `GmailThread` object, which is unreliable when sending programmatically from background triggers.

### Permanent Solution
`Mailer.gs` constructs raw RFC 2822 MIME messages sent through the Advanced Gmail Service (`Gmail.Users.Messages.send()`):
- `In-Reply-To: <original-message-id>`
- `References: <original-message-id>`
- `threadId`: Original thread identifier.
This guarantees that both Gmail and external mail clients (Outlook, Apple Mail) render the follow-ups inside the initial conversation thread.

---

## 3. Reply Scanner False Positives & Quoted Text Stripping

### The Incident
Prospects replying:
> "Not interested. Please remove us.  
> \> On Nov 1, Alex wrote: ...would you be open to an automation pilot?..."
were misclassified by the reply scanner as **INTERESTED** because the email contained the words "pilot" and "open to".

### Root Cause Analysis (RCA)
Email reply text includes the quoted historical thread below the prospect's actual reply. Simple regex searches over the entire message body match phrases from the original outbound email.

### Permanent Solution
`LeadUtils.gs` implements `stripQuotedReply_()` before classification:
- Drops lines starting with `>` (standard email quoting).
- Truncates content at delimiters such as `On ... wrote:`, `From: ...`, and `-----Original Message-----`.
- Passes only the raw unquoted response to the intent classification heuristics.

---

## 4. Google Apps Script 6-Minute Execution Limit Guard

### The Incident
Sending cold emails to large batches with rate-limiting pauses (3 seconds jitter per send) caused execution times to approach Apps Script's 6-minute (360-second) hard limit, terminating runs abruptly and leaving sheet states desynchronized.

### Permanent Solution
Every send loop (batches, follow-ups, the daily sweep, AI DM runs) works against a deadline of 4.5 minutes (`RUN_BUDGET_MS` in `Config.gs`):
- Before each lead, the loop checks `Date.now() > deadline`.
- If the budget is exhausted, it flushes spreadsheet changes, releases the script lock and reports *Stopped early*; clicking the button again continues where it stopped.

---

## 5. Hostinger Mail API Integration & Exponential Backoff

### The Lesson
Hostinger Mail API enforces rate limits on bursts of outbound messages. Rapid dispatches without jitter trigger HTTP 429 (Too Many Requests).

### Permanent Solution
`HostingerMail.gs`:
- Introduces randomized jitter (default 3 seconds $\pm 50\%$) between dispatches.
- Wraps API calls with retry logic and exponential backoff (`Utilities.sleep(1000 * Math.pow(2, attempt))`).
- Automatically polls the Sent folder to verify successful outbound delivery before updating lead status in the sheet.

---

## 6. Formula Injection Defense in Sheets

### The Incident
When importing scraped leads or company names from external directories, names starting with `=`, `+`, `-`, or `@` (e.g. `@Home Decor`, `=Tooling Systems`) were interpreted by Google Sheets as spreadsheet formulas, causing `#NAME?` errors or potential security risks.

### Permanent Solution
All user and company strings written to Google Sheets are sanitized with a leading single quote `'` if the first character matches `^[=+\-@]`.

---

## 7. Timers That Burn Quota: Auto-Send Removed (2026-11-05)

### The Incident
The self-test and the "Auto-send" switch both silently installed a 10-minute `autoSendTick` trigger. That is 144 executions a day, each opening the 6K-row sheet and (when live) scanning Gmail and the Hostinger API, whether or not anything needed sending. The operator never asked for a timer and was burning Apps Script runtime quota and API calls.

### Permanent Solution
- **No trigger is ever installed automatically.** Not by setup, the self-test, a dashboard switch or a setting. The 10-minute auto-send and its pacing code (`autoSendTick_`, `slotsLeftToday_`) were deleted.
- The only schedulable run is the once-a-day digest (`dailyAutomatedSweepAndNotify`), installed only from **⏰ Schedule Daily Digest** or the dashboard's Daily digest switch. It never calls the AI model.
- **Upgrade path:** `autoSendTick()` stays as a stub. When an old trigger fires, it deletes itself and sends nothing. `setupDatabase_()` (and so the self-test) also removes any leftover, and blanks the retired `AUTO_SEND_ENABLED` setting with a "No longer used" note.
- Tests assert `env.triggers` stays empty through setup, self-test, toggles and settings saves.

---

## 8. AI Cold DM Writer: Design Constraints

- **Provider-neutral, raw HTTP.** Apps Script has no AI SDKs, so `AiWriter.gs` calls the REST APIs with `UrlFetchApp` (scope `script.external_request` was already granted): Anthropic Messages (`anthropic-version: 2026-10-21`; `temperature`/`top_p`/`top_k` are rejected on that version, so they are never sent), OpenAI Chat Completions (`max_completion_tokens`), Gemini `generateContent`, and any OpenAI-compatible base URL (`max_tokens`).
- **Key safety.** The key is stored only in Script Properties (`AI_API_KEY`). `aiStatus_()` returns only its last 4 characters; error messages scrub it. Connecting verifies the key with the provider's model lookup (`GET …/models/{id}`), which costs no tokens.
- **Spend control.** Click-only (single lead, or bulk of max 25), `AI_DAILY_LIMIT` calls per day (default 50; 0 = off), and a bulk run stops at the first API error (bad key, unknown model, 402/429) instead of failing the same way 25 times.
- **Never pay twice.** Saved DMs are marked in `DM Written By`. Bulk runs skip marked leads; "Update Email Copy From Rebuilt Sheet" keeps them; a hand edit marks the DM too.
- **Copy rules still hold.** Model output is cleaned (wrapping quotes, code fences, dashes, stray sign-offs, formula prefixes) and linted (≤ 49 words with the signature, no em/en dash, never "free" except "feel free", banned AI phrases, no links/placeholders). One retry with the problems spelled out; a second failure saves nothing.
- **AI replies (v1.6.0).** The stored `Response Snippet` is only 220 characters, so `latestReplyText_()` fetches the full message: Gmail by message ID, the Hostinger inbox by UID, then a Gmail `from:<address>` search (replies to Hostinger mail arrive forwarded, outside the stored conversation), and only then the snippet. Drafts are saved, never sent automatically; sending goes through `sendBranchReply_(…, 'DRAFT')`.
- **Claude specifics.** Default model `claude-opus-5-5` with `output_config.effort: "low"` (a short DM needs little reasoning). Opus 5 / 5.5, Fable 5 and Sonnet 5.5 also get `fallbacks: "default"` with beta `server-side-fallback-2026-07-01`; Haiku 5.5 has no server-side fallback, so it is never sent there.

---

## 9. Deal Pipeline & Bounce Guard: Design Decisions (v1.6.0)

- **The scanner never changes a deal stage.** `CALL_BOOKED` / `PILOT` / `WON` / `LOST` are the operator's call. A new message (even a bounce or an unsubscribe) only updates Response Date, intent and snippet, so a booked or won client is never demoted to `REPLIED_GENERAL`.
- **"Needs your reply" for pipeline leads** compares dates instead of reusing `Branch Reply Sent`: a pipeline lead needs you when its latest reply is newer than `Stage Updated` and no reply has been sent since (`needsAction_()` in `Pipeline.gs`). Moving the stage counts as handling it.
- **Pipeline leads are contacted leads** (`WATCHED_STATUSES` ⊂ `CONTACTED_STATUSES`), so a WhatsApp-only lead moved to `CALL_BOOKED` is never sent a cold Email 1 and its address is never treated as new.
- **Bounce guard only fires on new bounces.** The 14-day rate doesn't drop when you lift a pause, so checking on every scan would re-pause immediately. It runs only when a scan found new bounces, needs 20+ sends in the window, and is skipped while already paused. Lifting or setting a pause by hand deletes `PAUSE_REASON`.

---

## 10. Address Check (DNS) and Booking Link: Design Decisions (v1.7.0)

- **Why DNS, not SMTP probing:** Apps Script can't open SMTP connections, and probing mailboxes gets sending IPs blocklisted. A DNS lookup through `https://dns.google/resolve` (JSON API, no key) is free, legal and catches the common case: domains that are gone or never received mail.
- **Verdict rules** (`mailDomainVerdict_()`): NXDOMAIN (`Status 3`) → dead. MX records → OK, unless the only MX is the null MX `0 .` (RFC 7505) → dead. No MX → ask for A: an A record means implicit MX (RFC 5321) → OK; none → dead. Any other status, HTTP error or exception → **no verdict**: the lead stays READY and unchecked. A temporary DNS failure must never cost a real lead.
- **Cost and speed:** free-mail domains skip the lookup; one lookup per distinct domain per click; the `Email Check` column is written once for the whole column (not per lead); only the few dead leads get a status write.
- **Operator override wins:** a lead reset to READY keeps its `Email Check` value, so the check never flips it back.
- **Booking link at send time** (`withBookingLink_()`), like the Email 1 opt-out line: the template stays untouched, so changing `BOOKING_LINK` updates every future reply, and the popup's "Reply: Want More" tab previews the sent version (`raw.more` is what's stored).

---

## 11. WhatsApp Tracking and the Never-Contact List: Design Decisions (v1.8.0)

- **The re-import hole.** `DO_NOT_CONTACT` is not a "contacted" status, so a lead marked Do Not Contact that came back as a new READY row (Lead Finder, a rebuilt sheet, a duplicate) could be cold-emailed again. The `Suppression` sheet closes it: it lives outside Master Leads and is checked by address before every Email 1, follow-up and import.
- **What gets added automatically:** the lead's address on Do Not Contact (single and bulk), unsubscribes (the lead's address and the sender's), and bounced addresses (not for pipeline leads). Domains are only added by you.
- **Domain match includes parents:** `isSuppressed_()` walks `mail.acme.com` → `acme.com`, never the bare TLD. The Lead Finder mirrors it (`inDomainList`).
- **Never blocks a reply to someone who answered:** branch and AI replies are deliberate clicks to people in a conversation; only automatic cadence sends and imports check the list. Adding an entry stops only READY / SENT_E1 / SENT_BUMP leads.
- **WhatsApp has no API here,** so "DM Sent" means "opened in WhatsApp from the dashboard". The click is logged alongside the normal link navigation (the link never waits for the server). One follow-up per lead keeps it from becoming spam.
