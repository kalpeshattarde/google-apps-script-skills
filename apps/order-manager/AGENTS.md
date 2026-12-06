# AKcelerateHQ Order Manager — instructions for any AI agent or contributor

Read the repository's [AGENTS.md](../../AGENTS.md) and [docs/RULES.md](../../docs/RULES.md) first, then this product's [docs/CONTINUATION.md](docs/CONTINUATION.md) (state and next steps) and [docs/PRD.md](docs/PRD.md) (what it must do).

Google Apps Script project generated from the kit (`../..` at the repository root). It started as blueprint `inventory` (choices in `app.json`) and was consolidated into this repository's 2-file layout.

Code to push lives in `src/`:
- `Code.gs`: every server module, each under a `// MODULE: <Name>.gs` banner;
- `Index.html`: the whole page (single-page app; runs as the web app and in the spreadsheet dialog);
- `appsscript.json`.

Tests are in `tests/` (`node --test "tests/*.test.mjs"`). Use the kit's skills (`google-apps-script`, `gas-app-blueprints`, `gas-ui-ux-builder`, `gas-app-branding`) and its templates and recipes instead of inventing patterns.

## Rules

- Inspect before editing; keep working behaviour; smallest change; explain removals.
- Product code is only:
  - the Config section (APP block, `kitModules_()`, `PAGES`);
  - the `Orders.gs` section (this product's feature module);
  - `Schemas.gs` and `AppRoutes.gs`;
  - `Index.html`.
- `Inventory.gs` is the kit's module, unchanged. The framework sections (Db, Api, Auth, Validate, Utils, Log, WebApp, Notifications and the rest of `shared/kit/core/`) are copies of `../../shared/kit/`. Never edit them here: change `shared/`, run `npm run shared:sync` from the repository root, and record it in `shared/CHANGES.md`.
- Orders and OrderEvents are `internal` tables. Write them only through `orders.*` routes, so that numbers, totals, stock and the status history stay consistent. Stock changes go through `InventoryModule.adjust_` (audited).
- Security (2026-11-07 review):
  - every global without a trailing `_` can be called from the page;
  - `setupDatabase`, `seedSampleData` and `installTriggers` keep `requireOwnerOrAdmin_()` and take no `ctx` argument;
  - never send a Date object through `google.script.run`: send `YYYY-MM-DD` text.
- The store's name comes from Store settings (`SETTING_BUSINESS_NAME`). Never hard-code a company name in pages or messages: the template is copied by many stores.
- WhatsApp stays click-to-chat (`wa.me` links the person sends themselves). Sending through an API needs the owner's decision: a Meta WABA account and approved templates.
- No secrets in code. New Script Properties and scopes go in README.md.
- Ask before sending messages, changing sharing, deleting data or adding broad scopes.

## After changes

1. Rebuild the local preview: `node tools/build-localindex.mjs order-manager` from the repository root.
2. Run the tests, then `npm run validate` and `npm test` from the root.
3. Update `docs/CHANGES.md` and `docs/CONTINUATION.md`.
4. To update the public template: `node deployment/scripts/publish-template.mjs push order-manager --preview` (see [docs/templates/README.md](../../docs/templates/README.md)).
