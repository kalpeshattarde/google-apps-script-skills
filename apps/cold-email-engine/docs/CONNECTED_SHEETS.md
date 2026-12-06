# Connected Google Sheet — Database Schema & Architecture

The **AKcelerateHQ Cold Email Engine & Outreach OS** uses a Google Spreadsheet as its operational database. All outreach state, email copy, follow-up cadence dates, and reply tracking are stored across three core tabs: **`Master Leads`**, **`Settings`**, and **`CampaignSends`**, with automated self-test output in **`SelfTest`**.

The canonical schema definitions and column lookups are defined in [`src/Config.gs`](../src/Config.gs).

---

## 1. Ground Rules for Manual Sheet Edits

1. **Keep Access Restricted:** Keep the spreadsheet permissions set to **Restricted** (Share $\to$ General access $\to$ Restricted). Only the Google Workspace / Gmail account running the engine should have editor access.
2. **Never Rename Logical Headers:** Apps Script resolves columns by header matching (`COLS` in `Config.gs`). Renaming headers without updating `Config.gs` breaks data access.
3. **Formula Injection Guard:** When entering data by hand or via script, cells starting with `=`, `+`, `-`, or `@` must be prefixed with a single apostrophe `'` to prevent Google Sheets formula execution.
4. **Lean Column Loading (`LeadTable_`):** The sheet contains over 6,000 leads and multiple large copy blocks. `CampaignEngine.gs` reads only required columns in memory rather than calling `getDataRange().getValues()` across all cells.

---

## 2. Table: `Master Leads` (Primary Lead Database)

The `Master Leads` sheet holds prospect records, personalized research hooks, pre-generated email sequences, and live delivery status.

| Column Name | Example / Format | Purpose & Description |
|---|---|---|
| `Lead ID` | `LID-1042` | Primary unique identifier for the lead. |
| `Clean Company Name` | `Apex Tooling Pvt Ltd` | Cleaned business name (stripped of legal prefixes/suffixes). |
| `First Name (Extracted)` | `Rajesh` | Extracted founder/contact first name (or fallback). |
| `Country (Standardized)` | `India`, `United States`, `United Kingdom` | Country name used for geographic targeting and timezone resolution. |
| `City (Standardized)` | `Ahmedabad`, `New York`, `London` | City name used for localized timezone working-hour checks. |
| `Lead Segment / Niche` | `IndiaMart Seller`, `D2C Brand`, `Agency` | Business segment identifying which copy framework is applied. |
| `Category` | `Industrial Machinery & Manufacturing` | Specific industry classification. |
| `Website (Standardized)` | `https://apextooling.in` | Verified business website or store URL. |
| `Email (Standardized)` | `info@apextooling.in, sales@...` | Raw multi-email string from directory or scraper. |
| `Send To Email` | `sales@apextooling.in` | **Single validated recipient address** chosen by `pickPrimaryEmail_()`. |
| `Phone (Standardized)` | `+91 98250 12345` | Raw phone number. |
| `WhatsApp Number` | `919825012345` | E.164 formatted number ready for `https://wa.me/` direct links. |
| `Email Status` | `READY`, `SENT_E1`, `SENT_BUMP`, `REPLIED_MORE` | Current lifecycle state (see State Reference below). |
| `Last Contact Date` | `2026-11-03T09:30:00Z` | Timestamp of the most recent outbound communication. |
| `Gmail Thread ID` | `18b958c8e14fa291` | Gmail conversation thread ID used to maintain RFC 2822 threading. |
| `Response Date` | `2026-11-03T14:15:22Z` | Timestamp when inbound reply was detected. |
| `Reply Intent` | `INTERESTED`, `SAID_NO`, `BOUNCE` | Classification assigned by `ReplyScanner.gs`. |
| `Response Snippet` | `Can you send a demo of the workflow?` | Stripped body of the inbound reply (quoted text removed). |
| `Branch Reply Sent` | `TRUE` / `FALSE` | Indicates whether a 1-click branch answer template was sent. |
| `Lead Research Dossier` | `4.8★ across 140 reviews on Google Maps...` | Multi-vector intelligence brief used for personalization. |
| `Research Anchor` | `Heavy precision tooling inquiry backlog` | Core operational bottleneck referenced in copy. |
| `Email 1 Subject` | `Quick question on Apex Tooling's workflow` | Researched subject line. |
| `Email 1 Body` | `Hi Rajesh, noticed your catalog...` | Initial outreach copy offering a real workflow pilot. |
| `Follow-up: Ignored (Bump)`| `Rajesh, following up on the tooling workflow...` | Threaded follow-up sent after 3 days. |
| `Email 4 Body (Breakup)` | `Rajesh, assuming timing is off right now...` | Final breakup email sent after 8 additional days. |
| `Follow-up: Want to know more` | `Glad you're open to this. The pilot steps...` | Pre-staged response for interested prospects. |
| `Follow-up: Said No / Not now` | `Understood completely, Rajesh. If your team...` | Pre-staged graceful closure template. |
| `Personalized Cold DM (LinkedIn/IG/WhatsApp)` | `hey Rajesh, saw your IndiaMart catalog...` | Under 50-word direct message for WhatsApp/LinkedIn/IG. Template from `lib/copywriter.js`, or written by the AI DM writer. |
| `DM Written By` | `AI: claude-opus-5-5, 2026-11-05 14:03` / `Edited by hand, …` | Blank = copywriter template. Filled = AI-written or hand-edited; bulk AI runs and "Update Email Copy" leave that DM alone. Added on first use. |
| `AI Reply Draft` | `hi Ravi,\n\nthanks for getting back…` | Reply to a lead who answered, drafted by the AI (or written by hand) in the lead popup. Sent only with "📤 Send this reply". Added on first use. |
| `Deal Value` | `120000` | Optional deal size, set in the lead popup. Summed on the dashboard (open = Call booked + Pilot; won). |
| `Email Check` | `OK 2026-11-06` / `NO_MAIL_SERVER 2026-11-06` / `OK (free mail) …` | Result of "🔎 Check next 100 addresses" (DNS lookup of the email domain). Filled = not checked again. Added on first use. |
| `DM Sent` / `DM Count` / `DM Replied` | `2026-11-05 15:10` / `1` / *(blank)* | WhatsApp DMs opened from the dashboard (`DM Sent` = last one), how many, and when you marked a WhatsApp reply. Drive the "DM follow-up due" list. Added on first use. |
| `Stage Updated` | `2026-11-05 14:57` | When the deal stage was last set. A reply newer than this puts a pipeline lead back in **Need Your Reply**. |

### Lead Lifecycle Status Reference (`STATUS`)
- `READY`: Validated and queued for Email 1.
- `NO_EMAIL`: Lacks a usable email address (queued for WhatsApp/DM only).
- `DUPLICATE`: Redundant domain or address detected; skipped.
- `SENT_E1`: Initial outreach email delivered.
- `SENT_BUMP`: Follow-up 1 delivered in the same thread.
- `SENT_BREAKUP`: Final follow-up delivered in the same thread.
- `REPLIED_MORE`: Prospect replied expressing interest or requesting info.
- `REPLIED_NO`: Prospect replied declining or requesting no contact.
- `REPLIED_GENERAL`: Neutral or uncategorized human reply.
- `UNSUBSCRIBED`: Opt-out requested; blacklisted from future outreach.
- `BOUNCED`: 550/554 delivery failure detected by scanner.
- `DO_NOT_CONTACT`: Manually flagged by operator to stop all communication.
- `INVALID_EMAIL`: the address's domain can't receive email (found by the address check). Never emailed; **Reset to READY** overrides it.
- `CALL_BOOKED` → `PILOT` → `WON` / `LOST`: deal pipeline, set by hand in the lead popup. The reply scanner never changes these; a new reply only flags the lead for your answer. A pipeline lead is never sent a cold Email 1.

---

## 3. Table: `Settings` (Operational Configuration)

Key-value parameters loaded dynamically by `Config.gs`:

| Setting Key | Default Value | Description |
|---|---|---|
| `TEST_MODE` | `TRUE` | When `TRUE`, all emails redirect to `DIGEST_NOTIFY_EMAIL` as previews. |
| `DAILY_SEND_LIMIT` | `1500` | Maximum emails per day (Google Workspace cap). |
| `WARMUP_START_PER_DAY`| `100` | Allowance on first sending day. |
| `WARMUP_INCREASE_PER_DAY` | `100` | Daily allowance increment for each active sending day. |
| `SEND_WINDOW_START` | `10:00 AM` | Earliest time emails are sent in the **lead's local time zone**. |
| `SEND_WINDOW_END` | `3:00 PM` | Latest time emails are sent in the **lead's local time zone**. |
| `SEND_DAYS` | `Mon,Tue,Wed,Thu,Fri,Sat` | Active sending days by prospect local calendar. |
| `SENDER_NAME` | `Alex Morgan \| Example Studio` | Outbound sender name displayed in email clients. |
| `BUMP_DELAY_DAYS` | `3` | Days to wait after Email 1 before sending Bump. |
| `BREAKUP_DELAY_DAYS` | `8` | Days to wait after Bump before sending Breakup. |
| `SEND_DELAY_SECONDS` | `3` | Average jitter pause between sends ($\pm 50\%$). |
| `BOUNCE_PAUSE_PERCENT` | `3` | Pause all sending automatically when more than this % of the leads emailed in the last 14 days bounced (checked when a scan finds new bounces, once 20+ were emailed). `0` = off. The reason is kept in Script Property `PAUSE_REASON`. |
| `DM_FOLLOWUP_DAYS` | `3` | Days after a WhatsApp DM before the lead shows as "DM follow-up due" (one follow-up per lead). |
| `BOOKING_LINK` | *(blank)* | Optional https link where leads book a call. Added above the signature of the "Want to know more" reply when it is sent, and offered by AI replies. |
| `AI_DAILY_LIMIT` | `50` | Most AI model calls per day for Cold DMs (0 = AI writing off). |
| `AI_DM_INSTRUCTIONS` | *(blank)* | Optional extra one-line instructions for the AI DM writer. |
| `AI_REPLY_INSTRUCTIONS` | *(blank)* | Optional extra one-line instructions for AI-drafted replies (e.g. your booking link). |
| `AUTO_SEND_ENABLED` | *(retired)* | Removed with the 10-minute auto-send. Setup blanks it and marks it "No longer used". |

**Script Properties (secrets and state, never in the sheet):** `HOSTINGER_TOKEN` + mailbox IDs (Hostinger Mail API), `AI_PROVIDER` / `AI_MODEL` / `AI_API_KEY` / `AI_BASE_URL` (AI DM writer), `DASHBOARD_KEY`, `SPREADSHEET_ID`, `WEB_APP_URL`, daily counters `SENT_COUNT_yyyymmdd`, `AI_CALLS_yyyymmdd`, `AI_TOKENS_yyyymmdd` (pruned after 7 days).

---

## 4. Table: `CampaignSends` (Audit & Send Log)

Append-only event log recording every outbound dispatch:
- `Log ID`: Deterministic UUID (`LOG-xxxx`).
- `Lead ID`: Foreign key to `Master Leads`.
- `Company`: Recipient company name.
- `Recipient Email`: Delivery address.
- `Campaign Step`: `EMAIL_1`, `BUMP`, `BREAKUP`, `BRANCH_REPLY`.
- `Status`: `SUCCESS` or `ERROR`.
- `Timestamp`: ISO 8601 execution time.
- `Gmail Thread ID`: Tracking thread ID.

---

## 5. Table: `Suppression` (Never-Contact List)

Created the first time something is added. One entry per row:
- `Email or Domain`: a full address (`ann@client.com`) or a whole domain (`competitor.com`, which also covers `mail.competitor.com`).
- `Reason`: `Added on the dashboard`, `Asked to unsubscribe`, `Bounced`, `Marked Do Not Contact (…)`, or anything you type.
- `Added`: date.

Checked before every Email 1, follow-up and Lead Finder import. Delete a row to remove an entry.

---

## 6. Table: `SelfTest` (Health Audit)

Generated on-demand via **AKcelerateHQ Outreach $\to$ Setup & Self-Test**:
- Verifies Gmail API connectivity, Hostinger Mail status, spreadsheet schema, OAuth scopes, and mock email threading.
