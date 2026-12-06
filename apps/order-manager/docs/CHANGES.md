# AKcelerateHQ Order Manager — changes

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Orders to action today** (every day at 09:00).
- **New for this trade:** **Orders not shipped after 2 days** (every day at 11:00); **COD not paid out by the courier** (every Monday at 10:00); **Low stock** (every day at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-15 — Domain Elevate: Multi-Mode Interactive WhatsApp Customer Communications & Table Actions

- **Multi-Mode WhatsApp Order Messaging (`orders.whatsapp`)**:
  - Upgraded `OrdersModule.whatsapp_` to support 4 customer operational messaging modes:
    - `confirm`: COD verification and address confirmation request (`reply YES to confirm`).
    - `dispatch`: Shipment dispatch notification with courier partner, tracking/AWB number, HTTPS tracking link, and COD cash-ready reminder.
    - `delivered`: Delivery completion confirmation and customer feedback/review request.
    - `delay`: Courier delay, failed attempt, or delivery reschedule assistance notice.
  - Interactive modal (`openWhatsappOrderModal`):
    - 4-tab template switcher, customer WhatsApp phone input with live override, dynamic message preview, copy-to-clipboard, and direct WhatsApp launch.
  - Added 1-click `💬 WhatsApp` button directly on every order row in the main Orders directory table.
  - Connected interactive modal to both the COD confirmation step modal and the order details drawer.
- **Tests & Verification**:
  - Expanded unit tests in `tests/orders.test.mjs` verifying multi-mode message generation and phone overrides; 20/20 tests pass cleanly including browser tests. Rebuilt `localindex.html` (428 KB).

## 0.1.1 — 2026-11-13

- **Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`):** `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 20/20 tests passing.

## 0.1.0 — 2026-11-12 (first build; published as a Preview template)

- **Generated** with the kit (`create-app.mjs --blueprint inventory`, choices in `../app.json`). Then **consolidated** into the repository's 2-file layout:
  - framework sections from `shared/kit/core/` (identical: `npm run shared:check`);
  - the kit's `Inventory.gs` unchanged;
  - Config, Schemas and AppRoutes on Inventory Manager's consolidated pattern. The generator's framework code is a different kit version (its `setupDatabase` calls `pinAppIds_()`, which `shared/` lacks).
  - Removed: the generator's multi-page files (`AppShell`, `Page*.html`, `UiKit`, `Sidebar`), its `BRIEF.md` (generic inventory brief) and its `AGENTS.md` (absolute paths). Replaced by `AGENTS.md`, `README.md` and `docs/`.
- **Orders.gs**, the product layer:
  - orders with sequential numbers (`ORD-00001`) and server-side totals;
  - customers saved by phone;
  - COD confirmation with attempts;
  - status rules;
  - stock taken at packing and returned on cancel/RTO/return through `InventoryModule.adjust_`;
  - courier/AWB/https tracking link;
  - COD remittance (all-or-nothing);
  - dashboard, insights, committed stock;
  - WhatsApp click-to-chat messages;
  - a daily digest (`ordersDailyDigest`, 09:00, once per day, the `followup` notification event).
- **Schemas:** internal `Orders` and `OrderEvents` tables replace the kit's generic Orders table.
- **Sample data:** 6 products, 10 orders in every stage. Phones start +91 55… (no Indian mobile number does); e-mails @example.com.
- **Template-safe defaults:** `APP.BRAND.COMPANY_NAME` and `SUPPORT_EMAIL` are empty. The store name comes from Store settings, and WhatsApp texts say "our store" until it is set.
- **Index.html:** a single-page app with Orders, COD remittance, Insights, Products & stock, Customers and Store settings. It is phone-friendly (the next action sits under the status on small screens), every value is escaped, and opened as a plain file it says it is not connected.
- **Tests:** 20/20 (kit smoke 5, orders 11, headless Chrome 1, local preview 3).
- **Published** as a Preview template with `deployment/scripts/publish-template.mjs`:
  - folder *01 Online Stores & D2C Brands*;
  - Sheet and folder shared by link;
  - the copy link checked signed out;
  - pushed from uncommitted code (`ef0b61a+dirty`).
