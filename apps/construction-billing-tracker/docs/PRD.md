# Product Requirements Document (PRD) — AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker

**Product:** AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker  
**Slug:** `construction-billing-tracker`  
**Category:** 09 Interior Design, Construction & Architecture (Civil Engineering Division)  
**Keyword:** `MEASURE`  
**Status:** MVP Built & Verified Locally

---

## 1. Problem Statement & Market Opportunity

Civil contractors, infrastructure subcontractors, MEP (Mechanical, Electrical, Plumbing) specialists, and project management consultancies face severe cash-flow crunches and costly arbitration disputes due to fragmented site measurement and billing practices:
1. **Paper-Based Measurement Books (MB) & Calculation Errors:** Physical measurement logs with pencil notes lead to formula errors, lost entries, and disputed dimensions ($N \times L \times B \times D$) between subcontractors and principal employers.
2. **Running Account (RA) Bill Delays:** Preparing cumulative RA bills manually takes weeks, stalling cash flow for weekly labor payroll and vendor materials.
3. **Retention Money & Advance Recovery Confusion:** Contracts mandate 5% retention money and 10% mobilization advance recovery. Calculating cumulative deductions manually across prior RA bills frequently causes billing disputes or accidental overpayments.
4. **Subcontractor Payment Leakage:** Trade contractors (RCC, masonry, plaster, waterproofing) operate on varied piece-rate schedules without unified ledgers tracking work certified versus advances paid.
5. **Quality & Concrete Cube Strength Compliance:** Regulatory and client specifications require mandatory 7-day and 28-day compressive concrete strength cube tests (MPa) alongside daily site safety logs. Missing test documentation holds up bill certification.

---

## 2. Core Functional Requirements

### 2.1 Site Contracts & Work Packages Registry
- Lifecycle tracking: `Active` → `Under Billing` → `Handover` → `Completed`.
- Fields: Contract Code (`CNT-YYYY-NNN`), Project / Site Name, Principal Employer / Developer, Work Package (Excavation, RCC Structure, Brickwork, Plastering, Flooring, Waterproofing, MEP), Work Order Value (₹), Retention Rate (default 5%), Mobilization Advance Recovery Rate (default 10%), Total Billed, Retention Held, Total Paid.

### 2.2 Digital Measurement Book (MB)
- Captures physical site measurements with automated volumetric formula engine:
  - $\text{Quantity} = N \times L \times B \times D$ (where $N = \text{Nos/Multiplier}$, $L = \text{Length}$, $B = \text{Breadth}$, $D = \text{Depth/Height}$).
  - Multi-unit support: `cum` (cubic meters), `sqm` (square meters), `rmt` (running meters), `mt` (metric tonnes), `nos` (numbers).
- Multi-tier verification stages: `Draft` → `Checked by Consultant` → `Approved for Billing` → `Billed in RA`.
- Bulk approval actions for project directors and consulting engineers.

### 2.3 Running Account (RA) Bill Generator
- Automatically aggregates unbilled, approved MB entries into sequential RA bills (`RA-NNN`).
- Cumulative calculation logic:
  - $\text{Gross Amount} = \sum (\text{Approved MB Items} \times \text{Item Rates})$
  - $\text{Retention Deduction} = \text{Gross Amount} \times \text{Retention Rate (5\%)}$
  - $\text{Advance Recovery} = \text{Gross Amount} \times \text{Advance Rate (10\%)}$
  - $\text{Taxable Value} = \text{Gross Amount} - \text{Retention} - \text{Advance Recovery}$
  - $\text{GST (18\%)} = \text{Taxable Value} \times 0.18$
  - $\text{Net Payable} = \text{Taxable Value} + \text{GST}$
- Bill lifecycle: `Submitted` → `Certified by Consultant` → `Paid`.

### 2.4 Subcontractor Trade Accounts Ledger
- Tracks specialized agencies (`SUB-NNN`): Trade Specialization, Total Work Certified (₹), Advance Paid (₹), Retention Held (₹), Net Balance Payable (₹).
- Supports direct advance logging and automated balance recalculation upon RA bill certification.

### 2.5 Safety & Quality Compliance Logs
- Records concrete compressive cube test specimens (`SFT-NNN`):
  - Grade (M20, M25, M30, M35, M40), Pour Location, 7-Day Target & Achieved MPa, 28-Day Target & Achieved MPa, Pass/Fail Compliance Indicator.
- Site safety inspection logging: Incident Class, PPE Compliance Rate, Hazard Corrective Actions.

### 2.6 1-Click WhatsApp Client Communications
- Pre-drafted WhatsApp templates:
  - **MB Verification Alert:** Notifies client consultant of newly submitted measurement sheets ready for joint inspection.
  - **RA Bill Submission:** Formatted billing dispatch with gross amount, deductions, GST, and net payable.
  - **Retention Money Release Notice:** Formal reminder for retention release post-Defects Liability Period (DLP).

### 2.7 Automated 8 AM Daily Site Operations Digest
- Scheduled trigger (`civilDailyDigest_`) protected by concurrency lease (`LEASE_CIVIL_DIGEST`).
- Summarizes pending MB approvals, certified RA bills awaiting disbursement, and upcoming 7d/28d cube test schedules.
