# AKcelerateHQ Gym & Studio Membership Manager

A modern, high-converting Google Sheets + Google Apps Script operations and membership lifecycle management system for Gyms, Fitness Clubs, Yoga & Pilates Studios, CrossFit Boxes, MMA Academies, and Wellness Centres. Centralizes member health directories, multi-tier membership passes & class punch packs, 1-click desk check-in verification with anti-passback controls, fee collections, 14-day renewal radar, and lapsed member win-back campaigns.

Built on the AKcelerateHQ application framework with in-memory Google Workspace mocks, offline browser preview, and strict permission boundaries.

---

## Features

- **Executive Gym Radar**: Real-time KPI dashboard tracking Active Members, Today's Check-Ins, Passes Expiring in 7 Days, Lapsed Members, Monthly Fee Collections, and Active Subscriptions count with live feed of recent arrivals.
- **Door check** (v0.3.0): as soon as the desk finds a member, the app says **Let in** (on which pass, until when, sessions left) or **Do not let in** with the reason (no pass, ended, not started, frozen, all sessions used) and the fix (issue, renew, sell a new pack, unfreeze). Class and PT packs are used up one session per visit, in the right room. Letting someone in anyway needs a written reason, recorded with the staff member's e-mail.
- **1-Click Desk Check-In Console**: High-speed front desk scanning station. Look up members instantly by barcode, phone number, Member ID (`MEM-001`), or name. Displays member photo/avatar, active plan, days left, medical alert flags, and emergency contact details.
- **Zone Gating & 30-Minute Anti-Passback Control**: Select entry zones (Main Gym Floor, Yoga Studio, CrossFit Arena, Pool / Spa, PT Studio) and automatically reject/throttle duplicate check-ins within 30 minutes. Alerts front desk staff immediately if member has an expired pass or is expiring in less than 3 days.
- **Member Directory & Health Profiles**: Comprehensive member records with contact numbers, email, date of birth, blood group, emergency contact name/phone, pre-existing injuries/medical alerts (e.g. disc bulge, knee rehab, asthma), join date, and cumulative visit counts.
- **Membership Plans & Punch Packs**: Configure annual, quarterly, monthly, class packs (e.g. 10 Yoga classes, 24 PT sessions), or single-day passes with validity duration in days, session limits, pricing, and perks description.
- **Subscription Passes & Freeze / Suspension Extension**: Issue new subscription passes (`SUB-2026-XXX`) with automated expiry date calculation and fee logging. Support medical/travel pause with freeze extension days that automatically advance pass expiry dates.
- **Fee Collections & Official Receipts**: Track payments across UPI, Credit/Debit Cards, Cash, and NetBanking with receipt numbers (`INV-2026-XXX`), transaction references, and payment dates.
- **1-Click WhatsApp Payment Receipt Draft**: Pre-formats a professional payment receipt text message with gym branding, amount paid, invoice number, and workout encouragement ready to send via WhatsApp with 1 click.
- **14-Day Renewal Radar**: Real-time list of members expiring in the next 14 days sorted by urgency.
- **1-Click WhatsApp Renewal Reminder**: Generates courteous renewal notices with early-renewal incentives (e.g., zero registration charges and 7 complimentary bonus days) and gym UPI payment details.
- **Lapsed Member Win-Back Center**: Filters members inactive or expired between 15 and 90 days. Generates 1-click WhatsApp win-back drafts featuring a 20% comeback discount, complimentary fitness assessment, and waived rejoining fees.
- **Daily 8 AM Morning Briefing Digest**: Automated daily background digest (`membershipDailyDigest_`) compiled and logged for gym managers, summarizing active passes, today's check-ins, impending expirations, and monthly revenue.

---

## Architecture & Layout

Standard single-file Apps Script architecture:
```
apps/membership-manager/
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
│   ├── Code.gs              # Consolidated backend (Shared core + MembershipModule + Schemas + Routes)
│   ├── Index.html           # Single-page frontend (HTML5/CSS3/Vanilla ES6, Athletic Emerald Green theme)
│   └── appsscript.json      # Minimal required Google Workspace OAuth scopes
└── tests/
    ├── app.test.mjs         # Core smoke & security checks
    ├── membership.test.mjs  # Domain & gym business logic tests
    ├── index.browser.test.mjs # Headless Chrome browser integration test
    └── localindex.test.mjs  # Standalone local preview verification
```

---

## Verification Suite

Run all tests from the repository root:
```bash
# Smoke and unit tests
node --test apps/membership-manager/tests/app.test.mjs

# Domain logic tests
node --test apps/membership-manager/tests/membership.test.mjs

# Browser preview verification
node --test apps/membership-manager/tests/localindex.test.mjs

# Full browser CDP workflow test
node --test apps/membership-manager/tests/index.browser.test.mjs

# Run all suite tests
node --test apps/membership-manager/tests/*.test.mjs
```

Build the local offline preview file:
```bash
node tools/build-localindex.mjs membership-manager
```

## Script Properties for payment messages

- `UPI_PAYMENT_VPA` (optional): the studio's own UPI ID for the renewal reminder (Extensions, Apps Script, Project Settings, Script properties). Unset: no UPI line (v0.4.0; before, the reminder gave a UPI ID written into the app).
