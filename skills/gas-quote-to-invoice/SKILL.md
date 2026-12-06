---
name: gas-quote-to-invoice
description: Build reviewed quote-to-invoice workflows with explicit GST inputs, locked invoice numbering, payment receipts, PDF download and receivables aging on Apps Script. Use for billing ledgers and quote conversion; tax classification and statutory filing require separate verification.
---

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` ? the folder with `templates/backend/Api.gs`; paths below are relative to it.

# Quote-to-invoice workflows

Use the tested Day 6 starter in `sharable-app-templates/examples/day-06-gst-invoicing-quote-to-cash/` and recipe `recipes/45-gst-invoicing-quote-to-cash.md`. It handles domestic INR quotes, approval, invoice snapshots, receipts, aging and PDF download. Adapt the scope to the user's project.

## Procedure

1. Read the project's identity model, schemas, invoice series and existing ledger before adding routes. Preserve issued numbers and snapshots.
2. Establish the currency, rates, place of supply, tax treatment and required invoice particulars with the user or their reviewed configuration. GSTIN prefixes alone do not determine every case. Never introduce a universal 18% rate or default HSN/SAC.
3. Reuse the tested arithmetic in `mockups/shared/quote-cash.js`: integer paise, decimal-input validation, whole-unit quantities and explicit per-line rates. Its half-up rounding and split residual allocation are kit conventions; confirm any required accounting policy.
4. Keep data operations behind `api()`, active-user authorization and declared routes. Use private helpers. The starter supports owner/editor/viewer roles and refuses missing identity or shared-drive ownership.
5. Use request tokens for quote creation and receipts. A replay with changed data is a conflict. Conversion first finds an existing invoice for the quote, then reserves a number and appends an immutable snapshot under the lock. Do not allocate again on retry.
6. Sum every matching receipt within the project's explicit read limit; refuse overpayments. Bucket positive balances using calendar days after due date. Preserve a zero paid balance as zero.
7. Generate escaped PDF content outside locks. The starter downloads bytes; Drive storage, email, gateway payments and reminders are separate features, not automatic consequences of generating a PDF.
8. Run `node --test tests/quote-cash.test.mjs` and appropriate project checks. Verify authorization, Sheets behavior and PDF rendering in the owner's Google account before release.

## Source and generation rules

| Source | Generated output |
|---|---|
| `mockups/shared/quote-cash.js` | Day 6 `Math.gs` |
| `mockups/business/invoice-quote-to-cash.html` markup/style/PAGE LOGIC | Day 6 `Index.html` |
| Shared kit UI | Day 6 `UiKit.html` |

Run `node tools/build-catalog.mjs` after editing those sources. Edit Day 6 `Code.gs` directly for server behavior. Its README lists the exact route payloads and Script Properties.

## Non-obvious contracts

- Failed writes after number reservation can leave gaps. Investigate them; never lower the high-water mark to reuse a number.
- Invoice existence determines conversion, avoiding a second quote-status write that could fail independently.
- The snapshot includes the issuing company, customer and line values. Later profile changes must not rewrite it.
- Request tokens survive retries only while the page remains open; after reload, inspect the ledger before re-entering payment.
- Owner-only copy setup clears app configuration but retains business rows. Distribute a blank template, not a used customer ledger.
- Direct spreadsheet/script editors can modify storage. App-level immutable records are not a tamper-proof accounting system.

## Scope and evidence

**Kit convention, reviewed 2026-11-12:** the starter does not implement exports/LUT, TDS, reverse charge, refunds, credit notes, GST filing or e-invoice IRN/QR registration. If requested, research and implement them with their own tests; do not emulate them with an arbitrary zero rate or a generic deduction.

**Documented:** the linked official sources and status labels are in `research/sources.md` (Day 6 rows) and `catalog/src/docs.mjs`. **Unverified:** suitability/compliance for a particular supplier, supply or live deployment. Keep that distinction in hand-offs and product descriptions.
