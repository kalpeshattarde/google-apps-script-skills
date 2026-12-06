# AKcelerateHQ — Google Apps Script Cold Email & Follow-Up OS

A Google Sheet + Apps Script system that sends your researched cold emails from your Hostinger mailbox or Google account (up to 1,500/day on Workspace). It warms up automatically, runs the follow-up cadence in the original thread, reads replies, writes personalised Cold DMs with your own AI model if you connect one, and emails you a digest.

**Nothing runs on a timer.** Every send, follow-up run, inbox scan and AI call happens when you click. The only optional schedule is a once-a-day digest that you switch on yourself.

---

## 1. What it does

| | |
|---|---|
| **Sends safely, when you say so** | "Send Next Batch" sends Email 1 to the next READY leads, each only inside its own local send window (default 10 AM–3 PM, Mon–Sat). "Send Due Follow-Ups" sends Bumps and Breakups. |
| **Automatic warm-up** | Day 1 allows 100 emails, and each sending day adds 100 until 1,500/day (day 15). A paused campaign resumes at the level it had reached. |
| **One clean address per lead** | Multi-address cells like `info@x.com;care@x.com` are resolved to the best single address. Duplicates are skipped. |
| **Threaded follow-ups** | Bump after 3 days, Breakup 8 days later. Both are sent *inside the original thread* (proper `In-Reply-To` headers), so the lead sees one conversation. |
| **Reads replies** | Every reply is classified as **Interested**, **Said No**, **Unsubscribe**, **Bounce**, **Auto-reply/ticket ack** or **Needs review**. Quoted history is stripped first, so "not interested" is never read as "interested". |
| **Stops on reply** | Any human reply, bounce or unsubscribe stops the cadence. Out-of-office and helpdesk auto-replies don't. |
| **1-click answers** | "Reply: More Info" / "Reply: Said No" send your branch templates into the lead's thread, to the person who actually replied. The likely answer is highlighted. |
| **AI Cold DMs (optional)** | Connect Claude, OpenAI, Gemini or any OpenAI-compatible API; write a personalised WhatsApp/LinkedIn/IG DM per lead, or for up to 25 ticked leads. Capped per day, checked against the copy rules. |
| **AI replies (optional)** | "✨ Draft reply with AI" reads what the lead actually wrote and drafts an answer in the lead popup. You edit it, then send it in their thread. Nothing is sent by the AI. |
| **Deal pipeline** | Call booked → Pilot → Won / Lost with a deal value, set in the lead popup. KPI cards show calls, pilots, open and won value; the digest shows them too. |
| **Address check** | "🔎 Check next 100 addresses" looks up each READY lead's email domain (free Google DNS) and sets aside domains that can't receive mail as `INVALID_EMAIL`, before they bounce. |
| **Booking link** | Set `BOOKING_LINK` and it's added to the "Want to know more" reply and offered by AI replies, so interested leads can book the call themselves. |
| **WhatsApp follow-ups** | Opening a WhatsApp DM from the dashboard is recorded; `DM_FOLLOWUP_DAYS` later (3) the lead shows as **DM follow-up due** with a ready follow-up message, unless you marked their WhatsApp reply. |
| **Never-contact list** | A `Suppression` sheet of emails and whole domains, checked before every Email 1, follow-up and Lead Finder import. Unsubscribes, bounces and Do Not Contact leads are added automatically. |
| **Bounce guard** | When a scan finds new bounces and more than 3% (`BOUNCE_PAUSE_PERCENT`) of the last 14 days' sends bounced, sending pauses itself and you get an email. |
| **Digest** | Leads waiting for your reply, replies in the last 24h, yesterday's volume, today's allowance and the country funnel. On demand ("Sweep + Digest"), or once a day if you schedule it. |
| **Dashboard** | Live/Test, Pause and Daily digest switches, today's progress bar, KPIs, country & niche funnels, a lead table that puts your work first, per-lead email/DM previews, WhatsApp links and the AI panel. It works on mobile too. |
| **Self-test** | One click checks setup, account type, quotas, the Gmail API, threading, reply scan, scheduled runs and the AI connection in the real Google environment. Results go to a `SelfTest` sheet. It never schedules anything. |
| **Test mode** | On by default. Every send goes to *you* as a preview, and no lead is touched until you switch on Live sending. |

---

## 2. Files

```
src/
├── appsscript.json     Manifest: scopes, Gmail API advanced service, web app
├── AiWriter.gs         AI Cold DM writer: provider connection, API calls, DM rules, daily cap
├── Code.gs             Sheet menu, doGet/doPost, api() router, autoSendTick() self-removing stub
├── CampaignEngine.gs   Batches, follow-ups, branch replies, send window, analytics, sweep + digest
├── Config.gs           Settings, status constants, column map (COLS), LeadTable_ sheet accessor
├── Controls.gs         Settings editor, lead copy editor, pause/targeting, bulk actions, Lead Finder import
├── CopyUpdate.gs       Refreshes copy from a rebuilt sheet (keeps AI-written / hand-edited DMs)
├── HostingerMail.gs    Hostinger Mail API sending and reply reading
├── LeadUtils.gs        Pure helpers: email picking, WhatsApp numbers, reply classifier, time zones
├── DmTracking.gs       WhatsApp DM tracking: DM Sent / Count / Replied, follow-up due rule and text
├── Mailer.gs           Gmail API sending with threading, TEST_MODE, warm-up allowance, full reply text lookup
├── Pipeline.gs         Deal stages (Call booked → Pilot → Won/Lost), "needs your reply" rule, bounce-rate auto-pause
├── ReplyScanner.gs     Inbox scan → reply / bounce / unsubscribe / auto-reply detection
├── Verify.gs           "Check next 100 addresses": DNS check that each READY lead's domain can receive email
├── Suppression.gs      Never-contact list (Suppression sheet): parse, check, add, auto-add
├── Setup.gs            Sheet initialisation, opt-in daily digest schedule, live Self-Test
└── WebApp.html         Dashboard UI (Day/Night mode, mobile cards)
```

Elsewhere in the repo:

| Path | Purpose |
|---|---|
| `lib/copywriter.js` | Writes every template message (Email 1, Bump, Breakup, both reply branches, Cold DM) per lead and segment. Its lint blocks em dashes, stock AI phrases and over-long emails. Edit copy here, then rebuild. |
| `scripts/build_sheet_import.js` | `npm run build:sheet`: builds `dist/AKcelerateHQ-Outreach-Sheet.xlsx` plus `portal/leads_data.js` and `data/leads_emails_data.json` from `data/Combined_All_Leads_Final.xlsx` |
| `scripts/upload_sheet.js` | `npm run upload:sheet`: uploads that workbook to your Drive as a native Google Sheet |
| `scripts/make_seed.js` | `npm run make:seed`: packs the workbook into `SeedData.gs` so a standalone project can create its own sheet |
| `tests/` | `npm test` runs the engine end-to-end on mocked Google services. `npm run test:ui` drives the dashboard and the local pages in headless Chrome |
| `portal/` | Local copy/DM portal, pricing page and the navigation hub (`portal/index.html`) |

---

## 3. Setup

A Google Workspace account sends up to 1,500 script emails a day; a free `@gmail.com` account only ~100. With a Hostinger mailbox connected, mail goes out through Hostinger instead.

```bash
npm install
npm run build:sheet                     # cleaned workbook + portal data
npx clasp -u workspace login            # sign in with your Workspace address
npm run upload:sheet                    # → prints SHEET_ID=…
npx clasp -u workspace create-script --parentId <SHEET_ID> --title "AKcelerateHQ Outreach OS" --rootDir src
npm run gas:push
```

Then, in the Google Sheet:

1. Reload. A **⚡ AKcelerateHQ Outreach** menu appears.
2. Click **✅ Setup & Self-Test (run this first)**. Google asks for permission once. Because this is your own script, click **Advanced → Go to AKcelerateHQ Outreach OS (unsafe) → Allow**. Then click the menu item again.
3. The self-test sends **you** one test email plus a threaded Bump. Every line in the `SelfTest` sheet should read PASS. It installs no timers.
4. Open **🚀 Open Dashboard**. Click **Send Next Batch** once: three previews tagged `[TEST → lead@company.com]` arrive in your inbox. Read them.
5. Flip **Live sending** on, then use **Send Next Batch** and **Send Due Follow-Ups** whenever you want to send. Optional: switch on **Daily digest** for a once-a-day reply scan, follow-ups and summary email.
6. Optional: connect an AI model in **🤖 AI Cold DM Writer** (provider, model ID, API key) to write Cold DMs.

Manual alternative to clasp: paste each file into **Extensions → Apps Script** and enable **Services → Gmail API**.

**Web app (phone access):** `appsscript.json` deploys the dashboard as a web app that runs as you. Release later changes with `npm run gas:release -- <target>`; it updates the same deployment, so the URL never changes.

**Opening the dashboard:**
1. **In the Sheet:** **⚡ AKcelerateHQ Outreach → 🚀 Open Dashboard**. It runs inside your Sheets session, so it always works, even with several Google accounts signed in.
2. **The private link:** **🔗 Dashboard Link (any browser)** in the menu, or **🔗 Copy private dashboard link** on the dashboard. The link carries a private key; without it the web app shows nothing and its API refuses every call. Anyone who has the link can use the dashboard, so keep it to yourself. **♻️ Reset Dashboard Link** makes a new one and kills the old.

Never share the Sheet "anyone with the link": it holds every lead's contact details.

---

## 4. Sending at 1,500/day

* **Allowance today** = `WARMUP_START_PER_DAY` + `WARMUP_INCREASE_PER_DAY` × (earlier days with sends), capped at `DAILY_SEND_LIMIT`. With the defaults that's 100, 200, 300 … 1,500 on day 15. Set `WARMUP_START_PER_DAY` to `0` to skip warm-up.
* **Batches.** "Send Next Batch" sends up to `DEFAULT_BATCH_SIZE` (max 100) Email 1s per click, only to leads inside their local send window; the rest wait for a later click. Each send waits `SEND_DELAY_SECONDS` (randomised ±50%).
* **Run limit.** Apps Script stops any single run at 6 minutes. Every run stops itself after 4.5 minutes and reports *Stopped early*. Click again to continue.
* **Quota.** Workspace Apps Script mail quota is 1,500/day. Gmail itself allows 2,000/day per Workspace user. The engine never exceeds the allowance above.

---

## 5. What runs when

```mermaid
flowchart TD
    B1["Send Next Batch (click)"] --> S1["Email 1 to READY leads inside their window"]
    B2["Send Due Follow-Ups (click)"] --> S2["Scan replies first (Hostinger), then Bumps / Breakups in-thread"]
    B3["Scan Inbox (click)"] --> S3["Replies, bounces, unsubscribes"]
    B4["Sweep + Digest (click)"] --> D1["Scan replies → due follow-ups → digest email"]
    OPT["Optional: Daily digest switch (1 run/day at DIGEST_HOUR)"] --> D1
    AI["Write with AI / AI Cold DMs (click)"] --> A1["AI model writes + saves Cold DMs (capped per day)"]
```

A script lock makes sure two runs never overlap. Upgrading from a version with auto-send: the old 10-minute trigger deletes itself the next time it fires, and the self-test removes it too.

---

## 6. Lead statuses (`Email Status` column)

| Status | Meaning | What happens next |
|---|---|---|
| `READY` | Valid send-to address, never contacted | Picked up by the next "Send Next Batch" |
| `SENT_E1` → `SENT_BUMP` → `SENT_BREAKUP` | Cadence in progress / finished | Bump after `BUMP_DELAY_DAYS`, Breakup after `BREAKUP_DELAY_DAYS` (on "Send Due Follow-Ups" or the sweep) |
| `REPLIED_MORE` | Interested / asked for info / proposed a time | Shows in **Need Your Reply** until you send a branch reply |
| `REPLIED_NO` | Not interested / not now | Send the graceful close |
| `REPLIED_GENERAL` | Human reply the classifier couldn't place | Read it, then reply from the dashboard |
| `UNSUBSCRIBED` / `BOUNCED` | Asked to stop / address doesn't exist | Never emailed again |
| `INVALID_EMAIL` | The address's domain can't receive email (address check) | Never emailed; **Reset to READY** to override |
| `NO_EMAIL` / `DUPLICATE` / `DO_NOT_CONTACT` | Skipped (WhatsApp may still work) | — |
| `ERROR` | Send failed (see `CampaignSends`) | **Reset to READY** to retry |
| `CALL_BOOKED` → `PILOT` → `WON` / `LOST` | Deal pipeline, set by you in the lead popup | Never changed by the scanner; a new reply puts the lead back in **Need Your Reply** |

---

## 7. Settings sheet

| Key | Default | |
|---|---|---|
| `TEST_MODE` | `TRUE` | Previews go to you; leads untouched. Toggle with **Live sending** in the dashboard. |
| `PAUSED` | `FALSE` | Stops every send to leads (replies to people who answered still work). |
| `DAILY_SEND_LIMIT` | `1500` | Account ceiling |
| `WARMUP_START_PER_DAY` / `WARMUP_INCREASE_PER_DAY` | `100` / `100` | Warm-up ramp (`0` start = no warm-up) |
| `SEND_WINDOW_START` / `SEND_WINDOW_END` | `10:00 AM` / `3:00 PM` | Send hours in each lead's local time |
| `SEND_DAYS` | `Mon,…,Sat` | Send days, by each lead's local day |
| `DEFAULT_BATCH_SIZE` | `50` | "Send Next Batch" size (max 100) |
| `BUMP_DELAY_DAYS` / `BREAKUP_DELAY_DAYS` | `3` / `8` | Follow-up cadence |
| `SEND_DELAY_SECONDS` | `3` | Average gap between sends (randomised ±50%) |
| `BOUNCE_PAUSE_PERCENT` | `3` | Auto-pause above this 14-day bounce rate (needs 20+ sends; `0` = off) |
| `DM_FOLLOWUP_DAYS` | `3` | Days after a WhatsApp DM before its follow-up is due |
| `BOOKING_LINK` | blank | https link for booking a call, added to "Want to know more" replies and AI replies |
| `OPT_OUT_LINE` | *p.s. if this isn't relevant, just reply "no thanks"…* | Added to Email 1 |
| `SKIP_COUNTRIES` / `SKIP_NICHES` | blank | Who doesn't get emails (easier from the dashboard) |
| `AI_DAILY_LIMIT` | `50` | Most AI model calls per day for Cold DMs (`0` = AI writing off) |
| `AI_DM_INSTRUCTIONS` | blank | One line of extra guidance for the AI DM writer |
| `AI_REPLY_INSTRUCTIONS` | blank | One line of extra guidance for AI-drafted replies (e.g. your booking link) |
| `SENDER_NAME`, `REPLY_TO_EMAIL`, `DIGEST_NOTIFY_EMAIL`, `DIGEST_HOUR` | | Leave `REPLY_TO_EMAIL` blank so replies land in this mailbox. `DIGEST_HOUR` only matters if you schedule the daily digest. |

`AUTO_SEND_ENABLED` from older versions is no longer used; setup blanks it and marks it so.

Secrets never go in this sheet. The Hostinger token and the AI API key live in **Script Properties**.

---

## 8. Deliverability checklist (do this before going above ~200/day)

* **Authenticate your domain.** Turn on **DKIM** for the sending domain (Google Admin console for Workspace, or hPanel for Hostinger). Publish SPF and a DMARC record. Unauthenticated volume goes to spam.
* **Watch the first week.** If the bounce rate passes ~3%, or replies mention spam, pause sending and lower `WARMUP_INCREASE_PER_DAY`.
* **Keep the opt-out line.** Australia's Spam Act and the UK's PECR expect a working opt-out, and US CAN-SPAM also needs a postal address. Unsubscribe replies are honoured automatically. *(Not legal advice.)*
* **Role inboxes** (`support@`, `care@`) send helpdesk auto-acks. They're detected and ignored, and the cadence continues.

---

## 9. Development

```bash
npm test               # engine, AI writer, copy and Lead Finder tests on mocked Google services
npm run test:ui        # headless Chrome: dashboard (real engine + real data), portal, pricing page
npm run build:sheet    # rebuild the import workbook + portal data
npm run gas:push       # upload code changes to Apps Script
```

All `.gs` files share one global scope. Keep top-level constants as literals, or put constants that reference other constants in `Config.gs`. Never install a trigger automatically (see `AGENTS.md`).
