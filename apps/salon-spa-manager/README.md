# AKcelerateHQ Salon & Spa Appointment Manager

A high-converting Google Sheets + Google Apps Script appointment scheduler, stylist station roster, beauty package ledger, and POS invoice command center for Hair Salons, Nail Studios, Day Spas, Aesthetic Dermatology Clinics, Massage Centers, and Beauty Lounges. Eliminates double-booked appointment slots, clashing stylist chair schedules, expired paper membership cards, and uncollected client payments.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Walk-in now** (v0.3.0): which stylist can take a client this minute and for how long, who is busy until when, who is on a break; **Book walk-in** fills the booking form. The appointment book never double-books a stylist or a chair: a clash is refused with the next free time. Prices and lengths come from the treatment menu.
- **Executive Salon & Spa Radar**: Real-time KPI dashboard tracking Today's Appointments, Waiting Lounge Guests, In-Service Chairs, Completed Treatments Today, Today's Revenue (₹), Total Revenue, Active Chairs, and Available Stylists, paired with an upcoming appointment schedule and recent invoice feed.
- **Client Beauty Profiles & History**: Comprehensive client registry (`CLI-001`, `CLI-002`, ...) capturing client name, phone, email, gender, birthday, hair/scalp characteristics, skin type, chemical/color allergies & patch test warnings, preferred stylist, visit counts, total lifetime spend, and active prepaid package balances.
- **Service & Treatment Menu**: Categorized beauty catalog (`SRV-001`, `SRV-002`, ...) across Hair Care, Skin & Facial, Hands & Feet, Body & Massage, and Makeup & Styling, with duration in minutes, standard pricing (₹), and required chair/station types (`Hair Station`, `Spa Room`, `Nail Bar`, `Facial Bed`, `Pedicure Station`).
- **Stylist & Therapist Floor Roster**: Staff directory (`STY-001`, `STY-002`, ...) tracking specialization, assigned chair station, commission rate (%), and operational floor status (`Available`, `In Service`, `On Break`, `Off Duty`).
- **Real-Time Appointment Scheduling**: Book appointments (`APT-2026-001`, ...) with automatic client resolution or on-the-fly registration, service duration calculation, start and end times, chair assignment, stylist assignment, and status progression (`Scheduled` → `Arrived / Waiting` → `In Service` → `Completed` → `Cancelled`) with atomic stylist status synchronization.
- **1-Click WhatsApp Booking Confirmation & Reminders**: the client's name, appointment code, treatment, stylist, time and amount, and the salon's own address when it is set in ⚙ Business settings; you press send.
- **Prepaid Packages & Membership Passes**: Package management (`PKG-2026-001`, ...) tracking total sessions, sessions used, sessions remaining, and expiry dates (e.g. 10x Hair Spa Pass, Bridal Glow Series). A session pays for the owner's own visit (at checkout, or Redeem 1 Session), before the expiry date; after it the pass becomes `Expired`, and a used-up one `Exhausted`.
- **Billing at the till** (v0.4.0): an appointment is billed once, to its own client, at the price it was booked at (the menu's, less the booking's discount), plus extras sold at the till; the stylist's tip is kept apart; payment by UPI, card, cash or gift voucher. A counter sale without an appointment keeps its typed amount. A visit counts on the client's card when it is paid. No tax is worked out: the bill says what was charged.
- **1-Click WhatsApp Invoice Receipt**: Generates formatted digital invoice receipts with invoice number, client name, service breakdown, total amount paid, payment mode, and thank-you notes ready to send to clients via WhatsApp.
- **Automated 8 AM Salon Morning Digest**: Background briefing job (`salonDailyDigest_`) protected by script lock and lease control (`LEASE_SALON_DIGEST`), summarizing today's appointment bookings, stylist shifts, pending package expiries within 14 days, and yesterday's revenue performance for salon owners and managers.
- **Berry Rose & Vibrant Fuchsia Visual Styling**: Multi-stop rich gradients (`--primary: #db2777`, `linear-gradient(135deg, #db2777 0%, #e11d48 50%, #9333ea 100%)`), glassmorphic header, 6 color-coded KPI accent strips, quick action modal workflows, mobile-optimized drawers, and dark mode support.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/salon-spa-manager/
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
│   ├── Code.gs              # Consolidated backend (Shared core + SalonModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, Berry Rose theme)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks (5 tests)
    ├── salon.test.mjs       # Domain & salon business logic tests (9 tests)
    ├── index.browser.test.mjs # Headless Chrome browser integration test (1 test)
    └── localindex.test.mjs  # Standalone local preview verification (3 tests)
```

---

## Verification Suite

Run all tests from the repository root:
```bash
# Smoke and unit tests
node --test apps/salon-spa-manager/tests/app.test.mjs

# Domain logic tests
node --test apps/salon-spa-manager/tests/salon.test.mjs

# Standalone preview verification
node --test apps/salon-spa-manager/tests/localindex.test.mjs

# Headless Chrome browser end-to-end integration test
node --test apps/salon-spa-manager/tests/index.browser.test.mjs
```

Or run the full monorepo suite:
```bash
npm test
```

---

## Local Preview

Rebuild the standalone local preview anytime `src/` changes:
```bash
node tools/build-localindex.mjs salon-spa-manager
```
Open `apps/salon-spa-manager/localindex.html` directly in any web browser to test full appointment booking, stylist roster, client beauty profiles, package redemption, POS checkout, and WhatsApp message draft generators with simulated in-memory storage.
