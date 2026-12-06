# AKcelerateHQ Appointment Booking — Continuation / Hand-off

Where AKcelerateHQ Appointment Booking stands and what's next. Rewrite the state/next sections at each checkpoint. Factory-level hand-off: [../../../docs/CONTINUATION.md](../../../docs/CONTINUATION.md).

## Resume prompt

```text
Continue work on AKcelerateHQ Appointment Booking (a Google Apps Script Appointment & Booking Manager) in
apps/appointment-booking. You have no memory of earlier sessions. Read:
docs/CONTINUATION.md, README.md, docs/PRD.md, ../../docs/RULES.md, ../../docs/CODE.md.
Framework sections of src/Code.gs come from ../../shared/kit/. "tests pass" = local-on-fakes.
Verify: `node --test "tests/*.test.mjs"` (expect 36/36, including browser tests). Then continue from "Next step".
```

## Current state (2026-11-20; v0.5.0, the pass before sale)

| | |
|---|---|
| Code | Strict 2-file architecture: `Code.gs` (booking engine, calendar sync, clash checks, cancel/reschedule, reminders, services, 1-click WhatsApp client messaging, double-booking clash radar) + 100% standalone single-file `Index.html` SPA (calendar grid, slot picker, booking modal, agenda schedule with 1-click WhatsApp actions, conflict warning banner, quick status actions, interactive multi-mode WhatsApp dispatch modal). |
| Local tests | **36/36 pass** (2026-11-20; logic on fakes + headless-Chrome tests; the desk's rules on a fixed clock in `tests/bookingrules.test.mjs`) |
| Security | 2026-11-07: set-up functions refuse web-app visitors ([Sales CRM review](../../sales-crm/docs/SECURITY-REVIEW.md), item C; see CHANGES.md). The guest route `appointments.publicBook` (open to anyone) was removed in v0.4.1 (CHANGES.md). v0.5.0: status changes follow the clock and never re-open a cancelled appointment (CHANGES.md). |
| For sale | Gumroad Wave 2: listing `deployment/gumroad/listings/appointment-booking.md` (status in `deployment/gumroad/products.json`). The free template on Google is older (pushed from `a82113c`); push v0.5.0 before the real-copy check. |

## Known issues (2026-11-20)

- **Hours in code:** 9:00 to 18:00 every day, 30-minute steps, 60 days ahead (`BOOKING`). The shared settings already store `SETTING_OPEN_HOUR` and `SETTING_CLOSE_HOUR`, but nothing shows or reads them here; reading them (and days off) would let an owner set hours without code.
- **"Group session"** (a default service) books one customer: the app keeps one diary and never overlaps two bookings. Rename the default or add a capacity per service: an owner decision.
- **Phone:** the appointment table scrolls sideways for its status and actions, and its rows are tall; a card layout per appointment would read better on a phone.
- **Existing copies** keep the old four-service drop-down on the sheet's `service` column (CHANGES.md, v0.5.0); not seen live.
| Browser | `index.browser.test.mjs` verifies day selection, slot availability, booking confirmation, agenda render, interactive appointment cancellation, and standalone SPA routing |
| Live | **not run** — never deployed to a Google account |
| Commercial stage | 3–4 of 8 |

## Next step — live verification (unblocks a pilot)

On a throwaway Google account: `clasp push`; run `setupDatabase` + `installTriggers` (confirm `appointmentReminders` is listed). Then:
1. **Booking live:** book a slot via the Calendar page → confirm a Google **Calendar event + guest invite** is created, and the double-booking lock holds (try booking the same slot twice).
2. **Reschedule live:** reschedule an appointment to another slot → confirm the Google Calendar event time updates and the pre-appointment reminder resets.
3. **Cancellation live:** cancel an appointment from the agenda → confirm the Google Calendar event is deleted and the time slot re-opens.
4. **Reminder live:** create an appointment ~1 day out; run `appointmentReminders` manually → confirm the client gets one reminder email, and a second run sends nothing.
5. **Access model:** decide DOMAIN vs "Anyone with Google account" for a Gmail (no-domain) owner.
6. Run `/security-review` + the [CODE.md](../../../docs/CODE.md) checklist (esp. A8/A11 and B-section for the calendar reads).

## After live-tested

Customer self-booking portal (app accounts), SMS/WhatsApp reminders, deposit-at-booking (Razorpay), multi-provider scheduling. Pricing hypothesis: Level 1–2 (₹1,499–₹25,000), deposit/portal as upsell — test in a pilot, don't quote as fact.

## Decisions waiting on the owner

- Single-provider vs multi-staff for the first customers.
- Reminder channel (email now; WhatsApp needs a Meta WABA + approved template).
- Reminder timing (`REMIND_HOURS_AHEAD` and trigger hour in `src/Code.gs` (section `Reminders.gs`)).

**Local preview:** open `localindex.html` (production code on in-browser fakes, sample data, admin). Rebuild after changing `src/`: `node tools/build-localindex.mjs appointment-booking` (`tests/localindex.test.mjs` fails while it is stale). It is not live verification.
