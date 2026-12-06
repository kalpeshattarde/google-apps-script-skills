# CHANGES — AKcelerateHQ Gym & Studio Membership Manager

## 2026-11-19 — v0.4.0: the studio's own UPI ID and name in messages, no invented offers; receipts issued once; numbers that do not repeat (not yet in the published template)

**Why:** the pass before the app goes on sale read every message it sends members and every money record it keeps.
- **The renewal reminder sent every member to pay the UPI ID "fitnessstudio@hdfcbank"**, written into the app, and promised "zero registration charges" and "7 days complimentary bonus extension". A member who paid would have paid a stranger. Now it gives the studio's own UPI ID (the Script Property `UPI_PAYMENT_VPA`, as in Tenant Lease) or no UPI line, and no privilege.
- **The win-back message promised a 20% rebate, a 15-day free extension, a free training session with a body-composition scan and no re-joining fee**: none of them set up by any studio. Now it invites the member back, with no offer; a studio adds its own before sending.
- **Messages named the app, not the studio** ("Greetings from AKcelerateHQ Gym & Studio Membership Manager"); the receipt also told every payer "Your membership pass is active!" whatever the pass. Now the studio's name (⚙ Business settings) and no claim about the pass.
- **Receipts could be rewritten:** `membership.payments.save` with an id changed a paid receipt's amount, date or member (the page has no edit; the route did). It also accepted no member, zero, the page's own invoice number and status, and a pass code typed as the form asks (SUB-2026-004) was stored as if it were an id, so the payment was linked to nothing. Now a receipt is created once (an id is refused), for a known member, above zero, dated today or earlier, numbered by the app, status Paid; a pass is found by its code or id and must be the member's own.
- **Numbers repeated:** invoice and pass numbers were the count of rows plus one, so a removed row made the next number repeat one already issued. Now the highest number of the studio's year plus one, inside the lock.
- **The morning briefing's description** said "dues"; it reports collections. Corrected.
- **Tests:** new `tests/money.test.mjs` (3: messages, receipts, numbers; all 3 fail on v0.3.0: checked); three older assertions of the invented texts changed. Not checked live; existing copies need no setup step. Set `UPI_PAYMENT_VPA` (Extensions, Apps Script, Project Settings, Script properties) for the UPI line.

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Studio briefing** (every day at 08:00).
- **New for this trade:** **Memberships ending soon** (every Monday at 09:00); **Lapsed members to win back** (every Thursday at 10:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt. Birth dates on the members page showed as timestamps, and subscription, payment and renewal dates were a day early.

## 2026-11-15 — v0.3.0: a door check that decides (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. At a gym's front desk the problem is the door: who may go in, on which pass, and why not. This app recorded everyone as "Checked In".

**Fixed**
- **An expired pass, or no pass at all, still got in.** Check-in recorded the visit and only showed a warning afterwards ("Please renew before entering"). Now a member without a valid pass is not checked in: the desk sees **Do not let in** and the reason, and nothing is recorded.
- **Class and PT packs were unlimited.** Plans had a session count ("10 classes", "24 PT sessions") that nothing used up. Each visit on a pack now uses one session; the desk sees "7 of 10 sessions left", a warning for the last ones, and the member is stopped when the pack is used up.
- **A freeze never ended.** A frozen pass stayed "Frozen" forever, and the member was told "expired, renew". A freeze now has a last day: after it the pass works again by itself. **Unfreeze** brings back a member who returns early and takes the unused freeze days off the end date again. An expired or cancelled pass cannot be frozen.

**Added**
- **Door check** at the check-in station: as soon as the desk finds a member, the app says **Let in** (with the pass and its end date, and sessions left) or **Do not let in** (no pass yet, ended on…, starts on…, frozen until…, all sessions used), with the fix next to it: Issue a pass / Renew / Sell a new pack / Unfreeze. **Check In Now** only appears when the pass is valid. Server route `membership.door.check` (any signed-in role; it records nothing).
- **The right pass for the room:** a member with an unlimited membership and a PT pack uses a PT session only in the PT Studio, and the membership on the gym floor.
- **Let in once:** desk staff can still let someone in without a valid pass (a trial agreed by the manager, a day fee paid at the desk) by writing why. The visit is recorded as "Let in without a valid pass", with the reason and their e-mail.
- **Upgrading an existing copy:** two new columns (`Subscriptions.frozenUntil`, `Attendance.subscriptionId`). Run **Set up database sheets** once from the sheet menu; it adds them.

**Tests:** `tests/door.test.mjs` (5, all failing on v0.2.0: checked); the old check-in test now expects an expired pass to be stopped; the browser test follows the desk (refused with the reason, let in once with a written reason, a valid pass gets the green light). 24/24. Local fakes and headless Chrome only: not checked with a barcode scanner or a live deployment.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.2.0)

- **Digest:** `membershipDailyDigest_` was never scheduled, and it built the summary and returned `sentTo` without sending anything. It is scheduled now (public handler `membershipDailyDigest`, 08:00). It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing.
- **Public handler returns only the outcome (security):** `membershipDailyDigest()` returned the dashboard summary (members whose passes expire, by name) to its caller. Any visitor to the app's page can call a function without a trailing `_` (`google.script.run`), and it runs with the owner's rights. It now returns only `{ sent, reason }`; the app's tests read the details from the private function. Checked by the digest test in `tools/tests/kit-apps.test.mjs`.
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added `NotificationPrefs`, `Credentials`, `Sessions`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Members, Plans, Subscriptions, Payments, Attendance.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.0] - 2026-11-13
### Added
- Initial core build of `AKcelerateHQ Gym & Studio Membership Manager` (`membership-manager`).
- 2-file Apps Script architecture: `src/Code.gs` and `src/Index.html` with `src/appsscript.json`.
- Modern athletic emerald green gradient visual styling with glassmorphic top bar, 6 color-coded KPI indicator strips, and responsive navigation.
- 1-Click Desk Check-In Console with barcode/phone quick lookup, zone gating, and 30-minute duplicate throttle anti-passback protection.
- Member Directory with comprehensive health and medical injury alert profiles.
- Plans grid with flexible session packs and unlimited duration passes.
- Subscription passes with automated expiry calculation, fee recording, and pass freeze/suspension extension.
- Payment ledger with 1-click WhatsApp tax receipt generator.
- 14-Day Renewal Radar and Lapsed Member Win-Back Center with pre-filled WhatsApp offer drafts.
- Automated daily 8 AM operations briefing digest (`membershipDailyDigest_`) with script lock and lease protection.
- Full test suite: `app.test.mjs`, `membership.test.mjs`, `localindex.test.mjs`, and `index.browser.test.mjs` (19/19 passing).
- Offline browser preview `localindex.html` with IndexedDB persistence and role switcher.
- Registered in monorepo manifest (`deployment/manifests/apps.json`), catalog (`deployment/templates/catalog.json`), and CI workflows.
