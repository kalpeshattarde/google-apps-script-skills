# REVIEW — AKcelerateHQ Interior Project & Payment Tracker

Review against [docs/CODE.md](../../../docs/CODE.md) checklist and monorepo architectural standards.

## Checklist Evaluation

### Architecture & Boundaries
- [x] **A1: Strict 2-File Architecture**: Only `src/Code.gs`, `src/Index.html`, and `src/appsscript.json`. No loose partial files or `include()` dependencies.
- [x] **A2: Framework Modules Synced**: 14 core framework modules identical to `shared/kit/core/` verified by `npm run shared:check`.
- [x] **A3: No Global Pollution**: Global functions strictly confined to GAS trigger handlers (`onOpen`, `doGet`, `setupDatabase`, `seedSampleData`, `installTriggers`, `interiorDailyDigest`).
- [x] **A4: Manifest Registration**: Registered in `deployment/manifests/apps.json`, `catalog.json`, and GitHub Actions workflows (`deploy-dev.yml`, `release-app.yml`, `validate-app.yml`).

### Security & Data Integrity
- [x] **S1: Server-Side Authorization**: Every API route declares role requirements; administrative functions protected by `requireOwnerOrAdmin_()`.
- [x] **S2: Concurrency & Locks**: Milestone payment recording, project creation, default milestone generation, and vendor payments execute inside `Db.withLock_`.
- [x] **S3: Formula Injection Safety**: All writes pass through `Db` with formula escaping (`escapeFormula_`).
- [x] **S4: Synthetic Sample Data**: Sample data uses realistic Indian interior projects with synthetic `+91 98...` and `@example.com` contacts; zero real customer data.
- [x] **S5: Trigger Lease Protection**: `interiorDailyDigest_` acquires `LockService.getScriptLock()` and checks `LEASE_INTERIOR_DIGEST` script property to prevent duplicate email dispatches.

### Verification Matrix
- **Static**: `npm run validate` passes with 0 errors / 0 warnings.
- **Local (fakes)**: 18/18 tests pass in `node --test apps/interior-project-tracker/tests/*.test.mjs` (smoke, domain logic, digest lease, localindex preview).
- **Browser (headless Chrome CDP)**: Headless Chrome verifies full end-to-end workflow (overview KPI rendering, project creation with XSS probe rejection, BOQ item creation, milestone payment recording, vendor PO, site log creation, snag resolution, and 390px mobile viewport responsiveness).
- **Live**: Not deployed to real Google account yet (pending template preview publish).

### Limitations & Assumptions
- Best-effort email delivery for morning digest: requires an effective admin email in the Apps Script project.
- Google Drive media folder URLs: stored as external web links; file upload directly into Google Drive from web app requires separate Drive service scopes not granted by default.
