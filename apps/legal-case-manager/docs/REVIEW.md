# Targeted Review — AKcelerateHQ Legal Practice & Case Hearing Manager

**Product ID:** `legal-case-manager`  
**Review Date:** 2026-11-14  
**Auditor:** Antigravity Agent  
**Standard:** `docs/CODE.md` & `docs/RULES.md`

---

## 1. Security & Data Integrity

- [x] **Zero hardcoded credentials or private IDs**: All settings use `PropertiesService` or standard schemas. No environment or spreadsheet IDs in source.
- [x] **Server-side permission checks**: Every mutating route (`matters.create`, `hearings.create`, `hearings.recordOutcome`, `limitations.create`, `disbursements.create`, `feeNotes.create`, `feeNotes.recordPayment`) enforces `editor` or `admin` role server-side through `AppRoutes.gs`.
- [x] **Setup & admin functions gated**: `setupDatabase()`, `seedSampleData()`, and `installTriggers()` enforce `requireOwnerOrAdmin_()`, blocking unauthorized `google.script.run` execution.
- [x] **UUID & sequential IDs**: Matters (`MAT-YYYY-NNN`), Hearings (`HRG-NNN`), Limitations (`LIM-NNN`), Disbursements (`DSP-NNN`), and Fee Notes (`FEE-YYYY-NNN`) use year/sequential keys stored in script properties.
- [x] **Injection-safe UI rendering**: All dynamic user-entered strings are sanitized before DOM insertion; plain file check rejects unauthenticated execution.

---

## 2. Shared Architecture & Modularity

- [x] **Canonical 2-File Layout**: Consolidated backend in `src/Code.gs` and standalone SPA in `src/Index.html`.
- [x] **Shared framework modules**: Synchronized with `shared/kit/core/` and `shared/ui/` via `npm run shared:sync`.
- [x] **Config isolation**: App-specific branding (`#1e3a8a`, High-Court Navy), roles, and settings reside in `Config.gs`.
- [x] **Offline local preview**: `localindex.html` built via `tools/build-localindex.mjs` with full in-memory Google Workspace fakes.

---

## 3. Automated Verification

- [x] **`app.test.mjs`**: 5/5 passing (load order, setupDatabase, branding, role denial, admin gating).
- [x] **`legal.test.mjs`**: 7/7 passing (sample data seeding, matter lifecycle, hearing outcomes & sync, limitation countdown radar, unbilled disbursement fee note aggregation with 18% GST, WhatsApp draft generation, and 8 AM daily digest under lock).
- [x] **`localindex.test.mjs`**: 3/3 passing (hash stamp verification, browser lifecycle with real server code on disk, plain file safety check).
- [x] **`index.browser.test.mjs`**: 1/1 passing (headless Chrome UI navigation across all 7 views and dark/light theme toggle).

**Overall Suite: 16/16 tests passing, 0 failures, 0 skipped.**
