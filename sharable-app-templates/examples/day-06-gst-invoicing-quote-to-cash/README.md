# Day 6 — Quote to cash

Domestic INR quote approval, invoice snapshots, manual payment recording, aging and PDF download for a bound Google Sheet. **Starter, not a certification of GST compliance.** No public copy link or hosted deployment has been created.

## Install

1. Create an individually owned Google Sheet; open Extensions → Apps Script.
2. Add `Code.gs`, `Math.gs`, `Index.html`, `UiKit.html`, `usersetup.html` and `appsscript.json`. With clasp, replace the placeholder in `.clasp.json.example` with your own bound project ID, save as `.clasp.json`, then push these files.
3. Reload the Sheet. As its owner, run **Quote to cash → Set up this copy**, then **Open app**.
4. Save company details, create a quote, approve it, choose a due date, confirm review and issue. Record payments against the resulting invoice.

Use the in-sheet panel first. The manifest defaults to a web app running as the accessing user, accessible only to the owner. For wider deployment, configure access deliberately and add authorized Google emails to `QTC_EDITORS` or `QTC_VIEWERS`; callers running under their own identity also need spreadsheet access. Blank active-user identities and ownerless shared-drive spreadsheets are refused. Identity availability varies by execution context ([Session](https://developers.google.com/apps-script/reference/base/session)).

## Source files

| File | Purpose |
|---|---|
| `Code.gs` | Authentication, route gateway, bound-copy setup, storage and PDF generation |
| `Math.gs` | Generated from `mockups/shared/quote-cash.js`: validation, money, tax breakdown, calendar-day aging |
| `Index.html` | Generated from `mockups/business/invoice-quote-to-cash.html`: shared markup, CSS and PAGE LOGIC |
| `UiKit.html` | Generated from the kit's UI helpers and tokens |
| `usersetup.html` | In-app setup and operations guide |

Edit the source mockup/arithmetic in the kit, then run `node tools/build-catalog.mjs`. Do not hand-edit the three generated files. The template needs no CDN or external JavaScript.

## Storage and route contracts

| Sheet | Columns |
|---|---|
| Quotes | id, requestId, status, payload (JSON), createdBy, createdAt |
| Invoices | id, quoteId, number, issueDate, dueDate, snapshot (JSON), issuedBy |
| Receipts | id, invoiceId, requestId, amount (integer paise), date, note, receivedBy |

`api(action, payload)` returns `{ok,data,requestId}` or `{ok:false,error:{code,message},requestId}`. Every action uses the active user. Helpers are private.

| Action | Role | Payload / result |
|---|---|---|
| qtc.list | viewer | Workspace, quotes, invoices, current balances and aging |
| qtc.preview | viewer | `{taxMode,lines}` → integer-paise calculation |
| qtc.create | editor | `{requestId,customerName,customerAddress,customerTaxId?,placeOfSupply,reference?,taxMode,lines}` → quote ID |
| qtc.approve | editor | `{id}` → approved quote ID |
| qtc.issue | editor | `{id,dueDate,taxReviewed:true}` → invoice ID and number |
| qtc.receipt | editor | `{requestId,id,amount,date,note?}` → receipt ID |
| qtc.company | owner | `{name,address,taxId}` → saved company details |
| qtc.pdf | viewer | `{id}` → PDF filename, MIME type and base64 bytes |

Line inputs: `{description,hsn,quantity,rate,taxRate}`. Rates/prices are decimal strings with at most two decimal places; quantity is a whole number. `taxMode`: `INTRA_SGST`, `INTRA_UTGST`, `INTER`, or `NONE` (requires zero tax rates). The owner can configure authorized emails through Script Properties; users cannot supply their own role.

## Decisions and limits — Kit conventions, 2026-11-12

- Monetary calculations use integer paise. Tax is rounded half-up per line; an odd paise in a split goes to SGST/UTGST. This allocation is an implementation convention for review, not a claim about statutory rounding.
- Invoice numbers use `INV-<April–March FY>-<five digits>`, 14 characters, never truncated. The series reserves numbers under a script lock. Failed writes can leave gaps; numbers are never reused. Stored invoices also establish a minimum high-water mark after copying.
- An approved quote becomes an invoice through one append. Invoice existence determines conversion status; a second status write is unnecessary. A retry returns the existing invoice. Original customer, company, price and tax values remain in its snapshot.
- Quote/payment request tokens are retained while the page remains open. Repeating an identical request returns the original record; reusing a token with different data is refused. After reload, check the ledger before re-entering a payment.
- Writes use `Db.withLock_`; PDF conversion occurs outside it. No email, gateway, webhook, Drive sharing or automated reminder is installed. PDF output needs statutory review/signature and any applicable e-invoice registration before use.
- Maximum 20 lines per quote, 10,000 whole units per line, INR 10,000,000 taxable per line, 5,000 records per ledger and 2 MB downloaded PDF. These are starter limits, not Apps Script quotas. Reads scan all ledger rows within that limit, avoiding truncated balances.
- Direct sheet/script editors can modify the underlying data. Snapshot immutability is enforced by app routes, not tamper-proof storage. Keep the template blank when distributing it: copying a used Sheet retains its rows.
- Exports/LUT, reverse charge, TDS, credit notes, refunds, e-invoice IRN/QR, tax filing, gateways and messaging are not implemented. No universal tax rate or HSN/SAC is supplied.

## Sources and checks

Tax treatment depends on supplier location and legally determined place of supply, with exceptions; GSTIN prefix comparison alone is insufficient ([IGST Act](https://cbic-gst.gov.in/hindi/IGST-bill-e.html)). Invoice particulars and numbering require review against [CBIC invoice rules](https://taxinformation.cbic.gov.in/content-page/explore-rules/1000136/1000001). The template does not decide eligibility or compliance. PDF conversion uses documented [HtmlOutput.getAs](https://developers.google.com/apps-script/reference/html/html-output#getAs(String)).

From the kit root: `node --test tests/quote-cash.test.mjs`. The full runner includes these server, arithmetic, generation and browser checks. Real Google authorization and PDF conversion must also be checked in the owner's account before release; local fakes do not establish deployment compatibility.
