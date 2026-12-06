# AKcelerateHQ Interior Project & Payment Tracker

A clean, structured Google Sheets + Google Apps Script project operations and cash-flow management system for Interior Designers, Architects, Turnkey Fit-out Contractors, and Renovation Studios. Eliminates WhatsApp-based tracking by centralizing client projects, itemized Bill of Quantities (BOQ), milestone stage payments, vendor purchase orders, daily site progress logs, and pre-handover snag lists.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Studio Projects Radar**: Real-time KPI dashboard tracking active projects, total contract bookings value, milestone stage payments collected, pending stage receivables, committed vendor costs, and estimated gross margin.
- **Project Directory & Contracts**: Master register of residential, commercial, fit-out, and renovation projects with client contact details, site address, carpet area (sq. ft.), contract value, target handover date, current stage, and lead designer.
- **Bill of Quantities (BOQ)**: Itemized scope catalog across trade categories (Civil & Masonry, Carpentry & Modular, False Ceiling & POP, Electrical & Lighting, Plumbing, Painting & Polishing, Flooring & Tiling, Glass & Metal, Furnishing & Decor) with room tags, units, quantities, unit rates, and progress statuses.
- **Automated 5-Stage Milestone Payments**: Automatic creation of standard stage payment schedules based on total contract value (Advance, Approvals & Rough-in, Carcass Assembly, Modular Finishes, Final Handover & Retention) with payment recording and balance due tracking.
- **1-Click WhatsApp Stage Payment Requests**: Formatted WhatsApp message drafts pre-filled with client name, stage title, balance due amount, and studio bank transfer details for fast client follow-up.
- **Vendor Purchase Orders (POs)**: Track procurement from timber/plywood marts, modular hardware studios (Blum, Hafele), Italian marble dealers, and paint suppliers with trade categories, delivery statuses, and vendor payment reconciliations.
- **Daily Site Progress Logs**: Structured site diary tracking work completed, manpower headcounts (carpenters, electricians, masons), trades on site, client blocker notices, and Google Drive site photo links.
- **1-Click WhatsApp Daily Site Updates**: Instantly generates polished daily site progress summaries ready to share with clients on WhatsApp, eliminating repetitive phone calls and status enquiries.
- **Pre-Handover Snag & Punch List**: Track pre-handover defects and punch items by room/area, severity (Minor, Moderate, Critical), assigned craftsman/vendor, and resolution verification.
- **Daily 8 AM Studio Briefing Digest**: Automated daily background briefing (`interiorDailyDigest_`) alerting studio principals of milestone payments due within 3 days, pending vendor deliveries, critical open snags, and projects approaching handover.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/interior-project-tracker/
├── app.config.json          # App manifest & environment configuration
├── app.json                 # Blueprint & navigation metadata
├── localindex.html          # Standalone offline preview with full V8 Google mocks
├── README.md                # Documentation & operator guide
├── docs/
│   ├── PRD.md               # Product Requirements Document
│   ├── CHANGES.md           # Change log
│   ├── CONTINUATION.md      # Hand-off and next steps
│   ├── MEMORY.md            # Facts and architecture lessons
│   └── REVIEW.md            # Code review against docs/CODE.md
├── src/
│   ├── Code.gs              # Consolidated backend (Shared core + InteriorProjectsModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, responsive, dark/light)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks
    ├── interior.test.mjs    # Domain & interior business logic tests
    ├── index.browser.test.mjs # Headless Chrome browser integration test
    └── localindex.test.mjs  # Standalone local preview verification
```

---

## Verification & Testing

Run all local domain tests:
```bash
node --test apps/interior-project-tracker/tests/*.test.mjs
```

Build and test local preview:
```bash
node tools/build-localindex.mjs interior-project-tracker
```

## Script Properties for payment messages

- `BANK_PAYMENT_DETAILS` (optional, several lines): the studio's own bank and UPI details for the stage-payment WhatsApp message (Extensions, Apps Script, Project Settings, Script properties). Unset: the message says "Reply to this message and we will send you our payment details" (v0.2.1; before, it fell back to an account written into the app).
