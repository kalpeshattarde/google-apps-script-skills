# CA Practice & Compliance Tracker — v0.1 requirements

For Chartered Accountants, tax practitioners, and accounting firms in India managing recurring GST, TDS, ITR, and ROC compliance obligations for their clients. Backlog evidence and keyword COMPLIANCE come from `deployment/templates/catalog.json`. This is template-program app #13; no time savings or revenue results are claimed prior to an actual pilot.

## Included workflow

1. **Client Master Directory:**
   - Create and manage client entities across structures: `Individual`, `Proprietorship`, `Partnership`, `Company`, `LLP`, `Trust`.
   - Store PAN, GSTIN, primary contact details, assigned staff / article assistant (`owner`), applicable compliances (GST, TDS, Audit), and agreed fee.
   - Server-side role checks enforce that only editors/admins can create or modify client masters.

2. **Compliance Generation & Scheduling:**
   - Generate filing obligations for a given period (e.g. Month `2026-10` or Quarter `Q2 2026-27`) based on each active client's applicable compliance flags.
   - Standard Indian return types:
     - GST: `GSTR-1` (due 11th), `GSTR-3B` (due 20th), `GSTR-9` (annual)
     - TDS: `TDS-26Q` (vendor TDS), `TDS-24Q` (salary TDS)
     - Income Tax: `ITR`, `Tax Audit` (Sec 44AB), `Advance Tax` (quarterly installments)
     - ROC/MCA: `ROC-Annual` (AOC-4 / MGT-7)
   - Idempotent period generation: unique `periodKey` (`clientId#returnType#period`) prevents duplicate filings on repeated runs.

3. **Filing Lifecycle & Document Checklist:**
   - Workflow stages: `Pending docs` → `Docs received` → `In computation` → `Challan pending` → `Ready to file` → `Filed` (or `Cancelled`).
   - Default checklist items created per return type (e.g., Bank statement, Purchase register, GSTR-2B reconciliation, Form 16 / AIS).
   - Staff mark items `Received` with timestamps.
   - Click-to-chat WhatsApp reminder draft pre-fills client contact and missing checklist items for quick document chasing.

4. **Challans & Acknowledgement Details:**
   - Record computed tax payable, Challan BSR / CIN reference, and payment confirmation.
   - When marking `Filed`, record acknowledgement number (ARN / Ack No.) and filing date. Once filed, filing details are locked against accidental modification.

5. **Fee Tracking & Manual Receipts:**
   - Track billing status (`Unbilled`, `Billed`, `Paid`) and fee amount for each compliance filing or client retainer.
   - Record manual bank/UPI receipt references with deduplication and balance tracking.

6. **Due Date Radar & Daily Digest:**
   - Practice radar groups active obligations: Overdue, due in ≤7 days, due in 8–15 days, and completed.
   - Private daily trigger handler (`complianceDailyDigest_`) runs with lease protection at 08:30 to send assigned staff an email summary of upcoming and overdue tasks. No automated client emails or WhatsApp sends.

7. **Sample Practice Seeding:**
   - Built-in one-click demo data for empty offices: 5 synthetic clients, active filings across stages, sample checklists, and billing records under a reentrant Db lock.

## Delivery and limits

- Self-contained 2-file architecture: `Code.gs` + `Index.html` + `appsscript.json`. Framework sections synced from `shared/kit/core/`.
- Single-page application UI with responsive design (desktop + mobile), light/dark theme support, and strict text escaping to prevent XSS.
- Small-to-medium practice capacity: paginated queries up to 100 clients / 200 active filings per period view.
- This app tracks practice compliance workflow; it does not connect directly to Government GSTN or Income Tax filing APIs. Staff verify portal submissions independently.
- No real emails or messaging during testing. Preview publication requires explicit owner approval; promotion requires a verified real copy.

## Acceptance evidence

Local unit, integration, and CDP headless-Chrome browser tests passing (light/dark themes, desktop/phone viewports, full filing progression from docs to filing to billing). Manifest registration, root validation (`npm run validate`), and full workspace test suite passing with zero errors.
