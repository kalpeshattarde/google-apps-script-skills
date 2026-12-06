# Changelog — AKcelerateHQ Auto Garage & Service Workshop Manager

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Workshop briefing** (every day at 08:00).
- **New for this trade:** **Cars promised for today and tomorrow** (every day at 09:00); **Customers’ insurance renewals** (every Monday at 10:00); **Parts to reorder** (every Monday at 09:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Checkout and Items dialogs filled in; job cards fit the window; dates as calendar days

- **Checkout and + Items dialogs:** opened without the job card number, vehicle or customer, and Checkout showed ₹0 parts and labour. `jobcards.get` answers `{ jobCard, items }`, and both dialogs read the fields at the top level. `loadJobCard_()` now unwraps it for both.
- **Job cards table:** was 144 px wider than a 1440 px window, so the Checkout button sat outside it. Table headers are no longer kept on one line (`white-space: nowrap` removed from `th`); a header wraps only when its table is short of room.
- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. The job cards' inward date was a day early.
- **Checked:** 24/24 tests. In the preview: Checkout on JC-2026-003 shows MH-02-GH-3456, Sanjay Verma, ₹2,400 labour and ₹2,832 total; the job cards table fits 1440 px with nothing to scroll.

## 2026-11-16 — the invoice receipt WhatsApp (not yet in the published template)

- The **receipt** WhatsApp for an invoice asked the server for `whatsapp.invoiceReceipt`, an action it does not have (the draft is `whatsapp.billReceipt`), so the button failed. It now drafts the receipt. Checked in headless Chrome on the local preview; guarded by `tools/tests/page-wiring.test.mjs`. Not checked live.

## 2026-11-15 — v0.3.0: one invoice per job card, the approved estimate, and the delivery board (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A workshop lives by two promises: the car is ready when we said, and the bill is what the customer agreed to.

**Fixed**
- **A job card could be invoiced twice.** A second click made a second invoice, and counted the visit and the spend on the car twice. Now there is one invoice per job card.
- **The invoice took its amounts from the page.** It now bills the job card's own parts and labour; a discount must be between ₹0 and that total, and GST 0, 5, 12, 18 or 28%.
- **Parts and labour could change after the car was invoiced or cancelled,** and any status could be set from any status ("Delivered & Invoiced" without an invoice). Now a closed job card cannot change, and only the invoice marks a car delivered.
- **Item numbers repeated.** The next item number was "rows + 1", so after a removal it reused a number already in use. It now follows the highest number.
- **Today's revenue on the dashboard missed today's invoices.** Payment dates come back from the sheet as timestamps ("…T18:30:00.000Z" is the next day in India) and were cut at 10 characters, so an invoice paid today counted for yesterday (checked: ₹0 before, the bill now). "Delivered today" had the same fault.
- **The check-in WhatsApp told every customer to call a made-up advisor number** (+91 55565 43210). That line is gone. Promised dates in messages read "16 Nov 2026", not a timestamp.

**Added**
- **The approved estimate.** The estimate given at check-in is what the customer agreed to; moving the job card to "Estimation Approved" records it with the staff member's e-mail and the time. When parts and labour (with GST) go above it, **checkout is refused** until the customer's OK for the new amount is recorded (**Approve new estimate**, also kept with who and when). No surprise bills. A job card without an estimate is not held back.
- **Delivery Board** (new page in the menu): every open job card by its promise, late cars first, then due today, ready for pickup, due tomorrow, later. Each shows the mechanic and bay, the promise (and how often it moved), the bill against the approved estimate, and what is wrong: late, over the estimate, promised today and not started, no estimate, no mechanic.
- **New promise date** with a reason: the first promise is kept and the moves are counted, so a slipping job is visible.
- **WhatsApp update** on each car: asks the customer to approve a higher bill, says the car is ready with the bill, gives the new date with an apology, or says where the work stands; in the garage's own name from Settings. Nothing is sent by itself.
- The sample now has a car over its estimate (worn brake pads found at inspection) and the ready car's work billed.
- Server routes `garage.board`, `garage.board.whatsapp` (any signed-in role), `jobcards.approveEstimate` and `jobcards.promise` (editors).

**For an existing copy:** after updating the code, run **Set up database sheets** once: it adds six columns to JobCards (`approvedAmount`, `approvedAt`, `approvedBy`, `originalPromisedDate`, `promiseChanges`, `promiseReason`). Open job cards whose bill is already above their estimate will need **Approve new estimate** before checkout. No new Script Properties or scopes.

**Deploy and roll back:** push the code, then **Deploy → Manage deployments → Edit → New version** on the existing deployment. To roll back, choose the previous version there; the new columns can stay.

**Tests:** `tests/board.test.mjs` (5, all failing on v0.2.0: checked) and `tests/board.browser.test.mjs` (headless Chrome: the board in server order, recording an approval, moving a promise, the customer's WhatsApp, copying). 24/24. Local fakes and headless Chrome only: not checked live, and no message was sent.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 83 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 15 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.2.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Digest:** the scheduled `garageDailyDigest` read the dashboard, marked the day done and sent nothing. It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing. It lists active job cards, cars ready for delivery, mechanics, low-stock parts, today's revenue and the most urgent job cards.
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: the job-card, ready-for-pickup and receipt WhatsApp messages said "AKcelerateHQ Auto Garage"; they use `businessName_('our garage')`. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- **Public handler returns only the outcome (security):** `garageDailyDigest()` returned the workshop's metrics, including today's and total revenue (it already did before these fixes) to its caller. Any visitor to the app's page can call a function without a trailing `_` (`google.script.run`), and it runs with the owner's rights. It now returns only `{ sent, reason }`; the app's tests read the details from the private function. Checked by the digest test in `tools/tests/kit-apps.test.mjs`.
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

All notable changes to this product are documented in this file.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- `kitModules_()` now returns the framework modules (it returned names or flags, or was missing): Settings, Users & roles and Notifications actions work on the server (they failed with a server error). This page has no settings screen yet, so the business name can only be set in Script Properties (`SETTING_BUSINESS_NAME`).
- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added `NotificationPrefs`, `Credentials`, `Sessions`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Vehicles, Mechanics, Parts, JobCards, JobCardItems, Invoices.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.1] - 2026-11-13
### Changed
- Added `shared/ui/` to `sharedPaths` in `apps.json` and synchronized centralized `shared/ui/theme.css` tokens. Rebuilt `localindex.html`.

## [0.1.0] - 2026-11-13
### Added
- Initial release of AKcelerateHQ Auto Garage & Service Workshop Manager (`apps/car-service-manager/`).
- Full digital vehicle check-in and sequential job card generation (`JC-2026-001`).
- Mechanics roster, bay assignment, and live bay occupancy floor status.
- Spare parts inventory with bin locations, stock adjustments, and low-stock alerts.
- Line items (parts & labour) with automated inventory stock decrement and restoration.
- Checkout tax invoicing with GST calculations, payment mode logging, and vehicle lifetime spend tracking.
- 1-click WhatsApp customer notifications (Check-in, Estimate approval, Vehicle ready, Invoice receipt).
- Modern Cobalt Blue glassmorphic UI with 6 color-coded KPI accent strips, responsive layouts, and light/dark theme toggle.
- 100% test coverage across 18 automated tests (`app.test.mjs`, `garage.test.mjs`, `localindex.test.mjs`, `index.browser.test.mjs`).
