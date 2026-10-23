# Production Readiness Checklist & Deployment Gates

A systematic release gate for Google Apps Script business applications before staging, pilot, or production deployment.

---

## Gate 1: Build & Static Integrity

Run all static analysis and bundle verification checks:

```bash
# 1. Catalog and generator integrity
node tools/build-catalog.mjs --check

# 2. Standalone documentation and mockups
node tools/build-standalone.mjs --check
node tools/build-standalone-mockups.mjs --check

# 3. Security and credentials scanner
node tools/security-scan.mjs --check
```

- [ ] Zero secrets, private API keys, or personal customer data in source files.
- [ ] No unsafe DOM manipulation (`innerHTML`, `outerHTML`, `insertAdjacentHTML`) with untrusted data.
- [ ] No top-level cross-file variable dependencies in `.gs` files.
- [ ] Minimal OAuth scopes declared in `src/appsscript.json`.

---

## Gate 2: Business Logic & Data Integrity

```bash
# In the generated application directory (Node.js 22+):
node --test "tests/*.test.mjs"
```

- [ ] `setupDatabase()` executes cleanly and is idempotent.
- [ ] All table mutations (`create`, `update`, `delete`) require appropriate roles (`editor`/`admin`).
- [ ] `ownRows` filtering correctly isolates tenant or customer data.
- [ ] Formula injection characters (`=`, `+`, `-`, `@`) in text inputs are safely escaped.
- [ ] State transitions enforce valid business preconditions server-side.

---

## Gate 3: Responsive UI & Accessibility

- [ ] Verified across all target viewports: 320x700, 390x844, 430x932, 768x1024, 1366x768, 1920x1080.
- [ ] No horizontal page scrolling on mobile viewports.
- [ ] Loading spinners displayed while waiting for `gasRun()` responses.
- [ ] Form submit buttons disabled (`UI.busy`) while processing to prevent duplicate requests.
- [ ] Color contrast meets WCAG AA (4.5:1 ratio) in both light and dark themes.

---

## Gate 4: Operations & Quotas

- [ ] Time zone in `appsscript.json` matches the business operating zone.
- [ ] Long-running background jobs (`Jobs.gs`) checkpoint before the 6-minute cutoff.
- [ ] Script Properties documented in project `README.md` (e.g. `ANTHROPIC_API_KEY`, `RAZORPAY_KEY_ID`).
- [ ] Triggers installed from the designated service/admin account (`installTriggers()`).
- [ ] Log pruning active (`_Logs` capped to prevent sheet bloating).

---

## Gate 5: Deployment Rehearsal & Live Verification

```bash
# 1. Rehearse locally with deployment emulator:
node tools/gas-local.mjs serve --project ../your-app

# 2. Check live deployment URL after clasp deployment:
node tools/live-check.mjs --url "https://script.google.com/macros/s/.../exec"
```

- [ ] Deployment URL confirmed and returning valid HTML.
- [ ] Redirects (`?page=...`) resolve properly.
- [ ] Rollback strategy: Keep prior version ID noted; re-deploy prior version in Google Apps Script editor under **Deploy → Manage deployments** if a critical defect occurs.

