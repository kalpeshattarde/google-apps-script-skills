# Limitations and when to leave Apps Script

Verified 2026-10-17 against the pages in [sources.md](sources.md). Numbers change; check the [quotas page](https://developers.google.com/apps-script/guides/services/quotas) before planning around one.

Apps Script is very good at Workspace glue: Sheets tools, scheduled jobs, forms, email, small internal web apps. Most project failures come from asking it to be a general web server. This page lists the walls, what each one breaks, and the workaround the kit uses — or the reason to move that piece elsewhere.

## 1. Hard quotas

| Limit | Consumer account | Workspace account | What it breaks | Kit response |
|---|---|---|---|---|
| Runtime per execution | 6 min | 6 min | Bulk loops, big imports, mass messaging | Checkpointed jobs (`templates/backend/Jobs.gs`, recipe 10) |
| Custom function / simple trigger runtime | 30 s | 30 s | Heavy `onEdit`, slow custom formulas | Installable triggers, menu actions, jobs |
| Simultaneous executions | 30 per user, 1,000 per script | same | Bursts of webhooks or page calls | Inbox pattern, short locks, back-off |
| Triggers | 20 per user per script | same | One trigger per job or per record | One worker trigger + queue (`Triggers.gs`) |
| Trigger total runtime per day | 90 min | 6 h | Frequent heavy schedules | Do less per run; precompute; move heavy work out |
| Email recipients per day (MailApp) | 100 | 1,500 | Campaigns, reminders to many people | Quota guard in `Messaging.gs`; WhatsApp or a transactional email API |
| URL Fetch calls per day | 20,000 | 100,000 | Full syncs, polling APIs | Incremental cursors, caching, `fetchAll` |
| URL Fetch response size / URL length | 50 MB / 2 KB | same | Large downloads, long GET queries | Pagination; POST bodies |
| Properties value / store | 9 KB / 500 KB | same | Storing JSON state or tables | Sheets or Drive files for data; Properties for small settings and cursors |
| Cache value / key / expiry | 100 KB / 250 chars / 6 h | same | Big cached payloads; anything that must persist | Cache is a speed-up only; durable state goes to a sheet |
| Script versions | 200 per script | same | Long-lived projects | Delete old versions during maintenance |

## 2. Platform walls (not quotas)

| Wall | Consequence | Workaround in Apps Script | Leave Apps Script when |
|---|---|---|---|
| `doPost` cannot read request headers | Header-signed webhooks (Stripe, Razorpay, Twilio, Meta `X-Hub-Signature`) cannot be verified | Secret key in the callback URL + re-fetch the event from the provider's API before acting (`Webhook.gs`, `Razorpay.gs`) | You must verify signatures cryptographically: put a small relay (Cloud Run / Functions) in front |
| No HTTP status codes; ContentService replies via a redirect | Providers see 200/302 even on errors; some don't follow redirects | Always acknowledge, buffer to `_Inbox`, process later; test each provider | A provider needs real status codes or sub-second acknowledgements |
| No websockets / server-sent events / push | No live collaboration, no instant updates | Visibility-aware polling (`polling-live-refresh` component) | Chat, live boards, presence: Firebase or Supabase realtime |
| Pages run in a sandboxed iframe on a Google domain | No service worker, no installable PWA, no offline mode | None | Field or offline use: AppSheet or a self-hosted PWA |
| Sidebar is about 300 px wide and desktop-only | No wide tables or dashboards in a sidebar; nothing on Sheets mobile apps | Single-column sidebar; open a dialog or web app for big views | Users work mainly on phones in Sheets: web app or AppSheet |
| No selection-change events reach a sidebar | Sidebar can't follow the user's cursor live | "Refresh selection" button or light polling (`sheet.selection` route) | — |
| Simple triggers can't use authorized services | `onEdit` can't send mail or call APIs | Installable triggers created by an owner account | — |
| Installable triggers run as their creator and stop when that account loses access | Automations die silently when someone leaves | Install from a shared/service account; document owners | — |
| Identity can be blank (`Session.getActiveUser()`) | "Execute as me" apps can't tell outside visitors apart | "Execute as user accessing" + Google sign-in, or tokens you issue | Non-Google logins (email/OTP) at scale: an auth provider |
| Every web app change needs a new deployment version | Forgotten deploys leave users on old code | Release flow in recipe 21; one deployment, new versions | — |
| `google.script.run` payload size is not documented | Large uploads fail unpredictably | 5 MB cap and magic-byte checks (`DriveFiles.gs`); Google Picker for bigger files | Large media uploads: resumable upload through a backend |
| Camera / geolocation inside the iframe are not documented | QR scanning and location capture may be blocked | `<input type="file" accept="image/*" capture>` | Scanning is core to the app: external PWA |
| External sites calling the web app (CORS) | No preflight support | `text/plain` POST pattern (community pattern, recipe 28) | Public API with real CORS, auth headers and rate limits |

## 3. Google Sheets as a database

Sheets works well as the database for small business apps: everyone can see the data, edit it and build formulas on it. It stops working well when:

- **Volume:** each request reads the whole table. Comfortable up to tens of thousands of rows per table; the Apps Script Sheets guide warns that performance suffers as a spreadsheet approaches 10 million cells.
- **Concurrency:** `LockService` serializes your script, not humans typing in the sheet. Many simultaneous writers (or writers plus heavy formulas) mean lock timeouts and slow calls.
- **Relational queries:** joins, aggregates over several tables and transactions are all hand-written in memory.
- **Formula load:** volatile formulas (`NOW()`, `INDIRECT`, whole-column `ARRAYFORMULA`) recalculate on every write and slow every script call.

Mitigations before moving: archive old rows to another spreadsheet, keep hot tables small, precompute dashboard numbers nightly, cache read-heavy lookups.

## 4. When to move a piece out

Move only the piece that hits the wall; keep Apps Script for the Workspace glue it does well.

| Need | Move to | Keep in Apps Script |
|---|---|---|
| Verified signed webhooks, real status codes, high webhook volume | Cloud Run / Cloud Functions relay | Processing the verified events into Sheets, messages, documents |
| Realtime collaboration, presence, push notifications | Firebase or Supabase | Scheduled reports, email/WhatsApp, Docs/PDF generation |
| Non-Google user accounts (email/password, OTP) | Firebase Auth, Supabase Auth or another identity provider | Back-office tools for staff with Google accounts |
| Offline/mobile field apps with mostly CRUD screens | AppSheet (a separate no-code product) | — this kit doesn't cover AppSheet |
| Hot tables beyond ~50k rows, relational queries, many writers | Cloud SQL (JDBC), BigQuery (analytics), Supabase (Postgres) | Imports/exports and summaries back into Sheets |
| BI for many viewers, scheduled dashboard emails | Looker Studio | Data preparation jobs |
| Heavy compute or jobs that can't be chunked | Cloud Run jobs | Triggering and recording results |

The ~50k-row figure is a planning heuristic from this kit, not a Google limit: it is the point where a full-table read per request typically starts to feel slow in an interactive UI. Measure your own sheet.

## 5. Things that look like limits but are not

- **"Apps Script can't load external libraries in HTML."** It can, over HTTPS, inside the sandbox. Pin versions and keep the set small ([compatibility.md](compatibility.md)).
- **"Logger.log output is lost after the run."** Logs appear in the Executions page and, with a standard Cloud project, in Cloud Logging, for a limited retention period.
- **"Time-driven triggers run in UTC."** They use the script's time zone from `appsscript.json` unless you call `inTimezone()`.
- **"You need a new deployment for each release."** You need a new *version* on the *same* deployment; a new deployment changes the URL.

## 6. Not verified (do not design around these)

- A fixed maximum batch size for `UrlFetchApp.fetchAll`.
- A specific `google.script.run` payload limit.
- Exact trigger start-time jitter beyond what the ClockTriggerBuilder reference states.
- Camera, microphone and geolocation availability inside HTML Service pages.

Each of these is marked as unverified wherever the kit mentions it.
