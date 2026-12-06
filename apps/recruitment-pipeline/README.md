# AKcelerateHQ Recruitment Pipeline

A clean, structured Google Sheets + Google Apps Script applicant tracking and placement management system for Staffing Agencies, Recruitment Consultancies, and Talent Acquisition teams. Tracks client companies, job openings (mandates), candidate talent pools, multi-stage pipeline progression, interview radar, joined placements, and placement fee billing with replacement guarantee tracking.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Recruitment Overview Radar**: Real-time KPI dashboard tracking active openings, active candidates, candidates in pipeline, today's interviews, total placements, and placement fee revenue.
- **Client Company Management**: Directory of client employers with industry sector, hiring managers, agreed placement fee percentages (e.g. 8.33%, 10%, 15%), and replacement guarantee terms (e.g. 60–90 days).
- **Job Openings & Mandates**: Detailed job requisitions with title, department, position counts, experience bracket (years), CTC budget range (INR), work mode (Remote/Hybrid/On-site), primary skill tags, and target closing dates.
- **Candidate Talent Pool**: Centralized applicant repository tracking current employer, current designation, total experience, current vs. expected CTC, notice period (days), skill tags, and resume links.
- **Visual Application Pipeline**: Multi-stage funnel (Sourced → Screening → Submitted → Interviewing → Offered → Accepted → Joined → Rejected / Withdrawn) with rating, pitch notes, and duplicate submission prevention.
- **Interview Radar & Outcomes**: Structured interview scheduling (dates, times, video call links, interviewer panel, rounds), status updates (Scheduled/Completed/Cancelled/No-show), and evaluation outcomes (Pass/Fail/Hold) with ratings and feedback.
- **Automated Placement Fee Billing**: Automatic generation of placement fee records upon candidate joining (`offeredCtc * (feePercent / 100)`) with calculated replacement guarantee expiry date (`joiningDate + guaranteeDays`), candidate status auto-updated to Placed, and invoice tracking (`Pending Invoice`, `Invoiced`, `Paid`).
- **1-Click WhatsApp Drafts**: Instant WhatsApp message templates for candidate interview invitations, client profile submissions, and candidate onboarding follow-ups without automated unverified sends.
- **Daily Recruiter Digest**: Automated 8 AM background digest alerting recruiters and managers of today's interviews, stale submissions awaiting client feedback (> 3 days), and open mandates.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/recruitment-pipeline/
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
│   ├── Code.gs              # Consolidated backend (Shared core + RecruitmentModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, responsive, dark/light)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks
    ├── recruitment.test.mjs # Domain & recruitment business logic tests
    ├── index.browser.test.mjs # Headless Chrome browser integration test
    └── localindex.test.mjs  # Standalone local preview verification
```

---

## Verification & Testing

Run all local domain tests:
```bash
node --test apps/recruitment-pipeline/tests/*.test.mjs
```

Build and test local preview:
```bash
node tools/build-localindex.mjs recruitment-pipeline
node --test apps/recruitment-pipeline/tests/localindex.test.mjs
```

Run headless browser integration tests:
```bash
node --test apps/recruitment-pipeline/tests/index.browser.test.mjs
```

Run monorepo validation:
```bash
npm run validate
```
