# AKcelerateHQ Appointment Booking — Build & Operating Rules

AKcelerateHQ Appointment Booking follows the **factory rules** in [../../../docs/RULES.md](../../../docs/RULES.md) and is reviewed against [../../../docs/CODE.md](../../../docs/CODE.md). Only the AKcelerateHQ Appointment Booking-specific points are here.

## Editable vs leave-alone

| Editable (product-specific) | Leave alone (kit framework) |
|---|---|
| `src/Code.gs` (section `Config.gs`) `APP` block + `kitModules_()` line | the rest of Config.gs |
| `src/Code.gs` (section `Schemas.gs`) (incl. `Appointments.reminderSentAt`) | Db/Api/Auth/Validate/Utils/Log/WebApp/Branding |
| `src/Code.gs` (section `AppRoutes.gs`) (`BOOKING` config + `appointments.*`) | `src/Code.gs` (section `Triggers.gs`) (add specs via a module's `triggers`) |
| `src/Code.gs` (section `Reminders.gs`) (this product's module) | — |
| the views in `src/Index.html` | the shell and UI kit in `src/Index.html` (generated) |

`RemindersModule` is registered in `kitModules_()` (Config.gs, product code). Framework modules (Db, Api, Auth, Validate, Utils, Log, WebApp and the rest) are copies of [../../../shared/kit/](../../../shared/README.md) (2026-11-07): change them only there and run `npm run shared:sync`; `npm run validate` fails on a hand-edited copy.

## AKcelerateHQ Appointment Booking specifics

- **Booking integrity is a requirement.** Never book outside `Db.withLock_`, and never trust client-sent slot times — re-derive availability server-side (as `bookAppointment_` does). Keep the Calendar-event/row create + rollback intact.
- **Reminders must stay idempotent** (`reminderSentAt`) and quota-guarded (`Messaging`), and must only email statuses Booked/Confirmed.
- **No real emails/invites in testing** without authorization — `MailApp`/`CalendarApp` are faked in tests; a live run sends real mail and creates real events.
- **Calendar scope** is the only sensitive scope here; don't add Drive/URL-fetch/payment scopes unless a feature needs them.
