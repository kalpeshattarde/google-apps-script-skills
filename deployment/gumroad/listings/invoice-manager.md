# Gumroad listing (draft): AKcelerateHQ Invoice Manager

> **Draft notes for the owner (not part of the listing).** Status: listing drafted, **not yet checked on a real copy**; list it only after the check passes (docs/CONTINUATION.md, "Per product", step 1). Every line below was checked against the app's code and tests (v0.10.0) on 2026-11-19; tests run on simulated Google services, not a live account. The app has one GST % per line (inclusive or exclusive) and **no CGST/SGST/IGST split**: do not add that claim back. The overdue reminders e-mail your customers and are on from the start; say so in the setup guide. Setup guide (PDF): `node tools/build-setup-guides.mjs invoice-manager` writes it to ../AKcelerateHQ-Template-Apps/Gumroad/invoice-manager/ (rebuild after a release). The Business Edition copy link: `node deployment/scripts/publish-template.mjs push invoice-manager --edition`, then `share invoice-manager --edition`, once the check is recorded in products.json. Still to make before listing: the 1280×720 cover and the 60-second tour. Price: your decision (`products.json` holds the plan's idea). Copy everything below the line into Gumroad.

---

**Name:** AKcelerateHQ Invoice Manager for Google Sheets

**Summary:** Quotes, invoices and payment follow-up in one place. Your own copy in Google Sheets, with a one-page setup guide, 12 months of updates and 14 days of e-mail support.

**Short description:**
Quotes in Word, invoices in another file, and a notebook of who still owes you. Invoice Manager makes the quote, turns it into the invoice, e-mails the PDF and reminds late payers, from one Google Sheet that you own.

### What it does

- **Quotes and invoices** with line items from your catalogue, a tax % per line (inclusive or exclusive) and invoice numbers in sequence.
- **Quote to invoice in one step,** with the same lines.
- **Your own look:** a form with a live preview, document layouts you design, your logo and colour, and your bank details and UPI ID on every document. Each document keeps the layout and details it was issued with.
- **PDF in one click:** print it, download it, or e-mail it to the customer from your own Google account.
- **Payments:** record each payment (cash, UPI, bank, card), part payments included, and see each invoice's payments and the balance still due.
- **WhatsApp messages written for you:** the invoice, a payment reminder or a receipt. You press send.
- **Works for you every morning.** Four automations, each switched on or off and timed (it runs within the hour you choose) from the ⚡ button in the app: invoices past their due date marked overdue (6 AM), a polite payment reminder e-mailed to each customer whose invoice is overdue (9 AM), invoices falling due this week (Mondays, 9 AM) and quotes waiting 3 to 30 days for an answer (Thursdays, 10 AM).

### What you get

- The copy link to the Business Edition: the version we tried on a real Google account before putting it on sale.
- A one-page setup guide (PDF).
- A 60-second video tour.
- 12 months of updates.
- 14 days of e-mail support for setup questions.
- A licence for one business: use it and change it for your own business; no resale.

### What you need

- A Google account. A free Gmail account works for you alone; for your staff to sign in too, you need Google Workspace (see the questions below).
- Google's daily limits apply: on a free account, about 90 minutes of automations and 100 e-mails a day (invoices and reminders count); more on Google Workspace. The ⚡ window in the app shows them.

### Setup in 3 steps

1. Open the link and choose **Make a copy**.
2. In the Sheet's menu, choose **⚡ Set up the app** and allow access.
3. In the app, open **⚙** and enter your business name, address and GSTIN, then add your bank details and UPI ID under **Builder → Business profile**.

### Questions

**Where is my data?**
In your own Google Drive, in the Sheet you copied. We do not see it.

**Does it split GST into CGST, SGST and IGST?**
Not yet. Each line has one GST % (inclusive or exclusive), and the invoice shows the tax total.

**Does it e-mail my customers by itself?**
Only the overdue reminders, from your own Google account, and you can turn them off or change their time under ⚡. Invoices are e-mailed when you press send.

**Does it send WhatsApp messages by itself?**
No. It writes the message and opens WhatsApp; you check it and press send. No WhatsApp Business API account is needed.

**Can my team use it?**
On Google Workspace, yes: publish your copy as a web app for your domain (the setup guide shows how) and add each person on the Users page with a role. On a free Gmail account the app is for you alone for now: Google does not tell the app who a visitor is, so staff cannot sign in to it.

**What if I need changes?**
That is our setup service: we set it up in your Google account with your details and make small changes. Ask after you buy.

**Refunds?**
If the app does not work for your business after setup, write to us within 14 days for a refund.

**Tags:** Google Sheets, invoice, quotation, billing, payment reminders, GST, small business
