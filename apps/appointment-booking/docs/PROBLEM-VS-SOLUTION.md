# AKcelerateHQ Appointment Booking — Problem vs Solution

Factory thesis: [../../../docs/PROBLEM-VS-SOLUTION.md](../../../docs/PROBLEM-VS-SOLUTION.md). **Status of claims:** discovery hypotheses, not validated with paying customers; pricing is a hypothesis to test.

## The problem

Small appointment businesses lose time and revenue to manual scheduling: double-bookings, back-and-forth to find a time, and **no-shows** because nobody reminds the client. Their current tools are a paper diary, a shared calendar, or chat — none of which enforce availability or remind anyone.

## Current alternatives

| Alternative | Why it falls short |
|---|---|
| Paper diary / chat | No availability logic, no reminders, no shared record |
| A shared Google Calendar | No client-facing booking, no structured reminder, easy to double-book |
| Calendly / big booking SaaS | Per-seat pricing; data on the vendor; more than a small shop needs |

## The solution

AKcelerateHQ Appointment Booking books clients into real available slots (double-booking re-checked inside a lock, a Google Calendar invite sent) on the **business's own Google account**, and a daily job **reminds each client before their appointment** — the no-show reducer. Narrow wedge: reliable booking + a reminder, nothing more in v1.

## What it is NOT (v1)

Not a public marketplace, not multi-staff resource scheduling, not payments/deposits, not SMS/WhatsApp. Those are later or upsell.

## Why Apps Script + Google Calendar

Booking *is* calendar work, and Apps Script talks to the owner's Google Calendar natively — the invite the client already trusts, on data the business owns, at near-zero software cost.

## Evidence vs assumption

| Claim | Status |
|---|---|
| Booking + reminder logic works at the code level | **Verified** — 8/8 local tests on fakes |
| Real Calendar invites + reminder email work on a deployment | **Not verified** — needs a Google account |
| No-shows drop enough that the buyer pays | **Assumption** — test in a pilot |

## Next test that matters

Deploy to one real appointment business, run a week of live bookings + reminders, and measure whether no-shows fall and whether they'd pay to keep it.
