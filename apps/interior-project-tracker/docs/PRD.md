# PRD — AKcelerateHQ Interior Project & Payment Tracker

## 1. Problem Statement & Niche Context
Interior designers, architects, fit-out contractors, and renovation studios manage high-stakes, multi-month projects involving multiple vendors, custom craftsmen, and tight cash-flow dependencies. In typical practices across India (and global boutiques):
- Project agreements and BOQs are drafted in disparate spreadsheets or PDFs.
- Stage milestone payments (advance, carcass, finishes, handover) are frequently delayed because designers lack a unified view of what stage has been reached and when payments fall due.
- Chasing clients for stage payments requires manual messaging on WhatsApp without clear invoice references or bank transfer instructions.
- Procurement from plywood marts, hardware suppliers, marble yards, and painters is loosely coordinated on WhatsApp, resulting in site delays and unrecorded payments.
- Clients repeatedly call and text asking "What happened on site today?" because daily progress is unstructured.
- Final handover stalls due to unorganized punch lists and lost retention monies.

## 2. Product Objectives
- **Centralize Turnkey Operations**: One single Google Spreadsheet and modern Web App that tracks projects from initial BOQ scope estimation to final snag resolution.
- **Stage Payment Cash Flow Gate**: Automatically generate milestone payment schedules based on contract value (10% advance, 20% approvals/rough-in, 30% carpentry carcass, 25% finishes/kitchen, 15% handover retention), and provide 1-click WhatsApp payment requests with studio bank details.
- **Material Procurement & Vendor POs**: Track vendor commitments, delivery statuses (`Ordered`, `Partially Delivered`, `Delivered at Site`, `Delayed`), and vendor payments to keep gross margins clear.
- **Structured Daily Site Progress**: Enable site supervisors and designers to log daily work done, manpower headcounts, active trades, and Google Drive photo walkthroughs, with 1-click WhatsApp daily updates for clients.
- **Pre-Handover Snag Resolution**: Categorize defects by room and severity, assign them to craftsmen/vendors, and track resolution before final client sign-off.
- **8 AM Studio Briefing Digest**: Automated morning digest alerting principals of payments due in 3 days, expected vendor deliveries, critical snags, and approaching handover dates.

## 3. Data Model & Architecture
Strict 2-file Google Apps Script architecture (`src/Code.gs` + `src/Index.html` + `src/appsscript.json`), bound to a Google Spreadsheet.
- `Projects`: Master project register with contract values, carpet area, client contact details, stage, and lead designer.
- `BoqItems`: Bill of quantities scope catalog with category, room, quantity, unit rate, and progress status.
- `Milestones`: Stage payment schedule with amounts, due dates, paid amounts, payment modes, references, and stage invoices.
- `VendorOrders`: Purchase orders for timber, hardware, marble, paint, and labour contractors with delivery and payment tracking.
- `SiteLogs`: Daily progress diary with manpower count, trades on site, blockers, and Google Drive media links.
- `SnagItems`: Pre-handover defects punch list with location, severity (`Minor`, `Moderate`, `Critical`), assigned vendor, and resolution notes.
- System tables: `Users`, `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`.

## 4. Security & Compliance
- Server-side role checks (`Auth.roleFor`, `requireOwnerOrAdmin_`).
- Data mutations locked via `Db.withLock_` for concurrency safety.
- Formula injection protection (`escapeFormula_`) on all user-supplied text.
- Script properties lease protection (`LEASE_INTERIOR_DIGEST`) on daily background triggers.
- No real personal data in source or sample data (synthetic +91 55... phone numbers and @example.com emails).
