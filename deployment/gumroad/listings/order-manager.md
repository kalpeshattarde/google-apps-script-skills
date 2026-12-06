# Gumroad listing (draft): AKcelerateHQ Order Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.2.0) on 2026-11-19; tests run on simulated Google services, not a live account. Setup guide (PDF): `node tools/build-setup-guides.mjs order-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/order-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push order-manager --edition`, then `share order-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: your decision (`products.json` holds the plan's idea). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Order Manager for Google Sheets

**Summary:** COD confirmation, packing, shipping and returns in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Orders come in on WhatsApp, Instagram, your website and the phone, and an unconfirmed COD parcel comes back as RTO. Order Manager keeps every order, its COD call, its parcel and the courier's money in one Google Sheet that you own.

### What it does

- **Every order in one list,** whichever channel it came from (website, Instagram, WhatsApp, marketplace, phone, store). You type or paste each order in; tabs show what needs action, COD to confirm, to pack, to ship and in transit.
- **COD confirmed before packing.** A cash-on-delivery order cannot be packed until the customer confirms it, and "no answer" attempts are counted.
- **Stock that follows the order.** Packing takes the items out of stock; a cancellation after packing, an RTO or a return puts them back, unless you mark them damaged.
- **The courier's details on every order:** courier name, AWB number and tracking link (typed or pasted). The app lists the COD money each courier still owes you, and you settle it with the UTR reference.
- **WhatsApp messages written for you:** COD confirmation, dispatch, tracking, out for delivery, delivered, a delay or an issue. The app fills in the customer's name, items and amount; you press send.
- **Works for you every morning.** Four automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: orders to action today (9 AM), orders not shipped after 2 days (11 AM), COD the courier has not paid out after a week (Mondays, 10 AM) and low stock (10 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one business: use it and change it for your own business; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙** and enter your store's name (it goes into every WhatsApp message).

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Does it import orders from Shopify or a marketplace?**
Not yet. Orders are typed or pasted in. There is no courier API either: you paste the AWB number and tracking link.

**Can my team use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person on the Users page with a role. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your business after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, order management, COD, ecommerce, D2C, small business, inventory
