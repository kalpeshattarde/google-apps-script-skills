# AKcelerateHQ CA Practice & Compliance Tracker

A clean, structured Google Sheets + Google Apps Script practice management system for Chartered Accountants, Tax Practitioners, and Accounting Firms. Tracks client compliance profiles, recurring GST and TDS obligations, document checklists with 1-click WhatsApp chase messages, challan and ARN tracking, fee billing, and daily morning digests.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Documents to chase** (v0.3.0): every client who still owes documents, soonest due first, return by return; one WhatsApp per client lists everything missing, in the practice's own name. Due dates follow the law: monthly or quarterly (QRMP, by state for GSTR-3B) GST, and the four TDS quarters (31 Jul, 31 Oct, 31 Jan, 31 May).
- **Statutory Due Date Radar**: Real-time KPI dashboard highlighting active clients, open filings, overdue statutory returns, and returns due within 7 days.
- **Automated Recurring Obligation Generator**: 1-click generation of monthly GSTR-1, GSTR-3B, and quarterly TDS-26Q filings for all active, applicable clients. Idempotent composite key (`clientId#returnType#period`) prevents duplicates.
- **Smart Document Checklist**: Auto-populated checklists by return type (Sales Invoices, GSTR-2B reconciliation, Form 16, Bank Statements) with interactive toggle and automatic status advancement to "Docs received".
- **Manual returns** (v0.4.0): ITR, Tax Audit, ROC, GSTR-9, Advance Tax and others the monthly generator does not make, with the due date you enter (none is assumed) and their own checklist; the same client, return and period is refused twice.
- **WhatsApp messages** (drafts you send yourself, in the practice's name from Settings): the documents still missing for a return; the tax payable and due date (only once you have entered the tax); the filing confirmation with the ARN (only for a filed return). No payment details are added.
- **Challan & ARN Recording**: Track tax liability, BSR/CIN challan references, official Acknowledgement/ARN numbers, and filing dates. The date of filing cannot be after today.
- **A filed return is locked** (v0.4.0): staff cannot move it back to another stage or change its due date, tax, challan or ARN; an admin can reopen it. Staff can still record its fee as billed or paid.
- **Practice Fee Billing**: Track retainer fees and per-filing charges with billing and manual receipt reference tracking. A fee marked Billed or Paid needs its amount; negative amounts are refused. The dashboard card **Fees Billed, Not Paid** adds the fees billed and not yet paid.
- **Automations** (⚡ in the app): a morning briefing at 08:00 that e-mails each staff member the returns they own that are due in the next 3 days or overdue, and not filed; **This week's filing deadlines** (Monday 09:00); **Filed but not billed** (Friday 16:00).

**For an existing copy (v0.4.0):** no new Script Properties, scopes or columns. Push the code, then **Deploy → Manage deployments → Edit → New version**. To roll back, choose the previous version there.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/ca-compliance-tracker/
├── app.config.json          # App manifest & environment configuration
├── localindex.html          # Standalone offline preview with full V8 Google mocks
├── README.md                # Documentation & operator guide
├── docs/
│   ├── PRD.md               # Product Requirements Document
│   └── REVIEW.md            # Code review against docs/CODE.md
├── src/
│   ├── Code.gs              # Consolidated backend (Shared core + ComplianceModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, responsive, dark/light)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks
    ├── compliance.test.mjs  # Compliance domain & business logic tests
    ├── duedates.test.mjs    # Statutory due dates, returns by GST frequency, the chase list
    ├── filingrules.test.mjs # Manual returns, months stored as date cells, the filed-return lock, fees, WhatsApp wording
    ├── chase.browser.test.mjs   # "Documents to chase" in headless Chrome
    ├── filings.browser.test.mjs # Manual return, WhatsApp refusals, 390 px phone, in headless Chrome
    ├── index.browser.test.mjs # Headless Chrome browser integration test
    └── localindex.test.mjs  # Standalone local preview verification
```

---

## Verification & Testing

Run all local domain tests:
```bash
node --test apps/ca-compliance-tracker/tests/*.test.mjs
```

Build and test local preview:
```bash
node tools/build-localindex.mjs ca-compliance-tracker
node --test apps/ca-compliance-tracker/tests/localindex.test.mjs
```

Run headless browser integration tests:
```bash
node --test apps/ca-compliance-tracker/tests/index.browser.test.mjs
```

Run monorepo validation:
```bash
npm run validate
```
