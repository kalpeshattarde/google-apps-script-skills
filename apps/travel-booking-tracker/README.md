# AKcelerateHQ Travel Enquiry & Booking Tracker

A modern, high-converting Google Sheets + Google Apps Script operations and booking management system for Boutique Travel Agencies, Tour Operators, Destination Management Companies (DMCs), and Custom Holiday Designers. Centralizes holiday leads, itinerary proposals with automated margin calculation, confirmed bookings, milestone part payments, passenger manifests, passport & visa document checklists, and supplier vouchers.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Departure Readiness** (v0.3.0): every trip leaving in the next 45 days marked Ready, Needs attention or At risk: passports that run out before or within 6 months of the return, visas rejected or not applied for, documents not verified, balances unpaid. One WhatsApp per trip asks the client for exactly what is missing.
- **Executive Departures & Radar**: Real-time KPI dashboard tracking active holiday leads, confirmed bookings, total bookings Gross Merchandise Value (GMV), collected revenue, balance receivables, departures in next 7 days, and urgent passenger document checklists.
- **Holiday Leads & Trip Enquiries**: Master register of travel requests with client contact info, target destination circuit, preferred travel dates, duration, passenger counts (adults & children), budget, trip style (Honeymoon, Family Vacation, Group Tour, Corporate/MICE), and lead status (`New`, `Quoted`, `Follow-up`, `Won`, `Lost`).
- **Itinerary Proposals & Cost Quotations**: Build detailed holiday proposals with day-wise itinerary plans, hotel/resort names, transport arrangements, inclusions, exclusions, vendor net cost, agency margin, and automated GST/TCS calculation. Auto-calculates per-adult pricing.
- **1-Click WhatsApp Itinerary Proposal**: Instantly formats a luxury, high-converting WhatsApp proposal draft with destination highlights, dates, hotel tiers, inclusions, and booking deadline, ready to send to prospective travellers with a single tap.
- **1-Click Quote Acceptance to Confirmed Booking**: Seamlessly converts an accepted proposal into a confirmed booking (`BKG-2026-XXX`), automatically generates 3 installment payment milestones (30% advance deposit, 40% mid-payment, 30% final balance), and auto-populates passenger manifest slots.
- **Milestone Part Payments & Receipting**: Multi-stage installment payment schedules with due dates, payment status (`Pending`, `Overdue`, `Paid`), payment mode (UPI, NEFT/IMPS, Credit Card), transaction reference, and atomic balance recalculation across bookings.
- **1-Click WhatsApp Payment Request Draft**: Formatted payment reminders with booking code, milestone title, amount due, and travel agency bank/UPI transfer details.
- **Passenger Manifest & Document Checklist Radar**: Individual passenger records per booking with full legal names, age, gender, ID type (Passport, Aadhaar), passport expiry date, visa status (`Not Required`, `Required - Pending`, `Applied`, `Approved`, `Rejected`), and document verification status (`Pending`, `Submitted`, `Verified`).
- **1-Click WhatsApp Document Checklist Reminder**: Pre-formatted WhatsApp reminder itemizing passport validity requirements, photographs, Aadhaar, and PAN cards for each passenger on the booking.
- **Supplier Bookings & Transport Vouchers**: Register vendor commitments across Airlines, Hotels, Transporters/Cabs, Activity Operators, and DMCs with confirmation PNRs, service dates, and voucher statuses.
- **Daily 8 AM Travel Consultant Operations Briefing**: Automated daily background digest (`travelDailyDigest_`) briefing travel agents on departures in the next 7 days, urgent pending documents for imminent trips, and overdue milestone payments.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/travel-booking-tracker/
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
│   ├── Code.gs              # Consolidated backend (Shared core + TravelBookingsModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, Mediterranean Sky Blue gradient theme)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks
    ├── travel.test.mjs     # Domain & travel business logic tests
    ├── index.browser.test.mjs # Headless Chrome browser integration test
    └── localindex.test.mjs  # Standalone local preview verification
```

---

## Verification Suite

Run all tests from the repository root:
```bash
# Smoke and unit tests
node --test apps/travel-booking-tracker/tests/app.test.mjs

# Domain logic tests
node --test apps/travel-booking-tracker/tests/travel.test.mjs

# Browser preview verification
node --test apps/travel-booking-tracker/tests/localindex.test.mjs

# Full browser CDP workflow test
node --test apps/travel-booking-tracker/tests/index.browser.test.mjs
```

Build the local offline preview file:
```bash
node tools/build-localindex.mjs travel-booking-tracker
```

## Script Properties for payment messages

- `BANK_PAYMENT_DETAILS` (optional, several lines): the agency's own bank and UPI details for the payment-reminder WhatsApp message (Extensions, Apps Script, Project Settings, Script properties). Unset: the message says "Reply to this message and we will send you our payment details" (v0.3.1; before, it gave an account written into the app).
