# AKcelerateHQ Coaching Academy Manager — Changelog

Newest first. Factory log: [../../../docs/CHANGES.md](../../../docs/CHANGES.md).

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Mark overdue fees** (every day at 06:00; updates records).
- **New for this trade:** **Fees to collect this week** (every Monday at 09:00); **Admission enquiries waiting** (every day at 10:00); **Batches starting soon** (every Monday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-19 — security: the generic records.* routes no longer write fees, batches, students, enrolments, attendance, grades or admissions (not yet in the published template)

- **The problem:** the framework's generic `records.*` routes write any table that is not marked internal, to anyone the table allows. Any editor could therefore mark a fee instalment paid at ₹0, change a grade or an attendance mark, or enrol a student straight through `google.script.run`, past the app's own rules and without a trace.
- **The fix:** `Admissions`, `Enrollments`, `ClassAttendance` and `Grades` are internal (the page never used `records.*` for them). `Payments`, `Batches` and `Customers` stay listed through `records.list` (the page reads them), but only an admin may write them through `records.*`. The fee routes (`fees.generate`, `fees.recordPayment`, editor role) now write instalments without the caller's context, as the shared payments module does, so they keep working for editors.
- **Checked:** new `tests/backdoors.test.mjs` (an editor is refused through `records.*`, the page's lists still work, an editor still records a fee; fails on the previous code: checked); 32/32; the fleet guard no longer lists this app. Local fakes, not live.

## 2026-11-17 — Class attendance works; dates as calendar days

- **Class attendance tab:** said "No students enrolled to mark attendance" for every batch. The page read `res.attendance`, but `class.attendance` answers a list of the marks already saved that day (and a day nobody has marked has none). The page now loads the batch roster and that day's marks together and lists every enrolled student with their saved mark (Present when unmarked).
- **Save attendance:** sent nothing. The rows were read with the arguments of `$$` swapped, and each row's email came from `studentId`, which enrollments do not have. Both fixed; the rows carry `studentEmail`.
- **After saving:** the page called `loadKpis()`, which did not exist, so every save ended in a "loadKpis is not defined" error. The KPI refresh is now that function (also called on load). The Avg attendance card showed 100% when every mark was Absent (`0 || 100`); it shows 0%.
- **Late status saved:** The `ClassAttendance` schema now includes `status` (`Present`, `Absent`, `Late`) and `studentName`. Marking a student Late persists "Late" in the sheet and re-loads with the Late radio checked (while still counting towards attendance as attended). `setupDatabase()` automatically adds the missing `status` and `studentName` columns to the `ClassAttendance` sheet without touching existing rows. It must run once after updating an existing install (app menu → **Set up database sheets**): until then the attendance tab, the KPI cards and the student profile stop with "Column "status" is missing". New copies run it as their first step.
- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.
- **Checked:** 31/31 tests. In the preview: the tab lists the batch's three students; marking one Absent and saving keeps it after reopening the tab, with no error.

## 2026-11-15 — Domain Elevate: Multi-Mode 1-Click WhatsApp Parent Communications & Roster Actions

- **Multi-Mode 1-Click WhatsApp Parent Fee Reminders (`fees.whatsapp`)**:
  - Automatically formats pre-drafted click-to-chat WhatsApp messages to parents for single installments or total outstanding fees.
  - Interactive modal (`openWhatsappFeeModal`) with 3 communication modes: `⏰ Fee Reminder` (gentle installment due), `🚨 Overdue Notice` (urgent overdue demand with days overdue), and `🧾 Fee Receipt` (payment cleared acknowledgment).
  - Contextual message includes student name, batch name, installment number, due date, outstanding amount, and UPI ID payment instructions.
  - Direct phone number override field and copy-to-clipboard button.
  - Added 1-click `💬 WhatsApp` button and `✓ Paid` action button into the Fees & Payments view table.
- **Multi-Mode Student Absenteeism & Attendance WhatsApp Alert (`class.absentAlert`)**:
  - Automatically formats WhatsApp alert to parents from the attendance register.
  - Interactive modal (`openWhatsappAbsentModal`) with 3 communication modes: `🚨 Absent Alert` (unexcused absence check-in), `⏰ Late Arrival` (reporting late to class notice), and `🌟 Good Attendance` (consistency & participation appreciation).
  - Direct parent phone override field, copy-to-clipboard button, and one-click WhatsApp web dispatch.
  - Added 1-click `💬 Alert Parent` action button directly on the daily class attendance roll call roster.
- **Tests & Verification**:
  - Added unit tests in `apps/coaching-academy-manager/tests/fees.test.mjs` and `apps/coaching-academy-manager/tests/classes.test.mjs` verifying multi-mode message generation, phone overrides, and status tracking; 31/31 tests pass cleanly. Rebuilt `localindex.html` (443 KB).

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.8.0)

- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## 2026-11-13 — Spreadsheet dialog fix (`shared/kit/core/WebApp.gs`)

- `showDialog()` now initializes `boot.user`, `boot.timeZone`, and `html.baseUrl` identical to `renderPage_`, ensuring users opening the app via the spreadsheet menu are recognized with their active role instead of seeing an unauthorized error banner. Rebuilt `localindex.html`. 29/29 tests passing.

## 2026-11-07 — Framework modules now come from `shared/`

- The framework sections of `src/Code.gs` are copies of [shared/kit/](../../../shared/README.md): Db, Api, Auth, Validate, Utils, Log, Triggers, WebApp, Accounts, Notifications, People, Settings, Messaging and Branding, plus Jobs and Payments.
  - Change them only in `shared/`, then run `npm run shared:sync` from the repository root.
  - `npm run validate` fails on a hand-edited copy. What changed in it: [shared/CHANGES.md](../../../shared/CHANGES.md).
- This app's page list (`PAGES`) moved from the WebApp section to its Config section, unchanged. The spreadsheet menu's title now comes from `APP.MENU_LABEL` ('Academy'), so it reads as before.
- **Removed "Open app sidebar"** from the spreadsheet menu. It opened `Sidebar.html`, which this app does not have, so it could only fail.
- The page data now includes the business time zone (`timeZone`), as in every kit app. This app's page does not use it yet.
- Notifications: Sales CRM's `followup` event is now in the shared list of notification types. This app never sends it, and no page shows the list.
- Tests: 29/29 pass, browser tests included. Not live-tested.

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
- **29/29** tests pass. `localindex.html` rebuilt; the preview now also refuses Date arguments in calls, like Google does.
- Found in the [Sales CRM security review](../../sales-crm/docs/SECURITY-REVIEW.md) (item C).

## 2026-11-07 — Attendance defaults to the right day

- `localDate()` replaces `toISOString().slice(0, 10)` for the attendance date and a default start date. Before, attendance marked in India before 05:30 defaulted to **yesterday** (the UTC day). Guarded by `npm run validate` (a page that takes a date from `toISOString()` now fails the apps check).

## 2026-11-06 — Renamed to AKcelerateHQ Coaching Academy Manager and moved to `apps/coaching-academy-manager/`

- **Name:** CoachFlow → **AKcelerateHQ Coaching Academy Manager**: the default app name (titles, menus, e-mails), the page title, the sidebar (short name + "by AKcelerateHQ") and the docs. Each client can still set their own name in **Settings → Branding**.
- **Folder and app ID:** `coachflow/` → `apps/coaching-academy-manager/` (moved with `git mv`, so the history follows). GitHub secret names now start with `COACHING_ACADEMY_MANAGER_` instead of `COACHFLOW_` (none had been created yet).
- **Standard layout:** added `app.config.json` (copied from `src/appsscript.json`: scopes, web-app settings) and `config/` (Script Property names, per-environment notes).
- Stored keys and data formats are unchanged.
- `localindex.html` rebuilt. Older entries below keep the old name, as written at the time.

## v0.7.0 — 2026-10-21 — Local preview (localindex.html) + clear "not connected" message

- **`localindex.html`** (generated by `tools/build-localindex.mjs` at the repo root): the production `src/Index.html`, rendered by the real `doGet`, plus `src/Code.gs` running in the browser on this folder's own fakes (`tests/lib/gas-mocks.mjs`).
  - Prefilled by `seedSampleData()`, signed in as admin, with editor and viewer switchable.
  - Data saved in localStorage; emails captured to an outbox; outgoing HTTP blocked; placeholder PDFs.
  - It's a local preview, not proof of live behaviour.
- **`src/Index.html`** opened without Apps Script now shows one clear banner pointing to `localindex.html`, instead of the cryptic "Google Apps Script API runner not available" (or made-up data).
- Tests: `tests/localindex.test.mjs` checks that the file matches `src/` (fails when stale), drives it from disk in headless Chrome (sample data, admin, zero failed calls, saved changes, server-enforced viewer role, reset), and checks the plain-file banner. **28/28 pass.**

## v0.6.0 — 2026-10-20 — Attendance summary route & Batches KPI dashboard

- Added `class.summary` route to `src/Classes.gs`: computes active student count and overall/batch attendance percentage.
- Added top KPI strip on `PageBatches.html`: Active Batches, Enrolled Students, Month Collections (integrated with `payments.summary`), and Average Attendance Rate.
- Added unit test in `tests/classes.test.mjs` verifying active student counting and attendance rate calculation.
- Tests: **20/20 pass** (18 local + 2 headless-browser CDP tests).

## v0.5.0 — 2026-10-20 — Batches & Admissions pages + browser verification

- Added `PageBatches.html`: coaching batch management, student roster listing, one-click student enrollment (`batches.enroll`), fee plan generation (`fees.generate`), student fee drawer (`fees.forStudent`), and class date attendance marking (`class.mark`, `class.attendance`).
- Added `PageAdmissions.html`: student enquiry tracking across pipeline tabs (`New`, `Contacted`, `Trial`, `Admitted`, `Declined`), new enquiry capture modal (`admissions.submit`), status updating (`admissions.setStatus`), and direct batch admission (`admissions.admit`).
- Renamed user-facing copy on `PageCustomers.html` and `KitPages.gs` from "Customers" to "Students".
- Registered `Batches` and `Admissions` in `WebApp.gs` `PAGES`; set `APP.HOME_PAGE = 'Batches'` in `Config.gs`.
- Added headless-browser tests via CDP driver for both Batches (`batches.browser.test.mjs`) and Admissions (`admissions.browser.test.mjs`).
- Tests: **19/19 pass** (17 local + 2 headless-browser). Real Google account deployment remains unverified.

## v0.4.0 — 2026-10-20 — Admissions (enquiry → trial → admit)

- `src/Admissions.gs` (`AdmissionsModule`, registered in `kitModules_()`): `admissions.submit` (public, role 'none' — strict validation, minimal `{id,status}` receipt), `admissions.list`, `admissions.setStatus` (Contacted/Trial/Admitted/Declined), `admissions.admit` (enrols into a batch via `ClassesModule` and marks Admitted). New `Admissions` table.
- `tests/admissions.test.mjs` — public submit as role 'none' + staff visibility, name/contact validation, admit→enrol, no double-admit.
- Tests: **16/16** (was 12/12). Note: public submit needs a captcha / rate-limit before open-web exposure.

## v0.3.0 — 2026-10-20 — Fee plans (instalments on the kit Payments table)

- `src/Fees.gs` (`FeesModule`, registered in `kitModules_()`): `fees.generate` splits a batch fee into N **penny-exact** instalments written as `Payments` rows (so the kit's `payments.record` / daily `markOverduePayments` / reminders take over); `fees.forStudent` lists a student's instalments with the **computed** outstanding. Dup-guarded per student+batch.
- `tests/fees.test.mjs` — penny-exact split summing to the total, outstanding drops when an instalment is paid, double-generation guard, missing-batch guard.
- Tests: **12/12** (was 8/8).

## v0.2.0 — 2026-10-20 — Coaching core (batches, enrollment, attendance)

- `src/Classes.gs` (`ClassesModule`, registered in `kitModules_()`): `batches.enroll` (refuses duplicate active enrollment), `class.mark` (attendance upsert — one row per student+batch+date), `class.roster`. Tables Batches, Enrollments, ClassAttendance.
- `tests/classes.test.mjs` — enroll + roster, duplicate guard, missing-batch guard, attendance upsert.
- Tests: **8/8** (was 4/4).

## v0.1.0-skeleton — 2026-10-20 — Scaffold

- Generated with `tools/create-app.mjs`, base `starter`, pages `Customers, Payments, Notifications, Users, Settings, Logs` (home Customers), auth `google`, locale `en-IN`, currency `INR`, timezone `Asia/Kolkata`, company AKcelerateHQ. Messaging-only; no required secrets.
- Reuses the kit `Payments` module + `Customers` (= students). **No coaching-specific logic yet** (batches/attendance/admissions deferred — see [CONTINUATION.md](CONTINUATION.md)).
- Tests: **4/4 pass**.
- Docs: CONTINUATION, CONTEXT, CHANGES. PRD = the spec at `../../docs/specs/03-coaching-classes.md`.
