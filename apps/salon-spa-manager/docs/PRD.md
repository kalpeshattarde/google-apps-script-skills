# Product Requirements Document (PRD) — AKcelerateHQ Salon & Spa Appointment Manager

**Product ID:** `salon-spa-manager`  
**Product Name:** AKcelerateHQ Salon & Spa Appointment Manager  
**Target Niche:** Hair Salons, Beauty Parlors, Day Spas, Nail Studios, Aesthetics Clinics, Wellness Lounges (`wellness`)  
**Keyword:** `SALON`  
**Brand Accent:** `#db2777` (Vibrant Berry Rose / Fuchsia: `linear-gradient(135deg, #db2777 0%, #e11d48 50%, #9333ea 100%)`)

---

## 1. Executive Summary & Problem Statement

Independent salon owners, hair stylists, aesthetic therapists, and spa managers face high friction and revenue leakage daily:
1. **Appointment Overlaps & Chair Clashes**: Client appointments booked over phone, Instagram DMs, or walk-ins are recorded on paper appointment diaries or generic calendars that do not track stylist chair assignments or treatment station requirements.
2. **Missing Client Allergy & Preference Profiles**: Client chemical sensitivities, scalp conditions, hair color formulas, and skin allergies are rarely documented systematically. Stylists repeat trial-and-error treatments or risk client allergic reactions.
3. **Lost Prepaid Package & Membership Balances**: Customers buy multi-session packages (e.g. 5x Hair Spa, 10x Keratin treatments, bridal packages) tracked on paper loyalty cards. Lost cards lead to customer disputes and unredeemed revenue reconciliation nightmares.
4. **Checkout Bottlenecks & No-Show Losses**: At checkout, calculating service costs, technician commissions, tips, and package session deductions causes front-desk queues. Furthermore, without automated appointment reminder drafts, no-show rates exceed 20%.
5. **Lack of Floor Roster Visibility**: Floor managers cannot tell at a glance which stylists are currently in service, who is available for walk-in clients, or whose shift is ending.

AKcelerateHQ Salon & Spa Appointment Manager transforms Google Sheets into a high-converting appointment scheduler, stylist station roster, beauty package ledger, and POS invoice command center with 1-click WhatsApp messaging and morning briefing digests.

---

## 2. User Personas & Roles

- **Salon Owner / Spa Director (`admin`)**:
  - Full financial, staff, and service catalog oversight.
  - Configures services, prices, station requirements, and stylist commission rates.
  - Monitors today's revenue, overall salon performance, and package balance liabilities.
  - Accesses system settings, data backup, and staff user permissions.
- **Front Desk Manager / Receptionist (`editor`)**:
  - Books and reschedules appointments, assigns available stylists and chairs.
  - Greets arriving guests, moving them from `Scheduled` to `Arrived / Waiting` and `In Service`.
  - Registers new clients with skin/hair types and chemical allergy warnings.
  - Issues prepaid packages and redeems package sessions with 1 click.
  - Generates itemized POS bills, applies discounts/tips, collects multi-mode payments, and sends WhatsApp receipts.
- **Stylist / Aesthetician / Therapist (`viewer` or `editor`)**:
  - Views daily personal appointment calendar, client beauty preferences, and allergy notes.
  - Updates personal floor status (`Available`, `In Service`, `On Break`, `Off Duty`).
  - Verifies assigned stations and upcoming treatments.

---

## 3. Core Functional Requirements

### 3.1 Executive Salon & Spa Radar
- **6 Key Operational Metrics**:
  1. Today's Appointments count
  2. Waiting Lounge Guests count (`status == 'Arrived / Waiting'`)
  3. In-Service Chairs count (`status == 'In Service'`)
  4. Completed Treatments Today count
  5. Today's Revenue in ₹
  6. Available Stylists count
- **Upcoming Schedule Feed**: Real-time list of appointments scheduled for today with client, service, stylist, time, and chair station.
- **Expiring Packages Radar**: Surfaces client package passes expiring within the next 14 days for proactive outreach.
- **Recent Invoices Feed**: Real-time ticker of today's paid bills and payment modes.

### 3.2 Client Beauty Profiles & Directory
- Auto-generated sequential client code (`CLI-001`, `CLI-002`, ...).
- Personal data: Full name, phone, email, gender, birthday.
- Beauty profile: Hair & scalp type (e.g. Oily, Dry, Chemically Treated), skin type (e.g. Sensitive, Combination), chemical/color allergy warnings & patch test flags.
- Relationship tracking: Preferred stylist, notes, total visit count, lifetime spend (₹), and active package balance.
- Instant search by client name, phone number, or client code.

### 3.3 Service & Treatment Menu
- Categorized service catalog (`SRV-001`, ...):
  - Categories: `Hair Care`, `Skin & Facial`, `Hands & Feet`, `Body & Massage`, `Makeup & Styling`.
  - Duration in minutes (e.g., 30m, 45m, 60m, 90m, 120m).
  - Price in ₹.
  - Required station type: `Hair Station`, `Spa Room`, `Nail Bar`, `Facial Bed`, `Pedicure Station`.

### 3.4 Stylist & Therapist Floor Roster
- Staff directory (`STY-001`, ...):
  - Full name, phone, email, specialization (e.g. Senior Hair Colorist, Nail Artist, Aromatherapist).
  - Assigned station chair.
  - Commission rate (%).
  - Operational status: `Available`, `In Service`, `On Break`, `Off Duty`.

### 3.5 Real-Time Appointment Scheduling
- Auto-generated appointment code (`APT-2026-001`, ...).
- Client selection with on-the-fly client creation if the visitor is new.
- Multiple service selection or primary service, duration-based end-time computation.
- Date, start time, end time, assigned stylist, and station chair.
- Status workflow: `Scheduled` → `Arrived / Waiting` → `In Service` → `Completed` → `Cancelled`.
- Stylist synchronization: Marking an appointment `In Service` automatically sets the assigned stylist's floor status to `In Service`. Completing or cancelling the appointment frees the stylist back to `Available`.
- **1-Click WhatsApp Drafts**:
  - Booking confirmation draft.
  - Upcoming appointment reminder draft.
  - Post-service feedback & follow-up draft.

### 3.6 Prepaid Packages & Membership Passes
- Package tracking (`PKG-2026-001`, ...):
  - Client ID, client name, package name (e.g., "10x Hair Spa Pass", "Bridal Glow Series").
  - Total sessions, used sessions, remaining sessions.
  - Purchase price (₹), issue date, expiry date, status (`Active`, `Exhausted`, `Expired`).
- **1-Click Session Redemption**: Decrements remaining session count, increments used sessions, updates client profile balance, and automatically transitions status to `Exhausted` when 0 sessions remain.

### 3.7 POS Invoicing & Billing Checkout
- Auto-generated sequential invoice number (`INV-2026-001`, ...).
- Itemized services, subtotal, tax %, discount amount, stylist gratuity tip, and final total amount.
- Multi-mode payment: `UPI`, `Credit / Debit Card`, `Cash`, `Package Redemption`.
- Checkout lifecycle: Completes the linked appointment, updates client total visits and lifetime spend.
- **1-Click WhatsApp Invoice Receipt**: Formats clean invoice breakdown and thank-you message ready for WhatsApp.

### 3.8 Automated Morning Operations Digest
- Background briefing routine `salonDailyDigest_` scheduled at 8:00 AM daily.
- Protected by script lock and lease control (`LEASE_SALON_DIGEST`).
- Gathers today's appointments, available floor staff, package passes expiring within 14 days, and yesterday's revenue metrics.

---

## 4. Non-Functional & Technical Architecture
- **2-File Layout**: All server-side business logic and core libraries reside in `src/Code.gs`; single-page frontend resides in `src/Index.html`.
- **Offline Preview**: High-fidelity `localindex.html` backed by in-memory IndexedDB persistence and role switcher for instant zero-dependency testing.
- **Strict Role Boundaries**: Enforced via `Api.gs` and `Db.gs` (`viewer`, `editor`, `admin`).
- **UI Aesthetics**: Berry Rose & Vibrant Fuchsia (`#db2777`), glassmorphic header, 6 color-coded KPI accent strips, quick action modal workflows, mobile-optimized drawers, and dark mode support.
