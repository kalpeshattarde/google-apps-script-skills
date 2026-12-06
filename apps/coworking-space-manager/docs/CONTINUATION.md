# Continuation Guide — AKcelerateHQ Coworking Space & Flexible Desk Booking Manager

**App ID:** `coworking-space-manager`  
**Status:** v0.2.0 (2026-11-20): the pass before sale done (desks and seats, meeting rooms, no invented money, one invoice a month, dates, honest messages; see [CHANGES.md](CHANGES.md)). Local fakes and headless Chrome only: **not checked on a real Google account**. The published free template is older (v0.1.0) until the owner approves a re-push. Gumroad listing drafted: [deployment/gumroad/listings/coworking-space-manager.md](../../../deployment/gumroad/listings/coworking-space-manager.md). (Product #32)

---

## Current State

- Full 2-file architecture implemented: `src/Code.gs` (181 KB) and `src/Index.html` (70 KB).
- Offline interactive preview generated: `localindex.html` (370 KB).
- Test suite: **27/27** on in-memory fakes and headless Chrome (v0.2.0 added `tests/bookingrules.test.mjs`, 6 tests).
- Monorepo integration complete: registered in `deployment/manifests/apps.json`, `deployment/templates/catalog.json`, and `.github/workflows/{deploy-dev.yml,release-app.yml,validate-app.yml}`.
- Marketing assets (when generated externally via `tools/generate-marketing-packs.mjs`) target an optional sibling export folder (`../AKcelerateHQ-Template-Apps/...`).
- Preview template published and shared on the template account with signed-out copy link verified.
- Verification: `npm run validate` (0 errors, 0 warnings, 35 notes), `npm run shared:check` (100% matching), `npm run test:tools` (65/65 pass).

## Verification Evidence

- `node tools/validate/run-app-tests.mjs --app coworking-space-manager` -> PASS (21/21 in 13.3s).
- `npm run validate` -> 0 error(s), 0 warning(s), 35 note(s).
- `npm run shared:check` -> Every app matches shared/.
