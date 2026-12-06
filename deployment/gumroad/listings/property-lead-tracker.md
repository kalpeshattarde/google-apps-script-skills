# Gumroad listing (draft): AKcelerateHQ Property Lead & Site Visit Tracker

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.3.0) on 2026-11-20; tests run on simulated Google services, not a live account. v0.3.0 is this app's pass before sale: editing a listing saved nothing, a deal that fell through kept its unit off the market, a unit could be booked twice, and a WhatsApp shortlist could offer sold units (apps/property-lead-tracker/docs/CHANGES.md). The published free template is still v0.1.0, so push v0.3.0 first. Setup guide (PDF): `node tools/build-setup-guides.mjs property-lead-tracker` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/property-lead-tracker/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push property-lead-tracker --edition`, then `share property-lead-tracker --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: US$29 (owner's decision, 2026-11-19). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Property Lead & Site Visit Tracker for Google Sheets

**Summary:** Leads answered fast, site visits on time, each unit booked once. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Leads from the portals and WhatsApp go cold while nobody replies, two agents promise the same hour, and a flat that is already booked gets offered again. This app keeps an agency's leads, listings, site visits and bookings in one Google Sheet that you own, with a reply clock on every lead.

### What it does

- **A reply clock on every lead:** each lead gets a number, its source (99acres, MagicBricks, Housing.com, NoBroker, ads, your website, WhatsApp, calls, walk-ins, referrals and more), the buyer's requirement (buy or rent, type, BHK, areas, budget, timeline) and an agent. The clock runs until the first call, WhatsApp, e-mail or meeting; a lead left more than 30 minutes shows as late.
- **Listings that fit:** for each lead, the available units of the right kind (sale or rent), scored on type, budget (within 10%), BHK and preferred area, best first.
- **Site visits without clashes:** book a visit with a unit and an agent; one agent cannot have two visits within 45 minutes unless you choose to. Move it, then mark it done (with the buyer's feedback), a no-show or cancelled.
- **One unit, one buyer:** a booking records the deal value and your brokerage and marks the unit sold or rented. A unit another buyer holds cannot be booked again, and if a deal falls through, reopening the lead puts the unit back on the market.
- **WhatsApp messages written for you:** the first reply, a shortlist of matching units with prices the way agents say them (₹85 L, ₹1.15 Cr), a visit confirmation and a follow-up, signed with your agency name and RERA number. You press send.
- **Where your business comes from:** reply time, leads, visits, bookings and brokerage by source, the no-show rate, why leads were lost and the most-asked areas.
- **Works for you every day.** Three automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: each agent's site visits and leads to call (8 AM), tomorrow's site visits to confirm (6 PM) and visits still waiting for an outcome (10 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one business: use it and change it for your own business; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your agents to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.
- Set up for India: India time (IST) and rupees as the copy comes. For another country, ask us before you buy.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **Office settings** and enter your agency name, RERA number and office phone: they go into your WhatsApp messages.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it pull leads from 99acres or MagicBricks by itself?**
No. You add each lead (type or paste it) with its source, so you can see which portal brings bookings. There is no connection to the portals.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can my agents use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each agent on the Users page with a role. Every agent sees the whole office's leads; they are not split per agent. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**Does it put site visits in Google Calendar?**
No. Visits stay in the app, with tomorrow's list every evening and each agent's day every morning.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your agency after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, real estate, property leads, site visits, broker, CRM, small business
