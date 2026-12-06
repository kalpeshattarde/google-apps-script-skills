# AKcelerateHQ Invoice Manager — Memory

Durable product facts and verification state. Factory memory: [../../../docs/MEMORY.md](../../../docs/MEMORY.md).

## Kit edits (2026-11-07)

- **2026-11-07, set-up guard:**
  - `setupDatabase()`, `seedSampleData()` and `installTriggers()` call `requireOwnerOrAdmin_()`: only the account the script runs as (`Session.getEffectiveUser`) or an admin.
  - Internal callers use `setupDatabase_()` / `seedSampleData_(ctx)`.
  - Kit-file edits in `Code.gs`, in the Triggers and Schemas sections. Keep them when regenerating from the kit.

## Facts

- **2-file architecture:** all server code is in `src/Code.gs` (kit framework + `BillingModule` + `BuilderModule` + schemas), and the whole UI is the single-file SPA `src/Index.html`. Older notes mentioning `Billing.gs` / `PageInvoices.html` / `PageQuotes.html` predate the consolidation.
- `BillingModule` covers invoice/quote numbering (inside `Db.withLock_`), payment reconciliation, quote conversion, recurring cycles and overdue reminders. Pricing is delegated to `DocEngine.compute`.
- **`DocEngine` (`docEngineFactory_`) is the single source of truth for totals and document HTML.** It must stay self-contained (no Apps Script services, no outer references, no `</script>`): `renderPage_` prints its source into Index.html for the live preview. Change pricing or rendering only there.
- Totals: integer cents; the discount is allocated pre-tax across lines by largest remainder; surcharge and shipping are untaxed; tax is exclusive or inclusive. With no adjustments it prices exactly like the pre-v0.8 model.
- Every new invoice/quote stores **`layoutJson` + `businessJson` snapshots**. `documents.render/pdf/email` render from the snapshots, so editing a layout or the business profile never changes an issued document. Legacy rows without snapshots fall back to the current layout/business.
- Layout configs are whitelisted server-side (`normalizeLayout`): colours `#rrggbb`, fonts/paper/density from fixed lists, known section keys only. Sections a stored layout doesn't list stay hidden, so adding a section later won't change existing layouts.
- PDF = `Utilities.newBlob(html, 'text/html').getAs('application/pdf')`, so the renderer uses tables and inline CSS only. Email uses the existing `script.send_mail` scope. **No new OAuth scopes were added for the builder.**
- Bank account number field is `bankAccountId` on purpose: `setupDatabase` formats `*Id` columns as text (keeps leading zeros).
- Verified 2026-10-21: `node --test "tests/*.test.mjs"` → **45/45** (local + headless-Chrome: Index SPA, builder + layout designer, localindex preview). Screenshots of the builder and designer were reviewed during the build.
- The Payments screen reads `invoices.payments` (read-only ledger). `InvoicePayments` stays `internal`, so `records.*` can't reach payment history.
- `localindex.html` (repo-root `tools/build-localindex.mjs`) is the local preview: production code on in-browser fakes. Rebuild it after changing `src/`.
- No real Google deployment has been tested. PDF fidelity (fonts, ₹ glyph, `@page` size, logo fetch), download inside the Apps Script iframe, print from the preview iframe, and email delivery are **live-only**.

## Constraints

- The shared kit templates live at the repository root (`../..`).
- Surgical edits to kit framework code inside Code.gs: the `PAGES` registration (earlier), and `renderPage_` setting `t.docEngineJs` (v0.8.0).
- `tests/lib/gas-mocks.mjs` `newBlob().getAs` is a **fake** conversion. It proves request shaping, not PDF output.
