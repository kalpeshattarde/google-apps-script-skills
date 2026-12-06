# Product Requirements Document (PRD) — AKcelerateHQ Photography & Studio Shoot Manager

**Product:** AKcelerateHQ Photography & Studio Shoot Manager  
**Slug:** `photo-studio-manager`  
**Category:** 12 Creative Studios, Photography & Media Production  
**Keyword:** `SHOOT`  
**Status:** MVP Built & Verified Locally

---

## 1. Problem Statement & Market Opportunity

Photography studios and independent commercial creators bleed revenue and face immense operational friction due to:
1. **Uncollected Balance Payments:** Releasing final photos and albums before the final 30% milestone is collected, leaving studios chasing clients for months.
2. **Missing Gear on Location:** Lenses, microphones, and expensive strobe batteries left behind at wedding venues or outdoor shoot sets due to lack of packup verification.
3. **Endless Proofing Scope Creep:** Clients sharing raw photo selection links with dozens of relatives or marketing committee members, leading to conflicting feedback and delayed retouching.

---

## 2. Core Functional Requirements

### 2.1 Shoots & Booking Pipeline
- Capture client contact, shoot type (Wedding, Pre-Wedding, Fashion, Product Commercial, Corporate), call time, venue address, and total fee.
- Automatically generate 3-stage milestone payments and default gear checklist.
- Prevent marking shoot as `Delivered` unless `balanceDue === 0` (or explicit override).

### 2.2 Digital Gear Checklists
- Pre-departure check: camera bodies, prime lenses, drone, wireless audio, batteries, high-speed memory cards.
- Post-shoot return check: verify all serial numbers returned to studio lockup.

### 2.3 Location Shot Lists
- Scene description, priority (Mandatory, High, Creative), props/styling instructions.
- Real-time status advancement (`Pending` ↔ `Captured` / `Skipped`).

### 2.4 Client Cloud Proofing Galleries
- Cloud gallery URL, passcode, total raw uploads count, client picks count, quota target.
- 1-click "Lock Picks" freezing selections and auto-transitioning shoot stage to `Retouching`.

### 2.5 3-Tier Milestone Billing
- Automated 3-tier milestone tracking: 30% advance deposit, 40% shoot day installment, 30% delivery release.
- Recalculates balance due on parent shoot upon payment recording.

### 2.6 Daily 8 AM Operations Digest
- Scheduled morning briefing trigger (`photoDailyDigest_`) sending daily call sheet, gear packing alerts, and proofing status to studio director.
