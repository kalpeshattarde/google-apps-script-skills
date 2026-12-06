# 45 ? Reviewed GST inputs, quote-to-cash and receivables aging

**Problem.** Quote conversion and payment tracking need stable invoice numbers, accurate remaining balances, and a traceable copy of the issued amounts.

**Tested implementation:** [Day 6 template](../sharable-app-templates/examples/day-06-gst-invoicing-quote-to-cash/README.md), with [interactive static mockup](../mockups/business/invoice-quote-to-cash.html). Use the `gas-quote-to-invoice` skill.

## 1. Scope and tax inputs

**Kit convention, 2026-11-12:** this starter handles domestic INR quotes and invoices. Tax treatment is selected explicitly: CGST + SGST, CGST + UTGST, IGST, or no GST with zero rates. Each line supplies its reviewed rate and HSN/SAC; no universal 18% rate or consulting code is assumed.

**Documented principle:** the IGST Act's nature-of-supply provisions use supplier location and place of supply, subject to exceptions. Comparing two GSTIN prefixes does not resolve all cases. See [CBIC's Act text](https://cbic-gst.gov.in/hindi/IGST-bill-e.html). Determine the applicable treatment and current rate for the actual supply before using the result.

**Documented guidance:** invoice particulars include supplier/recipient details, issue date, item details, taxable value, tax rates/amounts, place of supply where applicable, reverse-charge information and signature. See [CBIC invoice guidance](https://cbic-gst.gov.in/gst-invoice-rules.html) and [Rule 46](https://taxinformation.cbic.gov.in/content-page/explore-rules/1000136/1000001). The historical guidance is not an exhaustive current compliance checklist; the live Rule 46 page could not be fetched during this review.

**Unverified:** compliance for a particular business or supply. The starter neither certifies it nor generates an e-invoice IRN. Exports/LUT, TDS, reverse charge, credit notes, refunds, gateways and reminders require separately sourced implementations.

## 2. Shared integer arithmetic

Edit `mockups/shared/quote-cash.js`. The catalog build copies it to the template's `Math.gs`, so mock and server arithmetic stay identical.

| Input / behavior | Contract ? Kit convention |
|---|---|
| Prices | Non-negative decimal strings, at most two decimal places; stored as integer paise |
| Quantity | Whole units, 1?10,000 |
| Rates | Explicit decimal percentages, at most two decimal places |
| Tax rounding | Half-up per line; for a split, the residual paise goes to the second component |
| Limits | 20 lines per quote; INR 10,000,000 taxable per line; these are starter bounds, not platform quotas |

Do not claim a rounding convention determines statutory treatment. Tests cover mixed rates, odd paise, zero values, invalid dates, overflow bounds and invalid numeric inputs.

## 3. Quote ? approval ? invoice

The server routes live in the template's `Code.gs`, behind `api()` and active-user role checks:

1. `qtc.create` validates and stores the quote with a request token. An identical retry returns the original ID; a different payload under the same token is refused.
2. `qtc.approve` changes a draft to approved under the script lock.
3. `qtc.issue` checks approval, due date, company details and the review confirmation.
4. Under `Db.withLock_`, reserve the next `INV-<FY>-<five digits>` number, then append one invoice containing its customer/company/line snapshot.
5. Determine conversion by the invoice's quote ID. A retry returns the existing invoice without allocating another number.

The April?March series is a kit convention. Numbers are 14 characters and are never truncated. A failed append after reservation leaves a gap; investigate it, never reuse it. Quotes do not need a second status write after invoice creation. App routes cannot edit issued snapshots, but spreadsheet/script editors can still modify underlying storage.

## 4. Payments and aging

`qtc.receipt` uses a stable request token, positive amount and payment date. Under the lock it checks the remaining balance and appends a receipt. Overpayments are refused. Balances include all receipt rows within the explicit 5,000-row ledger limit.

Aging uses integer calendar days from the due date and the script timezone's current date:

| Days after due date | Bucket |
|---|---|
| ? 0 | Current |
| 1?30 | 1?30 days |
| 31?60 | 31?60 days |
| 61?90 | 61?90 days |
| > 90 | Over 90 days |

Fully paid invoices contribute nothing. Never use `balanceDue || grandTotal`: a legitimate zero balance would become unpaid again.

## 5. PDF and deployment

`qtc.pdf` escapes invoice values, calls [HtmlOutput.getAs](https://developers.google.com/apps-script/reference/html/html-output#getAs(String)) outside the write lock, and returns base64 PDF bytes. Nothing is emailed, saved to Drive or publicly shared. Review required particulars, signature and any applicable registration before sending.

Owner-only setup binds the current spreadsheet/script IDs. Copies refuse to use stale IDs until setup; app configuration is cleared, existing rows remain. Blank active-user identity is denied. [Spreadsheet.getOwner](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet#getOwner()) returns null for shared-drive files, which this starter refuses.

## 6. Verification

Run from the kit root:

```text
node tools/build-catalog.mjs
node --test tests/quote-cash.test.mjs
```

The suite covers arithmetic, aging boundaries, access checks, copied-project setup, retry behavior, immutable snapshots, failed appends, receipt aggregation beyond 500 rows, PDF escaping, and mock/generated UI workflows at desktop/phone sizes. Real Google authorization and PDF conversion remain account checks before release.
