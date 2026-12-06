# AKcelerateHQ Appointment Booking — notes for AI agents & contributors

Work here under the factory guide [../../../AGENTS.md](../../../AGENTS.md) and rules [../../../docs/RULES.md](../../../docs/RULES.md). This file is the AKcelerateHQ Appointment Booking-specific orientation.

## What it is

An Appointment & Booking Manager generated from the kit (booking engine reused) plus `src/Code.gs` (section `Reminders.gs`) (pre-appointment reminders). Kit sources live at `../..`.

## Run tests

```powershell
cd apps/appointment-booking
node --test "tests/*.test.mjs"   # 8/8 on in-memory Google fakes; no account needed
```

## How the pieces fit

- **Booking:** `appointments.availability/book/range` + `BOOKING` config in `src/Code.gs` (section `AppRoutes.gs`); `Appointments` table in `src/Code.gs` (section `Schemas.gs`); Calendar page `src/Index.html` (formerly `PageCalendar.html`).
- **Reminders (product-specific):** `src/Code.gs` (section `Reminders.gs`) → `RemindersModule` (daily `appointmentReminders` trigger) + `Appointments.reminderSentAt`, registered in `kitModules_()` (Config.gs). To change timing, edit `REMIND_HOURS_AHEAD` / the trigger `atHour` there and re-run `installTriggers()`.

## Verification status

- **Local:** 8/8 (`node --test`).
- **Browser:** the Calendar UI is stock kit (browser-tested at the kit level); AKcelerateHQ Appointment Booking added no UI, so there's no app-specific browser test.
- **Live:** not run — Calendar invites, real reminder email and the access model need a Google account (see [CONTINUATION.md](CONTINUATION.md)).

## Don't

- Don't edit the kit. Don't book outside the lock or trust client slot times. Don't add scopes/secrets a feature doesn't need. Don't send real mail/invites in tests. Don't mark anything pilot-ready without the matching verification kind.
