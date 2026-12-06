# AKcelerateHQ Invoice Manager — Continuation / Hand-off

**Status (2026-11-15): CORE + INVOICE BUILDER BUILT, locally and browser tested; NOT live-tested.**

Two-file app: `src/Code.gs` + `src/Index.html`.
- **Billing:** sequential INV/QUO numbering under lock, itemised lines with GST, payment reconciliation, quote→invoice conversion, recurring cycles, aging, overdue reminders, multi-mode 1-click WhatsApp payment reminders with remaining balance, overdue notices, payment receipts, and invoice share.
- **Builder (v0.8.0):**
  - shared `DocEngine` for totals + document HTML: discount/surcharge/shipping, inclusive/exclusive tax, integer cents
  - split form + live-preview document builder
  - layout designer (section order/visibility, styling)
  - catalog and business profile
  - per-document layout/business snapshots
  - Preview / Print / Download PDF / Email PDF from the invoice and quote drawers

**47/47 tests pass** (2026-11-15; local, headless-Chrome builder/designer/SPA, and the localindex preview checks). Interactive multi-mode WhatsApp dispatch modal (`openWhatsappInvoiceModal`) and 1-click table row buttons added. Synced `shared/kit/core/WebApp.gs` dialog fix (passes full boot context: user, role, timeZone, baseUrl, and runs `extendPageTemplate_` to load the document engine). Security 2026-11-07: set-up functions refuse web-app visitors ([Sales CRM review](../../sales-crm/docs/SECURITY-REVIEW.md), item C; see CHANGES.md).

Spec/PRD: [../../../docs/specs/02-quote-invoice-payment.md](../../../docs/specs/02-quote-invoice-payment.md). Governance: factory [RULES](../../../docs/RULES.md) / [AGENTS](../../../AGENTS.md) / [CODE](../../../docs/CODE.md).

## Resume prompt

```text
Continue AKcelerateHQ Invoice Manager (Quote, Invoice & Payment Tracker) in apps/invoice-manager.
Read docs/CONTINUATION.md, docs/MEMORY.md and the spec docs/specs/02-quote-invoice-payment.md.
Framework sections of Code.gs come from ../../shared/kit/. Verify: node --test "tests/*.test.mjs" (expect 47/47).
Pricing/rendering lives ONLY in docEngineFactory_ (Code.gs) — keep it self-contained.
Next: run the live-verification checklist below on a real Google account.
```

## Live-verification checklist (needs a Google account; none of this has been run)

1. `clasp push`, then run **setupDatabase**. Expect new sheets `Layouts`, `CatalogItems`, `Businesses`, plus new columns on Invoices/Quotes/lines/Customers. Existing data must be untouched.
2. Web app → **Business profile**: save it with a leading-zero account number. Check the `Businesses` sheet keeps the zeros.
3. **Layouts**: create a layout, reorder and hide sections, save, and set it as the default for invoices.
4. **New document**: issue an invoice with a discount %, shipping and inclusive tax. Check the Invoices sheet total matches the preview total.
5. Drawer → **Preview / PDF**:
   - **Download PDF**: does the download work inside the Apps Script iframe? If it's blocked, fall back to opening the PDF in a new tab, or save it to Drive (needs `drive.file`; ask before adding the scope).
   - Open the PDF and check: page size (A4/Letter `@page`), fonts, the **₹ glyph** (if it renders as a box, use the layout's "Currency shown as: Code"), the logo (uploaded data URI or https URL), table layout and page breaks with 30+ lines.
   - **Print** from the preview (iframe `allow-modals`).
6. **Email PDF** to an address you own: attachment arrives and is named `INV-000001.pdf`; a second send within 2 minutes prompts first; the reply-to is the business email.
7. Edit the layout and the business profile, then re-open an old invoice. It must look unchanged (snapshots).
8. Quote with adjustments → Accept → Convert: invoice total equals quote total.

## To perfect (next slices)

- Customers page in the SPA can't edit `address`/`gstin` yet; the builder fills them from the record, or they're typed per document.
- Customer picker loads the first 500 customers (alphabetical). Add search-as-you-type over `Db.query` if a buyer has more.
- Optional: "Save PDF to Drive" (needs the `drive.file` scope; ask first), per-layout custom labels, GST split (CGST/SGST/IGST) in the totals, HSN/SAC column.
- Older spec item "branded PDF" is now covered by `documents.pdf` (pending live verification above).

**Release blockers (CODE.md):** duplicate payment processing, duplicate/gap invoice numbers (keep numbering inside `Db.withLock_`; the snapshot/layout check runs *before* `nextNumber_`, so a refused layout burns no number), wrong tax. This is the highest-risk product to harden: heavy local and live testing before real billing.

**Local preview:** open `localindex.html` (production code on in-browser fakes, sample data, admin). Rebuild after changing `src/`: `node tools/build-localindex.mjs invoice-manager` (`tests/localindex.test.mjs` fails while it is stale). It is not live verification.
