# AKcelerateHQ Invoice Manager — Changelog

Newest first. Factory log: [../../../docs/CHANGES.md](../../../docs/CHANGES.md).

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Mark overdue payments** (every day at 06:00; updates records); **Overdue invoice reminders to customers** (every day at 09:00; reaches customers).
- **New for this trade:** **Invoices falling due this week** (every Monday at 09:00); **Quotes waiting for an answer** (every Thursday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-19 — security: the generic records.* routes no longer write payment instalments or customers (not yet in the published template)

- **The problem:** the framework's generic `records.*` routes write any table that is not marked internal, to anyone the table allows. Any editor could therefore mark a payment instalment paid, change its amount, or rename a customer straight through `google.script.run`, past the app's own rules and without a trace. The page never writes these tables that way.
- **The fix:** `Payments` is internal (`records.*` refuses it; the payments module writes it). `Customers` stays listed through `records.list` (the invoice builder's picker), but only an admin may write it through `records.*`.
- **Checked:** new `tests/backdoors.test.mjs` (fails on the previous code: checked); 48/48; the fleet guard in `tools/tests/kit-apps.test.mjs` no longer lists this app. Local fakes, not live.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-15 — Multi-mode 1-Click WhatsApp invoice dispatch modal & row actions

- **Interactive WhatsApp Dispatch Modal:** Built interactive modal (`openWhatsappInvoiceModal`) supporting 4 specialized workflow modes:
  - `⏰ Payment Reminder`: Friendly balance reminder before or on due date with bank/UPI prompt.
  - `🚨 Overdue Notice`: Urgent overdue demand highlighting days overdue and immediate settlement request.
  - `🧾 Payment Receipt`: Thank you note confirming payment received, amount paid, and zero or remaining balance.
  - `📄 Share Invoice`: Direct invoice dispatch with invoice number, gross total, and due date.
- **Table Row 1-Click Action:** Added dedicated `Actions` column with 1-click `💬 WhatsApp` buttons on every invoice row in `Index.html`, bypassing the drawer for high-velocity dispatch.
- **Statement Drawer Integration:** Updated drawer footer WhatsApp action to open the interactive dispatch modal with live text preview, phone override, and one-click copy.
- **Backend Elevation:** Upgraded `invoices.whatsapp` in `BillingModule` to accept `mode` and `phone`, generating customized messaging and returning metadata (`mode`, `customerName`, `invoiceNumber`, `balance`, `amount`, `paid`).
- **Tests & Previews:** Unit tests in `tests/billing.test.mjs` expanded across all 4 modes. Rebuilt `localindex.html` (544 KB). **47/47 tests passing**.

## 2026-11-15 — 1-Click WhatsApp payment reminders with net balance

- **1-Click WhatsApp Payment Reminders (`invoices.whatsapp`):** Generates pre-formatted click-to-chat links with invoice number, client name, due date, and net balance remaining post-partial payments.
- **Phone Fallback & Custom Destination:** Custom recipient phone support with automatic client phone lookup fallback.
- **Statement Drawer Integration:** `💬 WhatsApp` button added directly to invoice rows and client statement views in `Index.html`.
- **Test Coverage:** Added `tests/billing.test.mjs` verifying WhatsApp reminder generation and balance calculation. **47/47 tests passing**.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.10.0)

- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Sample e-mail addresses moved to the reserved `example.com` domain, so nothing can be e-mailed to a real company or person (Invoice Manager can e-mail invoices from sample records).
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## 2026-11-13 — Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`)

- `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, and invokes `extendPageTemplate_` so that the document engine is available in the dialog. Rebuilt `localindex.html`. 46/46 tests passing.

## 2026-11-07 — Framework modules now come from `shared/`

- The framework sections of `src/Code.gs` are copies of [shared/kit/](../../../shared/README.md): Db, Api, Auth, Validate, Utils, Log, Triggers, WebApp, Accounts, Notifications, People, Settings, Messaging and Branding, plus Jobs and Payments.
  - Change them only in `shared/`, then run `npm run shared:sync` from the repository root.
  - `npm run validate` fails on a hand-edited copy. What changed in it: [shared/CHANGES.md](../../../shared/CHANGES.md).
- This app's page list (`PAGES`) moved from the WebApp section to its Config section, unchanged. The spreadsheet menu's title now comes from `APP.MENU_LABEL` ('Invoicing'), so it reads as before.
- **Removed "Open app sidebar"** from the spreadsheet menu. It opened `Sidebar.html`, which this app does not have, so it could only fail.
- The page data now includes the business time zone (`timeZone`), as in every kit app. This app's page does not use it yet.
- Notifications: Sales CRM's `followup` event is now in the shared list of notification types. This app never sends it, and no page shows the list.
- The `renderPage_` line that prints the document engine into the page is now an `extendPageTemplate_` hook in the Builder section. The page output is the same, and the builder browser test passes.
- Tests: 46/46 pass, browser tests included. Not live-tested.

## 2026-11-07 — Set-up functions refuse web-app visitors (security fix)

- **The problem:** `setupDatabase()`, `seedSampleData()` and `installTriggers()` could be run by any visitor of the web app. Every global without a trailing `_` can be called through `google.script.run`, and in an "execute as me" web app it runs as the owner. On a fresh install, a visitor became the first admin; `seedSampleData(ctx)` also accepted a forged `{ role: 'admin' }`.
- **The fix:**
  - The three now require the account the script runs as, or an admin (`requireOwnerOrAdmin_`). The first-admin step only happens for that owner.
  - `seedSampleData()` takes no arguments. The `demo.seed` route uses `seedSampleData_(ctx)` and is now **admin** only.
- **Kit-file edits** (Triggers and Schemas sections of `Code.gs`):
  - added: `requireOwnerOrAdmin_`, `effectiveEmail_`, `setupDatabase_`, `seedSampleData_`;
  - changed: `installTriggers` is guarded.
  - `tests/lib/gas-mocks.mjs` gains an `effectiveUser` option.
- New test in `tests/app.test.mjs`: "web-app visitors cannot run the set-up functions…".
- On the old code, a visitor who called `setupDatabase()` came out as admin (checked).
- **46/46** tests pass. `localindex.html` rebuilt; the preview now also refuses Date arguments in calls, like Google does.
- Found in the [Sales CRM security review](../../sales-crm/docs/SECURITY-REVIEW.md) (item C).

## 2026-11-07 — Quote-to-invoice due date uses the user's own day

- `localDate(15)` replaces a UTC-based date for the default due date when converting a quote (one day early in India before 05:30). Guarded by `npm run validate` (a page that takes a date from `toISOString()` now fails the apps check).

## 2026-11-06 — Renamed to AKcelerateHQ Invoice Manager and moved to `apps/invoice-manager/`

- **Name:** InvoiceFlow → **AKcelerateHQ Invoice Manager**: the default app name (titles, menus, e-mails), the page title, the sidebar (short name + "by AKcelerateHQ") and the docs. Each client can still set their own name in **Settings → Branding**.
- **Folder and app ID:** `invoiceflow/` → `apps/invoice-manager/` (moved with `git mv`, so the history follows). GitHub secret names now start with `INVOICE_MANAGER_` instead of `INVOICEFLOW_` (none had been created yet).
- **Standard layout:** added `app.config.json` (copied from `src/appsscript.json`: scopes, web-app settings) and `config/` (Script Property names, per-environment notes).
- Stored keys and data formats are unchanged.
- `localindex.html` rebuilt. Older entries below keep the old name, as written at the time.

## v0.9.0 — 2026-10-21 — Local preview (localindex.html) + clear "not connected" message

- **`localindex.html`** (generated by `tools/build-localindex.mjs` at the repo root): the production `src/Index.html`, rendered by the real `doGet`, plus `src/Code.gs` running in the browser on this folder's own fakes (`tests/lib/gas-mocks.mjs`).
  - Prefilled by `seedSampleData()`, signed in as admin, with editor and viewer switchable.
  - Data saved in localStorage; emails captured to an outbox; outgoing HTTP blocked; placeholder PDFs.
  - It's a local preview, not proof of live behaviour.
- **`src/Index.html`** opened without Apps Script now shows one clear banner pointing to `localindex.html`, instead of the cryptic "Google Apps Script API runner not available" (or made-up data).
- **Bug fix (production):** the Payments screen called `records.list` on `InvoicePayments`. That table is internal, so the server refused ("Unknown table") and the error went uncaught. Added a read-only `invoices.payments` route (viewer): newest payments first, with invoice number and customer. The table stays sealed from `records.*`, and the screen now shows load errors. New test in `tests/billing.test.mjs`. Found by the local preview.
- Tests: `tests/localindex.test.mjs` checks that the file matches `src/` (fails when stale), drives it from disk in headless Chrome (sample data, admin, zero failed calls, saved changes, server-enforced viewer role, reset), and checks the plain-file banner. **45/45 pass.**

## v0.8.0 — 2026-10-21 — Invoice builder (layouts, catalog, business profile, PDF)

Concepts ported from [piratuks/invoice-builder](https://github.com/piratuks/invoice-builder) (MIT; Electron/React) and rebuilt natively for Apps Script. No code was copied.

- **`DocEngine`** (`docEngineFactory_` in Code.gs): one self-contained module for totals + document HTML. `renderPage_` prints its source into Index.html, so the builder's live preview runs the exact code the server uses to price, save and PDF a document. Money is computed in integer cents.
- **Totals model:** per-document discount and surcharge (none, fixed or %), shipping, and exclusive or inclusive tax. The discount is allocated across lines by largest remainder, pre-tax. Invariants: Σ line net = subtotal, Σ line tax = tax, total = subtotal + tax + surcharge + shipping. A 300-case randomised test checks them. With no adjustments, totals match the old `computeLines_` exactly; all original tests are unchanged and pass.
- **`BuilderModule`** routes: `builder.bootstrap`, `layouts.list/save/remove`, `documents.render`, `documents.pdf` (`Utilities.newBlob(html).getAs('application/pdf')`), `documents.email` (PDF attached; refuses a repeat within 120 s unless `force`; a Draft quote becomes Sent).
- **Tables:** `Layouts` (internal; config whitelisted by `DocEngine.normalizeLayout`), `CatalogItems`, `Businesses` (admin-write; account number stored as `bankAccountId` so `setupDatabase` formats it as text).
- **New fields:**
  - Invoices/Quotes: currency, reference, customerAddress, customerGstin, taxMode, gross, discount*, surcharge*, shipping, terms, layoutId, **layoutJson + businessJson snapshots** (later layout/business edits never change an issued document), lastEmailedAt. Quotes also get issueDate.
  - Lines: position, itemId, unit, lineAmount, lineDiscount.
  - Customers: address, gstin.
  - All are added by re-running `setupDatabase` (additive only).
- Quote → invoice and the recurring cycle now carry the adjustments, details and line order through the same engine, so totals match exactly. Line order is kept by `position`.
- **Index.html:**
  - New Builder nav section. **New document** is a split form with live preview: saved customer, catalog picker, drag/↑↓ line reorder, discount/surcharge/shipping/tax mode, layout picker.
  - **Layouts** designer: reorder and toggle sections, accent, font, paper, spacing, logo position, title, footer, default per document type, live sample preview.
  - **Catalog** CRUD and **Business profile**.
  - The invoice and quote drawers get **Preview / PDF**: rendered from snapshots, with Print / Download PDF / Email PDF.
- **Removed:**
  - The old "+ New invoice/quote" quick modals. Their in-browser totals were a second, divergent copy of the maths; the buttons now open the builder.
  - The hand-built print modal, which showed tax from a field that doesn't exist (`taxTotal`), so it always printed ₹0 tax.
  - Unused `.li-row` CSS.
- Router fix: `navigate()` no longer renders a view twice (once directly, once again from `hashchange`).
- **Surgical kit-file edit:** `renderPage_` sets `t.docEngineJs` (server-owned code, force-printed into a `<script>`; contains no `</script>`, which is asserted by a test).
- Tests: added `tests/builder.test.mjs` (15) and `tests/builder.browser.test.mjs` (1 headless-Chrome builder + designer flow), plus the `tests/lib/spa-page.mjs` harness. The blob mock gained a **fake** `getAs`. `index.browser.test.mjs` now injects the engine like `renderPage_`. **41/41 pass.** PDF rendering fidelity and email delivery are **live-only**.

## v0.7.0 — 2026-10-20 — Quotes page + CDP browser verification

- Built `src/PageQuotes.html`: quote creation with dynamic itemised lines, GST calculation to the penny, top KPI metrics (*Total Quotes*, *Pending / Sent*, *Accepted*, *Converted*), status tabs (*All*, *Open*, *Accepted*, *Converted*, *Declined*), quote statement slide drawer, acceptance/rejection actions, and one-click conversion to an active invoice.
- Registered `Quotes` in `src/WebApp.gs` `PAGES`.
- Added `tests/quotes.browser.test.mjs` (headless Chrome via CDP): verifies quote creation with line items and GST, viewing in slide drawer, marking Accepted, converting to an invoice, and confirming the linked invoice in the database.
- Added `Quotes` verification in `tests/app.test.mjs`.
- Tests: **21/21** (19 local + 2 headless Chrome browser CDP tests).

## v0.6.0 — 2026-10-20 — Invoices page + browser verification

- Added the Invoices page for listing/filtering invoices, issuing itemised invoices with GST, viewing statements and recording payments. Registered the page in `src/WebApp.gs`.
- Added `tests/invoices.browser.test.mjs` and the dependency-free CDP helper `tests/lib/cdp.mjs`; headless Chrome exercised issue → statement → payment.
- Tests: **20/20**, including the browser test. Live Google deployment remains unverified.

## v0.5.0 — 2026-10-20 — Quotes + quote→invoice conversion

- `quotes.create` (priced from line items, QUO-###### number), `quotes.list`, `quotes.setStatus` (Draft→Sent→Accepted/Declined), `quotes.convert` (issues an invoice from the quote's lines, links `convertedInvoiceId`, marks the quote Converted), `quotes.statement`. New internal `Quotes` + `QuoteLines` tables reusing the invoice line model.
- `tests/quotes.test.mjs` — create + QUO numbering, accept→convert into a linked invoice with the same total, convert-guards (already-converted, declined), empty-quote guard.
- Tests: **19/19** (was 14/14). Only the branded PDF remains, and it is live-only.

## v0.4.0 — 2026-10-20 — Line items + GST tax (penny-exact)

- `invoices.issue` now accepts `lines: [{ description, quantity, unitPrice, taxRate }]`: each line is priced and rounded to 2 dp, and the invoice `subtotal`/`tax`/`amount` are the sums — so subtotal + tax === grand total === sum of line totals, exactly. `InvoiceLines` table (internal). `amount`-only issuing still works (subtotal = amount, tax = 0). `invoices.statement` now returns the lines.
- `tests/billing.test.mjs` — penny-exact totals, zero-quantity guard, itemised invoice reconciles with a payment.
- Tests: **14/14** (was 11/11).

## v0.3.0 — 2026-10-20 — Payment reconciliation

- `InvoicePayments` table (internal) + `invoices.recordPayment` (appends a payment row under a lock — history never overwritten — and recomputes status) and `invoices.statement` (invoice + payments + **computed** balance). Added `Part-paid` to the status lifecycle; the overdue nag chases Part-paid too but no longer clobbers it to Overdue.
- `tests/billing.test.mjs` — partial→full reconciliation + preserved history, over-payment guard, cancelled-invoice guard.
- Tests: **11/11** (was 8/8).

## v0.2.0 — 2026-10-20 — Billing core (invoice numbering + overdue reminders)

- `src/Billing.gs` (`BillingModule`, registered in `kitModules_()`): `invoices.issue` assigns a sequential `INV-######` via `Db.nextNumber_` inside the write lock; plus `invoices.list`, `invoices.markPaid`, and a daily `invoiceOverdueReminders` that nags past-due invoices once a day and marks them Overdue (idempotent via `reminderSentOn`).
- `Invoices` table (internal — records.* can't forge a number).
- `tests/billing.test.mjs` — sequential/unique numbering, markPaid, overdue idempotency, internal-table guard.
- Tests: **8/8** (was 4/4).

## v0.1.0-skeleton — 2026-10-20 — Scaffold

- Generated with `tools/create-app.mjs`, base `starter`, pages `Payments, Customers, Notifications, Users, Settings, Logs` (home Payments), auth `google`, locale `en-IN`, currency `INR`, timezone `Asia/Kolkata`, company AKcelerateHQ. Messaging-only; no required secrets.
- Reuses the kit `Payments` module + `Customers`. **No product-specific invoicing logic yet** (deferred — see [CONTINUATION.md](CONTINUATION.md) "to perfect").
- Tests: **4/4 pass** (generator smoke suite).
- Docs: CONTINUATION, CONTEXT, CHANGES. The PRD is the spec at `../../docs/specs/02-quote-invoice-payment.md`.
