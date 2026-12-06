# AKcelerateHQ Equipment & Tool Rental Tracker

A high-converting Google Sheets + Google Apps Script equipment hire command center, machinery asset fleet ledger, contractor booking manager, return inspection logger, and security deposit settlement billing system for Heavy Machinery Hirers, Power Tool Rental Yards, Scaffolding & Staging Suppliers, Construction Equipment Lessors, Generator Providers, and Agricultural Equipment Rental Businesses. Replaces handwritten rental slips, forgotten overtime penalties, unrecorded equipment damage, lost security deposits, and chaotic asset double-booking.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Executive Fleet Operations Radar**: Real-time KPI dashboard tracking Active Hires on Rent, Equipment Returns Expected Today, Overdue Machinery with penalty alerts, Assets in Maintenance / Repair Yard, Total Monthly Rental Collections (₹), and Overall Fleet Utilization %, paired with an urgent return feed and recent rental contracts ticker.
- **Equipment Asset Inventory & Fleet Registry**: Comprehensive equipment profiles (`Equipment` schema) tracking custom asset IDs (`EQ-001`, `EQ-002`, ...), machinery name (e.g. Caterpillar 320D Excavator, JCB 3DX Backhoe, Honda 5kVA Silent Generator, Bosch Rotary Hammer Drill, Scaffolding Tower Set), category (`Earthmoving`, `Power Generation`, `Concrete & Masonry`, `Compaction & Paving`, `Power Tools`, `Scaffolding & Access`), serial number, model year, daily hire rate (₹), weekly hire rate (₹), standard security deposit (₹), storage yard/bay location, current operational status (`Available`, `On Rent`, `Under Maintenance`, `Reserved`), equipment condition (`Excellent`, `Good`, `Fair`, `Needs Service`), total lifetime rentals count, and cumulative rental revenue.
- **Contractor & Client Directory**: Registered contractor and hiring client profiles (`Customers` schema) tracking custom IDs (`CUST-001`, `CUST-002`, ...), company/contractor name, contact person, phone number, email, work/site delivery address, GST identification number (GSTIN), total equipment hires count, active ongoing rentals, and lifetime rental spend.
- **Rental Contracts & Dispatch Pipeline**: Create rental agreements (`Rentals` schema) with sequential contract codes (`RC-YYYY-NNN`), contractor selection with instant details auto-fill, equipment selection with live availability check, rate type (`daily` or `weekly`), agreed start date, expected return date, estimated hire duration, upfront security deposit collected (₹), dispatch condition rating, and itemized dispatch accessories checklist (safety gear, fuel cans, drill bits, cables). Automatically transitions equipment status from `Available` to `On Rent` and locks the asset.
- **1-Click WhatsApp Dispatch & Handover Receipt**: Generates structured WhatsApp message drafts with equipment name, serial number, rental tenure, daily/weekly rate, upfront security deposit acknowledgement, and delivery site address ready to send with 1 click.
- **Equipment Return Inspection & Condition Check**: Check-in return workflow logging actual return date, physical return condition (`Excellent`, `Good`, `Fair`, `Damaged`), return inspection notes, assessed damage repair charges (₹), overdue late penalty fees (₹), and final rental tenure calculations. Automatically restores equipment status back to `Available` (or marks `Under Maintenance` if damaged), decrements contractor active hires, and prepares the rental for final settlement.
- **1-Click WhatsApp Return & Overdue Reminders**: Generates formatted WhatsApp reminder drafts for contracts due today or overdue with accumulated daily rates, prompt return instructions, and depot location.
- **Tax Invoicing & Security Deposit Settlement**: Generate itemized GST tax invoices (`Invoices` schema) with sequential numbering (`INV-YYYY-NNN`) itemizing base rental charges, overdue late fees, equipment damage deductions, discounts, 18% GST calculation, security deposit offset, net payable balance or deposit refund due, and payment mode recording (UPI, NEFT/RTGS, Cheque, Cash, Deposit Offset). Automatically closes the rental contract, settles deposits, and aggregates contractor lifetime spend.
- **1-Click WhatsApp Digital Invoice & Deposit Settlement Receipt**: Formats official digital invoice receipt drafts with invoice number, equipment details, rental period, damage/late fee breakdown, deposit refund / net paid confirmation, and thank you message.
- **Maintenance & Repair Yard Logs**: Maintenance service register (`MaintenanceLogs` schema, `MNT-001`, ...) tracking service type (`Scheduled Service`, `Breakdown Repair`, `Calibration & Inspection`, `Blade/Part Replacement`), service date, repair cost (₹), technician/vendor name, and operational status (`Scheduled`, `Completed`). Automatically sets equipment status to `Under Maintenance` and restores it back to `Available` on repair completion.
- **Automated 8 AM Rental Fleet Operations Digest**: Background briefing job (`rentalDailyDigest_`) protected by script lock and lease control (`LEASE_RENTAL_DIGEST`), briefing rental yard owners and dispatch managers on equipment due for return today, overdue rentals with penalty tallies, machinery in repair, and yesterday's rental revenue.
- **Industrial Teal & Safety Amber Visual Styling**: Multi-stop rich gradients (`--primary: #0284c7`, `linear-gradient(135deg, #0284c7 0%, #0369a1 50%, #0f172a 100%)`), glassmorphic header, 6 color-coded KPI accent strips, live Fleet Availability Board with status filters, quick action modal workflows, mobile-optimized drawers, and dark mode support.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/equipment-rental-tracker/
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
│   ├── Code.gs              # Consolidated backend (Shared core + RentalModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, Industrial Teal theme)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks (5 tests)
    ├── rental.test.mjs      # Domain & equipment rental business logic tests (9 tests)
    ├── index.browser.test.mjs # Headless Chrome browser integration test (1 test)
    └── localindex.test.mjs  # Standalone local preview verification (3 tests)
```

---

## Verification Suite

Run all tests from the repository root:
```bash
# Smoke and unit tests
node --test apps/equipment-rental-tracker/tests/app.test.mjs
node --test apps/equipment-rental-tracker/tests/rental.test.mjs
node --test apps/equipment-rental-tracker/tests/localindex.test.mjs
node --test apps/equipment-rental-tracker/tests/index.browser.test.mjs

# Monorepo-wide verification
npm run validate
npm test
```
