# AKcelerateHQ Invoice Manager — Context

**Product #2 — Quote, Invoice & Payment Tracker.** The billing core and Invoices page are built and locally/browser tested; the branded PDF remains live-only. Full product requirements live in the spec [../../../docs/specs/02-quote-invoice-payment.md](../../../docs/specs/02-quote-invoice-payment.md). Factory context: [../../../docs/CONTEXT.md](../../../docs/CONTEXT.md).

## Architecture

Generated from the kit on the `starter` base. The kit `Payments` module provides payment recording, summaries and reminders; Razorpay remains optional. Product-specific `Billing.gs` provides sequential invoice numbering, line items/tax, payment reconciliation, quotes and quote conversion. `PageInvoices.html` provides the invoice workflow and is registered in `WebApp.gs`.

The app inherits the kit's one `doGet` router + `api()` dispatcher, Sheets-as-DB via `Db` (lock/validation/UUID ids), server-side roles and runtime branding. Auth is `google` (internal/staff use for v1).
