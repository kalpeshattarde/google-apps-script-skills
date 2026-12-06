# AKcelerateHQ Inventory Manager — Changelog

Newest first. Factory log: [../../../docs/CHANGES.md](../../../docs/CHANGES.md).

## 2026-11-20 — v0.5.0: PO numbering above existing records, honest messages, discontinued products excluded from reorders, and cancel PO route

The pass before sale. Each fault below has a test that fails on v0.4.0 (`tests/inventoryrules.test.mjs`, 8 tests, checked).

**Fixed**
- **PO numbering collision on empty Script Properties:** `nextPoNumber_` now finds the maximum between `SEQ_PO` and all existing `PO-#####` numbers on file. When a user copies the spreadsheet template, empty Script Properties no longer collide with existing POs or throw duplicate key errors.
- **Brand name in messages:** `COMPANY_NAME` in `APP.BRAND` is blank by default; messages use `businessName_('our store')` (or `SETTING_BUSINESS_NAME`), never "AKcelerateHQ". Removed em dashes from message text.
- **Missing phone in WhatsApp preview:** `po.whatsapp` and `inventory.whatsappReorder` return `{ phone: '', text, url: '' }` without throwing a validation error when supplier phone is not on file, allowing users to preview and copy message text.
- **Discontinued products in reorder:** `po.reorder` and `po.autoDraft` now filter out discontinued products (`status === 'Discontinued'`) and archived items. `autoDraft` assigns the product's recent supplier rather than defaulting all items to the first supplier in the database.
- **Supplier summary included cancelled POs:** `suppliers.summary` excludes cancelled POs from `totalOrdered` and `openPos`, preventing cancelled orders from depressing supplier fulfillment rates.
- **PO cancellation:** added `po.cancel` route (editor role) and Cancel button in UI. Open or partially received POs can be cancelled; fully received POs cannot be cancelled.
- **Quantity validation:** `po.create` and `po.receive` reject non-integer / fractional quantities. `po.create` validates that `supplierId` exists in `Suppliers`.
- **Sample data protection:** `seedSampleData_` checks `Products`, `Suppliers`, and `PurchaseOrders`, ensuring demo records only load into a clean, empty copy.

**Tests:** 28/28 pass (20 before, 8 new in `tests/inventoryrules.test.mjs` failing on v0.4.0 first). Rebuilt localindex (481 KB).

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **New for this trade:** **Low stock** (every day at 09:00); **Purchase orders still open** (every Monday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 32 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 0 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — Domain Elevate: Multi-Mode Interactive WhatsApp Modals for Supplier POs & Restocking

- **Multi-Mode WhatsApp Supplier Purchase Order Dispatch (`po.whatsapp`)**:
  - Upgraded `PurchasingModule.whatsapp_` to support 3 targeted communication modes:
    - `order`: Standard Purchase Order dispatch with sequential PO number, product name, SKU, and ordered quantity.
    - `followup`: Supplier delivery ETA and dispatch tracking status chaser.
    - `receiving`: Goods inward receiving progress update confirming partial or full receipt against ordered units.
  - Interactive modal (`openWhatsappPoModal`): 3-tab template switcher, pre-populated supplier phone with manual override, live draft message preview, copy-to-clipboard, and direct WhatsApp launch.
- **Multi-Mode WhatsApp Low-Stock Restock Request (`inventory.whatsappReorder`)**:
  - Upgraded `InventoryModule.whatsappReorder_` to support 3 restock modes:
    - `reorder`: Standard restock request with current stock on hand and suggested order quantity.
    - `urgent`: Critical stock-out and safety threshold breach alert demanding immediate express dispatch.
    - `rfq`: Price quotation, credit terms, and lead time inquiry.
  - Interactive modal (`openWhatsappReorderModal`): 3-tab template switcher, reorder quantity adjustment input, supplier phone override, live draft preview, copy button, and direct WhatsApp launch.
- **Tests & Verification**:
  - Expanded unit test coverage in `tests/purchasing.test.mjs` verifying all 6 modes across both endpoints; all 20/20 tests pass cleanly. Rebuilt `localindex.html` (414 KB).

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.4.0)

- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Sample e-mail addresses moved to the reserved `example.com` domain, so nothing can be e-mailed to a real company or person.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## 2026-11-13 — Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`)

- `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 19/19 tests passing.

## 2026-11-07 — Framework modules now come from `shared/`

- The framework sections of `src/Code.gs` are copies of [shared/kit/](../../../shared/README.md): Db, Api, Auth, Validate, Utils, Log, Triggers, WebApp, Accounts, Notifications, People, Settings, Messaging and Branding.
  - Change them only in `shared/`, then run `npm run shared:sync` from the repository root.
  - `npm run validate` fails on a hand-edited copy. What changed in it: [shared/CHANGES.md](../../../shared/CHANGES.md).
- This app's page list (`PAGES`) moved from the WebApp section to its Config section, unchanged. The spreadsheet menu's title now comes from `APP.MENU_LABEL` ('Inventory'), so it reads as before.
- **Removed "Open app sidebar"** from the spreadsheet menu. It opened `Sidebar.html`, which this app does not have, so it could only fail.
- The page data now includes the business time zone (`timeZone`), as in every kit app. This app's page does not use it yet.
- Notifications: Sales CRM's `followup` event is now in the shared list of notification types. This app never sends it, and no page shows the list.
- Tests: 19/19 pass, browser tests included. Not live-tested.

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
- **19/19** tests pass. `localindex.html` rebuilt; the preview now also refuses Date arguments in calls, like Google does.
- Found in the [Sales CRM security review](../../sales-crm/docs/SECURITY-REVIEW.md) (item C).

## 2026-11-06 — Renamed to AKcelerateHQ Inventory Manager and moved to `apps/inventory-manager/`

- **Name:** StockFlow → **AKcelerateHQ Inventory Manager**: the default app name (titles, menus, e-mails), the page title, the sidebar (short name + "by AKcelerateHQ") and the docs. Each client can still set their own name in **Settings → Branding**.
- **Folder and app ID:** `stockflow/` → `apps/inventory-manager/` (moved with `git mv`, so the history follows). GitHub secret names now start with `INVENTORY_MANAGER_` instead of `STOCKFLOW_` (none had been created yet).
- **Standard layout:** added `app.config.json` (copied from `src/appsscript.json`: scopes, web-app settings) and `config/` (Script Property names, per-environment notes).
- Stored keys and data formats are unchanged.
- `localindex.html` rebuilt. Older entries below keep the old name, as written at the time.

## v0.3.0 — 2026-10-21 — Local preview (localindex.html) + clear "not connected" message

- **`localindex.html`** (generated by `tools/build-localindex.mjs` at the repo root): the production `src/Index.html`, rendered by the real `doGet`, plus `src/Code.gs` running in the browser on this folder's own fakes (`tests/lib/gas-mocks.mjs`).
  - Prefilled by `seedSampleData()`, signed in as admin, with editor and viewer switchable.
  - Data saved in localStorage; emails captured to an outbox; outgoing HTTP blocked; placeholder PDFs.
  - It's a local preview, not proof of live behaviour.
- **`src/Index.html`** opened without Apps Script now shows one clear banner pointing to `localindex.html`, instead of the cryptic "Google Apps Script API runner not available" (or made-up data).
- Removed the "standalone mockup fallback" in `src/Index.html`: when no server was connected it invented responses (fake PO numbers, fake receipts and stock counts). That is now the "not connected" banner.
- Tests: `tests/localindex.test.mjs` checks that the file matches `src/` (fails when stale), drives it from disk in headless Chrome (sample data, admin, zero failed calls, saved changes, server-enforced viewer role, reset), and checks the plain-file banner. **18/18 pass.**

## v0.2.0 — 2026-10-20 — Purchasing UI & CDP Browser Verification

- Added `src/PagePurchasing.html`: supplier creation modal (`records.create` on `Suppliers`), purchase order raising (`po.create`), goods receiving modal supporting partial/full deliveries (`po.receive`), live warehouse inventory updates via `InventoryModule.adjust_`, replenishment/reorder banner and report (`po.reorder`), and 4 KPI summary cards (Open POs, Units on Order, Needs Reorder, Completed Receipts).
- Registered `Purchasing` page in `src/WebApp.gs` `PAGES`.
- Added CDP browser test harness in `tests/purchasing.browser.test.mjs`: verifies supplier registration, raising a PO, receiving goods partially, status transition to `Partial`, and DB stock bumping.
- Added `Purchasing` page verification to `tests/app.test.mjs`.
- Tests: **9/9 pass** (8 local on fakes + 1 headless Chrome browser CDP test).

## v0.1.0 — 2026-10-20 — Scaffold + purchasing core

- Generated with `tools/create-app.mjs`, blueprint `inventory` (pages Inventory, Search, Customers + admin, home Inventory), auth `google`, locale `en-IN`, currency `INR`, timezone `Asia/Kolkata`, company AKcelerateHQ. Messaging-only; no required secrets.
- `src/Purchasing.gs` (`PurchasingModule`, registered in `kitModules_()`): `po.create` (sequential `PO-#####` via `Db.nextNumber_`), `po.receive` (partial/full, increments stock via the kit `InventoryModule.adjust_`, refuses over-receipt and closed POs), `po.list`, `po.reorder`. Tables Suppliers (records.*) and PurchaseOrders (internal).
- `tests/purchasing.test.mjs` — numbering, partial→full receive bumps stock, over-receipt/closed guards, reorder report.
- Tests: **8/8** (4 smoke + 4 purchasing).
- Docs: CONTINUATION, CONTEXT, CHANGES. PRD = the spec at `../../docs/specs/05-purchase-inventory.md`.
