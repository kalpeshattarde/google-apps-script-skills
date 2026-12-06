# Gumroad listing (draft): AKcelerateHQ Enquiry & Quote Tracker

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.2.0) on 2026-11-19; tests run on simulated Google services, not a live account. v0.2.1 (2026-11-20) fixed editing a product: the Products page said "Product saved" while a new rate, GST % or Discontinued never reached the sheet (apps/enquiry-quote-tracker/docs/CHANGES.md). The Gumroad draft's Version row still says 0.2.0: set it to 0.2.1 in a session with the Gumroad connector, and push v0.2.1 before the real-copy check. Setup guide (PDF): `node tools/build-setup-guides.mjs enquiry-quote-tracker` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/enquiry-quote-tracker/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push enquiry-quote-tracker --edition`, then `share enquiry-quote-tracker --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: your decision (`products.json` holds the plan's idea). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Enquiry & Quote Tracker for Google Sheets

**Summary:** Answer every buyer enquiry and follow up every quotation. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Buyer enquiries arrive from IndiaMART, TradeIndia, JustDial, your website and the phone, and the one nobody answered in time goes to a competitor. This tracker keeps every enquiry, reply, GST quotation and follow-up in one Google Sheet that you own.

### What it does

- **Every enquiry in one list,** with its source (IndiaMART, TradeIndia, JustDial, ExportersIndia, website, phone and more). You type or paste each one in; an enquiry not answered within an hour shows as late.
- **GST quotations:** line items with HSN code, unit, rate and GST % per line, freight and payment terms; CGST + SGST, or IGST when the buyer is in another state. Print it or save it as a PDF.
- **Revisions without confusion:** a revised quote goes out as QT-00001-R1, and the earlier one is marked superseded.
- **WhatsApp messages written for you:** the first reply, the quotation and the follow-up. You press send.
- **Each salesperson's own list:** assign enquiries to a person, and "Mine" shows each one their own.
- **Which sources pay:** enquiries, quotes, wins, value won, win rate and average reply time for each source, and the reasons deals were lost.
- **Works for you every morning.** Four automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: enquiries to answer and follow-ups due (9 AM), quotes that expire in the next 3 days (11 AM), last week's wins and losses (Mondays, 9 AM) and quotes waiting 3 to 45 days for an answer (Mondays, 10 AM).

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
3. In the app, open **⚙** and enter your business name and GSTIN (they go on every quotation).

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it pull enquiries from IndiaMART or TradeIndia by itself?**
No. There is no portal connection: you type or paste each enquiry in, and the app keeps its source.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can my sales team use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person on the Users page with a role. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it. It works on phone and desktop.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your business after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, enquiry tracker, quotation, GST, B2B sales, IndiaMART, small business
