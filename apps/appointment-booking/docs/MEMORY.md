# AKcelerateHQ Appointment Booking — Memory

Durable facts/decisions/lessons. Factory memory: [../../../docs/MEMORY.md](../../../docs/MEMORY.md).

## Kit edits (2026-11-07)

- **2026-11-07, set-up guard:**
  - `setupDatabase()`, `seedSampleData()` and `installTriggers()` call `requireOwnerOrAdmin_()`: only the account the script runs as (`Session.getEffectiveUser`) or an admin.
  - Internal callers use `setupDatabase_()` / `seedSampleData_(ctx)`.
  - Kit-file edits in `Code.gs`, in the Triggers and Schemas sections. Keep them when regenerating from the kit.
- `pageBoot_` (WebApp section of `Code.gs`) also returns `timeZone: tz_()`, so the page can compute the business's "today". Keep it when updating the kit code. Lesson: any date the page sends must be in the script's zone, not the browser's.

## Facts

- **Product:** AKcelerateHQ Appointment Booking, Appointment & Booking Manager (AKcelerateHQ #4).
- **Base:** kit, pages `Calendar, Customers, Notifications, Users, Settings, Logs` (home Calendar), auth `google`. Messaging-only (no Razorpay/WhatsApp). Scopes include `calendar` + `script.send_mail`.
- **Booking engine (reused):** `appointments.availability/book/range` + `BOOKING` config in `AppRoutes.gs`; `Appointments` table; atomic booking inside `Db.withLock_` with a Google Calendar invite and event-rollback on failure.
- **Reminder engine (built):** `src/Code.gs` (section `Reminders.gs`) → `appointmentReminders` daily trigger (~09:00) emails upcoming (≤48 h) Booked/Confirmed appointments; `Appointments.reminderSentAt` makes it idempotent. Registered in `kitModules_()`.
- **Tests:** `node --test "tests/*.test.mjs"` → **29/29** (2026-11-07; logic on fakes + headless-browser).

## Decisions

- Based on `starter` (not `services`) because `services` forces Razorpay+WhatsApp as *required* Script Properties; `--pages` override still pulls the Calendar engine via the dependency graph.
- Reminders email customers **directly via Messaging**, not `NotificationsModule.notify` (customers are external, not app users with saved prefs).
- `REMIND_HOURS_AHEAD = 48` with a daily trigger → every appointment reminded 1–2 days out, once.
- Email-only reminders in v1 (WhatsApp needs a Meta WABA + approved template).

## Lessons

- Blueprint `integrations` are included wholesale regardless of `--pages`; pick a Messaging-only base to avoid dragging in payment/WhatsApp scopes + required secrets.
- The booking UI is **stock kit** (already kit-tested); the product value here is the reminder engine (backend), so the browser gap that mattered for AKcelerateHQ Sales CRM doesn't apply.

## Open items

- **Live verification (blocks pilot):** deploy; Calendar invites actually sending; the double-booking lock under real contention; the daily reminder email; access model for a Gmail owner. See [CONTINUATION.md](CONTINUATION.md).
- Run `/security-review` + [CODE.md](../../../docs/CODE.md) before a pilot.
- Pricing unvalidated. Portal/WhatsApp/deposit are upsell candidates, not v1.
