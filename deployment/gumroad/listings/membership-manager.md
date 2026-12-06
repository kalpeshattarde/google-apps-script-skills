# Gumroad listing (draft): AKcelerateHQ Gym & Studio Membership Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.4.0) on 2026-11-19; tests run on simulated Google services, not a live account. v0.4.0 fixed what it told members first (a UPI ID written into the app in the renewal reminder, a "20% rebate" and free sessions nobody offered, receipts that could be rewritten): the published free template is still v0.2.0, so push v0.4.0 first. Setup guide (PDF): `node tools/build-setup-guides.mjs membership-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/membership-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push membership-manager --edition`, then `share membership-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: US$29 (owner's decision, 2026-11-19). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Gym & Studio Membership Manager for Google Sheets

**Summary:** Passes, the front door, renewals and fees in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Members walk in on passes that ended last month, class packs never run out, and renewals are remembered by nobody. This app runs a gym or studio's passes, front-door check, renewals and fees in one Google Sheet that you own.

### What it does

- **A door check that decides:** as soon as the desk finds a member, the app says **Let in** (the pass, its end date, sessions left) or **Do not let in** with the reason (no pass, ended on, starts on, frozen until, all sessions used) and the fix next to it. A visit is recorded only when the pass is valid.
- **Packs that run out:** each visit on a class or PT pack uses one session; the desk sees how many are left and the member is stopped when it is used up. A PT session is used only in the PT studio, the membership on the gym floor.
- **Let in once, on record:** the desk can still let someone in without a valid pass (a trial, a day fee) by writing why; the visit is recorded with the reason and who allowed it.
- **Plans and passes:** plans with their category, length, sessions and price; a pass ends on the plan's length from its start; freeze a pass for a number of days (it ends by itself) or unfreeze it early.
- **Fee receipts:** each payment is recorded once, for a member, with its mode and UPI or transaction reference; receipt numbers never repeat.
- **WhatsApp messages written for you:** the payment receipt, the renewal reminder (with your UPI ID when you add one) and a message to members who stopped coming. You press send.
- **Works for you every morning.** Three automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: members, check-ins, passes ending soon and the month's collections (8 AM), memberships ending in the next 14 days (Mondays, 9 AM) and memberships that ended in the last 30 days without a renewal (Thursdays, 10 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one gym or studio: use it and change it for your own business; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day; more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙** and enter your studio's name (it goes into every WhatsApp message), then add your plans.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Can the renewal reminder carry my UPI ID?**
Yes. Add it once in your copy: Extensions, Apps Script, Project Settings, Script properties, a property named UPI_PAYMENT_VPA with your UPI ID. Without it, the reminder asks the member to reply to renew.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed. It never adds an offer: if you run one, add it to the message before you send.

**Can my front desk use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person on the Users page with a role. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your gym or studio after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, gym, fitness studio, membership, yoga studio, check-in, small business
