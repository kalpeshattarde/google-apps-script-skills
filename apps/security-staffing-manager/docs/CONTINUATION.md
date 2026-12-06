# Continuation Guide — AKcelerateHQ Security Guard & Facility Staffing Manager

**App ID:** `security-staffing-manager`  
**Status:** 100% Complete & Verified (Product #31)

---

## Current State

- Full 2-file architecture implemented: `src/Code.gs` (181 KB) and `src/Index.html` (73 KB).
- Offline interactive preview generated: `localindex.html` (361 KB).
- Comprehensive test suite passing: **20/20 PASS** (5 base app tests, 11 domain tests, 3 localindex tests, 1 browser CDP test).
- Monorepo integration complete: registered in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and `.github/workflows/{deploy-dev.yml,release-app.yml,validate-app.yml}`.
- Marketing assets (when generated externally via `tools/generate-marketing-packs.mjs`) target an optional sibling export folder (`../AKcelerateHQ-Template-Apps/...`).
- Preview template published and shared on the template account with signed-out copy link verified.
- Verification: `npm run validate` (0 errors, 0 warnings, 35 notes), `npm run shared:check` (100% matching), `npm run test:tools` (65/65 pass).

## Verification Evidence

- `node tools/validate/run-app-tests.mjs --app security-staffing-manager` -> PASS (20/20 in 13.0s).
- `npm run validate` -> 0 error(s), 0 warning(s), 34 note(s).
- `npm run shared:check` -> Every app matches shared/.
