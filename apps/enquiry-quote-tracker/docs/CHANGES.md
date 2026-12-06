# AKcelerateHQ Enquiry & Quote Tracker — changes

## 2026-11-20 — v0.2.1: editing a product saves again (not yet in the published template)

- **The fault:** the Products page saved an edit with `records.update { table, id, record }`, but the route reads the changes from `patch`, so it answered "ok" and changed nothing. The page then said "Product saved" while a new rate, GST % or "Discontinued" never reached the sheet: new quotations kept the old rate and tax, and a discontinued product stayed on offer. Adding a product always worked.
- **The fix:** the form sends `patch`. Proved in headless Chrome on the preview, through the real form: before, "Product saved" and the rate still 14; now the new rate is stored.
- **Guard:** `tools/tests/page-wiring.test.mjs` fails when any app's page sends a `records.update` without `patch` (it found this app and Property's listing form, nothing else).
- **Checked:** 20/20 app tests; not on a live Google account. Gumroad: the draft's Version row (0.2.0) is to be updated in a session with the Gumroad connector.

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Enquiries to answer or follow up** (every day at 09:00).
- **New for this trade:** **Quotes about to expire** (every day at 11:00); **Quotes waiting for the buyer** (every Monday at 10:00); **Last week’s wins and losses** (every Monday at 09:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 0.1.1 — 2026-11-13

- **Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`):** `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 20/20 tests passing.

## 0.1.0 — 2026-11-12 (first build; published as a Preview template)

- **Generated** with the kit: `create-app.mjs --blueprint crm --pages Customers,Notifications,Users,Settings,Logs` (choices in `../app.json`).
- **Consolidated** into the repository's 2-file layout:
  - Config from AKcelerateHQ Order Manager's pattern;
  - framework sections from `shared/kit/core/` (`npm run shared:check`: identical);
  - the kit tables Customers, Attendance, Notifications, NotificationPrefs, Credentials, Sessions and Users;
  - the generated AppRoutes + `demo.seed`, and the generated KitPages.
  - Removed: the generator's multi-page HTML, its `BRIEF.md` and its `AGENTS.md` (absolute paths).
- **Enquiries.gs**, the product layer:
  - enquiries with ENQ numbers, owner and priority;
  - the response clock (first contact);
  - activity log, follow-ups, assignment, won/lost/junk/reopen;
  - GST quotations with revisions (QT-00001-R1), supersede-on-send, accept → won;
  - quotation defaults (`QUOTE_*` Script Properties);
  - the printable quotation (server-rendered, escaped, amount in words);
  - insights by source; daily digest per owner (`enquiryFollowupReminders`, 09:00, `followup` event);
  - WhatsApp click-to-chat texts.
- **Schemas:** internal `Enquiries`, `Activities` and `Quotes`; `Products` (HSN, unit, rate, GST %) as plain CRUD.
- **Sample data:** a packaging supplier with 6 products and 10 enquiries in every stage. Phones +91 55…, e-mails @example.com; GST rates labelled as samples.
- **Index.html:** a single-page app with Enquiries, Follow-ups, Insights, Products, Buyers and Store settings, a quotation editor and a printable preview (sandboxed iframe). Phone-friendly, every value escaped, says "not connected" when opened as a plain file.
- **Tests:** 20/20 (kit smoke 5, enquiries 11, headless Chrome 1, local preview 3).
