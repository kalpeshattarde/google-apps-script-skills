# CHANGES — AKcelerateHQ Interior Project & Payment Tracker

## 2026-11-19 — v0.2.1: the stage-payment message gives the studio's own bank details, or none (not yet in the published template)

- With the Script Property `BANK_PAYMENT_DETAILS` unset, the WhatsApp stage-payment message fell back to the account 50200012345678, IFSC HDFC0001234 and UPI ID interiors@hdfcbank, written into the app. A client who paid would have paid a stranger. Unset now means no details: "Reply to this message and we will send you our payment details". The property is listed in README.md. Found by a fleet check of payment details in client messages. Test: `tests/payment-details.test.mjs`. Not checked live; existing copies need no setup step.

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Studio briefing** (every day at 08:00).
- **New for this trade:** **Client payments due** (every Monday at 09:00); **Vendor deliveries to chase** (every Monday at 10:00); **Snags still open** (every Thursday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-15 — copy buttons say "copied" only when something was copied (not yet in the published template)

- The **Copy** button in the stage-payment and site-update WhatsApp dialogs said "copied" without waiting for the browser. When the browser refuses (it can inside Google's app frame), the clipboard kept whatever was copied before, and staff could paste that, perhaps another client's message, into this client's chat.
- Now: the browser's clipboard first; if it refuses, the older copy command on the selected text; if that fails too, the text stays selected and the message says to press Ctrl+C.
- Checked in headless Chrome on the local preview (refused, older command, allowed). `tools/tests/clipboard.test.mjs` now fails on any copy button in any app that does not wait. Not checked live.

## 2026-11-15 — security and shared-module updates (in the Preview template since 2026-11-15, v0.2.0)

- **Public handler returns only the outcome (security):** `interiorDailyDigest()` returned the project summary (it already did before these fixes; the trigger runs the private `interiorDailyDigest_`) to its caller. Any visitor to the app's page can call a function without a trailing `_` (`google.script.run`), and it runs with the owner's rights. It now returns only `{ sent, reason }` (here `{ status, reason }`); the app's tests read the details from the private function. Checked by the digest test in `tools/tests/kit-apps.test.mjs`.
- Also, through `npm run shared:sync`: shared `Notifications.gs` gained `deliverDailyDigest_` and keeps line breaks in notification e-mails; shared `Branding.gs` gained `businessName_()`.
- Checked by this app's tests and `tools/tests/kit-apps.test.mjs`. Local fakes and headless Chrome only; nothing is live-verified.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users.
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Projects, BoqItems, Milestones, VendorOrders, SiteLogs, SnagItems.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- The staff list action returns names and e-mails only (it returned every user with their role, and failed for non-admins once the user list became admin-only).
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## 0.1.0 (2026-11-13)

### Added
- Initial build of Product #15: AKcelerateHQ Interior Project & Payment Tracker (`apps/interior-project-tracker/`).
- Strict 2-file architecture: `src/Code.gs` + `src/Index.html` + `src/appsscript.json`.
- Synced 14 framework modules from `shared/kit/core/` (Accounts, Api, Auth, Branding, Db, Log, Messaging, Notifications, People, Settings, Triggers, Utils, Validate, WebApp).
- Feature module `InteriorProjects.gs`:
  - Central project register with automatic `PRJ-XXX` sequence code generation.
  - Automatic 5-stage milestone generation based on agreed contract value.
  - Milestone stage payment receipts with balance due computation and friendly WhatsApp draft generator.
  - Detailed Bill of Quantities (BOQ) with trade categories, room tags, quantities, and unit rates.
  - Vendor Purchase Order management with trade categories and delivery tracking (`Ordered`, `Partially Delivered`, `Delivered at Site`, `Delayed`).
  - Daily site progress logs with workforce manpower count, trades on site, blocker notices, and Google Drive photos link.
  - 1-click WhatsApp daily site progress update generator for clients.
  - Pre-handover snag and punch list with room location, severity levels, vendor assignments, and resolution notes.
  - Daily 8 AM briefing digest (`interiorDailyDigest_`) with Script Properties lease protection.
- Frontend single-page app in `src/Index.html`:
  - 6 KPI summary cards (Active projects, Contract bookings, Collected, Stage dues pending, Vendor committed, Estimated gross margin).
  - Navigation tabs: Overview Radar, Projects, Milestones, BOQ Items, Vendor POs, Site Logs, Snags, Settings.
  - Light/dark theme toggle, responsive layout, accessible modal dialogs, and ARIA attributes.
- Standalone offline preview `localindex.html` (324 KB) generated via `tools/build-localindex.mjs`.
- Test suite with 18 tests passing:
  - `app.test.mjs`: Smoke, branding, role check, and setup function security guards.
  - `interior.test.mjs`: Project lifecycle, BOQ, stage payment receipts, vendor POs, site logs, snag resolution, and digest lease.
  - `localindex.test.mjs`: Offline preview runtime and source stamp integrity.
  - `index.browser.test.mjs`: Headless Chrome CDP end-to-end integration test with XSS injection check and 390px mobile responsiveness.
- Registered in monorepo manifest `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and GitHub Actions workflows (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).
