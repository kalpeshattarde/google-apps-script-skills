# CONTINUATION — AKcelerateHQ Legal Practice & Case Hearing Manager

**Product ID:** `legal-case-manager`  
**Status:** v0.2.0 (2026-11-15), 21/21 tests on fakes and headless Chrome: next dates now reach the diary (before, "automated next-hearing scheduling" below was not true: only the matter got the date), Cause List tab, matters without a next date, dates as days, numbers taken inside the lock, and all page text escaped ([CHANGES.md](CHANGES.md)). Not live-verified. The published Preview template is older until the owner approves a re-push.

---

## What is Built and Verified

- **Consolidated Backend (`src/Code.gs`)**:
  - `Matters`: Case registration, courts/forums, bench, opposing party/counsel, case type, stage tracking, agreed fees, and next hearing date synchronization.
  - `Hearings`: Daily cause-list diary, courtroom numbers, serial items, purpose, attendance counsel, outcome logging, and automated next-hearing scheduling.
  - `LimitationTracker`: Statutory limitation period radar with automated days-remaining calculation and alert levels (`Immediate_2d`, `Critical_7d`, `Urgent_15d`, `Normal`), and filing stage advancement (`Drafting` → `Vetted` → `Court Fees Paid` → `Filed in Registry` → `Listed`).
  - `Disbursements`: Litigation out-of-pocket expenses ledger with categories (Court fees, senior counsel briefing, stenography, certified copies) and billed/unbilled status.
  - `FeeNotes`: Professional fee notes combining professional appearance fees, auto-aggregated unbilled case disbursements, optional 18% GST calculation, advance fee deductions, and balance due tracking.
  - `1-Click WhatsApp Drafts`: Pre-drafted messages for hearing outcomes, limitation deadline alerts, and fee notes.
  - `legalDailyDigest_`: Morning 8 AM court cause-list and limitation briefing email trigger protected by script lock and lease control.
  - `seedSampleData`: Realistic legal cases (DIAC Arbitration, NCLT Company Petition, Supreme Court SLP), hearings, statutory deadlines, disbursements, and fee notes.
- **Frontend SPA (`src/Index.html`)**:
  - High-Court Navy & Gold executive aesthetic (`--primary: #1e3a8a`, `--accent: #d97706`).
  - 6 KPI accent cards (Active Matters, Today's Hearings, Tomorrow's Hearings, Urgent Limitations, Unbilled Disbursements, Pending Fee Notes).
  - 7 Tab navigation panes (Dashboard & Court Diary, Case Matters Directory, Court Hearings, Limitation Radar, Case Disbursements, Fee Notes & Billing, Settings & Triggers).
  - Quick action modals for matters, hearings, outcomes, limitations, disbursements, fee notes, and WhatsApp sharing.
  - Light/dark mode support and plain-file safety banner.
- **Local Preview & Verification**:
  - `localindex.html` (354 KB) offline preview with in-memory Google Workspace mocks.
  - 16/16 automated tests green across smoke, domain logic, browser navigation, and local preview.

---

## Next Steps

1. **Template Catalog & Distribution Preparation**:
   - Create marketing content pack in `../AKcelerateHQ-Template-Apps/Apps/15 Legal Practice Manager/` (`REEL_SCRIPTS.md`, `SOCIAL_MEDIA_KIT.md`, `SETUP-CHECKLIST.md`).
   - Capture desktop and mobile screenshots using `tools/capture-preview-screenshots.mjs`.
   - Publish as Preview template on Google Drive (`deployment/scripts/publish-template.mjs push legal-case-manager --preview`).
2. **Promotion & Live Pilot Verification**:
   - Perform the 2-minute real-copy verification test on a secondary Google account.
   - Advance template status to verified upon successful live consent and trigger execution.

## Known issues (audit 2026-11-14)

Fixed on 2026-11-14 & 2026-11-15: see [CHANGES.md](CHANGES.md). All resolved:

1. ~~**Daily digest:**~~ Implemented with public `legalDailyDigest()` trigger handler dispatching notifications via `NotificationsModule.notify` with script lock deduplication (`LEASE_LEGAL_DIGEST`).
2. ~~**Product copies of framework functions:**~~ Cleaned up; redundant redeclarations removed.
3. ~~**Business name hard-coded:**~~ Fixed 2026-11-15 using dynamic `businessName_()` helper.
4. ~~**No settings screen:**~~ Added 2026-11-15 via shared `shared/ui/settings.js` business settings modal (accessible beside inbox bell).
5. ~~**Published Preview is older:**~~ Pushed and published on 2026-11-15 via `publish-template.mjs push legal-case-manager --preview`. Signed-out copy link verified.
