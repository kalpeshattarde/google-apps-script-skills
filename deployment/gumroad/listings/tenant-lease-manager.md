# Gumroad listing (draft): AKcelerateHQ Rental Property & Tenant Lease Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.2.0) on 2026-11-19; tests run on simulated Google services, not a live account. The published free template is still v0.1.0 (its CHANGES.md): push v0.2.0 first. Setup guide (PDF): `node tools/build-setup-guides.mjs tenant-lease-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/tenant-lease-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push tenant-lease-manager --edition`, then `share tenant-lease-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: your decision (`products.json` holds the plan's idea). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Rental Property & Tenant Lease Manager for Google Sheets

**Summary:** Rent, deposits and lease renewals in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Which tenant paid, who is two months behind, whose lease ends next month, and what is left of the deposit at move-out. This app keeps rent, receipts, deposits and renewals for every unit in one Google Sheet that you own.

### What it does

- **Every unit and lease:** flats, offices, shops, warehouses and co-living rooms. A unit holds one lease at a time, so it cannot be let twice.
- **This month's rent in one click:** one rent demand per lease per month, part months charged pro rata, and the lease's yearly escalation applied on each anniversary.
- **A receipt for every payment** (RCPT-2026-0001), part payments included. A blank, negative or future-dated payment, or one above what is due, is refused with the reason.
- **The Lease Ends desk:** renew at the agreed escalation, record a notice, plan the move-out and settle the deposit.
- **Deposits settled fairly:** after the move-out, once. The deposit pays the rent still due first (oldest month first), then the damages, and anything it cannot cover is shown as still owed.
- **Repairs:** each request with its category, vendor, cost and who bears it.
- **WhatsApp messages written for you:** rent due (with your UPI ID if you add one), overdue rent, the renewal offer and the payment receipt. You press send.
- **Works for you every morning.** Four automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: a rental briefing with occupancy, rent collected and overdue, leases ending and repairs open (8 AM), leases ending in the next 60 days (Mondays, 9 AM), repairs open for 3 days or more (Thursdays, 10 AM), and, if you turn it on, this month's rent raised for every lease on the 1st (7 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one business: use it and change it for your own properties; no resale.

### What you need

- A Google account (a free Gmail account works for you alone; staff signing in need Google Workspace).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙** and enter your name or your business's name, then add your units and leases.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Can the rent notices carry my UPI ID?**
Yes. Add it once in your copy: Extensions, Apps Script, Project Settings, Script properties, a property named UPI_PAYMENT_VPA with your UPI ID. The rent and overdue messages then include it; without it they ask for payment without naming one.

**Does it handle a yearly rent increase?**
Yes. Enter the escalation % on the lease; the rent goes up on each anniversary of the lease, and the renewal offer uses it.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your properties after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, rental property, landlord, tenant, rent roll, lease, small business
