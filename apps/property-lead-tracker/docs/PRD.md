# AKcelerateHQ Property Lead & Site Visit Tracker — v0.1

For real estate agents, brokers and small developers who handle portal enquiries and site visits in Sheets and chats. One shared office workspace; viewers can read all office records, editors can work on them, and admins manage settings and users. This is not a customer portal or a system that isolates each agent's leads.

## Workflow

1. Capture a lead from a portal, call, ad, referral or walk-in. Record buy/rent intent, property type, BHK, areas, budget, timeline and agent.
2. Answer the lead. Logging a call, WhatsApp, email or meeting ends the first-reply clock; a note does not. Unanswered leads become late after 30 calendar minutes.
3. Shortlist available listings. Sale/rent and availability are required; type, budget within 10%, configuration and area contribute to the score. The top ten scoring options are suggestions to review, not guaranteed matches.
4. Schedule and move site visits. Visits assigned to one agent must be at least 45 minutes apart unless an editor explicitly overrides the conflict.
5. Record Done, No-show or Cancelled, feedback and the next follow-up.
6. Negotiate, book with deal value and brokerage, or close with a lost reason / Junk. Booking an available compatible listing marks it Sold/Rented. Closing cancels pending visits. Reopening a lead clears its booking fields but does not put the property back on the market; an editor reviews its listing separately.

## Included

- Numbered leads, UUID record IDs, activity history, assignment to active editors/admins, follow-up dates.
- Listings, buyers/tenants, source conversion, first-reply times, no-show rate, bookings and brokerage this month, lost reasons and requested areas.
- WhatsApp click-to-chat drafts for reply, shortlist, visit confirmation and follow-up. The person chooses whether to send in WhatsApp.
- One daily agent digest in the 08:00 hour in the script's business zone. Unassigned items go to admins. Long digests are summarised to fit the notification table.
- Office name, RERA text and contact phone. RERA is display text, with no registration verification.
- Optional synthetic sample agency: six listings, ten leads and six visits. Samples require an empty office.

## Boundaries

- Manual intake; no portal APIs, automatic WhatsApp, Calendar sync, payment collection or invoice generation.
- Brokerage is a recorded amount, not proof of payment. One configured currency; no currency conversion.
- The lead and listing screens show the first 500 records; the buyer screen shows the first 200 matching contacts. Larger offices need pagination before a pilot. Insights scan all rows and can exceed practical Sheets limits as the office grows.
- Email is best effort through shared Notifications/Messaging and quota checks. Daily deduplication records the notification attempt; failed email delivery is reported/logged but not retried automatically.
- A real copied Sheet, Google authorisation, trigger delivery and multi-user concurrency remain unverified.

## Pilot evidence

Measure first-reply time, scheduled-to-attended visits, overdue follow-ups and bookings by source for two weeks. No conversion or revenue improvement is claimed before a pilot.
