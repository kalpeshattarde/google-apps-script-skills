# CHANGES — AKcelerateHQ Photography & Studio Shoot Manager

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Shoot briefing and gear alert** (every day at 08:00).
- **New for this trade:** **Tomorrow’s shoots** (every day at 18:00); **Balances to collect** (every Friday at 16:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. Shoot and payment dates were a day early.

## 2026-11-16 — v0.2.0: one booking per photographer per day, no invented payments, and the Date Book (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A studio's first answer to every enquiry is "are you free on my date?", and its income is the advance it actually received.

**Fixed**
- **A blank advance was recorded as 30% paid, with a "Paid" receipt.** Only money received is recorded now; the package fee is required and the advance cannot be more than it.
- **A photographer could be booked twice on the same day.** A second booking for the same photographer on the same date is refused with the first booking's details; staff can still book a second, shorter shoot that day on purpose ("Book anyway"). Moving a shoot onto a booked day is checked too.
- **The general update could change the stage** and skip the "paid before delivery" check. The stage moves only through its own action.
- **Any editor could deliver an unpaid shoot** with a hidden switch. Delivering on credit is now an admin's decision with a written reason, kept on the shoot with their e-mail and the date.
- **Dates were read a day early** (they come back from the sheet as timestamps), and booking, payment and gear numbers were taken outside the lock.
- **On a phone, the top bar pushed "+ New Shoot" off the screen.** It now wraps.

**Added**
- **Date Book** (new tab): every booked day in the next 45 days with its shoots (photographer, client, call time, venue) and the photographers still free; **Is a date free?** answers an enquiry in one step. Shoots in the next 2 days whose gear is not checked before leaving are flagged.
- Server route `shoots.dateBook` (any signed-in role). The team is the photographers named on bookings.

**For an existing copy:** no new columns, Script Properties or scopes. Shoots booked before this version keep their recorded advance; check any booked with a blank advance (it was recorded as 30% paid).

**Deploy and roll back:** push the code, then **Deploy → Manage deployments → Edit → New version** on the existing deployment. To roll back, choose the previous version there.

**Tests:** `tests/datebook.test.mjs` (4, all failing on v0.1.0: checked) and `tests/datebook.browser.test.mjs` (headless Chrome: the Date Book, "is a date free?", the same-day question before a second booking). The older delivery test now gives a reason. 21/21. Local fakes and headless Chrome only: not checked live.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** The page put names, notes and other typed text straight into its tables as HTML. A name containing markup (for example an image tag with an error handler) ran as code in the browser of whoever opened the page, with that person's permissions: anyone allowed to add a record could use it against the owner. A name with an apostrophe (D'Souza) also broke the row's buttons.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 65 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 15 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.1.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: booking, proofing and delivery messages said "AKcelerateHQ Photography Studio" (also the digest heading and `APP.BRAND.COMPANY_NAME`); they use `businessName_()`, and the company name is blank. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.1.0)

- `kitModules_()` now returns the framework modules (it returned names or flags, or was missing): Settings, Users & roles and Notifications actions work (they failed with a server error); the page's settings screen can save the studio name again.
- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added all four besides `Users`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Shoots, GearChecklists, ShotLists, ProofingGalleries, MilestonePayments.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Sample e-mail addresses moved to the reserved `example.com` domain, so nothing can be e-mailed to a real company or person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## 2026-11-14

- Initial product build and automated verification (16/16 tests passing, 0 skipped).
- Consolidated backend `src/Code.gs` with `PhotoModule`, sequential IDs (`SHT-YYYY-NNN`, `GEAR-NNN`, `SHOT-NNN`, `GAL-NNN`, `PMT-YYYY-NNN`), 3-tier milestone payments engine, gear checkout checklists, location shot lists, proofing quota lock, and morning 8 AM operations digest trigger.
- Standalone SPA frontend `src/Index.html` with Aurora shared theme, 6 KPI cards, 7 tabs, modal dialogs, and synchronous plain-file detection.
- Local preview `localindex.html` built (384 KB).
- Registered in monorepo manifest `deployment/manifests/apps.json`, catalog `deployment/templates/catalog.json`, and GitHub Actions workflows.
