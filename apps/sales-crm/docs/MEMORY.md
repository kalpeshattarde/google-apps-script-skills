# AKcelerateHQ Sales CRM — Memory (facts, decisions, lessons, open items)

Durable facts worth carrying between sessions. Reasoning is in [CONTEXT.md](CONTEXT.md); the running log is [CHANGES.md](CHANGES.md).

## Facts

- **Product:** AKcelerateHQ Sales CRM, a Lead & Follow-up Manager. First AKcelerateHQ factory product.
- **Base:** kit blueprint `crm`, scoped to pages Pipeline, Customers, Tasks, Notifications, Users, Settings, Logs (Calendar dropped). Home = Pipeline.
- **A lead = an open `Deals` row** (stages New/Qualified/Proposal/Negotiation) linked to a `Customers` contact.
- **Follow-up fields:** `Deals.nextFollowUp` (date), `Deals.lostReason` (string ≤200).
- **Reminder engine:** `src/Code.gs` (section `Followups.gs`) → `FollowupsModule` (route `followups.due`) + global `leadFollowupReminders()` daily trigger (~08:00 `Asia/Kolkata`). Registered via `kitModules_()` in Config.gs.
- **Notification channel:** `NotificationsModule.notify(owner, 'followup', …)`; `followup` event added to Notifications.gs EVENTS (in-app + email default on).
- **Auth:** `AUTH_MODE = google`. App-account code present but inactive.
- **Scopes:** `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email`.
- **Tests:** `node --test "tests/*.test.mjs"` → **29/29 pass** (2026-11-07: logic on fakes + headless-browser tests: the SPA and the local preview). Node 24.20.0 on PATH; browser test needs Chrome/Edge (CDP harness in `tests/lib/cdp.mjs`).
- **Follow-up health dashboard:** Built on `PagePipeline.html` + `followups.summary` route: leading indicator metrics (total open, overdue, due today, no follow-up set), interactive quick-filtering, and visual card tags.
- **Unassigned due leads alerts:** Built into `leadFollowupReminders()` — notifies active admins of unassigned due leads so they are not silently orphaned, stamped with `lastReminderOn` for idempotency.
- **Reminder idempotency:** `Deals.lastReminderOn` (date, readOnly) is stamped after a reminder; the daily run skips leads already reminded today, so a manual re-run or double trigger-fire notifies nobody again (CODE.md A13; mirrors the kit's "one reminder per day").

- **Security review 2026-11-07:** [SECURITY-REVIEW.md](SECURITY-REVIEW.md). Tests now **29/29**.
- **Owner-only entry points:**
  - `setupDatabase()`, `seedSampleData()` and `installTriggers()` require the account the script runs as (`Session.getEffectiveUser`) or an admin (`requireOwnerOrAdmin_`).
  - Code that needs them without the guard calls `setupDatabase_()` / `seedSampleData_(ctx)`.
- **Kit-file edits in `Code.gs` (keep when regenerating):**
  - WebApp: `pageBoot_` adds `timeZone`; no "Open app sidebar" menu item.
  - Triggers: `installTriggers()` is guarded, plus `requireOwnerOrAdmin_` and `effectiveEmail_`.
- **Reminders go only to active users** (viewer or above). An owner who isn't one is flagged to the admins.

## Decisions (see CONTEXT.md for the why)

- Dropped Calendar page to shed the `calendar` scope and booking surface.
- Daily per-owner digest, not per-lead messages; reuse `notify`, don't re-implement sending.
- Internal manual lead capture for v1; public web form deferred to v1.1 (abuse surface).
- New-deal owner = signed-in user (removed demo `asha@example.com` from the create path).
- Unassigned due leads are counted in the run summary, not silently skipped.

## Lessons

- **`google.script.run` rejects Date objects** (also nested): send dates as `YYYY-MM-DD` text. The old preview hid this by JSON-cloning; since 2026-11-07 it refuses such calls like Google does.
- **Read a stored date in the business zone, never by slicing the ISO string.** A date saved from text is midnight in India, which is 18:30 UTC the previous day.
- **Every global without a trailing `_` is callable from the page.** In an "execute as me" web app it runs with the owner's rights, so editor/menu functions need a guard.
- **"Execute as me" hides visitor e-mails** unless they share the owner's Workspace domain. A Gmail-owned deployment can't identify staff by Google account (SECURITY-REVIEW.md, item A).

- **The crm blueprint ships follow-up reminders as `toBuild`, not built-in.** The pipeline/activity log is there; the "due date + reminder" discipline is the product-specific layer. That gap *is* the product.
- **`Db.query` filters support operators** (`gt/gte/lt/lte/ne/contains`) and arrays, with date normalisation — range/stage queries need no custom scanning.
- **A module listed in `kitModules_()` is auto-wired** into Api (routes) and Triggers (triggers) at call time; no load-order edits needed. Prefer this over editing framework files.
- **Trigger handlers only install if the global function exists** (`Triggers.specs_`), so a module's trigger is safe to carry even if copied out.
- The generated mockup-derived pages can contain demo constants (hard-coded owner) that are fine in a preview but wrong in production — audit create/update paths.

## Open items / not yet done

- **Live-account verification (blocks pilot):** deploy via clasp; run `setupDatabase` + `installTriggers`; confirm the daily trigger fires; confirm real reminder email sends and respects prefs; confirm the Pipeline UI sets/clears `nextFollowUp` in a real browser; confirm the deployment access model for a non-Workspace (Gmail) owner.
- **Browser verification:** the follow-up flow (new lead with a date, drawer save, the date keeping its day) is covered by `tests/localindex.test.mjs`, and the SPA's views and navigation by `tests/index.browser.test.mjs` (CDP harness in `tests/lib/`). `tests/pipeline.browser.test.mjs` was removed in the 2026-10-20 consolidation. Still open: other interactions (filter cards, other pages) aren't exhaustively browser-tested.
- **>500 open leads for one owner** would hit the `followups.due` / `followups.summary` page cap — fine for the target buyer; revisit if a customer outgrows it.
- **Pricing is unvalidated.** Hypotheses only (see CONTINUATION.md §pricing).
- **Public lead web form (v1.1)**: optional public capture with captcha/rate limiting.
