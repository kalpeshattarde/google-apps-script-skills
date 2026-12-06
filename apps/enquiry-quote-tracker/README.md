# AKcelerateHQ Enquiry & Quote Tracker

Buyer enquiries for manufacturers, wholesalers and traders, in the business's own Google Sheet:
- every enquiry from IndiaMART, TradeIndia, JustDial, ExportersIndia, the website, calls, WhatsApp and exhibitions in one list;
- how fast each one was answered;
- follow-up dates;
- GST quotations you can print or save as PDF, with revisions;
- won and lost with reasons;
- which source brings orders.

Built for the largest B2B group in our leads: the IndiaMART database (2,057,154 commercial leads) and 12,763 "business & industrial" companies in HubSpot. The counts are in `../AKcelerateHQ-Template-Apps/00 Niche Research/LEAD-NICHES.md`, outside this repository. Requirements: [docs/PRD.md](docs/PRD.md). State and next steps: [docs/CONTINUATION.md](docs/CONTINUATION.md).

## Get your own copy

This app is published as a free template on the TEMPLATE account, in the category *02 Manufacturers, Traders & B2B Suppliers* (with a shortcut in *09 Interior Design, Construction & Architecture*). The copy link is in `../AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md`: this repository is public, so IDs stay out of it.

1. Open the copy link while signed in to the Google account that should own the app → **Make a copy**.
2. Reload the copy. Menu **AKcelerateHQ Enquiry & Quote Tracker — Enquiries → ⚡ Set up the app** → allow access (*Advanced → Go to … (unsafe)*: normal for your own copy). It sets up the sheets, makes you the first admin, schedules the 09:00 e-mails and opens the app.
3. Menu → **Open app in dialog**. In **Store settings**, enter your business name, address and GSTIN (they go on every quotation). To try it first, choose **Load sample data** (6 products, 10 enquiries).
4. The 09:00 e-mail to each salesperson of what to answer and follow up is scheduled by step 2 (menu → **Install triggers** does it again on its own).

Team use, from a browser tab or a phone: **Extensions → Apps Script → Deploy → New deployment → Web app**, then add people in the `_Users` sheet (`email | role | active`). Team sign-in on plain Gmail accounts is untested (see [docs/CONTINUATION.md](docs/CONTINUATION.md)).

## What it does

| Screen | What you do there |
|---|---|
| Enquiries | All enquiries with their one next step: **Reply** (new), **Quote** (contacted), **Follow up** (quoted, due). Tabs: to answer, follow-up due, open, quoted, won, lost, junk. "Mine" filter. Unanswered for more than an hour shows in red. |
| Enquiry detail | Buyer, requirement, activity log (call / WhatsApp / e-mail / visit / note + next follow-up), quotations, WhatsApp reply / quotation / follow-up, assign, negotiating, won (value), lost (reason), junk, reopen. |
| Quotation | Lines from your product list or custom: HSN, qty, unit, rate, GST %; freight; IGST for another state; validity; payment and delivery terms; live total. Preview → Print / Save as PDF → Mark sent. Revise keeps the number (QT-00001-R1). Accepted wins the enquiry. |
| Follow-ups | Unanswered enquiries first, then follow-ups due today or overdue. |
| Insights | Enquiries, quotations and wins this month; win rate; average first reply; by source: quoted, won, lost, win rate, reply time, order value; lost reasons; most-asked products. |
| Products | The products you quote: HSN, unit, rate, GST %. |
| Buyers | Saved automatically from enquiries (by phone, then e-mail). |
| Store settings | Business name, address, GSTIN, phone and e-mail on quotations; default payment and delivery terms, validity, footer; sample data. |

**Rules the server enforces:**
- The first call, WhatsApp, e-mail, visit or quotation stops the response clock (notes don't count).
- A sent quotation never changes. Sending a revision supersedes the earlier one.
- Won needs a value (default: the latest sent quotation). Lost needs a reason. Closed enquiries can only be reopened.
- Only active editors and admins can own enquiries.
- Enquiries, quotations and their history change only through these steps.

**GST:** the rates are the ones you enter per product or line. In-state quotations show CGST + SGST, other states IGST. The printed quotation says it is not a tax invoice. Check the GST rate for each HSN code with your CA.

**WhatsApp** is click-to-chat: the button opens WhatsApp with the message written; you attach the quotation PDF and press send.

## Permissions (scopes)

From `src/appsscript.json`:
- `spreadsheets.currentonly`;
- `script.container.ui`;
- `script.scriptapp` (the daily trigger);
- `script.send_mail` (the digest e-mail to your own team);
- `userinfo.email`.

## Script Properties

All optional; names only:
- `SETTING_BUSINESS_NAME`, `SETTING_COMPANY_ADDRESS`, `SETTING_TAX_ID`, `SETTING_SUPPORT_EMAIL` and other `SETTING_*` keys (Store settings);
- `QUOTE_PAYMENT_TERMS`, `QUOTE_DELIVERY_TERMS`, `QUOTE_VALID_DAYS`, `QUOTE_PHONE`, `QUOTE_FOOTER` (quotation defaults);
- `SEQ_ENQ`, `SEQ_QT` (number counters);
- `ENQ_DIGEST_ON` (the last digest day).

## Local preview and tests

- Double-click [localindex.html](localindex.html): the production code runs in your browser on in-memory Google fakes, with the sample business, signed in as admin. Rebuild it after changing `src/` with `node tools/build-localindex.mjs enquiry-quote-tracker` from the repository root.
- `node --test "tests/*.test.mjs"` runs 20 tests:
  - kit smoke and security tests;
  - 11 enquiry, quotation and follow-up tests on fakes;
  - a headless-Chrome walk-through of the real page;
  - local-preview checks.
- Not covered: a live copy, real e-mail, real WhatsApp.
