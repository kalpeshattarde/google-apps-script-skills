# AKcelerateHQ Sales CRM — instructions for Claude

Google Apps Script project generated from the kit (`../..` at the repository root) (blueprint crm; choices in `app.json`).
Code to push lives in `src/`: `Code.gs` (every server module, each under a `// MODULE: <Name>.gs` banner), `Index.html` (the whole page) and `appsscript.json`; tests in `tests/` (`node --test "tests/*.test.mjs"`).
Use the kit's skills (`google-apps-script`, `gas-app-blueprints`, `gas-ui-ux-builder`, `gas-user-accounts`, `gas-app-branding`) and its templates and recipes instead of inventing patterns.
Product docs and the full rules are in `docs/` — start with `docs/AGENTS.md`, `docs/RULES.md`, `docs/CONTINUATION.md`. The lead follow-up layer lives in `src/Code.gs` (section `Followups.gs`) (feature module) with `Deals.nextFollowUp`/`lostReason` in Schemas.gs; the `followup` event in Notifications.gs and the `FollowupsModule` line in `kitModules_()` (Config.gs) are intentional, documented product edits.

Rules
- Inspect before editing; keep working behaviour; smallest change; explain removals.
- Server actions are routes in `APP_ROUTES` (the `AppRoutes.gs` section of src/Code.gs); tables in `SCHEMAS` (its `Schemas.gs` section). No new public functions, no top-level cross-file references.
- Framework sections of src/Code.gs (Db, Api, Auth, Validate, Utils, Log, WebApp, Notifications and the rest of shared/kit/) are copies of ../../shared/kit/: never edit them here. Change shared/ and run `npm run shared:sync` from the repository root (it updates every app; `npm run validate` fails on a hand-edited copy). Product code: the Config section (APP block, kitModules_, PAGES), Schemas.gs, AppRoutes.gs, this product's own modules and Index.html.
- Security rules from the 2026-11-07 review:
  - Every global without a trailing `_` can be called from the page. Editor/menu functions (`setupDatabase`, `seedSampleData`, `installTriggers`) keep `requireOwnerOrAdmin_()`, and none takes a `ctx` argument.
  - Never send a Date object through `google.script.run`; send `YYYY-MM-DD` text.
- Company name, logo and colours come from Settings → Branding (Branding.gs); never hard-code them in pages or emails.
- No secrets in code. New Script Properties and scopes must be listed in README.md.
- Ask before sending messages, changing sharing, deleting data or adding broad scopes.
- After changes: rebuild the local preview (`node tools/build-localindex.mjs sales-crm` from the repo root), run the tests, then list what to deploy (new version on the existing deployment) and how to roll back.
