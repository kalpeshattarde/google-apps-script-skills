# Technical & Architecture Review — AKcelerateHQ Auto Garage & Service Workshop Manager

**Product ID:** `car-service-manager`  
**Review Date:** 2026-11-13  
**Review Status:** Passed (Production Ready for DEV/DEMO/LIVE)

---

## 1. Architecture Compliance

1. **Two-File Rule in `src/`**:
   - `apps/car-service-manager/src/Code.gs`: Consolidated backend with shared kit modules (`Accounts`, `Api`, `Auth`, `Branding`, `Db`, `Log`, `Messaging`, `Notifications`, `People`, `Settings`, `Triggers`, `Utils`, `Validate`, `WebApp`), `Config.gs`, `GarageModule.gs`, `Schemas.gs`, `AppRoutes.gs`, and `Setup.gs`.
   - `apps/car-service-manager/src/Index.html`: Self-contained modern responsive SPA featuring Cobalt Blue glassmorphic styling, multi-stop gradients, live Bay Floor Radar, and 6 color-coded KPI cards.
2. **Framework Alignment**:
   - `sharedPaths` configured for `shared/kit/core/` and tools.
   - Synchronized with `npm run shared:sync`. All banner rules preserved.
3. **Database & Schema Integrity**:
   - Strict `SCHEMAS` definitions for `Vehicles`, `Mechanics`, `Parts`, `JobCards`, `JobCardItems`, `Invoices`, and `Users`.
   - Custom string IDs (`JC-2026-001`, `INV-2026-001`, `MEC-001`, `PRT-001`) use `{ type: 'string', required: true }` so `Db.createMany` preserves sequential business identifiers.
   - All mutations wrapped in `Db.withLock_()` to prevent concurrency conflicts.

---

## 2. Security Assessment

1. **Server-Side Authorization**:
   - Every API endpoint declares role requirement: `viewer`, `editor`, or `admin`.
   - `requireOwnerOrAdmin_()` strictly inspects `Auth.email_()` against `effectiveEmail_()` and `Auth.roleFor(caller) === 'admin'`. Untrusted client `ctx` inputs are rejected.
2. **Plain-File Safety**:
   - Dynamic `#gas-not-connected` warning banner is prepended only when executed without Google Apps Script runtimes or `window.__localindex`.
   - No mock data or customer secrets leaked in unauthenticated states.

---

## 3. Verification Suite Summary

- `apps/car-service-manager/tests/app.test.mjs`: 5/5 passed (load order, setupDatabase, branding, visitor permissions, unauthorized setup refusal).
- `apps/car-service-manager/tests/garage.test.mjs`: 9/9 passed (vehicles CRUD/search, mechanics roster/status, parts inventory & low-stock filtering, job cards sequential code & vehicle resolution, mechanic bay floor sync, job card items stock deduction & total recalculation, invoices checkout & vehicle spend update, WhatsApp drafts, and `garageDailyDigest` lease control).
- `apps/car-service-manager/tests/localindex.test.mjs`: 3/3 passed (source stamp match, sample data persistence, roles, reset, plain-file warning).
- `apps/car-service-manager/tests/index.browser.test.mjs`: 1/1 passed (CDP headless Chrome end-to-end user journey across all views, theme toggle, and mobile responsiveness).
- **Total:** 18/18 tests passing.
