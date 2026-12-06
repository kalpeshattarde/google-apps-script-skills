# Session Continuity & Active Roadmap — AKcelerateHQ Outreach OS

> **For all AI Agents:** Read this file at the start of every session to understand what has been completed, current active milestones, and next prioritized tasks.

---

## 0. Migration status (2026-11-06): read this first

This app lives in the unified repository at `apps/cold-email-engine/` (v1.9.0; provenance in [MIGRATION.md](MIGRATION.md)). Its migration status is in `docs/migration/migration-registry.json` at the repo root.

- **Status:** imported. 85/85 local tests pass. DEV and DEMO are not set up; TEMPLATE is blocked (S3 + no DEMO).
- **LIVE target:** until the migration is accepted, LIVE (`live@example.com`) runs from the operator's legacy deployment, and `npm run gas:release -- live` refuses. The deploy steps in section 3 below describe the standalone flow; in this repository a release names a target (`npm run gas:release -- <target>`).
- **Before any LIVE change:** record which version LIVE runs (Apps Script editor → Deploy → Manage deployments). These notes say v1.8.0 had not been deployed yet.
- **Next:** set up DEV and DEMO (synthetic leads), fix S3 in its own change, then the acceptance checklist in `docs/migration/MIGRATION_CHECKLIST.md`.
- Section 3 item 4 ("Lead data in git") applies to the legacy repository: that data was not migrated.

---

## 1. System Status & Current Baseline

- **Current Branch:** `main`
- **Version:** v1.9.0 (2026-11-05)
- **Automated Tests:** 76 passing (`npm test`); `npm run test:ui` passes with no console or page errors
- **Core Engine Status:** Apps Script V8 + Hostinger Mail API + Lead Finder + OpenRouter / Multi-Model AI Cold Email & DM writer
- **Automation:** none by default. No trigger is installed automatically; the only optional one is the once-a-day digest.
- **Database Status:** Schema in `docs/CONNECTED_SHEETS.md` (6,348 Master Leads)

---

## 2. Completed Milestones

### Milestone 1: Core Engine & Warm-Up Pacing (Complete)
- [x] Apps Script V8 engine built (`src/`)
- [x] RFC 2822 email threading via Gmail API (`In-Reply-To`, `References`, `threadId`)
- [x] Warm-up ramp: 100/day initial, +100/sending day up to 1,500/day
- [x] ~~Automated 10-minute send tick~~ (removed in Milestone 6: it burned quota 144 times a day)
- [x] Executive digest email (now on demand, or opt-in once a day)

### Milestone 2: Multi-Account 404 Prevention (Complete)
- [x] Custom Google Sheets menu `AKcelerateHQ Outreach`
- [x] In-sheet modal dialog running within authenticated Sheets session
- [x] `SPREADSHEET_ID` pinning on `onOpen` in `Script Properties`
- [x] Private keyed dashboard link (`?key=…`) that works in any browser profile

### Milestone 3: Hostinger Mail Delivery & Workflow Pilot Copy (Complete)
- [x] Hostinger Mail REST API integration (`HostingerMail.gs`) sending from a configured domain mailbox (`sender@example.com`)
- [x] Copywriter rewrite offering workflow evaluation pilot (never called free)
- [x] Dual-inbox reply scanner checking forwarded Gmail + Hostinger API

### Milestone 4: Timezone Routing, Settings & Lead Finder (Complete)
- [x] Local working-hours send window (10:00–15:00 in lead's local time zone)
- [x] Live Settings editor in the dashboard (`Controls.gs`)
- [x] IndiaMart Lead Finder web app (`lead-finder/`, port 3000)
- [x] Private link API endpoint for direct 1-click lead imports

### Milestone 5: Standard Documentation Suite (Complete)
- [x] Full markdown documentation set (now under `docs/`)

### Milestone 6: Restructure, No Timers, AI Cold DM Writer (Complete, 2026-11-05)
- [x] **Repository restructure:** `docs/` (all docs except README/AGENTS/GEMINI), `lib/copywriter.js`, `scripts/` (+ `scripts/legacy/`), `portal/` (`localindex.html` → `portal/index.html`), `data/`. All paths, npm scripts, tests and docs updated. History kept with `git mv`.
- [x] **Auto triggers removed:** 10-minute `autoSendTick` deleted (stub self-removes on old installs); setup, self-test, switches and settings never install triggers; daily digest is an opt-in dashboard switch / menu item; `AUTO_SEND_ENABLED` retired.
- [x] **AI Cold DM writer** (`AiWriter.gs`): Claude / OpenAI / Gemini / OpenAI-compatible; key in Script Properties (verified for free via model lookup); click-only (1 lead, or up to 25); `AI_DAILY_LIMIT` (default 50) and `AI_DM_INSTRUCTIONS` settings; output cleaned + linted with one retry; `DM Written By` column protects AI and hand-edited DMs from bulk runs and copy updates.
- [x] Tests: `tests/ai-writer.test.js` (8), rewritten trigger tests, `MockAi` in `tests/gas-mock.js`, UI check covers the AI panel and daily digest switch.

### Milestone 7: From Reply to Revenue (Complete, v1.6.0, 2026-11-05)
- [x] **AI reply drafting:** AI Reply tab; full reply text lookup (`latestReplyText_`); draft saved in `AI Reply Draft`; sent only via "Send this reply" (`DRAFT` branch).
- [x] **Deal pipeline** (`Pipeline.gs`): `CALL_BOOKED` / `PILOT` / `WON` / `LOST`, `Deal Value`, `Stage Updated`; KPI cards, filters, digest line; scanner never changes a stage; `needsAction_()` rule.
- [x] **Bounce guard:** `BOUNCE_PAUSE_PERCENT` (3%), 14-day window, 20-send minimum, alert email, `PAUSE_REASON` shown on the dashboard.
- [x] Tests: `tests/pipeline.test.js`, AI reply tests, UI check for reply → send → stage. 66 tests.

### Milestone 8: Cleaner Lists, Easier Booking (Complete, v1.7.0, 2026-11-05)
- [x] **Address check** (`Verify.gs`): "🔎 Check next 100 addresses" looks up READY leads' email domains on dns.google (MX, then A; null MX and NXDOMAIN = dead), sets dead ones to `INVALID_EMAIL`, records `Email Check`; failed lookups never mark a lead bad; free-mail skipped; one batched column write.
- [x] **Booking link:** `BOOKING_LINK` setting (https only), added above the signature of the "Want to know more" reply at send time (`withBookingLink_`), shown in the popup preview, offered by AI replies.
- [x] Tests: `tests/verify.test.js` (2), booking link test, UI check clicks the address check. 69 tests.

### Milestone 9: Multi-Channel Hygiene (Complete, v1.8.0, 2026-11-05)
- [x] **WhatsApp DM tracking** (`DmTracking.gs`): WhatsApp links log `DM Sent` / `DM Count`; "DM follow-up due" after `DM_FOLLOWUP_DAYS` (3) with a ready follow-up text; "They replied on WhatsApp" (`DM Replied`); KPI card, filter, digest line.
- [x] **Never-contact list** (`Suppression.gs`): `Suppression` sheet of emails and domains (parent-domain match); checked before Email 1, follow-ups and Lead Finder import (and in the finder's search); adding stops matching READY / SENT_E1 / SENT_BUMP leads; unsubscribes, bounces and Do Not Contact added automatically.
- [x] Tests: `tests/suppression.test.js` (2), `tests/whatsapp.test.js` (1), a finder domain test; UI check logs a WhatsApp click and adds a domain. 73 tests.

### Milestone 10: Follow-up Control & OpenRouter Free AI Cold Email Engine (Complete, v1.9.0, 2026-11-05)
- [x] **Follow-up Allow/Disallow toggle:** `ALLOW_FOLLOWUPS` campaign setting, header switch in `WebApp.html`, menu toggle in Sheets, and enforcement in `sendDueFollowUps_` so operators can send only Email 1 or allow automated Bumps & Breakups.
- [x] **OpenRouter AI integration:** Added `openrouter` as a first-class AI provider in `AiWriter.gs` supporting free tier models (`xingchen-agi/xing4.0-29b-a4b:free`, `nvidia/nemotron-3.5-lightning:free`, `liquid/lfm-2.5-2.6b:free`) with fallback chain and proper authorization headers (`HTTP-Referer`, `X-Title`).
- [x] **Personalized Cold Email Generator:** Added `aiWriteEmailForLead_` and `aiWriteEmails_` generating Email 1 Subject, Email 1 Body, Bump, and Breakup with strict anti-AI quality enforcement (zero em dashes, under 110 words, evaluation pilot on real bottlenecks, builder-to-founder tone).
- [x] **Frontend UI & Bulk Actions:** Added "✨ Write sequence with AI" to the email preview tabs, "✨ AI Cold Emails" bulk action button in `WebApp.html`, and `Email Written By` column tracking in `Master Leads`.
- [x] **Tests & Verification:** 76 tests passing (`npm test`), `npm run test:ui` passes with no console or page errors.

---

## 3. Immediate Next Steps & Backlog

> **Feature ideas and their status:** [`ROADMAP.md`](ROADMAP.md) (top 3 done in v1.6.0; #4 and #8 in v1.7.0; #5 WhatsApp tracking and #6 never-contact list in v1.8.0; 3 left: #7, #9, #10).

1. **Deploy v1.8.0 to the live project (not done yet):**
   - On a new machine first: `git pull`, `npm ci`, `npx clasp login`.
   - `npm run gas:push`, then `npm run gas:release -- <target>`.
   - Open the Sheet → **✅ Setup & Self-Test**. It adds the new Master Leads columns (`Deal Value`, `Stage Updated`; `Email Check`, `AI Reply Draft` and `DM Written By` appear on first use), removes the old 10-minute `autoSendTick` trigger (or that trigger deletes itself the next time it fires) and marks `AUTO_SEND_ENABLED` as unused. Check the "Scheduled runs" line in the `SelfTest` sheet.
   - Decide whether you want the once-a-day digest; if so switch on **Daily digest** on the dashboard.
2. **After deploying, try the v1.7.0 tools:** set **Booking link for calls** in Settings, then click **🔎 Check next 100 addresses** before the next **Send Next Batch** (repeat per 100 leads; it is free). Add your current clients and partners to **🚫 Never contact** (🎯 Who gets emails panel), and send WhatsApp DMs from the dashboard buttons so they are tracked. Remaining roadmap items: #7 Gmail drafts for replies, #9 subject-line A/B test, #10 AI-written Email 1 opener.
3. **Connect an AI model:** dashboard → 🤖 AI Cold DM Writer. Default Claude model is `claude-opus-5-5`; `claude-haiku-5-5` is far cheaper for 40-word DMs. Try one lead first, then a bulk run.
4. **Lead data in git:** `data/Combined_All_Leads_Final.xlsx` (43 MB), `data/leads_emails_data.json` and `portal/leads_data.js` (17 MB each) are tracked and hold lead contact details. If the GitHub repo is public, consider untracking them (owner's decision).
5. **Hostinger Mail Live Production Verification:**
   - Add the production Hostinger API token via Sheet Menu → **Connect Hostinger Mailbox**.
   - Send a live test preview and verify inbound receipt in both Gmail and Hostinger.
6. **Lead Finder Catalog Enrichment:**
   - Expand the IndiaMart export coverage with additional manufacturing niches (CNC machining, electronics assembly, packaging).
7. **Automated WhatsApp Webhook Sync:**
   - Integrate an AutomateChats / OpenWA webhook listener to log WhatsApp incoming replies alongside email replies (must not add a polling timer; webhook only).
