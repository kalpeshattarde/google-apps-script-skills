# Product Requirements Document (PRD) — AKcelerateHQ Legal Practice & Case Hearing Manager

**Product ID:** `legal-case-manager`  
**Product Name:** AKcelerateHQ Legal Practice & Case Hearing Manager  
**Target Niche:** Independent Advocates, Law Firms, Dispute Resolution Ateliers, Corporate Retainers (`legal`)  
**Keyword:** `LEGAL`  
**Brand Accent:** `#1e3a8a` (High-Court Executive Navy & Gold: `linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)`)

---

## 1. Executive Summary & Problem Statement

Advocates, litigation law firms, dispute resolution attorneys, and corporate legal retainers manage high-stakes caseloads across multiple judicial forums (Supreme Court, High Courts, NCLT, arbitral tribunals, district courts). They face critical daily operational vulnerabilities:

1. **Missed Cause List Hearings & Case Default**: Junior associates and clerks managing hearing cause lists across multiple courtrooms often miss item serials or bench listings, resulting in adverse ex-parte orders or matter dismissals in default.
2. **Fatal Limitation Period Expirations**: Statutory limitation deadlines for filing appeals, revisions, review petitions, or special leave petitions (SLP) carry strict statutory expiry dates under the Limitation Act. Overlooking a deadline forfeits client rights and creates legal malpractice liability.
3. **Disbursement Leakage**: Substantial out-of-pocket expenses (court fees, senior advocate briefing fees, process fees, certified copies, stenography) paid during litigation are frequently lost in paper slips and never billed back to clients.
4. **Chaotic Client Communication**: Clients call frantically for hearing updates; associates spend hours typing manual WhatsApp messages with outcomes and next hearing dates.
5. **Delayed Fee Note Settlement**: Lack of formal fee note generation with professional fees, disbursements, and 18% GST leads to uncollected balances and working capital starvation.

**AKcelerateHQ Legal Practice & Case Hearing Manager** provides a Google Workspace-native litigation operations center:
- Live Court Hearing Diary and Daily Cause List Radar tracking today's and tomorrow's courtroom hearings.
- Statutory Limitation Period Radar with real-time countdown alerts (30d, 15d, 7d, 2d).
- 1-Click Hearing Outcome Logger with automatic next-hearing date scheduling and matter stage progression.
- Automated 1-Click WhatsApp Client Updates for hearing outcomes, limitation alerts, and fee notes.
- Case Disbursements Ledger with unbilled tracking and automatic fee note aggregation.
- Professional Legal Fee Notes with itemized disbursements, optional 18% GST, advance deduction, and payment receipts.
- Automated 8 AM Daily Morning Court Diary Briefing Digest.

---

## 2. Key Personas & Roles

1. **Managing Partner / Senior Advocate (Admin)**: Full oversight over case matters, fee agreements, professional fee notes, billing ledger, team permissions, and automated morning briefing digests.
2. **Associate Advocate / Legal Counsel (Editor)**: Daily courtroom cause-list diary management, hearing outcome logging, statutory limitation filing stage progression, disbursement recording, and fee note generation.
3. **Court Clerk / Junior Assistant (Viewer)**: Read-only access to courtroom cause-list schedules, bench details, and case numbers.

---

## 3. Data Architecture (Spreadsheet Tables)

1. **`Matters`**: Core legal cases and client retainer profiles.
   - Keys: `id` (`MAT-YYYY-NNN`), `clientName`, `clientPhone`, `clientEmail`, `caseTitle`, `courtForum`, `caseNumber`, `caseType`, `benchJudge`, `opposingParty`, `opposingCounsel`, `stage`, `assignedAssociate`, `status`, `totalAgreedFee`, `nextHearingDate`, `notes`, `createdAt`, `updatedAt`.
2. **`Hearings`**: Courtroom hearing cause-list entries.
   - Keys: `id` (`HRG-NNN`), `matterId`, `caseNumber`, `clientName`, `hearingDate`, `hearingTime`, `causeListSerial`, `courtroom`, `benchJudge`, `purpose`, `attendanceCounsel`, `outcomeNotes`, `nextHearingDate`, `status`, `createdAt`, `updatedAt`.
3. **`LimitationTracker`**: Statutory filing deadlines countdown.
   - Keys: `id` (`LIM-NNN`), `matterId`, `caseNumber`, `clientName`, `filingType`, `limitationExpiryDate`, `statutoryDays`, `alertLevel`, `filingStatus`, `diaryNumber`, `notes`, `createdAt`, `updatedAt`.
4. **`Disbursements`**: Out-of-pocket litigation case expenses.
   - Keys: `id` (`DSP-NNN`), `matterId`, `caseNumber`, `expenseDate`, `category`, `amount`, `receiptRef`, `billedStatus`, `feeNoteId`, `notes`, `createdAt`, `updatedAt`.
5. **`FeeNotes`**: Formal legal professional fee notes and billing statements.
   - Keys: `id` (`FEE-YYYY-NNN`), `matterId`, `clientName`, `clientPhone`, `clientEmail`, `caseNumber`, `feeNoteDate`, `description`, `professionalFee`, `disbursementsAmount`, `subtotal`, `gstRate`, `gstAmount`, `totalAmount`, `advanceDeducted`, `balanceDue`, `paymentStatus`, `paidAmount`, `paymentMode`, `paymentDate`, `notes`, `createdAt`, `updatedAt`.
6. **`_Users`**: User access and role management.
   - Keys: `email`, `role`, `active`.
