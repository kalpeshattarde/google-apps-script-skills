# AKcelerateHQ Packers & Movers Dispatch Tracker

**For:** packers & movers, small transporters and truck owners who book shifting and freight jobs, send their own or hired vehicles, and collect the balance freight at delivery.

It runs in your own Google Sheet. Every booking gets a lorry receipt (LR, also called a bilty) number, every truck and driver is either free or on a trip, and every rupee received has a receipt, including the cash a driver collects at the unloading point.

## What it does

| Screen | What you do there |
|---|---|
| **Dispatch board** | The **road board** on top: a lane per truck from pickup city to delivery city, with the driver's last update and the next step one click away. A truck with goods on it and no news for 6 hours turns rose, with a **Call** button for its driver. Below it, today at a glance: what to assign, pickups today, what is on the road, what is late, the balance to collect and the cash still with drivers. Tabs filter the list; each row has its next step as one button. |
| **Consignment** (click a row) | Progress from Booked to Delivered, sender and receiver, goods, vehicle and driver, money, receipts and the full history. Print the LR (bilty) for the driver and the customer. |
| **Fleet & drivers** | Your vehicles (own and attached market vehicles) with insurance, fitness and permit dates, and your drivers with licence dates. A vehicle or driver whose document has run out cannot be sent on a trip. |
| **Payments** | Every receipt. **Cash with drivers** lists what drivers collected and have not handed over yet; tick and mark it received. |
| **Insights** | This month's bookings, freight, deliveries, on-time rate and money collected; the routes, move types and vehicles that bring the freight. |
| **Office settings** (admin) | Your office name (used in WhatsApp messages and on the printed LR), your brand colour (the whole app takes its colours from it) and sample data to try things. |

### The steps of a consignment

1. **Book**: sender, receiver, cities, goods, pickup date, freight and charges. An advance paid now becomes a receipt. The app gives the LR number and offers the booking confirmation on WhatsApp.
2. **Assign** a vehicle and a driver. A truck already on a trip only takes another consignment if you say it is a shared (part-load) trip; a driver drives one vehicle at a time.
3. **Loaded**, then **transit updates** (where the truck is now, and a new expected date if it changed). The first update starts the trip.
4. **Delivered**: write who received the goods. If the balance is collected at the door, record it in the same step, collected by the driver or the office.
5. **Cash with drivers**: when the driver hands the cash over, mark it received.

A wrong receipt is voided by an admin with a reason. It stays in the list, marked void, and the balance is worked out again.

### WhatsApp

Every WhatsApp button opens WhatsApp with the message ready (booking confirmation, transit update, delivery confirmation, payment receipt). **Nothing is sent by itself**: you press send. No WhatsApp Business API account is needed. Messages use your office name from Office settings ("our office" until you set it).

### Daily summary

At 8 AM, every active editor and admin gets an in-app notice and an e-mail of what needs action: pickups today, consignments waiting for a vehicle, deliveries due or late, cash not handed over, and vehicle or licence documents running out. It is sent only when something needs action, at most once a day. Turn it on once from the sheet menu: **AKcelerateHQ Packers & Movers Dispatch Tracker — Dispatch → Install triggers**.

## Who can do what

| Role | Can |
|---|---|
| Viewer | See everything, open WhatsApp messages |
| Editor (dispatcher) | Book, assign, update, deliver, record payments, mark cash received, add and edit vehicles and drivers |
| Admin | Everything, plus void receipts, remove vehicles and drivers, office settings, sample data |

People are added on the `_Users` sheet (or in the app's Users screen) with their Google e-mail and role. The server checks the role on every action, not just the screen.

## Try it on your computer (no Google account)

Double-click `localindex.html`. It runs this app's real code in your browser on fake Google services, prefilled with a sample office and signed in as admin. Switch to editor or viewer in the **LOCAL PREVIEW** panel. E-mails, WhatsApp and printing are not really sent.

## Set it up for real

Make your copy of the template, then in the sheet menu **AKcelerateHQ Packers & Movers Dispatch Tracker — Dispatch**:
1. **⚡ Set up the app**: the sheets, you as the first admin, the daily summary, then the app opens;
2. later, **Open app in dialog**, or deploy it as a web app for your staff.

## Technical notes

- Two-file Apps Script app: `src/Code.gs` (server) and `src/Index.html` (page), plus `src/appsscript.json`. The framework sections of `Code.gs` and the look (`shared/ui/theme.css`) are copies kept in step by `npm run shared:sync`; this product's own code is the `Config`, `Dispatch`, `Schemas` and `AppRoutes` sections and `Index.html`.
- Scopes: `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp` (the daily trigger), `script.send_mail` (the daily summary e-mail), `userinfo.email`. No Script Properties to set; the app stores its counters (`SEQ_LR`, `SEQ_RCP`) and the digest date (`DISPATCH_DIGEST_ON`) there itself.
- Tables: `Consignments`, `ConsignmentEvents`, `Vehicles`, `Drivers`, `FreightPayments`. All are internal: only the `dispatch.*` and `fleet.*` actions write them, never the generic `records.*` routes.
- Tests: `node --test "tests/*.test.mjs"` in this folder (server rules on fakes, the page in headless Chrome, the local preview). Nothing here has been run on a real Google account yet.
- Limits (v1): one currency; no GST on the freight (add it in the invoice you raise); no GPS (transit updates are typed); one vehicle and one driver per consignment at a time; the board shows the latest 500 consignments.
