# Technical & Architecture Review — AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager

**App ID:** `jewellery-order-tracker`  
**Review Date:** 2026-11-14  
**Status:** Passed (Local & Browser Verification Clean)

---

## 1. Architecture & Compliance

- **Single Apps Script Runtime File:** Backend consolidated into `src/Code.gs` with synchronized modules from `shared/kit/core/` (Db, Api, Auth, Validate, Utils, Log, WebApp, Roles, Routing, Setup).
- **Client Web App:** `src/Index.html` embeds standard `shared/ui/theme.css` via `npm run shared:sync`. Standalone local development enabled via `tools/build-localindex.mjs`.
- **Database Architecture:** Sheet-backed relational model (`Orders`, `CADApprovals`, `Gemstones`, `MetalLedger`, `Payments`, `_Users`).
- **Access Control & Permissions:** Protected routes gated by `requireOwnerOrAdmin_()` or explicit session role verification. Non-users in `_Users` receive `NOT_FOUND` errors with zero data leakage.

---

## 2. Verification Summary

| Suite | Tests | Result | Notes |
|---|---|---|---|
| `app.test.mjs` | 5 | PASS | Setup, permissions, branding, admin access |
| `jewellery.test.mjs` | 7 | PASS | Bespoke order lifecycle, locked gold rates, CAD approval auto-progression, weight reconciliation, metal wastage tracking, payments & settlement guard |
| `localindex.test.mjs` | 3 | PASS | Rebuild stamp, disk preview with mocks, disconnected banner fallback |
| `index.browser.test.mjs` | 1 | PASS | Headless Chrome navigation across all 7 views and theme toggle |
| **Total** | **16** | **PASS** | **Zero failures, zero skipped** |

---

## 3. Security & Data Integrity

- Zero credentials or Google IDs checked into git.
- Safe parameter parsing with numeric conversion (`Number(weight) || 0`) preventing injection and NaN balances.
- Script lock protection with concurrency leases on time-driven daily digests.
