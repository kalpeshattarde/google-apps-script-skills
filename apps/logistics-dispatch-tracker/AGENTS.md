# AKcelerateHQ Packers & Movers Dispatch Tracker — instructions for any AI agent or contributor

Read the repository's [AGENTS.md](../../AGENTS.md) and [docs/RULES.md](../../docs/RULES.md) first, then this product's [docs/CONTINUATION.md](docs/CONTINUATION.md) (state and next steps) and [docs/PRD.md](docs/PRD.md) (what it must do).

Code to push lives in `src/`:
- `Code.gs`: every server module, each under a `// MODULE: <Name>.gs` banner;
- `Index.html`: the whole page (single-page app; runs as the web app and in the spreadsheet dialog);
- `appsscript.json`.

Tests are in `tests/` (`node --test "tests/*.test.mjs"`).

## Rules

- Inspect before editing; keep working behaviour; smallest change; explain removals.
- Product code is only:
  - the `Config` section (APP block, `kitModules_()`, `PAGES`);
  - the `Dispatch` section (`DispatchModule`: every rule of this product);
  - `Schemas` and `AppRoutes`;
  - `Index.html`, except its `<!-- SHARED: ui/theme.css -->` block.
- The framework sections (Db, Api, Auth, Validate, Utils, Log, WebApp, Notifications and the rest of `shared/kit/core/`) and the theme block are copies of `../../shared/`. Never edit them here: change `shared/`, run `npm run shared:sync` from the repository root, and record it in `shared/CHANGES.md`.
- Every table of this product is `internal`. Write them only through `dispatch.*` and `fleet.*`, so LR and receipt numbers, totals, fleet status and the history stay consistent.
- "On trip" and "Available" are worked out from the open consignments (`DispatchModule.syncFleet_`): never set them by hand.
- Money: `paid` and `balance` are re-added from the receipts (`retotal_`). Receipts are voided, never edited or deleted. Every write path that can be double-clicked takes a `requestKey`.
- Security (2026-11-07 review): every global without a trailing `_` can be called from the page; `setupDatabase`, `seedSampleData` and `installTriggers` keep `requireOwnerOrAdmin_()` and take no arguments. `tests/app.test.mjs` lists the public functions: a new one is a decision.
- Never send a Date object through `google.script.run`: send `YYYY-MM-DD` text.
- The office's name comes from Office settings (`SETTING_BUSINESS_NAME`). Never hard-code a company name in pages or messages: the template is copied by many businesses.
- Sample data never reaches a real person or vehicle: phones `+91 55…`, registration numbers with RTO code `00`, licences `SAMPLE-…`, e-mails `@example.com`.
- WhatsApp stays click-to-chat (`wa.me` links the person sends themselves).
- Ask before sending messages, changing sharing, deleting data or adding broad scopes.

## After changes

1. Rebuild the local preview: `node tools/build-localindex.mjs logistics-dispatch-tracker` from the repository root.
2. Run the tests, then `npm run validate` and `npm test` from the root.
3. Update `docs/CHANGES.md` and `docs/CONTINUATION.md`.
4. To update the public template (owner's go-ahead first): `node deployment/scripts/publish-template.mjs push logistics-dispatch-tracker --preview` (see [docs/templates/README.md](../../docs/templates/README.md)).
