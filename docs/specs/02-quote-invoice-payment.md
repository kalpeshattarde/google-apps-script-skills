# Spec — Quote, Invoice & Payment Tracker (#2)

**Status:** Idea/Spec — not built, not validated. · **Closest blueprint:** `services` (scoped) or `portal`. · **Build-order:** 4th (high value, highest hardening risk). · **Date:** 2026-10-20

## Problem & buyer

Freelancers, small agencies and consultants send quotes in WhatsApp/Word, invoice in a sheet, and chase payment from memory. Revenue leaks between "quote sent" and "paid". **Buyer:** the owner of a 1–10 person service firm that quotes and bills.

## Primary outcome

Every job moves **quote → invoice → paid** with a sequential invoice number, a branded PDF, automatic overdue chasing, and one "who owes what" view. Nothing falls between stages.

## Core workflow (smallest complete)

Create a quote (line items + tax) for a customer → send a branded PDF → on acceptance, convert to an **invoice with a sequential number** → record payments (manual or a Razorpay link) → auto-remind when overdue → collections/aging view.

## Blueprint mapping

Start from `services`, scope with `--pages Dashboard,Customers,Payments,Reports,Notifications,Users,Settings,Logs --home Dashboard` (drop Calendar/Campaigns/Analytics/Register/Portal).

## Reuse from the kit

- **Payments** module: `payments.summary/record/remind/link`, overdue reminder trigger, manual-payment validation + audit, customer-scoped payment links. Razorpay adapter.
- **Reports/PDF** (recipe **15-pdf-reports**) for quote/invoice/receipt PDFs; **DriveFiles** to store them.
- **`Db.nextNumber_`** (exists) for sequential invoice numbers **inside a lock**.
- **Messaging** for sending; **reminder pattern** for overdue chasing (the kit already has `payments.remind`).

## Product-specific build (the real work — this is a big one)

- **Quotes** and **Invoices** as documents with **LineItems**; quote→invoice conversion.
- **Tax (GST) calculation + rounding**; totals that reconcile to the penny.
- **Invoice-number integrity** (no gaps/dupes, even under concurrency — `nextNumber_` under `Db.withLock_`).
- Status lifecycle: draft → sent → accepted → invoiced → part-paid → paid → overdue.
- **Reconciliation**: payments linked to invoices; balance = invoiced − received (recorded history preserved, balances computed — never overwrite history).

## Schema deltas

New: `Quotes`, `Invoices`, `LineItems`. Reuse: `Payments`, `Customers`.

## Shared with other products

Payments/Razorpay/PDF → #3, #4. Reminders → all. Collections dashboard pattern → #3.

## Riskiest assumption

That correct tax + numbering + branded PDF, **on the customer's own Google/Sheets with their data**, is worth paying for versus free invoicing tools (Zoho Invoice free tier, etc.). Differentiation must be data-ownership + integration with the rest of their ops, not features alone.

## Effort & hardening risk

**Effort: High.** **Hardening risk: HIGH** — money movement, tax correctness, invoice-number integrity, reconciliation, and PDF export (the kit's `pdfFromSheet` uses an **undocumented** export URL) all need heavy local **and** live testing. **Release blockers:** duplicate payment processing, duplicate/gap invoice numbers, wrong tax. Do not pilot against a real customer's billing until these are green live.

## Commercial (hypothesis)

Level 2–3 (₹10,000–₹1,00,000+) — money tools command more, and this leads to larger implementation contracts. Crowded market; win on ownership + bundling with #1/#4.

## Out of scope (v1)

Recurring billing/subscriptions, multi-currency, e-invoicing/IRN/GST-portal compliance, bank reconciliation, credit notes (all explicitly later).
