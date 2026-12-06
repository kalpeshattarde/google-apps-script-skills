# Spec — Appointment & Booking Manager (#4)

**Status:** Idea/Spec — not built, not validated. · **Closest blueprint:** `services`/`portal` (booking engine already in the kit). · **Build-order:** 2nd (fast win). · **Date:** 2026-10-20

## Problem & buyer

Salons, clinics, tutors, consultants and small training/service providers manage appointments over chat and a paper diary: double-bookings, no-shows, and endless "what time works?" back-and-forth. **Buyer:** the owner/front-desk of a 1–10 person appointment business.

## Primary outcome

A customer (or front-desk) books an **available** slot, both sides get a confirmation and a reminder before the appointment, and reschedule/cancel follows a clear rule — with no double-booking.

## Core workflow (smallest complete)

Define availability → see open slots → book a slot for a customer → confirmation email → **reminder before the appointment** → reschedule/cancel within the rule → the calendar stays in sync.

## Blueprint mapping

Start from `services`, scope with `--pages Calendar,Customers,Portal,Notifications,Users,Settings,Logs --home Calendar` (drop Payments/Campaigns/Analytics/Reports/Register unless booking deposits are wanted). `portal` is an alternative if customers should log in to see their bookings.

## Reuse from the kit (already exists — verify live, don't rebuild)

- **Booking engine:** routes `appointments.availability/book/cancel/range`, the `BOOKING` config (open/close hours, slot step, durations, max-days-ahead) and the `Appointments` table. Recipe **26-calendar-booking**.
- **Portal** module: `portal.overview`, 24-hour cancel rule, calendar cleanup (tested on fakes per the kit's VALIDATION-REPORT).
- **Messaging** for confirmations; **the AKcelerateHQ Sales CRM reminder pattern** (daily/hourly trigger → `notify`) for pre-appointment reminders.
- Optional **Payments + Razorpay** (`payments.link`) to take a deposit at booking (upsell, v1.1).

## Product-specific build (the `toBuild`)

- A **pre-appointment reminder** trigger (adapt `leadFollowupReminders`: find appointments in the next ~24h, notify customer + owner, mark `reminderSentAt`).
- Service-type/duration config surfaced in Settings (today it's `BOOKING.DURATIONS` in code).
- If public self-booking: a hardened public booking page (rate-limit, validation, the web-app 302-redirect POST pattern — recipe 28, community pattern, **live-unverified**).

## Schema deltas

Reuse `Appointments`, `Customers`. Add `Appointments.reminderSentAt` (datetime). A `Services` table only if durations/prices must be user-editable (else keep in config for v1).

## Shared with other products

Reminders → #1/#2/#3. Public capture → #1 (v1.1), #3. Deposits → reuse #2's payments work.

## Riskiest assumption

That customers will **self-book** on a Google-hosted page rather than just message — and that a **single provider/resource** model is enough for the first buyers (multi-staff scheduling is a much bigger build).

## Effort & hardening risk

**Effort: Low–Medium** (engine exists). **Hardening risk: Medium** — double-booking under concurrency (the kit's locks must be proven here), live Google Calendar create/delete behaviour, time-zones, and the public-POST redirect — all **need a live account** to verify.

## Commercial (hypothesis)

Level 1–2 (₹1,499–₹25,000). Buyer is everywhere and the pain is concrete. Natural upsell: booking deposits (Razorpay), then reminders-by-WhatsApp (needs WABA + approved template).

## Out of scope (v1)

Multi-provider/resource scheduling, payment-required booking, SMS, two-way external-calendar sync beyond create/cancel, group classes (that's #3).
