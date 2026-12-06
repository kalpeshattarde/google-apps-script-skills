# Integration in `google-apps-script-skills`

This app was imported from its legacy standalone repository into the monorepo on 2026-11-06 (`apps/cold-email-engine/`). This page says where it came from, what changed, what was left behind, and how it's released while the migration is open. The process it follows is [docs/migration/MIGRATION_GUIDE.md](../../../docs/migration/MIGRATION_GUIDE.md). The full audit is [docs/migration/migrations/cold-email-engine/AUDIT.md](../../../docs/migration/migrations/cold-email-engine/AUDIT.md).

## Where it came from

| | |
|---|---|
| Source repository | `akceleratehq-cold-email-engine` (archived legacy source) |
| Source commit | `310bfbba13ef80368736286060aff9be9f22a90a` (`main`, v1.9.0) |
| Method | Clean import (Option A): files copied from that commit, without its git history |
| Record | [import-plan.json](../../../docs/migration/migrations/cold-email-engine/import-plan.json) (what was included, excluded and changed) and [provenance.json](../../../docs/migration/migrations/cold-email-engine/provenance.json) (SHA-256 of every file) |
| Check | `node tools/migration/verify-provenance.mjs cold-email-engine`, from the repo root |

The history wasn't imported because every commit, starting with the first, carries the lead dataset. The source repository stays as the historical record until the migration is accepted. After that it should be made private and then archived.

## What changed

The engine itself didn't change. Of the 18 files that are pushed to Apps Script, 17 are byte-identical to the source. In `src/LeadUtils.gs`, two example phone numbers in one doc comment were replaced, because they were real lead numbers. No code changed.

| Change | Where | Why |
|---|---|---|
| `gas-cold-email-system/` → `src/`, `test/` → `tests/` | paths in tests, scripts, the portal, `.clasp.json.example`, docs | The standard app layout. Historical records (`docs/CHANGES.md` below the migration entry, `docs/VALIDATION-REPORT.md`) keep the old names. |
| `gas:release` takes a target | `package.json`, new `scripts/gas-release.js` | The old script had the LIVE web-app deployment ID written into it. The ID now lives in a git-ignored `deployments/<target>.json`. |
| Real lead values in fixtures replaced with invented ones | `tests/lead-utils.test.js`, `tests/engine.test.js`, `tests/copy.test.js`, comments in `src/LeadUtils.gs` and `scripts/build_sheet_import.js`, examples in `docs/strategy.md` | They had been copied from the lead dataset: phone numbers, e-mail addresses, business names and websites, contact first names, a street address. Each replacement keeps the shape the test relies on, and all 76 original tests still pass. The real-to-invented map is kept outside every repository. |
| Added | `app.config.json`, `config/*.json`, `deployments/example.json`, `.env.example`, `tests/config.test.js`, `tests/gas-release.test.js`, this file | The standard layout and the release guard |

The `test/` path in a comment in `src/LeadUtils.gs` still says `test/`. Pushed files are exempt from path rewrites.

## What was left behind (in the source repository only)

| Path | Why |
|---|---|
| `data/` (lead workbook + JSON export) and `portal/leads_data.js` | 6,348 people's contact details. Personal data never enters this repository. |
| `.clasp.json` | It holds the LIVE Script ID and spreadsheet ID. Those go in `deployments/live.json` (git-ignored) only when LIVE is released from here. |
| `.gas-sync/`, `jsconfig.json`, `.vscode/` | Editor autocomplete files (vendored typings). Reinstall with `npm i -D @types/google-apps-script` if you want them. |
| `scripts/legacy/` | Superseded one-off scripts, one of which processes the lead workbook. |

Keep working copies of lead data **outside** this repository. `data/` and `portal/leads_data.js` are git-ignored here as a second line of defence, and `npm run validate:security` flags data files.

## Releasing during the migration

**LIVE** (`live@example.com`) keeps running from the operator's existing Apps Script project. Its Script ID, deployment and URL don't change.

- Until the migration is **accepted** in [docs/migration/migration-registry.json](../../../docs/migration/migration-registry.json), LIVE is released from the legacy repository only. Treat it as frozen; for hotfixes, follow the guide's freeze section. `npm run gas:release -- live` refuses here.
- After acceptance, LIVE releases come from `main` with `npm run gas:release -- live --confirm-live`, after manual approval. The script checks that `.clasp.json` points at the same project as `deployments/live.json`.
- Never run **Setup & Self-Test** or **remove scheduled runs** on LIVE as part of a release: they delete triggers.

**DEV and DEMO** need their own Apps Script projects and spreadsheets with synthetic leads only. Neither exists yet. To set one up:
1. Copy `.clasp.json.example` to `.clasp.json` and `deployments/example.json` to `deployments/dev.json` (both git-ignored), with the new project's IDs.
2. Run `npm run gas:push`, then `npm run gas:release -- dev`.
3. Apply the settings in `config/dev.json` to that project's Settings sheet.

**TEMPLATE** is blocked until known issue S3 (below) is fixed and DEMO is verified.

## Known issues found during the migration

- **S3:** `AiCopywriter.saveApiKey` also writes the OpenRouter API key into the Settings sheet, and `getOpenRouterApiKey_` reads it back from there. That breaks this app's own rule (AGENTS.md, rule 2). Anyone with access to the sheet, its version history, an export or a copy can read the key. Rotate the key if it was ever saved this way on a shared or copied sheet. Fix it in a separate change; the migration deliberately doesn't change behaviour.
- **Version:** this is v1.9.0, as `docs/CONTINUATION.md` (Milestone 10) says; `docs/CHANGES.md` has no v1.9.0 entry. Which version LIVE runs is unrecorded. Its own notes say v1.8.0 had not been deployed yet, so record it before any LIVE change.
- **UI check:** `npm run test:ui` needs `dist/` from `npm run build:sheet`, which needs a lead workbook, so it doesn't run here or in CI yet. A synthetic DEMO workbook would fix that.
