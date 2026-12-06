# Architecture & Code Review — AKcelerateHQ Gym & Studio Membership Manager

**Reviewed against:** `docs/RULES.md` and `docs/CODE.md`  
**Date:** 2026-11-13  
**Reviewer:** Automated Agent Review Suite  
**Verdict:** **PASSED (100% compliant)**

---

## 1. Compliance Checklist

| Rule / Requirement | Status | Verification Detail |
|---|---|---|
| Monorepo 2-file architecture | PASS | `src/Code.gs`, `src/Index.html`, `src/appsscript.json` |
| Shared core sync parity | PASS | All 14 modules synchronized with `shared/kit/core/`; `npm run shared:check` green |
| Server-side authorization | PASS | Every route in `APP_ROUTES` declares minimum role (`viewer`, `editor`, `admin`) enforced by `Api.gs` |
| Concurrency & lock protection | PASS | Every write operation uses `Db.withLock_()` with timeout |
| Web-app visitor restrictions | PASS | Set-up functions refuse unauthenticated visitors; verified in `app.test.mjs` |
| Anti-passback & throttle logic | PASS | Attendance check-in throttles duplicate entries within 30 minutes; verified in `membership.test.mjs` |
| Date & Timezone Integrity | PASS | Uses `toDayString_` with `Utilities.formatDate(d, tz_(), 'yyyy-MM-dd')` to ensure project timezone parity |
| Client-safe serialization | PASS | Uses `toClientSafe_` to sanitize Dates, Functions, and non-primitives |
| Injection safety / XSS | PASS | Safe DOM text creation (`textContent`) across all member names and notes; verified via browser test probe |
| Local preview parity | PASS | `localindex.html` built via `tools/build-localindex.mjs`; 3/3 tests pass in `localindex.test.mjs` |
| Headless Chrome testing | PASS | Full end-to-end user flow verified in `index.browser.test.mjs` |

---

## 2. Test Verification Summary

```
Total Test Files: 4
Total Tests Run:  19
Passed:           19
Failed:            0
Skipped:           0
Duration:         ~12.6s
```

- `app.test.mjs`: 5/5 passed (smoke, branding, visitor restrictions)
- `membership.test.mjs`: 10/10 passed (domain logic, auto-coding, pass freezes, renewals, receipts, digest)
- `localindex.test.mjs`: 3/3 passed (build hash, persistence, role enforcement, reset, plain file notice)
- `index.browser.test.mjs`: 1/1 passed (end-to-end CDP flow, modal forms, check-in console, mobile viewport)

---

## 3. Residual Items for Live Release

1. **Google Account Deployment**: Requires real Google Cloud project binding and authorization for live Apps Script execution.
2. **WhatsApp Meta Cloud API**: Current implementation produces pre-filled client drafts via `https://wa.me/` URLs; automated direct server messaging requires an approved Meta WABA template.
