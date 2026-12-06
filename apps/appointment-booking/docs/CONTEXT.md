# AKcelerateHQ Appointment Booking — Context & Decisions

Factory context: [../../../docs/CONTEXT.md](../../../docs/CONTEXT.md). This is the AKcelerateHQ Appointment Booking-specific reasoning.

## Origin

AKcelerateHQ product #4, generated 2026-10-20 from the kit and extended with a pre-appointment reminder. Chosen as the **fast second build** after AKcelerateHQ Sales CRM because the kit already ships a complete booking engine — so this is mostly assembly + one product-specific module.

## Architecture (inherited from the kit)

One `doGet` router, one `api()` dispatcher, Sheets-as-DB via `Db` (lock/flush/validation/UUID ids), server-side roles, runtime branding, feature modules auto-wired through `kitModules_()`. The Calendar page talks to `appointments.*` routes in `AppRoutes.gs`.

## Key decisions (and why)

1. **`starter` base, pages overridden to Calendar.** `services`/`portal` include the booking Calendar but force Razorpay+WhatsApp integrations (required secrets, extra scopes). `starter` is Messaging-only; `--pages Calendar,...` still pulls the Appointments table + `appointments.*` routes + `calendar` scope via the dependency graph. Smaller, safer surface.
2. **Google sign-in, staff-managed booking for v1.** Front desk books clients. Customer self-booking (the `ownRows` on `Appointments` and app accounts) is a v1.1 portal.
3. **Reminders as a daily idempotent digest-per-appointment**, emailed directly to the client via `Messaging` (not `NotificationsModule`, which targets app users with saved channel prefs). `reminderSentAt` guarantees one send per appointment even on a re-run.
4. **Reused the booking engine wholesale** rather than rebuild — it already handles DST-safe slots, the lock, the Calendar invite and rollback. Product value added = the reminder.

## Deployment note

The web app defaults to **DOMAIN** access; a solo operator on personal Gmail has no Workspace domain, so access must be set to "Anyone with Google account" (relying on in-app roles) at setup. Booking creates events on the **executing account's** calendar (`BOOKING.CALENDAR_ID` '' = default) — confirm which calendar that should be live. Both are in [CONTINUATION.md](CONTINUATION.md).

## Environment

Kit: `../..` (repository root). App: this folder. Node 24.20.0. clasp v3 (not yet run).
