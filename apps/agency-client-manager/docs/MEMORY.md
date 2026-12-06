# MEMORY — AKcelerateHQ Agency Client & Retainer Manager

Durable facts, architectural decisions, and lessons for Product #12 (Agency Client & Retainer Manager).

## Facts

- **App ID:** `agency-client-manager`
- **Product Name:** `AKcelerateHQ Agency Client & Retainer Manager`
- **Folder:** `apps/agency-client-manager`
- **Architecture:** Strict 2-File Architecture (`src/Code.gs` + `src/Index.html` + `src/appsscript.json`), synced with `shared/kit/core/`.
- **Primary sheets / tables:** `Clients`, `RetainerMonths`, `Deliverables`, `Overages`, `BillingDrafts`, `Receipts`, `AgencyEvents`, plus system sheets `_Users`, `_Logs`, `_Jobs`, `_Inbox`, `_Assets`.
- **Tests:** 28 tests across unit/integration (`tests/agency.test.mjs`), app integrity (`tests/app.test.mjs`), localindex (`tests/localindex.test.mjs`), and headless Chrome browser automation (`tests/index.browser.test.mjs`). All passing (28/28).
- **Preview builder:** `node tools/build-localindex.mjs agency-client-manager` generates `apps/agency-client-manager/localindex.html`.

## Key Decisions

1. **Snapshotted Month Periods:** A client month's fee and included deliverable quantities (posts, reels, ads) are snapshotted into `RetainerMonths` (`periodKey: clientId#YYYY-MM`) when started. Subsequent edits to client retainers never alter historical or active month agreements.
2. **Deliverable Revision Locking:** Deliverables in `Awaiting approval` or `Approved` status freeze the title, asset link, and brief against edits. Any revisions must be re-submitted with an incremented revision number, preventing stale approval decisions.
3. **Strict Overage Control:** Extra work outside agreed scope must be proposed as an overage item (`Overages`) with quantity and unit price. Only after explicit approval can extra deliverable units be created.
4. **Billing Draft Freeze:** Preparing monthly billing compiles snapshotted retainer fees and approved overages. All proposed overages must be resolved (Approved or Declined) before a draft can be marked "Issued". Once issued, included overages are marked "Billed" and the statement is locked.
5. **Receipt Deduplication & Balance Protection:** Receipts require a unique reference and are deduplicated by `receiptKey` (`invoiceId#reference#amount`). Receipts cannot exceed the outstanding balance.
6. **Date Handling:** `today()` in `Index.html` uses `Intl.DateTimeFormat` with the business time zone (`boot.timeZone`, default `Asia/Kolkata`) rather than UTC `toISOString().slice(0, 10)`, avoiding day-boundary discrepancies.

## Lessons Learned

- Form submissions updating the active view must set `$('status').textContent = 'Loading…'` before closing modal dialogs to prevent headless browser test race conditions where modal close is detected while the view table is still updating.
- Rebuilding `localindex.html` after any edit to `src/Index.html` or `src/Code.gs` is mandatory, as `tests/localindex.test.mjs` verifies the SHA-256 hash of production sources against the embedded bundle.
