# AKcelerateHQ Sales CRM — Build & Operating Rules

These are the non-negotiables for anyone (human or AI) building, changing or shipping AKcelerateHQ Sales CRM. They are the AKcelerateHQ factory rules narrowed to this product. See also [AGENTS.md](AGENTS.md) (how to work) and the root [CLAUDE.md](../CLAUDE.md) (per-session instructions).

## 1. Inspect before you change

Read the file and understand current behaviour before editing. Reuse the kit's existing templates, modules, routes and UI patterns before writing anything new. Don't invent a pattern the kit already has.

## 2. Keep the app separate from the kit

AKcelerateHQ Sales CRM lives under `apps/sales-crm`. Keep app-specific changes in this folder and `../../shared/` (for shared framework updates), leaving kit templates (`../../templates/`) separate.

## 3. Which files you may edit

| Editable (product-specific) | Leave alone (kit framework) |
|---|---|
| `src/Code.gs` (section `Config.gs`) — the `APP` block only (name, brand, auth mode, home page, `kitModules_` registration) | The rest of Config.gs |
| `src/Code.gs` (section `Schemas.gs`) — table/field definitions | the `Db.gs`, `Api.gs`, `Auth.gs`, `Validate.gs`, `Utils.gs`, `Log.gs`, `WebApp.gs`, `Branding.gs` sections of `src/Code.gs` |
| `src/Code.gs` (section `AppRoutes.gs`) — project routes | `src/Code.gs` (section `Triggers.gs`) (add specs via a module's `triggers`, don't rewrite the installer) |
| `src/Code.gs` (section `Followups.gs`) — this product's feature module | — |
| the views in `src/Index.html` — product screens (regenerable from mockups) | the shell and UI kit in `src/Index.html` (generated; edit the kit mockup + rebuild instead, long-term) |

`FollowupsModule` is registered in `kitModules_()` (Config.gs, product code). The `followup` event once added to this app's `Notifications.gs` is now part of the shared module. Framework modules (Db, Api, Auth, Validate, Utils, Log, WebApp, Notifications and the rest) are copies of [../../../shared/kit/](../../../shared/README.md) (2026-11-07): change them only there and run `npm run shared:sync`; `npm run validate` fails on a hand-edited copy.

## 4. Data integrity is a product requirement

- Stable UUID ids only; never treat a row number as an identifier.
- All business rules and permission checks run **server-side** (Db/Api), never only in the browser.
- Writes go through `Db` (lock + flush + formula/injection-safe cells). Don't write cells by hand.
- Preserve history: Won/Lost leads and activities are kept, not deleted.

## 5. No fake data in production paths

Preview/mock fixtures (`example.com` people, demo owners) must never reach a real create/update. (This rule is why the Pipeline "new deal" owner was changed from the hard-coded `asha@example.com` to the signed-in user.)

## 6. Secrets and scopes

No API keys, tokens or passwords in code — Script Properties only. Every new Script Property and every new OAuth scope must be listed in the root [README.md](../README.md). Don't add a scope a feature doesn't need.

## 7. Don't act outward without asking

Do not send real email/WhatsApp, change file sharing, or delete customer data during development or testing without explicit authorisation. Financial or high-impact events must be verified (provider re-fetch), never trusted from a webhook body alone.

## 8. Prove it, don't claim it

Four kinds of verification, and passing one never implies another:

1. **Static** — files load, links resolve, no unsafe patterns.
2. **Local** — business logic on in-memory Google fakes (`node --test "tests/*.test.mjs"`).
3. **Browser** — UI renders/interacts. CDP harness in `tests/lib/cdp.mjs`; `tests/localindex.test.mjs` verifies the follow-up flow (create, drawer save, dates) and `tests/index.browser.test.mjs` the SPA. Broader UI not exhaustively tested.
4. **Live** — real Apps Script deployment: auth, triggers firing, real email, quotas (**not run for AKcelerateHQ Sales CRM yet**).

Report commands actually run, what passed/failed, what was skipped and why, and what remains unverified. Never present mocked services as proof of a real integration.

## 9. Don't claim readiness beyond evidence

"Tests pass" ≠ "deployable" ≠ "sellable". The commercial status ladder lives in [CONTINUATION.md](CONTINUATION.md); a release-blocking issue (unauthorised access, data loss/leak, money movement, duplicate financial ops) blocks a pilot regardless of how green the tests are.

## 10. Smallest complete change

Prefer a small, end-to-end working slice over a large half-built one. Explain any removal. After changes: run the tests, then state exactly what to deploy (new version on the existing `/exec` deployment) and how to roll back.
