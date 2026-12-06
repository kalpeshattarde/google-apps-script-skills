# AKcelerateHQ Enquiry & Quote Tracker — instructions for any AI agent or contributor

Read the repository's [AGENTS.md](../../AGENTS.md) and [docs/RULES.md](../../docs/RULES.md) first, then this product's [docs/CONTINUATION.md](docs/CONTINUATION.md) (state and next steps) and [docs/PRD.md](docs/PRD.md) (what it must do).

Google Apps Script project generated from the kit (`../..` at the repository root). It started as blueprint `crm` with pages Customers, Notifications, Users, Settings and Logs (choices in `app.json`), and was consolidated into this repository's 2-file layout on the pattern of AKcelerateHQ Order Manager.

Code to push lives in `src/`:
- `Code.gs`: every server module, each under a `// MODULE: <Name>.gs` banner;
- `Index.html`: the whole page (single-page app; runs as the web app and in the spreadsheet dialog);
- `appsscript.json`.

Tests are in `tests/` (`node --test "tests/*.test.mjs"`).

## Rules

- Product code is only:
  - the Config section (APP block, `kitModules_()`, `PAGES`);
  - the `Enquiries.gs` section;
  - `Schemas.gs` and `AppRoutes.gs`;
  - `Index.html`.
- The framework sections are copies of `../../shared/kit/`. Never edit them here: change `shared/`, then `npm run shared:sync` from the repository root.
- Enquiries, Activities and Quotes are `internal` tables. Write them only through `enquiries.*` / `quotes.*`: numbers, the response clock, totals and history depend on it.
- A sent quotation never changes; changes are a revision (same number, revision + 1).
- **GST:** the app never decides tax. Rates are what the user enters (0–40 %), and the printed quotation says it is not a tax invoice. Do not hard-code GST slabs.
- The business name, address and GSTIN come from Store settings (`SETTING_*`); quotation defaults come from `QUOTE_*` Script Properties. Never hard-code a company: the template is copied by many businesses.
- WhatsApp stays click-to-chat. The IndiaMART/TradeIndia APIs need the owner's decision: each one needs a per-seller key, so it would be a paid setup.
- Security (2026-11-07 review):
  - `setupDatabase`, `seedSampleData` and `installTriggers` keep `requireOwnerOrAdmin_()`;
  - no Date objects through `google.script.run`;
  - every value goes into the page escaped, and the quotation HTML is escaped on the server.
- No secrets in code. Ask before sending messages, changing sharing, deleting data or adding scopes.

## After changes

1. `node tools/build-localindex.mjs enquiry-quote-tracker` (repository root).
2. The tests, then `npm run validate` and `npm test`.
3. Update `docs/CHANGES.md` and `docs/CONTINUATION.md`.
4. Publish: `node deployment/scripts/publish-template.mjs push enquiry-quote-tracker --preview` ([docs/templates/README.md](../../docs/templates/README.md)).
