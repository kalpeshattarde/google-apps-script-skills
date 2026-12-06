# AKcelerateHQ Clinic & Patient Appointment Manager

A modern, high-converting Google Sheets + Google Apps Script outpatient department (OPD) clinic management and patient appointment system for multi-specialty clinics, doctors' chambers, dental practices, physiotherapy clinics, and wellness health centers. Solves chaotic waiting rooms, scheduling clashes, lost clinical history, and missed lab follow-ups.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Executive Clinic & OPD Radar**: Real-time KPI dashboard tracking Today's Appointments, Waiting Room Queue, In Consultation count, Completed Consultations today, Today's Collections (₹), and 7-Day Follow-ups Due, paired with a live OPD queue feed.
- **Patient Directory & Health Profiles**: Comprehensive patient records with unique patient IDs (`PAT-001`), date of birth, gender, blood group (A+, B+, O+, AB+, etc.), known drug/food allergies, chronic medical conditions (e.g., Hypertension, Type-2 Diabetes, Asthma), emergency contacts, and complete lifetime consultation history.
- **Doctor Roster & OPD Schedules**: Specialist doctor profiles with department/specialization (General Medicine, Cardiology, Pediatrics, Orthopedics, Dermatology, Gynecology, Dental, ENT), standard consultation fees, room/chamber number, active roster status, and weekly OPD schedules.
- **OPD token queue and waiting-room screen** (v0.3.0): each doctor's tokens run 1, 2, 3… for the day and are never given twice, even after a cancellation. On the OPD Queue page a card per doctor shows the token inside and the tokens waiting, with **Call next**. **Waiting-room screen** turns the browser into a token display for a TV: the token now being seen per doctor and room, the next tokens, refreshed every 20 seconds, with token numbers only (no patient names on a public screen).
- **Appointment Booking & Daily Token Allocation**: Schedule outpatient visits (`APT-2026-XXX`) with automated daily token numbers (`Token #1`, `Token #2`) per doctor and date. Real-time status progression from `Scheduled` → `Checked In` (Waiting Room) → `In Consultation` → `Completed`.
- **1-Click WhatsApp Appointment Confirmation**: Formats courteous appointment confirmation drafts detailing doctor name, department, scheduled date & time, assigned token number, clinic chamber, and arrival instructions ready to share with patients via WhatsApp with 1 click.
- **Clinical Consultation Recording & Vitals Tracking**: Doctor consultation interface capturing patient vitals (Blood Pressure systolic/diastolic, Pulse rate, Body Temperature, Oxygen SpO2 %, Body Weight), chief complaints, clinical diagnosis summary, prescribed medications (Rx with dosage, frequency, and duration), ordered lab tests, clinical remarks, and recommended follow-up review date.
- **1-Click WhatsApp Digital Prescription Summary**: Generates structured, patient-friendly digital prescription summaries with doctor details, vital stats, clinical diagnosis, prescribed medicine course, diagnostic lab tests, and follow-up advice.
- **OPD Billing Ledger & Official Receipts**: Collect consultation fees with official bill receipts (`BILL-2026-XXX`), payment mode records (UPI, Cash, Credit/Debit Card, Net Banking), and instantaneous revenue calculation.
- **1-Click WhatsApp Payment Receipt**: Formats clear billing payment receipts with receipt number, patient name, doctor consultation line items, total fee paid, and clinic thank-you note.
- **7-Day Patient Follow-Up Radar**: Filter and monitor patients requiring clinical review or lab report analysis within the next 7 days, prioritizing high-risk patients.
- **1-Click WhatsApp Follow-Up Reminder**: Prepares personalized, caring WhatsApp follow-up reminders reminding patients to schedule their doctor review or share their diagnostic lab reports.
- **Daily 8 AM Clinic Operations Digest**: Automated background digest (`clinicDailyDigest_`) compiled with script lock and lease protection, briefing clinic managers on scheduled appointments, expected follow-ups, and daily revenue collections.
- **Clinical Teal & Deep Navy Responsive UI**: Polished glassmorphic header, rich multi-stop cyan/teal gradients (`--primary: #0891b2`), 6 color-coded KPI accent strips, quick action modal workflows, mobile-optimized drawers, and dark mode support.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/clinic-patient-manager/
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
│   ├── Code.gs              # Consolidated backend (Shared core + ClinicModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, Clinical Teal theme)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks (5 tests)
    ├── clinic.test.mjs      # Domain & clinical business logic tests (8 tests)
    ├── index.browser.test.mjs # Headless Chrome browser integration test (1 test)
    └── localindex.test.mjs  # Standalone local preview verification (3 tests)
```

---

## Verification Suite

Run all tests from the repository root:
```bash
# Smoke and unit tests
node --test apps/clinic-patient-manager/tests/app.test.mjs

# Domain logic tests
node --test apps/clinic-patient-manager/tests/clinic.test.mjs

# Standalone preview verification
node --test apps/clinic-patient-manager/tests/localindex.test.mjs

# Headless Chrome browser end-to-end integration test
node --test apps/clinic-patient-manager/tests/index.browser.test.mjs
```

Or run the full monorepo suite:
```bash
npm test
```

---

## Local Preview

Rebuild the standalone local preview anytime `src/` changes:
```bash
node tools/build-localindex.mjs clinic-patient-manager
```
Open `apps/clinic-patient-manager/localindex.html` directly in any web browser to test full OPD appointment workflows, patient records, doctor rosters, consultation recording with vitals, billing receipts, and WhatsApp text generators with simulated in-memory storage.
