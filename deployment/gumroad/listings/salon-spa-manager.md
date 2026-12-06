# Gumroad listing (draft): AKcelerateHQ Salon & Spa Appointment Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.4.0) on 2026-11-19; tests run on simulated Google services, not a live account. v0.4.0 fixed the till first (a bill's amounts came from the page; prepaid sessions past expiry; a made-up address and discount code in client messages; dates read as UTC's day): the published free template is still v0.3.0, so push v0.4.0 first. The app works out no tax: do not claim GST bills. Setup guide (PDF): `node tools/build-setup-guides.mjs salon-spa-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/salon-spa-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push salon-spa-manager --edition`, then `share salon-spa-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: US$29 (owner's decision, 2026-11-19). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Salon & Spa Appointment Manager for Google Sheets

**Summary:** Bookings, the floor, prepaid packages and bills in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Two clients booked on one chair, a walk-in nobody can place, and prepaid passes on paper cards. This app runs a salon's bookings, the stylists' floor, packages and bills in one Google Sheet that you own.

### What it does

- **No double booking:** a stylist or a chair already taken at that time is refused, with the next free time. A booking that runs past midnight still holds its slot.
- **Walk-in now:** which stylist can take a client this minute and for how long, who is busy until when, who is on a break; **Book walk-in** fills the booking form.
- **The treatment menu:** each treatment with its category, length and price; a booking takes its price and length from the menu.
- **Client cards:** phone, hair and skin type, allergy notes, preferred stylist, visits, what they have spent and the sessions left on their packages. A visit counts when it is paid, not when it is booked.
- **Billing at the till:** an appointment is billed once, to its own client, at the price it was booked at, plus extras sold at the till; the stylist's tip is kept apart; UPI, card, cash or gift voucher. A counter sale without an appointment takes the amount you type.
- **Prepaid packages:** sessions and an expiry date per pass; a session pays for the owner's own visit, before the expiry date, once.
- **WhatsApp messages written for you:** the booking confirmation (with your address when you add it), the receipt and a follow-up. You press send.
- **Works for you every morning.** Four automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: today's bookings and the stylists on the floor (8 AM), tomorrow's bookings with each stylist, to send confirmations (7 PM), packages with sessions left that expire in the next 14 days (Mondays, 10 AM) and clients whose last visit was 60 to 120 days ago (the 1st of each month, 10 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one salon: use it and change it for your own business; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙** and enter your salon's name and address (they go into the WhatsApp messages), then add your treatments and stylists.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it work out GST on the bill?**
No. The bill shows what was charged: the treatment, any extras and the tip.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can my stylists and the front desk use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person on the Users page with a role. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your salon after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, salon, spa, beauty salon, salon booking, prepaid packages, small business
