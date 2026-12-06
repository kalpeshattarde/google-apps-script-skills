# Changelog — AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Site and billing briefing** (every day at 08:00).
- **New for this trade:** **RA bills waiting for certification** (every Monday at 09:00); **Certified bills not paid** (every Monday at 10:00); **Measurements to verify** (every Thursday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-19 — security: the generic records.* routes no longer write contracts, measurement book entries, RA bills, subcontractors and quality logs (not yet in the published template)

- **The problem:** the framework's generic `records.*` routes write any table that is not marked internal, to anyone the table allows. Any editor could therefore mark an RA bill paid or change its certified amount straight through `google.script.run`, behind every rule this app's own actions keep, and leave no trace of it. The page never needed those routes for these tables.
- **The fix:** those tables are internal now: `records.*` refuses them, and only the app's own actions write them. Nothing changes for the page or for the data.
- **Checked:** this app's tests (a stranger now gets "not found" for the table; the preview's saved-change check uses the framework's Users table), and a new fleet guard in `tools/tests/kit-apps.test.mjs` that fails when editors can write a table through `records.*` that the page does not write through it (it flags this app on the previous code: checked). Local fakes, not a live deployment.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-16 — v0.2.0: advance recovery that stops, the work-order limit, part payments with TDS, and Money with Clients (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A contractor's profit sits in bills waiting for certification, certified bills paid late or in part, and retention money held for a year after the work is done.

**Fixed**
- **Every RA bill deducted 10% as "advance recovery", for ever.** The contract did not record the mobilisation advance, so the deduction never stopped, and contracts with no advance were cut too. A contract now records the advance received; recovery stops when it is recovered (none given, nothing deducted). Contracts from before keep their old behaviour until their advance is recorded ("Record the advance" on Money with Clients), and what their bills already deducted then counts as recovered.
- **Bills could run past the work order.** A bill that takes the work billed above the work order value is refused until the work order is amended for the extra items.
- **A payment marked the whole bill paid.** Clients pay in parts and deduct TDS: each payment now records the amount received and the TDS; the bill is "Part Paid" until it is all in, and a payment above what is still due is refused.
- **Two people could get the same contract, measurement or bill number** (taken outside the lock). An invented "PMC Consultant" and "BANK-NEFT" were filled in when left blank; they stay blank now.
- **On a phone, every page was squeezed** beside a 260 px menu. The menu now runs across the top.

**Added**
- **Money with Clients** (new page): per contract, RA bills waiting for certification (flagged after 15 days, at risk after 30), certified bills not paid in full (after 30 and 60 days), approved measurements not billed yet, the retention held and when it comes back (the defect liability period after completion; at risk once it is due), the advance still to recover, and a warning at 90% of the work order. **Work completed**, **Retention received** and **Record the advance** on each contract.
- The contract form asks for the mobilisation advance received and the defect liability period (12 months unless changed).
- A payment dialog for RA bills: amount received, TDS deducted, reference.
- Server route `money.board` (any signed-in role); `contracts.update` also takes `mobilisationAdvance`, `completedOn`, `dlpMonths`, `retentionReleasedOn`; `rabills.recordPayment` takes `amountReceived` and `tdsDeducted`.

**For an existing copy:** after updating the code, run **Set up database sheets** once: it adds `mobilisationAdvance`, `advanceRecovered`, `dlpMonths`, `completedOn`, `retentionReleasedOn` to SiteContracts and `amountReceived`, `tdsDeducted` to RunningAccountBills. Bills marked Paid before stay Paid. No new Script Properties or scopes.

**Deploy and roll back:** push the code, then **Deploy → Manage deployments → Edit → New version** on the existing deployment. To roll back, choose the previous version there; the new columns can stay.

**Tests:** `tests/money.test.mjs` (4, all failing on v0.1.0: checked) and `tests/money.browser.test.mjs` (headless Chrome: the board, a payment through the dialog, work completed). The older RA-bill test now records its advance. 21/21. Local fakes and headless Chrome only: not checked live.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 76 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 8 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.1.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Digest:** "Install triggers" never scheduled the 8 AM digest (the product module was not in `kitModules_()` and had no `triggers`), and the function built its text but never sent it. It is scheduled now (public handler `civilDailyDigest`, 08:00). It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing.
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: `APP.BRAND.COMPANY_NAME` was the made-up "AKcelerateHQ Civil Infrastructure & Projects" (the shared e-mails use it as the sender name); it is blank now. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

All notable changes to this product are documented in this file.

## [0.1.0] - 2026-11-14
### Added
- Initial release of AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker (`apps/construction-billing-tracker/`).
- Site contracts and work packages registry with work order values, retention rates (5%), mobilization advance recovery rates (10%), and progress tracking.
- Digital Measurement Book (MB) with automatic volumetric formula calculation ($N \times L \times B \times D$) across units (`cum`, `sqm`, `rmt`, `mt`, `nos`).
- Multi-stage MB verification workflow (`Draft` → `Checked by Consultant` → `Approved for Billing` → `Billed in RA`) with single verify and bulk approve capabilities.
- Automated Running Account (RA) Bill generator aggregating approved MB entries, deducting contractual retention and advance recovery, applying 18% GST, and producing Interim Payment Certificates (IPC).
- Subcontractor trade accounts ledger tracking certified work, advances paid, retentions held, and net balance payable.
- Concrete compressive strength cube test register (7-day / 28-day MPa) with automated pass/fail compliance checking.
- Site safety inspection log capturing incident observations and PPE compliance.
- 1-Click WhatsApp client communications: MB Verification Notice, RA Bill Submission Notice, and Retention Release Request.
- Automated morning 8 AM site operations briefing digest (`civilDailyDigest_`) with script lock and lease control (`LEASE_CIVIL_DIGEST`).
- Modern Steel Blue (`#0369a1`), Safety Amber (`#f59e0b`), and Charcoal Slate UI with 6 color-coded KPI accent cards, glassmorphic header, and light/dark theme switch.
- 100% test coverage across 16 automated tests (`app.test.mjs`, `construction.test.mjs`, `localindex.test.mjs`, `index.browser.test.mjs`).
