# Changelog & Version History — AKcelerateHQ Outreach OS

All notable changes to the **AKcelerateHQ Cold Email Engine & Outreach OS** are documented in this file.

---

## [v1.9.0] — 2026-11-06 — Imported into monorepo (no engine change)

The code is v1.9.0 from commit `310bfbb` of the standalone `akceleratehq-cold-email-engine` repository: Milestone 10 in [CONTINUATION.md](CONTINUATION.md), which this changelog had not recorded. It now lives at `apps/cold-email-engine/`. Details: [MIGRATION.md](MIGRATION.md).

- **Engine unchanged:** 17 of the 18 pushed Apps Script files are byte-identical. `src/LeadUtils.gs` differs only in one doc comment (two real lead phone numbers replaced with invented ones).
- **Layout:** `gas-cold-email-system/` → `src/`, `test/` → `tests/`, plus the standard `app.config.json` and `config/{defaults,dev,demo,live}.json`.
- **`gas:release`:** no longer contains the LIVE deployment ID. `npm run gas:release -- <target>` reads a git-ignored `deployments/<target>.json`. LIVE needs `main`, a clean checkout and `--confirm-live`, and is refused until the migration is accepted.
- **Privacy:** test fixtures held real lead values copied from the dataset; they are now invented, with the same shapes. The lead dataset, `portal/leads_data.js`, `.clasp.json`, the editor typings and `scripts/legacy/` stayed in the source repository.
- **Tests:** 85 pass (`npm test`): the 76 originals, 5 for the release guard and 4 that keep `config/` in step with `src/Config.gs`. `npm run test:ui` was not run (it needs a lead workbook).
- **Found, not fixed (separate change):** S3, the OpenRouter API key is also written into the Settings sheet (`AiCopywriter.saveApiKey`).

---

## [v1.8.0] — 2026-11-05

### Added
- **WhatsApp DM tracking** (`gas-cold-email-system/DmTracking.gs`): every WhatsApp link on the dashboard (lead table and popup) records the DM as it opens (`DM Sent`, `DM Count`, logged to CampaignSends). `DM_FOLLOWUP_DAYS` (default 3) later, leads that haven't replied by email, aren't stopped and weren't marked "✔ They replied on WhatsApp" (`DM Replied`) show as **DM follow-up due**: new KPI card, status filter, and a "💬 DM follow-up" link with a ready, rule-checked follow-up message. One follow-up per lead. WhatsApp buttons are hidden for Unsubscribed and Do Not Contact leads. The digest shows a WhatsApp line.
- **Never-contact list** (`gas-cold-email-system/Suppression.gs`): a `Suppression` sheet of email addresses and whole domains (a domain also covers its subdomains). Checked before every Email 1, every follow-up and every Lead Finder import; the Lead Finder's search hides those domains too. Add entries in **🎯 Who gets emails → 🚫 Never contact** (adding one stops matching leads that haven't replied yet). Unsubscribes, bounces and leads marked Do Not Contact (single or bulk) are added automatically, so a re-imported row is never emailed. Replies to people who answered are never blocked.
- Tests: `test/suppression.test.js` (2), `test/whatsapp.test.js` (1), a Lead Finder domain test; the UI check records a WhatsApp click and adds a never-contact entry. 73 tests in total.

### Fixed
- Before v1.8.0, a lead set to Do Not Contact that came back as a new READY row (re-import, Lead Finder, duplicate) could be emailed again. The never-contact list now catches it.
- Settings editor: follow-up settings are grouped together again.

---

## [v1.7.0] — 2026-11-05

### Added
- **Address check** (`gas-cold-email-system/Verify.gs`): "🔎 Check next 100 addresses" in Manual Operations. For the next READY leads (send order, switched-off countries/niches skipped) it looks up each email domain on Google's free DNS-over-HTTPS API: no MX and no A record, a null MX, or a non-existent domain means the domain can't receive mail, and those leads become `INVALID_EMAIL` (never emailed). Results go in a new `Email Check` column so nothing is checked twice. A failed lookup never marks a lead bad. Free-mail domains are skipped without a lookup. Up to 100 domains per click (200 max), 1-2 UrlFetch calls each, no AI. **Reset to READY** overrides a verdict.
- **Booking link**: `BOOKING_LINK` setting (Settings → Email, must start with https://). Added on its own line above the signature of the "Want to know more" reply when it is sent (never stored in the template, never added twice, never in the "said no" reply), shown in the lead popup preview, and offered by AI-drafted replies.
- `INVALID_EMAIL` status: badge, status filter, count in the dashboard's rate line.
- Tests: `test/verify.test.js` (2) with a `MockDns` in `test/gas-mock.js`, a booking-link test in `test/pipeline.test.js`; the UI check runs the address check on the real lead data. 69 tests in total.

---

## [v1.6.0] — 2026-11-05

### Added
- **AI reply drafting** (`AiWriter.gs` `aiDraftReply_`, `Mailer.gs` `latestReplyText_`): "✨ Draft reply with AI" in a new **AI Reply** tab for leads who answered. It reads their latest reply in full (Gmail message, Hostinger inbox, or a Gmail search by address for replies forwarded outside the thread; the 220-character snippet only as a last resort), strips quoted history, and drafts a 30–120 word answer into the new `AI Reply Draft` column. You edit it and click "📤 Send this reply" (`sendBranchReply_` with `DRAFT`), which sends it in their thread. Same rules and one retry as DMs; links allowed. New `AI_REPLY_INSTRUCTIONS` setting.
- **Deal pipeline** (`Pipeline.gs`): statuses `CALL_BOOKED` → `PILOT` → `WON` / `LOST`, `Deal Value` and `Stage Updated` columns, stage buttons and a value field in the lead popup, KPI cards (Calls Booked, Pilots with open value, Won with value), status filters, a "Deals" line in the digest. The reply scanner never changes a stage; a newer reply puts the lead back in Need Your Reply. Positive reply rate now counts pipeline leads.
- **Bounce guard**: when a scan finds new bounces and more than `BOUNCE_PAUSE_PERCENT` (default 3%) of the leads emailed in the last 14 days bounced (20+ sends), sending pauses itself, the reason shows on the dashboard and in the digest, and you get an email. Lifting the pause clears the note. Dashboard shows the 14-day bounce rate.
- Tests: `test/pipeline.test.js` (3) and 2 AI-reply tests in `test/ai-writer.test.js`; the UI check drafts, sends and stages a reply. 66 tests in total.

### Fixed
- The lead popup no longer reopens itself when you close it while it is still refreshing.

---

## [v1.5.0] — 2026-11-05

### Added
- **AI Cold DM Writer (`gas-cold-email-system/AiWriter.gs`), bring your own model:**
  - Connect Claude (Anthropic), OpenAI, Google Gemini or any OpenAI-compatible API (OpenRouter, Groq, DeepSeek…) from the new dashboard panel. The key is checked with the provider's model lookup (no tokens spent) and kept only in Script Properties.
  - "✨ Write with AI" in a lead's Cold DM tab, and "✨ AI Cold DMs" for up to 25 ticked leads. Click-only: no trigger ever calls it.
  - `AI_DAILY_LIMIT` (default 50 calls/day, 0 = off) and `AI_DM_INSTRUCTIONS` settings; today's calls and tokens shown on the dashboard.
  - Output cleaned and linted (under 50 words with signature, no em dashes, never "free", no AI clichés), one retry, nothing saved if it still fails.
  - New `DM Written By` column: bulk runs skip AI-written and hand-edited DMs, and "Update Email Copy" no longer overwrites them.
- **Opt-in daily digest switch** on the dashboard (1 run/day), replacing the auto-send switch.
- `test/ai-writer.test.js` (8 tests) and a `MockAi` provider mock; the UI check now drives the AI panel and the daily digest switch. 61 tests in total.

### Removed
- **10-minute auto-send** (`autoSendTick`, 144 runs/day) and its pacing code, plus the `AUTO_SEND_ENABLED` setting. Setup, the self-test and dashboard switches no longer install any trigger. An old `autoSendTick` trigger deletes itself the next time it fires, and setup removes it too.

### Changed
- **Repository restructure:** docs moved to `docs/`, `copywriter.js` to `lib/`, build/upload/seed scripts to `scripts/` (one-off legacy scripts to `scripts/legacy/`), local HTML pages to `portal/` (`localindex.html` is now `portal/index.html`), lead data to `data/`. All `npm run` commands are unchanged; `npm run make:seed` was added.
- The daily sweep always sends due follow-ups (there is no auto-send to defer to).
- Docs corrected: the run budget is `RUN_BUDGET_MS` (4.5 min), not `RUN_TIME_BUDGET_MS` (4 min).

---

## [v1.4.0] — 2026-11-03

### Added
- **IndiaMart Lead Finder Application (`lead-finder/`):**
  - Standalone Node.js Express server running on port 3000 with interactive web UI (`public/index.html`).
  - Search and filter 2,492+ IndiaMart verified manufacturers by industry, keyword, Indian state, paid tier (TrustSEAL, Star Supplier), and lead scoring.
  - Direct 1-click import into Google Sheets via private Web App API endpoint (`lead_finder_import`).
  - Automated lead deduplication by company domain and contact email.
- **Local Time Zone Send Window Engine:**
  - Dynamic city and country timezone resolution (`leadTimeZone_`) routing leads according to their local working hours.
  - Shifted default send window from script-time 9:00–19:00 to 10:00–15:00 in each prospect's local time zone.
- **Interactive Settings & Campaign Controls (`Controls.gs`):**
  - Live configuration modal in the web dashboard allowing operators to modify sending windows, daily limits, and pause targeting by country or niche.
  - Bulk actions on selected leads: "Do Not Contact", "Reset to READY", and "Send Email 1 to Selected".
  - In-place lead email editor: modify prospect email directly in dashboard and write back to Google Sheet.
- **Test Suite Expansion:**
  - Added `test/lead-finder.test.js`, bringing the automated test suite to 53 passing tests (at the time) covering engine lifecycle, copy linting, timezone arithmetic, and reply classification.

---

## [v1.3.0] — 2026-11-03

### Added
- **Hostinger Mail API Integration (`HostingerMail.gs`):**
  - Outbound cold email delivery directly from your configured mailbox (`sender@example.com`) using Hostinger Mail REST API.
  - Secure token storage in Apps Script `Script Properties`.
  - In-reply-to threading headers preserved via Hostinger API parameters.
  - Automatic fallback to Google Workspace / Gmail API when Hostinger mailbox is disconnected.
- **Dual-Inbox Reply Architecture:**
  - Hostinger mailbox sends cold outreach; Google Workspace mailbox receives forwarded replies.
  - Reply scanner audits both Gmail API and Hostinger inboxes to ensure zero bumped leads after responses.
- **Workflow Pilot Offer in Cold Copy:**
  - Email 1 copy explicitly clarifies it is not another generic chatbot pitch; offers a focused automation pilot on the prospect's real business workflow.
  - The pilot is never described as "free" (avoiding low-intent tire-kickers).

---

## [v1.2.0] — 2026-11-02

### Added
- **True RFC 2822 Email Threading:**
  - Migrated from generic `GmailApp.sendEmail` to raw MIME message construction via `Gmail.Users.Messages.send()`.
  - Automatically injects `In-Reply-To`, `References`, and `threadId` headers so Bumps and Breakups stay in the prospect's initial conversation thread.
- **Automated Warm-Up Engine:**
  - Day 1 begins at 100 emails/day; increases by 100 emails each active sending day up to Workspace cap (1,500/day).
  - Pacing interval of 10 minutes spreads delivery evenly across operating hours.
- **Anti-AI Copywriter Module (`copywriter.js`):**
  - Specialized copy generation across 12 business niches (IndiaMart manufacturers, D2C brands, Real Estate, Agencies, SaaS, B2B services).
  - Built-in linting engine rejecting em dashes, cliché AI jargon, and excessive word counts.

---

## [v1.1.0] — 2026-11-02

### Fixed
- **Multi-Account Google 404 Browser Defeat:**
  - Implemented the in-sheet modal dialog (`AKcelerateHQ Outreach → Open Dashboard`) running within the active Sheets session to eliminate `/macros/u/1/` Google Drive resolution errors.
  - Pinned `SPREADSHEET_ID` in `Script Properties` on `onOpen` so background triggers never fail when disconnected from active spreadsheets.
  - Appended explicit `?authuser=<OWNER_EMAIL>` query parameter to dashboard share links.

---

## [v1.0.0] — 2026-11-01

### Added
- **Core Outreach Architecture:**
  - Single master Google Sheet database schema supporting 6,348+ leads.
  - 2-way Gmail reply reader categorizing replies into Interested, Said No, Unsubscribe, and Bounces.
  - Daily 9:00 AM executive email digest sent to campaign owner.
  - Initial single-page web app dashboard with dark/light mode toggle and KPI counters.
