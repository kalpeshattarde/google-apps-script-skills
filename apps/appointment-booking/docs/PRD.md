# AKcelerateHQ Appointment Booking — Product Requirements Document (MVP)

**Product:** AKcelerateHQ Appointment Booking — Appointment & Booking Manager (AKcelerateHQ product #4)
**Status:** MVP implemented · locally tested (8/8 on in-memory fakes) · **not browser- or live-tested** · **Commercial stage:** 3–4 of 8
**Date:** 2026-10-20

## 1. Problem & buyer

Salons, clinics, tutors, consultants and small service providers run appointments over chat + a paper diary: double-bookings, no-shows, and "what time works?" ping-pong. **Buyer:** the owner/front-desk of a 1–10 person appointment business.

## 2. Primary outcome

A client is booked into an **available** slot with no double-booking, gets a calendar invite, and receives a **reminder before the appointment** — cutting no-shows without manual chasing.

## 3. Core workflow (smallest complete)

Set working hours & services (config) → see open slots for a date → book a slot for a client (atomic: clash re-checked inside a lock; Google Calendar invite sent) → **reminder email goes out before the appointment** → reschedule/cancel by changing the row/status.

## 4. Scope

**In (v1):** availability from working hours minus calendar busy minus booked rows; atomic booking with a Calendar invite; a month/day calendar view; **daily pre-appointment reminder email** (idempotent); clients list; roles; branding; notifications; logs.

**Out (v1):** customer self-booking portal; SMS/WhatsApp reminders; payments/deposits; multi-provider/resource scheduling; recurring appointments.

## 5. Data model (change from stock in **bold**)

- `Appointments`: `customerName`, `customerEmail`, `service` (Consultation/Follow-up/Group session/Assessment), `coach`, `start`, `end`, `status` (Booked/Confirmed/Completed/Cancelled/No-show), `calendarEventId` (readOnly), `notes`, **`reminderSentAt` (datetime, readOnly — reminder idempotency)**, timestamps. Row-level `ownRows` by `customerEmail` (ready for a future customer portal).
- `Customers`: contact records. Plus the admin tables (Users, Notifications, Logs…).

## 6. Business rules

- **Availability** (`BOOKING` in `AppRoutes.gs`): working hours `OPEN_HOUR`–`CLOSE_HOUR`, `SLOT_STEP_MINUTES`, per-service `DURATIONS`, `MAX_DAYS_AHEAD`. Slots built from wall-clock text so DST can't shift them.
- **No double-booking:** `bookAppointment_` re-checks clashes *inside* `Db.withLock_`, creates the Calendar event + row, and rolls back the event if the row write fails.
- **Reminders** (`Reminders.gs`): once daily (~09:00), email every Booked/Confirmed appointment starting within `REMIND_HOURS_AHEAD` (48 h) that hasn't been reminded; stamp `reminderSentAt` so a re-run/double-fire never double-sends. Email only (customers are external → sent directly via Messaging, not the app-user notification prefs).

## 7. Reuse vs product-specific

- **Reuse (kit):** the whole booking engine — `appointments.availability/book/range`, `Appointments` schema, the Calendar page, recipe 26; `Messaging` for email; `Db` lock/validation; branding/auth/roles.
- **Product-specific (built):** `Reminders.gs` (`appointmentReminders` daily trigger + `reminderSentAt`). The reminder pattern mirrors AKcelerateHQ Sales CRM's.

## 8. Acceptance criteria (mapped to tests)

| Criterion | Test (`tests/reminders.test.mjs`) | Status |
|---|---|---|
| Only upcoming active appointments within the window are reminded (skip past/far/cancelled/completed) | "reminders go only to upcoming active…" | ✅ pass |
| A second run sends nothing (idempotent) | "a second run sends nothing…" | ✅ pass |
| An appointment with no email is skipped, run doesn't fail | "an appointment with no customer email…" | ✅ pass |
| The daily reminder trigger installs | "installTriggers()…" | ✅ pass |
| App generates, loads, serves every page with branding | `tests/app.test.mjs` (4) | ✅ pass |

**Not covered (must be checked live):** real Calendar invite creation/guest email; the daily reminder actually sending; `appointments.availability/book` against live Calendar; the deployment access model. The Calendar **UI** is stock kit (browser-tested at the kit level); AKcelerateHQ Appointment Booking added no UI.

## 9. Riskiest assumption

That clients will self-serve/respond to a booking + reminder flow enough to reduce no-shows for this buyer — and that a **single-provider** model is enough for the first customers (multi-staff scheduling is a much bigger build).
