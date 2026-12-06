# Continuation Guide — AKcelerateHQ Solar EPC Installation & AMC Maintenance Tracker

**App ID:** `solar-installation-tracker`  
**Status:** 100% Complete & Verified (Product #30)

---

## Current State

- Full 2-file architecture implemented: `src/Code.gs` and `src/Index.html`.
- Offline interactive preview generated: `localindex.html` (349 KB).
- Comprehensive test suite passing: **19/19 PASS** (`app.test.mjs`, `solar.test.mjs`, `localindex.test.mjs`, `index.browser.test.mjs`).
- Monorepo integration complete: registered in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and `.github/workflows/{deploy-dev.yml,release-app.yml,validate-app.yml}`.
- Marketing assets (when generated externally via `tools/generate-marketing-packs.mjs`) target an optional sibling export folder (`../AKcelerateHQ-Template-Apps/...`).
- Preview template published and shared on the template account with signed-out copy link verified.
- Verification: `npm run validate` (0 errors, 0 warnings, 35 notes), `npm run shared:check` (100% matching), `npm run test:tools` (65/65 pass).

## Verification Evidence

- `node tools/validate/run-app-tests.mjs --app solar-installation-tracker` -> PASS (19/19).
- `npm run validate` -> 0 error(s), 0 warning(s), 35 note(s).
- `npm run shared:check` -> Every app matches shared/.
