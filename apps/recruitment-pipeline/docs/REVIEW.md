# CODE.md Review — AKcelerateHQ Recruitment Pipeline

Review against docs/CODE.md before template publication / pilot readiness:

## Part A — Security
- **A1 One entry point:** `api()` router with private handlers ending in `_`. Editor and setup functions (`setupDatabase`, `seedSampleData`, `installTriggers`) guarded with `requireOwnerOrAdmin_()`. PASS.
- **A2 Server-side permissions:** Protected actions check roles (`viewer`, `editor`, `admin`) server-side via `Auth.require(ctx, route.role)` and schema access. PASS.
- **A3 Row-level access:** Schema row filtering applied where appropriate. PASS.
- **A4 No formula injection:** Formula prefix characters (`=`, `+`, `-`, `@`) neutralized by `Db` write pipeline. PASS.
- **A5 No XSS injection:** DOM manipulation via `h()` and `replace()` builders using `textContent`; zero raw `innerHTML`. XSS injection probe tested in headless browser. PASS.
- **A6 Secrets:** No secrets stored in code; credentials accessed via Script Properties. PASS.
- **A7 Logging:** Zero PII dumped in unredacted logs. PASS.
- **A8 Least privilege scopes:** Minimal OAuth scopes in `src/appsscript.json`. PASS.
- **A13 Idempotency:** Duplicate application prevention per opening; daily digest guarded by script property lease. PASS.
- **A14 Plain data arguments:** Dates transmitted as `YYYY-MM-DD` strings; zero raw Date objects passed across client-server boundary. PASS.

## Part B — Time Complexity & Quotas
- **B1-B3 Batched reads & writes:** Database operations managed through `Db` memoization and batch writes. PASS.
- **B4 Locks:** State and placement writes wrapped in `Db.withLock_`. PASS.
- **B5 Pagination:** List queries capped at 30–100 items per page with server-side pagination. PASS.
- **B6 Server-side filtering:** Query filters executed in memory on indexed tables. PASS.
- **B9 Triggers:** Single daily 8 AM digest trigger respecting Apps Script trigger quotas. PASS.
- **B10 Email quota:** Staff digest verifies email recipient and catches send limits gracefully. PASS.
