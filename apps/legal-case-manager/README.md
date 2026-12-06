# AKcelerateHQ Legal Practice & Case Hearing Manager

A high-converting Google Sheets + Google Apps Script court litigation command center, hearing cause-list diary, limitation period countdown radar, case disbursements ledger, and professional fee notes billing system for Independent Advocates, Litigation Law Firms, Dispute Resolution Attorneys, Corporate Retainers, and Arbitrators. Replaces missed cause-list hearings, fatal limitation period expirations, unbilled case disbursements, chaotic WhatsApp client updates, and delayed fee note settlements.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Cause List & next dates** (v0.2.0): every next date logged on a hearing becomes a hearing in the diary. The **Cause List** tab shows the next court day (or any day) by court and item number with parties, purpose, time and counsel, plus the limitation deadlines of those matters, and prints just the list. Underneath, **Matters without a next date** lists active matters whose last hearing passed with no date recorded.
- **Executive Court Operations Radar**: Real-time KPI dashboard tracking Active Matters, Today's Hearings on the Cause List, Tomorrow's Hearings, Urgent Statutory Limitations (<15 days, highlighted in amber/red), Total Unbilled Case Disbursements (₹), and Outstanding Fee Notes Balance (₹).
- **Case Matters Directory**: Comprehensive legal matter profiles (`Matters` schema) tracking custom IDs (`MAT-YYYY-NNN`), case title, client name, client phone, client email, court/forum (e.g. Supreme Court of India, High Court, NCLT, DIAC Arbitration, District & Sessions Court, DRT, Consumer Forum), case/filing number (e.g. WP(C) 1245/2026), case type (`Civil`, `Corporate`, `Arbitration`, `Criminal`, `Taxation`, `Constitutional`), bench/judge, opposing party, opposing counsel, litigation stage (`Admission`, `Notice Issued`, `Evidence`, `Final Arguments`, `Reserved for Order`, `Disposed`), assigned associate, agreed total fee (₹), next scheduled hearing date, and matter notes.
- **Daily Court Diary & Hearing Cause List**: Daily court hearing calendar (`Hearings` schema, `HRG-NNN`) capturing matter ID, case number, hearing date, hearing time, cause list serial item number (e.g. Item 14), courtroom, purpose of hearing (`Oral Arguments`, `Evidence`, `Notice Returnable`, `Interim Relief`), and attendance counsel.
- **Hearing Outcome Logger & WhatsApp Dispatch**: 1-Click hearing outcome recording capturing what transpired before the bench, setting the next hearing date, updating matter stage, and generating a pre-formatted WhatsApp client update ready to send in 1 click.
- **Statutory Limitation Period Radar**: Real-time countdown tracking statutory limitation deadlines (`LimitationTracker` schema, `LIM-NNN`) for appeals, revisions, review petitions, special leave petitions (SLP), and written statements. Features visual countdown badges (`Immediate_2d`, `Critical_7d`, `Urgent_15d`, `Normal`), filing stage progression (`Drafting` → `Vetted by Senior` → `Court Fees Paid` → `Filed in Registry` → `Listed`), and diary lodging number recording.
- **1-Click WhatsApp Limitation Alerts**: Formats high-priority WhatsApp alert drafts with case number, client name, filing type, limitation expiry date, and remaining days count.
- **Case Disbursements Ledger**: Case expenditure tracker (`Disbursements` schema, `DSP-NNN`) tracking court fees, senior counsel briefing fees, process/publication fees, stenography & translation, travel & lodging, and paperbook printing, with voucher reference numbers and billed/unbilled status.
- **Professional Legal Fee Notes & Invoicing**: Generate formal legal fee notes (`FeeNotes` schema, `FEE-YYYY-NNN`) combining professional appearance fees, auto-aggregated unbilled case disbursements, optional 18% GST calculation, advance fee deductions, and balance due tracking. Automatically marks included disbursements as `Billed`.
- **Fee Payment Recording & 1-Click WhatsApp Receipts**: Record fee payments with payment mode (UPI, NEFT/RTGS, Cheque, Cash) and auto-updating balance due. Generates structured WhatsApp fee note and payment acknowledgement drafts.
- **Automated 8 AM Court Diary Digest**: Morning background briefing trigger (`legalDailyDigest_`) protected by script lock and lease control (`LEASE_LEGAL_DIGEST`), emailing counsels and associates with today's courtroom cause list and limitation deadlines expiring within 7 days.
- **High-Court Navy & Gold Executive Styling**: Deep brand aesthetic (`--primary: #1e3a8a`, `linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)`, `--accent: #d97706`), glassmorphic header, 6 executive KPI cards, daily cause list tables, statutory countdown radar, quick action modal workflows, and responsive dark/light mode.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/legal-case-manager/
├── app.config.json          # App manifest & environment configuration
├── localindex.html          # Standalone offline preview with full V8 Google mocks
├── README.md                # Documentation & operator guide
├── docs/
│   ├── PRD.md               # Product Requirements Document
│   ├── CHANGES.md           # Change log
│   ├── CONTINUATION.md      # Hand-off and next steps
│   ├── MEMORY.md            # Facts and architecture lessons
│   └── REVIEW.md            # Code review against docs/CODE.md
├── src/
│   ├── Code.gs              # Consolidated backend (Shared core + LegalModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, Navy & Gold theme)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks (5 tests)
    ├── legal.test.mjs       # Legal practice & cause list business logic tests (7 tests)
    ├── index.browser.test.mjs # Headless Chrome browser integration test (1 test)
    └── localindex.test.mjs  # Standalone local preview verification (3 tests)
```

---

## Verification Suite

Run all tests from the repository root:
```bash
# Smoke and unit tests
node --test apps/legal-case-manager/tests/app.test.mjs
node --test apps/legal-case-manager/tests/legal.test.mjs
node --test apps/legal-case-manager/tests/localindex.test.mjs
node --test apps/legal-case-manager/tests/index.browser.test.mjs

# Or run the entire suite
npm test
```
