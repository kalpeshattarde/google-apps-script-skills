# Changelog — AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Atelier briefing** (every day at 08:00).
- **New for this trade:** **Deliveries promised this week** (every Monday at 09:00); **Gold still with karigars** (every Thursday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Page:** the setup button "Install 8 AM Daily Digest" is now **Turn on automations** and says where to choose them (⚡).
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-19 — security: the generic records.* routes no longer write CAD approvals, gemstones, the metal ledger and payments (not yet in the published template)

- **The problem:** the framework's generic `records.*` routes write any table that is not marked internal, to anyone the table allows. Any editor could therefore change a payment or a karigar's gold balance straight through `google.script.run`, behind every rule this app's own actions keep, and leave no trace of it. The page never needed those routes for these tables.
- **The fix:** the page still lists them through `records.list`, but only an admin may write them through `records.*`; the app's own actions (which every button uses) still write them. Nothing changes for the page or for the data.
- **Checked:** this app's tests, and a new fleet guard in `tools/tests/kit-apps.test.mjs` that fails when editors can write a table through `records.*` that the page does not write through it (it flags this app on the previous code: checked). Local fakes, not a live deployment.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. The dashboard and metal pages showed timestamps.

## 2026-11-16 — v0.2.0: GST and the hallmark on every bill, gold with karigars, and the buttons that did nothing (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A jeweller's money is in two places: on the customer's bill, and on the karigars' benches.

**Fixed**
- **The bill had no GST.** Estimates and final bills were gold, making and stones only. Jewellery carries 3% GST on all of it; the bill now shows it (`gstAmount`). A shop not registered for GST picks "No GST" on the order.
- **A gold piece could be handed over unweighed and without its hallmark.** Delivery checked only the payment. Now a piece is delivered only after its final weighing, with its 6-character BIS hallmark HUID (gold only; platinum and silver are not held back), and paid for.
- **A refund owed to the customer vanished.** When the finished piece weighed less than was paid for, the balance was set to ₹0. It now stays below 0 and the orders list shows "Refund ₹…".
- **Gold at a karigar's bench was counted as lost.** Each metal entry needed the weight returned at once, so a ring still being made showed its whole remaining weight as wastage (the sample: 3.4 g "lost" against 0.25 g allowed). Metal now stays with the karigar until it comes back, in one go or in parts, and the loss is counted when the job is complete.
- **Three buttons did nothing:** "+ Issue / Return Metal", "+ Record Payment / Gold" and "+ Add Gemstone Lot" called functions that did not exist, so metal, payments and stones could not be entered from the app (and an order whose advance did not cover the bill could never be delivered). Each now opens its form. In Atelier Admin, **Set up database** and **Install triggers** asked the server for actions it does not have; they now run.
- **Refusals read "[object Object]".** The reason is shown now.
- **New orders got a made-up design link** (`cad-sample.png`); a design round now has no link until the designer adds one. **A blank delivery date became today**; it is now required.
- **Dates were read a day early** (a delivery on 5 December came back as "2026-12-04T18:30:00.000Z" and was cut to 4 December), and order, payment and metal numbers were taken outside the lock.
- **On a phone, every page was squeezed** beside a 250 px menu. The menu now runs across the top.

**Added**
- **Gold with Karigars** (new page in the menu): for each karigar, the gold they hold now in fine gold (22K holds 91.6%), each piece with its weight issued and returned, how long it has been out and when its customer expects it; a piece due within 2 days and still at the bench is flagged, and one out for more than 14 days is noted. Closed jobs that lost more than the wastage allowed are listed to recover, in grams and rupees at the order's rate. **Record return** on each piece, in parts or complete.
- Making charges as a percent of the gold value, besides per gram and flat.
- Server routes `karigars.board` (any signed-in role) and `metal.return` (editors).

**For an existing copy:** after updating the code, run **Set up database sheets** once: it adds `gstRate` and `gstAmount` to Orders and `excessWastage`, `status`, `returnedAt` to MetalLedger. Orders booked before this version were quoted without GST; when they are finalised they get 3% GST unless the shop is not registered (finalise with GST 0 through `orders.reconcileWeights`). Old metal entries with a weight returned count as complete jobs; entries with nothing returned count as still with the karigar. No new Script Properties or scopes.

**Deploy and roll back:** push the code, then **Deploy → Manage deployments → Edit → New version** on the existing deployment. To roll back, choose the previous version there; the new columns can stay.

**Tests:** `tests/goldrules.test.mjs` (4, all failing on v0.1.0: checked) and `tests/karigars.browser.test.mjs` (headless Chrome: the board, recording a return, the three dialogs, a refusal in words). Three older tests now expect GST and the weighing before delivery. 21/21. Local fakes and headless Chrome only: not checked live.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 64 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 6 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.1.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Tests:** `tests/jewellery.test.mjs` is back to the committed version: `initApp('editor')` signs in as an editor again (an uncommitted edit had left every test running as the admin).
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: the booking, CAD-approval and ready-for-handover WhatsApp messages printed `APP.BRAND.COMPANY_NAME` ("AKcelerateHQ Imperial Jewellery Atelier"); they use `businessName_('Jewellery Atelier')`, and the company name is blank. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.1.0)

- `kitModules_()` now returns the framework modules (it returned names or flags, or was missing): Settings, Users & roles and Notifications actions work on the server (they failed with a server error). This page has no settings screen yet, so the business name can only be set in Script Properties (`SETTING_BUSINESS_NAME`).
- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added all four besides `Users`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Orders. CADApprovals, Gemstones, MetalLedger and Payments stay open because the page reads them through `records.list`.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.0] - 2026-11-14

### Added
- Initial implementation of AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager (Product #26).
- Relational schema for Bespoke Orders, CAD Approvals, Gemstone Lots, Karigar Metal Ledger, and Payments.
- Executive Atelier Dashboard with 6 KPI cards (Active Orders, In Production, CAD Approvals, Ready for Delivery, Net Gold in Craft, Balance Due).
- 3D CAD design review workflow with approval signoff that auto-progresses order stage to CAD Approved.
- Karigar metal issuance and return ledger with wastage variance tracking.
- Pre-delivery weight reconciliation engine updating final invoices based on actual finished gold grams and logging BIS Hallmark HUID.
- Daily 8 AM scheduled morning operations digest (`jewelleryDailyDigest_`).
- Full local preview `localindex.html` with in-memory Google Workspace mocks.
- Complete automated test suite (`16/16` passing across unit, integration, and browser tests).
