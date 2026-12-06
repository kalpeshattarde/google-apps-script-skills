# AKcelerateHQ Auto Garage & Service Workshop Manager

A high-converting Google Sheets + Google Apps Script automotive workshop command center, job card tracker, spare parts inventory ledger, mechanic bay roster, and POS billing system for Independent Auto Repair Garages, Car Service Stations, Authorized Workshops, 2-Wheeler / 4-Wheeler Service Centers, and Multi-Brand Vehicle Detailing & Tuning Hubs. Replaces handwritten grease-stained job cards, lost spare part billings, chaotic bay allocations, and uncoordinated customer status phone calls.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Delivery Board & approved estimates** (v0.3.0): every open job card by its promise (late, due today, ready for pickup, tomorrow, later), with the bill against the estimate the customer approved. A bill above it waits for the customer's recorded OK before checkout: no surprise bills. New promise dates are kept and counted; one WhatsApp per car tells the customer where things stand.
- **Executive Workshop Radar**: Real-time KPI dashboard tracking Active Job Cards, In-Service Repair Bays, Vehicles Ready for Delivery, Delivered & Invoiced Today, Today's Revenue (₹), Total Workshop Revenue, and Low Stock Spare Parts count, paired with an urgent promised delivery feed and recent bills ticker.
- **Vehicle & Customer Directory**: Comprehensive vehicle profiles (`Vehicles` schema) tracking registration number (e.g. `MH-12-AB-1234`), owner name, phone, email, make & model (e.g. Maruti Swift, Hyundai Creta, Honda City, Tata Nexon, Mahindra XUV700), fuel type (`Petrol`, `Diesel`, `CNG`, `Electric`), year, VIN / chassis number, current odometer (km), insurance expiry, total workshop visits, and lifetime repair spend.
- **Mechanic & Service Bay Roster**: Workshop technician floor register (`MEC-001`, ...) with specializations (`Engine & Transmission`, `Brakes & Suspension`, `Electrical & AC`, `Denting & Painting`, `General Maintenance & Oil`), assigned bays (`Bay 1 (Lift)`, `Bay 2 (Lift)`, `Bay 3 (Quick Lube)`, `Bay 4 (Denting/Paint)`, `Bay 5 (Wash Bay)`), and live floor status (`Available`, `Working on Job`, `On Break`, `Off Duty`).
- **Spare Parts Inventory Ledger**: Parts catalog (`PRT-001`, ...) categorized across Engine, Braking, Electrical, Suspension, and Fluids/Lubricants, with unit cost, selling price (₹), stock in hand, minimum reorder thresholds, and automated low-stock warnings.
- **Digital Job Cards & Status Pipeline**: Create job cards (`JC-2026-001`, ...) with automatic vehicle/owner resolution or inward registration, inward odometer reading, fuel gauge % (0-100%), customer complaints and work requested, assigned mechanic, and assigned service bay. Supports status workflow progression: `Checked In` → `Estimation Approved` → `In Progress` → `Quality Check` → `Ready for Delivery` → `Delivered & Invoiced` → `Cancelled` with atomic mechanic bay status synchronization.
- **1-Click WhatsApp Check-In Confirmation**: Generates structured WhatsApp message drafts with vehicle registration, job card number, inward odometer reading, promised completion date/time, and service advisor phone ready to send with 1 click.
- **Itemized Job Card Line Items (Parts & Labour)**: Add itemized spare parts and labour operations to job cards. Automatically decrements parts inventory stock in hand and updates job card actual costs.
- **1-Click WhatsApp Estimate Approval Request**: Generates formatted WhatsApp estimate breakdown itemizing spare parts, labour charges, and estimated total requesting 1-click customer sign-off.
- **Quality Check Inspection & Ready Notice**: Workshop supervisor quality check completion workflow that automatically marks the car `Ready for Delivery` and generates a celebratory 1-click WhatsApp pick-up message with final bill amount and garage address.
- **POS Invoicing & Billing Checkout**: Generate sequential invoices (`INV-2026-001`, ...) with parts subtotal, labour subtotal, customer discounts, GST/tax %, grand total, and payment recording (UPI, Card, Cash, Net Banking). Automatically completes the job card, records vehicle service history, updates customer lifetime spend, and frees the assigned mechanic back to `Available`.
- **1-Click WhatsApp Invoice Receipt**: Formats official digital invoice receipt drafts with invoice number, vehicle reg, parts & labour breakdown, payment confirmation, and workshop warranty note.
- **Automated 8 AM Garage Operations Digest**: Background briefing job (`garageDailyDigest_`) protected by script lock and lease control (`LEASE_GARAGE_DIGEST`), briefing workshop owners and service advisors on cars promised today, bay occupancy, pending estimates, and spare parts below reorder level.
- **Cobalt Blue & Slate Charcoal Visual Styling**: Multi-stop rich gradients (`--primary: #2563eb`, `linear-gradient(135deg, #2563eb 0%, #1d4ed8 50%, #0f172a 100%)`), glassmorphic header, 6 color-coded KPI accent strips, quick action modal workflows, mobile-optimized drawers, and dark mode support.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/car-service-manager/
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
│   ├── Code.gs              # Consolidated backend (Shared core + GarageModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, Cobalt Blue theme)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks (5 tests)
    ├── garage.test.mjs      # Domain & garage business logic tests (9 tests)
    ├── index.browser.test.mjs # Headless Chrome browser integration test (1 test)
    └── localindex.test.mjs  # Standalone local preview verification (3 tests)
```

---

## Verification Suite

Run all tests from the repository root:
```bash
# Smoke and unit tests
node --test apps/car-service-manager/tests/app.test.mjs

# Domain logic tests
node --test apps/car-service-manager/tests/garage.test.mjs

# Standalone preview verification
node --test apps/car-service-manager/tests/localindex.test.mjs

# Headless Chrome browser end-to-end integration test
node --test apps/car-service-manager/tests/index.browser.test.mjs
```

Or run the full monorepo suite:
```bash
npm test
```

---

## Local Preview

Rebuild the standalone local preview anytime `src/` changes:
```bash
node tools/build-localindex.mjs car-service-manager
```
Open `apps/car-service-manager/localindex.html` directly in any web browser to test full vehicle check-in, job cards, parts inventory stock deduction, mechanic bay roster, billing, and WhatsApp message draft generators with simulated in-memory storage.
