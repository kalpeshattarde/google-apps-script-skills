# AKcelerateHQ Photography & Studio Shoot Manager

**Category:** 12 Creative Studios, Photography & Media Production  
**App ID:** `photo-studio-manager`  
**Keyword:** `SHOOT`  
**Theme:** Studio Violet (`#7c3aed`) & Aperture Gold (`#f59e0b`)  
**Storage Prefix:** `PHOTO_`

Commercial photography studio and shoot production operations manager built on Google Sheets and Apps Script. Solves client payment delays, lost gear on location, and endless photo selection cycles by unifying booking call sheets, digital gear check-in/out, location shot lists, client cloud proofing gallery quota locking, and 3-stage milestone billing.

---

> **New in v0.2.0:** the **Date Book** (booked days, who is free, "is a date free?"), one booking per photographer per day, and only money actually received recorded as paid.

## Capabilities

1. **Operations Radar & Call Sheets:**
   - Real-time dashboard tracking Active Shoots, Shoots Today, Upcoming (7 Days), Pending Client Proofing, Pending Gear Checkouts, and Outstanding Balance Due (₹).
   - Live call sheet board with crew call times, venue location, lead photographer, and gear status.

2. **Shoots & Production Pipeline:**
   - Complete booking lifecycle (`Booked` → `Shot Completed` → `Culling` → `Client Proofing` → `Retouching` → `Delivered`).
   - Hard balance-due gate preventing delivery of final high-res albums without balance settlement.

3. **Digital Gear Checklists:**
   - Pre-departure gear check-out and post-shoot packup verification.
   - Equipment catalog across Camera Bodies, Lenses, Lighting/Strobes, Drones, Audio Mics, Batteries & V90 Cards, and Gimbals.

4. **Location Shot Lists:**
   - Structured scene and mandatory moment tracking with priority levels (`Mandatory`, `High`, `Creative`) and lens/props styling guides.

5. **Client Proofing Galleries & Selection Quota Lock:**
   - Cloud proofing gallery links (Pixieset, Google Drive, Pic-Time) with private access PINs.
   - Selection quota lock ("Lock Picks") freezing selections to start retouching without client scope creep.

6. **3-Tier Milestone Billing & Invoicing:**
   - Automated 3-stage payment plan: 30% Booking Advance, 40% Shoot Day Midway, 30% Final Delivery Release.
   - Automatic balance due calculation and digital receipt generation.

7. **1-Click WhatsApp Communications:**
   - Shoot Booking Confirmation & advance deposit receipt.
   - Shoot Call Sheet & crew briefing.
   - Client Proofing Ready notice with gallery link, passcode, and selection quota instructions.
   - High-Res Album & Master Photo Delivery notice.

8. **Automated 8 AM Studio Briefing Digest:**
   - Daily scheduled trigger (`photoDailyDigest_`) sending morning call sheets, tomorrow's shoot prep, pending proofing approvals, and overdue balance alerts to the studio director.

---

## Verification

- **Local Tests:** `21/21` automated tests passing via `node --test tests/*.test.mjs` (includes headless Chrome via CDP).
- **Workspace Validation:** `npm run validate` clean with 0 errors and 0 warnings.
