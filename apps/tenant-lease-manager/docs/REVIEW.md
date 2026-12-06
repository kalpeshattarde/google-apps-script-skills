# CODE.md Review — AKcelerateHQ Rental Property & Tenant Lease Manager

Review against the repository standard ([docs/CODE.md](../../../docs/CODE.md)) for Product #29. It covers the product layer (`TenantLeaseModule`, its schemas and routes, `src/Index.html`), not the shared framework, which is reviewed in `shared/`. Code read by Claude Code on 2026-11-19 for v0.2.0; not an independent review, not a live deployment.

## Structure
- [x] **2-file layout:** `src/Code.gs` and `src/Index.html`. (`tools/build-code.mjs` is stale: do not run it, see README.)
- [x] **Asia/Kolkata time zone, minimal scopes:** `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email`. No new scope in v0.2.0.

## Security (Part A)
- **A1/A2:** one entry point (`api`); every route has a role (viewer reads, editor writes, admin loads samples); set-up functions are owner/admin only.
- **A2/A3 (v0.2.0):** every product table is `internal`, so the generic `records.*` routes cannot change rent, receipts, leases or deposits behind the module's rules (before, any editor could mark rent paid with no receipt). Checked in `rentrules.test.mjs`.
- **A4:** all writes go through `Db` (formula-safe cells).
- **A5:** every value in the page goes through `escHtml_`; handler arguments through `jsArg_`; checked for every view by `tools/tests/injection.browser.test.mjs`.
- **A6:** no secrets; the UPI ID is a Script Property, never a placeholder.
- **A13:** money operations are inside `Db.withLock_`: generation (one demand per lease per month), payments (never more than the balance), settlement (once).
- **A14:** the page sends dates as yyyy-MM-dd text.
- **A15:** no copy buttons (WhatsApp opens a link).

## Time and quotas (Part B)
- **B1/B3:** generation reads each table once and writes all demands with one `Db.createMany`.
- **B5:** lists are not paginated (a desk of hundreds of units is fine; thousands would need pages).
- **B9/B10:** one daily trigger (08:00) through the shared `deliverDailyDigest_` (once a day, quota-checked e-mail).

## Open
- Live verification (a real copy, real sheet dates, the digest e-mail, a WhatsApp link) has not been done.
