# Product Requirements Document (PRD) — AKcelerateHQ Gym & Studio Membership Manager

**Product ID:** `membership-manager`  
**Product Name:** AKcelerateHQ Gym & Studio Membership Manager  
**Target Niche:** Health, Fitness, Gyms & Wellness Studios (`wellness`)  
**Keyword:** `MEMBERS`  
**Brand Accent:** `#059669` (Energetic Emerald / Athletic Mint Green)

---

## 1. Executive Summary & Problem Statement

Independent gyms, CrossFit boxes, and boutique fitness studios struggle with fragmented member management:
1. **Missed Renewals**: Expirations slip past unnoticed until members stop attending, causing massive churn and cash leakage.
2. **Attendance Disconnect**: Front desk paper logs or standalone biometric turnstiles don't sync with subscription billing. Members with expired or unpaid passes continue to enter unnoticed.
3. **Forgotten Lapsed Members**: Inactive members are never systematically followed up with win-back incentives.
4. **Pass Freeze Inflexibility**: Members traveling or recovering from injuries request suspensions, which are recorded on paper notes and never reconciled with pass expiry dates.

AKcelerateHQ Gym & Studio Membership Manager replaces complex enterprise software with a streamlined, sheet-backed operational command center built right inside Google Workspace.

---

## 2. User Personas & Roles

- **Gym Owner / Studio Director (`admin`)**:
  - Full financial transparency on monthly revenue collections.
  - Configures membership plans, pricing, and system parameters.
  - Can re-seed sample databases or manage staff permissions.
- **Front Desk Executive / Trainer (`editor`)**:
  - Operates the 1-click check-in desk console.
  - Registers new members and captures emergency contacts & medical alert flags.
  - Issues subscription passes, records fee receipts, and triggers 1-click WhatsApp messages.
- **Gym Trainer / Shift Staff (`viewer`)**:
  - Reviews today's check-in feed and member medical injury notes.
  - Checks pass validity and remaining session counts.

---

## 3. Core Functional Requirements

### 3.1 Radar Dashboard
- 6 KPI metrics: Active Members, Today's Check-Ins, Passes Expiring in 7 Days, Lapsed Members (15-90d), Monthly Collections, and Active Subscriptions.
- Live Today's Check-in Feed showing member name, zone, timestamp, and status.
- Urgent 7-day expiring pass alert list with 1-click WhatsApp reminder triggers.

### 3.2 1-Click Check-In Desk Station
- Real-time search by barcode, phone number, member ID (`MEM-001`), or member name.
- Live verification card showing member photo avatar, plan name, expiry date, days left, and medical injury notes.
- Zone gating: Main Gym Floor, Studio 1 - Yoga, CrossFit Arena, Pool / Spa, PT Studio.
- Anti-passback control: Rejects / throttles duplicate check-ins within 30 minutes.
- Immediate warning flags if member's pass is expired or expiring within 7 days.

### 3.3 Member Profiles & Health Records
- Fields: `memberCode`, `fullName`, `phone`, `email`, `gender`, `dob`, `bloodGroup`, `emergencyContact`, `medicalNotes`, `joinDate`, `status`, `totalVisits`, `lastVisitAt`.
- Search & filter by status (`Active`, `Trial`, `Expiring Soon`, `Lapsed`, `Frozen`).

### 3.4 Membership & Session Packs
- Supports annual, quarterly, monthly, and punch passes (e.g. 10 Yoga classes, 24 PT sessions).
- Fields: `planCode`, `name`, `category`, `durationDays`, `sessionCount`, `price`, `description`, `active`.

### 3.5 Subscriptions & Freeze Management
- Generates unique codes: `SUB-2026-XXX`.
- Automated expiry date computation: `startDate + durationDays`.
- Medical & Travel Pause: Freezes pass for N days, automatically extending expiry date and updating member status to `Frozen`.

### 3.6 Fee Collections & WhatsApp Receipts
- Invoices: `INV-2026-XXX`.
- Modes: UPI, Credit/Debit Card, Cash, NetBanking.
- 1-Click WhatsApp Receipt Draft: Pre-populates formatted message with amount, date, reference, and gym encouragement.

### 3.7 Renewal Radar & Win-Back Center
- 14-day upcoming expiry list with polite WhatsApp reminder drafts offering early-renewal bonus days.
- 15-90 day lapsed members list with win-back WhatsApp promo drafts featuring a 20% comeback discount.

---

## 4. Non-Functional & Security Requirements

- **Server-Side Authorization**: Every API route enforces minimum role check (`viewer`, `editor`, `admin`).
- **Data Integrity**: All sheet writes utilize `Db.withLock_()` (20,000ms timeout) to prevent race conditions during peak check-in rushes.
- **Injection Safety**: HTML output escaping on all user-supplied text fields to protect against XSS.
- **Privacy & PII**: Zero client credentials or sensitive bank account tokens stored in code; synthetic test data only.
