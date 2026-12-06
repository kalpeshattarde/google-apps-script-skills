# AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker

**Category:** 09 Interior Design, Construction & Architecture (Civil Engineering Division)  
**App ID:** `construction-billing-tracker`  
**Keyword:** `MEASURE`  
**Theme:** Steel Blue (`#0369a1`) & Safety Amber (`#f59e0b`)  
**Storage Prefix:** `CBL_`

Civil engineering infrastructure, commercial building contracting, and subcontractor billing management system built on Google Sheets and Apps Script. Solves chaotic paper measurement books (MB) with digital volumetric formulas ($N \times L \times B \times D$), streamlines running account (RA) bill generation with automated 5% retention deductions and 10% mobilization advance recovery, manages trade subcontractor ledgers with advance disbursement tracking, logs concrete compressive strength cube tests (7d / 28d MPa), and dispatches 1-click WhatsApp Interim Payment Certificate (IPC) notifications.

---

> **New in v0.2.0:** **Money with Clients** (bills waiting for certification, certified bills unpaid, approved work not billed, retention due back, advance still to recover); advance recovery that stops at the advance given; no billing past the work order; part payments with TDS.

## Capabilities

1. **Operations & Billing Radar:**
   - Real-time dashboard tracking Active Site Contracts, Total Work Order Value (₹), Total Certified Billed (₹), Pending MB Approvals, RA Bills Awaiting Certification, Total Retention Money Held, and Subcontractor Net Balance Payable.
   - Immediate visual cues for pending consultant signoffs and defects liability period (DLP) milestones.

2. **Site Contracts & Work Packages Registry:**
   - Central work order registry with project/site names, developer/client details, trade packages (RCC, Excavation, Masonry, Waterproofing, MEP), contract value, retention rate (5%), advance recovery rate (10%), and site engineer assignments.
   - Real-time tracking of cumulative billed amounts and retention money reserves.

3. **Digital Measurement Book (MB Entries):**
   - Structural item descriptions with volumetric dimensional inputs: Numbers ($N$), Length ($L$), Breadth ($B$), and Depth/Height ($D$).
   - Automated unit-specific formula calculations for cubic metres (`cum`), square metres (`sqm`), running metres (`rmt`), metric tons (`mt`), and piece counts (`nos`).
   - Multi-stage verification workflow (`Draft` → `Checked by Consultant` → `Approved for Billing` → `Billed in RA`) with single-entry approval and bulk-approval actions.

4. **Running Account (RA) Bills & IPC Statements:**
   - Automated bill generator aggregating all unbilled, approved MB entries for a selected contract.
   - Automatic deductions for contractual retention money (5%) and mobilization advance recovery (10%).
   - Itemized 18% GST calculation and net basic / net payable statement generation.
   - Multi-stage billing lifecycle (`Draft` → `Submitted` → `Certified` → `Paid`) with consultant sign-off and payment reference logging.

5. **Subcontractor Accounts & Trade Retention Ledger:**
   - Trade contractor directory (Formwork, Reinforcement Fixing, Concrete Pouring, Masonry, Blockwork).
   - Real-time ledger recording total certified work, advances disbursed, retention money held, and net balance payable.
   - 1-Click modal for disbursing on-site cash/bank advances with immediate balance decrement.

6. **Concrete Compressive Strength Cube Tests & Safety Logs:**
   - Pour-specific concrete quality register logging 7-day and 28-day compression test results in MPa against target grades (M25, M30, M40).
   - Automated pass/fail threshold compliance evaluation and consultant signoff tracking.
   - Daily site safety inspection log capturing incidents, near misses, and 100% PPE compliance audits.

7. **1-Click WhatsApp Client & Subcontractor Communications:**
   - Measurement Verification Notice: Informs subcontractor of approved MB quantities and billing inclusion.
   - RA Bill Submission Notice: Sends detailed Interim Payment Certificate (IPC) abstract to client/developer accounting.
   - Retention Release Request: Formal notification upon completion of the 12-month Defects Liability Period (DLP).

8. **Automated 8 AM Site Briefing Daily Digest:**
   - Time-driven trigger (`civilDailyDigest`, installed by the menu's **Install triggers**) delivering a morning summary of active contracts, pending MB approvals, approved MB ready for billing, RA bills awaiting certification, retention held and subcontractor balances (no cube test alerts yet).
   - Sent at most once a day, to every active editor and admin (inbox notification + e-mail), through the shared `deliverDailyDigest_`.
   - `tools/build-code.mjs` is **stale, do not run**: it writes `src/Code.gs` with product code from before the 2026-11-14 audit and the 2026-11-15 fixes (it would bring back a product `installTriggers`, `'domain'` sign-in and the digest that sent nothing). `src/Code.gs` is the source of truth.

---

## Verification

- **Local Tests:** `21/21` automated tests passing via `node --test tests/*.test.mjs` (including unit logic, volumetric formulas, billing calculations, and headless Chrome browser automation via CDP).
- **Workspace Validation:** `npm run validate` clean with 0 errors and 0 warnings.
