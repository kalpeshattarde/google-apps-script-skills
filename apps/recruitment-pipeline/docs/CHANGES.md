# CHANGES — AKcelerateHQ Recruitment Pipeline

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Recruiter briefing** (every day at 08:00).
- **New for this trade:** **Tomorrow’s interviews** (every day at 17:00); **Replacement guarantees ending** (every Monday at 10:00); **Placement fees overdue** (every Monday at 11:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. Upcoming interviews left out today's.

## 2026-11-15 — copy buttons say "copied" only when something was copied (not yet in the published template)

- The **Copy** button in the three WhatsApp dialogs said "copied" without waiting for the browser. When the browser refuses (it can inside Google's app frame), the clipboard kept whatever was copied before, and staff could paste that, perhaps another client's message, into this client's chat.
- Now: the browser's clipboard first; if it refuses, the older copy command on the selected text; if that fails too, the text stays selected and the message says to press Ctrl+C.
- Checked in headless Chrome on the local preview (refused, older command, allowed). `tools/tests/clipboard.test.mjs` now fails on any copy button in any app that does not wait. Not checked live.

## 2026-11-15 — domain workflows: 1-click WhatsApp interview invites, job offers, and client feedback chase

- Added `recruitment.whatsapp` route in `RecruitmentModule` supporting 3 recruiter workflows:
  - `interview`: Generates candidate interview schedule WhatsApp with round name, date, time, mode, meeting link, and interviewer name.
  - `offer`: Formats job offer announcement with position, client company, offered CTC, and joining date.
  - `client_chase`: Recruiter follow-up with client hiring manager for candidates awaiting feedback > 3 days.
- In `Index.html`:
  - Added 1-click `💬 WhatsApp` buttons across Overview (upcoming interviews radar), Candidate Pipeline, and Interviews views.
  - Added dedicated modals with copy-to-clipboard, auto-phone formatting (`+91...`), and direct `Open WhatsApp` (`https://wa.me/...`) links.
- Added automated unit tests in `tests/recruitment.test.mjs` verifying interview invite, offer announcement, and client chase message generation. Rebuilt `localindex.html`. All 14 tests pass.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users.
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Clients, Openings, Candidates, Applications, Interviews, Placements.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- The staff list action returns names and e-mails only (it returned every user with their role, and failed for non-admins once the user list became admin-only).
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.0] - 2026-11-13

### Added
- Initial release of AKcelerateHQ Recruitment Pipeline (`apps/recruitment-pipeline/`).
- Consolidated 2-file architecture (`src/Code.gs` + `src/Index.html` + `src/appsscript.json`).
- Core feature module `Recruitment.gs` with full operations:
  - Client companies management with fee percentage and replacement guarantee days.
  - Job openings management with budget CTC, experience bracket, positions count, and skill tags.
  - Candidate talent pool management with current/expected CTC, notice periods, and resume links.
  - Multi-stage application pipeline (Sourced to Joined) with duplicate prevention.
  - Automated placement billing record generation on joining with exact fee calculation and guarantee expiry date.
  - Interview scheduling, outcome tracking (Pass/Fail/Hold), rating, and feedback.
  - Recruiter daily 8 AM digest `recruitmentDailyDigest_` with lease protection.
- Accessible SPA frontend with light/dark theme, mobile responsive navigation, KPI cards, and modals.
- Comprehensive test suite (13/13 tests passing: smoke, domain, local preview, and headless Chrome browser).
- Local preview `localindex.html` built via `tools/build-localindex.mjs`.

### Changed
- UI styling overhaul: Replaced flat, basic cards with modern executive gradient aesthetics:
  - Added gradient hero banner (`--hero-grad`) in Overview with quick action buttons.
  - Multi-stop gradient accent indicator bars on top of each of the 6 KPI cards (Indigo, Emerald, Sky, Amber, Teal, Violet).
  - Hover lift (`translateY(-3px)`) and subtle elevation glows on cards and Kanban items.
  - Pill-shaped gradient status chips with refined borders.
  - Glassmorphic top bar with sticky positioning and backdrop filter blur.
  - Rebuilt `localindex.html` and verified green on all 13 tests.
