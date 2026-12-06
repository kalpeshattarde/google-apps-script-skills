# Gumroad listing (draft): AKcelerateHQ Coworking Space & Flexible Desk Booking Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.2.0) on 2026-11-20; tests run on simulated Google services, not a live account. v0.2.0 fixed the core rule first (desks and meeting rooms double-booked, "Paid via UPI" before anyone paid, ₹18,000 and ₹600-an-hour amounts nobody entered, GST without a GSTIN, invented amenities in member messages, dates read a day off): the published free template is still v0.1.0, so push v0.2.0 first. Setup guide (PDF): `node tools/build-setup-guides.mjs coworking-space-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/coworking-space-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push coworking-space-manager --edition`, then `share coworking-space-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour (re-render them from v0.2.0's preview). Price: US$29 (owner's decision, 2026-11-19). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Coworking Space & Flexible Desk Booking Manager for Google Sheets

**Summary:** Desks, meeting rooms, members and monthly invoices in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Two members told the same desk is theirs, a boardroom booked twice for the same hour, and invoices worked out on a calculator. This app runs a coworking space's desks, meeting rooms, members and monthly invoices in one Google Sheet that you own.

### What it does

- **No desk sold twice:** each desk or hot-desk bay has its seats; a day booking needs a free seat for its hours, a monthly lease holds its seat from its start until you cancel or complete it, and the desk shows "Occupied / Reserved" while leases fill it. A clash is refused with the reason.
- **Meeting rooms by the hour:** a booking holds the room from its start for its whole length, so a 2-hour booking at 10:00 also blocks 11:00. Each room has its own hourly rate (0 for a free room), and the charge is the rate times the hours.
- **Members:** each company with its contact, phone, e-mail, GSTIN, plan, number of desks, the deposit you took and the day it joined.
- **Monthly invoices:** desk rent plus meeting room and printing or cafeteria charges, one invoice per member per month. GST at 18% is added only when your GSTIN is set; mark an invoice Paid in Full when the money comes in.
- **Nothing made up:** a booking stays "Pending Payment" until you record it as paid, and rates, deposits and desk rent are only what you enter.
- **WhatsApp messages written for you:** the member's next meeting (room, day, start and end), their oldest unpaid invoice with its month and amount (with your UPI ID when you add one) and a day-pass welcome, with your WiFi details when you add them. You press send.
- **Works for you every morning.** Three automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: desk occupancy, active members and today's meeting room bookings (8 AM), tomorrow's meeting room bookings (6 PM) and member invoices not paid in full (Mondays, 10 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one coworking space: use it and change it for your own business; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙** and enter your space's name (it signs your WhatsApp messages), and your GSTIN only if you charge GST; then add your desks with their seats and your meeting rooms with their hourly rate.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it charge GST?**
Only if you enter your GSTIN under ⚙: then each new invoice adds 18%. Without it, invoices add no GST. It does not file GST returns.

**Can members book a desk or a room by themselves?**
No. You or your staff book them in, from the app on a phone or a computer. There is no public booking page.

**Does it take payments?**
No. You record a booking as paid and mark an invoice Paid in Full. The invoice message can carry your UPI ID: add it once in your copy (Extensions, Apps Script, Project Settings, Script properties, a property named UPI_PAYMENT_VPA). Your WiFi name and password for the messages go there too (WIFI_SSID and WIFI_DEFAULT_KEY).

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can my front desk use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person on the Users page with a role. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your coworking space after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, coworking, desk booking, meeting rooms, shared office, hot desk, small business
