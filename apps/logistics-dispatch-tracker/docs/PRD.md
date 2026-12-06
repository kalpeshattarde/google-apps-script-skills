# PRD — AKcelerateHQ Packers & Movers Dispatch Tracker

**App ID:** `logistics-dispatch-tracker` · **Version:** 0.2.0 (rebuilt 2026-11-14) · **Template keyword:** `DISPATCH` · **Category:** 02 Manufacturers, Traders & B2B Suppliers (also 10 Travel, Events & Hospitality)

## Who it is for

Packers & movers, small transporters and truck owners (own vehicles plus attached market vehicles) in India, with one office and a few dispatchers. Bookings come by phone and WhatsApp.

## The problems

1. Lorry receipts (bilty) are handwritten; numbers repeat or go missing, and freight disputes have no record.
2. A truck or driver is promised to two jobs on the same day.
3. Customers keep calling to ask where the truck is.
4. Balance freight collected in cash at the unloading point does not reach the office, or reaches it late.
5. Insurance, fitness, permit or licence runs out unnoticed, and the vehicle is stopped on the road.

## What v0.2 does (each one tested on fakes; nothing live yet)

| # | Requirement | How |
|---|---|---|
| R1 | Every booking has a unique, gap-free LR number | `Db.nextNumber_('LR')` inside the lock, only after every field passed; one booking per form (`requestKey`) |
| R2 | The total is the server's, not the page's | total = freight + packing & handling charges; paid and balance re-added from receipts |
| R3 | No double-booked truck or driver | Assigned…Out for delivery holds the vehicle and driver; a second consignment on a busy truck needs an explicit shared (part-load) trip; a driver drives one vehicle at a time |
| R4 | No trip with an expired document | expired insurance, fitness, permit or driving licence, Maintenance, Off duty or Inactive refuse the assignment; documents running out within 30 days are flagged |
| R5 | Status in order | Booked → Assigned → Loaded → In transit → Out for delivery → Delivered; Cancelled (with a reason) until goods are on the road |
| R6 | Proof of delivery | Delivered needs the receiver's name; the vehicle and driver are freed by the last open consignment |
| R7 | Transit updates | place + note, optional new expected date; the first update after loading starts the trip; all in the history |
| R8 | Receipts | numbered (`RCP-00001`), never above the balance, never twice for one click, voided (admin, with reason) instead of deleted |
| R9 | Driver cash | receipts collected by the driver wait in "Cash with drivers" until the office marks them received (all or nothing) |
| R10 | Customer messages | WhatsApp click-to-chat for booking, transit update, delivery and payment receipt, with the office's own name; nothing is sent automatically |
| R11 | Daily summary | 08:00 trigger, at most once a day, only when something needs action, to active editors and admins (in-app + e-mail) |
| R12 | Printed LR | consignment details and money on one page, with signature lines, from the browser's print |
| R13 | Roles | viewer reads; editor operates; admin voids, removes and changes settings; checked on the server for every action |
| R14 | Look | the shared AKcelerateHQ theme plus the highway identity (asphalt sidebar, milestone tiles), taking every colour from the office's brand colour; light and dark; phone width without sideways scrolling |
| R15 | Where are my trucks (v0.3) | road board: one lane per truck with goods on it or about to load; position estimated from the dates, not GPS; the driver's last update |
| R16 | A truck that has gone quiet (v0.3) | goods on the truck and no status change or transit update for 6 hours: flagged on the lane with a call link, counted in the badge and the 08:00 digest |

## Not in v0.2 (by design)

GST on freight (rules for goods transport agencies differ by case), GPS tracking, e-way bills, multiple branches, more than one vehicle per consignment, trip expenses (diesel, tolls, driver advance), automatic WhatsApp sending, customer portal.

## Next candidates (ask a real user first)

1. Trip expenses and driver advance per trip (diesel, tolls, loading labour), so a trip's profit is known.
2. Hired-vehicle payments to attached vehicle owners.
3. GST invoice from a delivered consignment.
