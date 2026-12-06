# Migrating an app into `google-apps-script-skills` (`apps/`)

`google-apps-script-skills` is the unified open-source repository for the kit and all Apps Script applications. A standalone app repository is moved into `apps/<slug>/` with one repeatable process, and the old repository is archived afterwards. This folder holds that process and the record of every migration.

| File | Use it to |
|---|---|
| [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) | Follow the process, phase by phase (the SOP) |
| [MIGRATION_CHECKLIST.md](MIGRATION_CHECKLIST.md) | Tick off each phase; copy it into the app's record folder |
| [SECURITY_AUDIT.md](SECURITY_AUDIT.md) | Decide what may come across: credentials, IDs, data, personal information |
| [MIGRATION_TEMPLATE.md](MIGRATION_TEMPLATE.md) | Write the app's audit and migration record |
| [migration-registry.json](migration-registry.json) | Track where every migration stands (status values below) |
| `migrations/<slug>/` | One app's record: `AUDIT.md`, `import-plan.json`, `provenance.json` |

## Architecture decisions

These are fixed. Changing one is an architecture decision, not a migration step. The ones a script can check are enforced by `npm run validate` (`tools/validate/lib/schema.mjs`).

1. `google-apps-script-skills` is the canonical master repository, and all app source ends up under `apps/`.
2. Each app has its own folder under `apps/<slug>/`. The seven apps built here before the migration framework were moved there, under their new product names, on 2026-11-06.
3. Development happens on one shared `develop` branch; `main` holds approved, stable releases.
4. Every app deploys independently and supports four release targets:
   - **DEV**: synthetic data;
   - **DEMO**: synthetic data in its own Google resources;
   - **LIVE**: production, on `live@example.com` (operator's configured production account);
   - **TEMPLATE**: the publishing account `templates@example.com`, code only.
5. A LIVE release needs manual approval. Templates are built from approved releases.
6. Google Drive holds deployment metadata, documentation and release reports, never source code.
7. A migration never disrupts an existing production deployment: same Script ID, same deployment URL, same triggers, same data.
8. There are no per-app or per-environment source repositories. (Client project repositories, decision 9, are distributions of a released app, not places where the app is developed.)
9. **Client project repositories** (business decision, 2026-11-06): one private repository per client project, created from `clients/client-template/` and a release package. It holds the released core (`core/`, never edited there), the client's customisations (`custom/`), the approval record and the access register.
   - **Master Plan:** the repository is created in the AKcelerateHQ organisation and transferred to the client's GitHub account after payment, testing and acceptance. AKcelerateHQ may stay on as a collaborator for maintenance.
   - **Middle Plan:** AKcelerateHQ keeps the repository and manages the code, updates and deployments.
   - **Both plans:** the client owns their production Google assets and data.
10. **Client production** is deployed from the client's repository only: one client's credentials per repository, a manual run from `main`, and a recorded written approval of the exact version. Client updates are selective, never automatic, and never overwrite `custom/`.

## Quick start: a new migration

1. Add the app to [migration-registry.json](migration-registry.json) as `pending`.
2. Copy [MIGRATION_TEMPLATE.md](MIGRATION_TEMPLATE.md) to `migrations/<slug>/AUDIT.md`, and work through [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) with [MIGRATION_CHECKLIST.md](MIGRATION_CHECKLIST.md).
3. Write `migrations/<slug>/import-plan.json`. Use [the Cold Email Engine's](migrations/cold-email-engine/import-plan.json) as the example.
4. Dry-run, then import, then verify:
   ```bash
   node tools/migration/import-app.mjs --plan docs/migration/migrations/<slug>/import-plan.json --source <local clone> --dry-run
   node tools/migration/import-app.mjs --plan docs/migration/migrations/<slug>/import-plan.json --source <local clone>
   node tools/migration/verify-provenance.mjs <slug> --source <local clone>
   ```
5. Add the app to [deployment/manifests/apps.json](../../deployment/manifests/apps.json), then run `npm run validate` and `npm run test:apps -- --app <slug>`.

## Tools

All of them are read-only towards Google: none of them calls clasp, deploys anything or needs a credential. Each command lists what it checks or does.

- **`npm run validate`**: every check below.
- **`npm run validate:manifest`**: the manifest and this registry, including the architecture decisions above.
- **`npm run validate:apps`**: app structure, plus any Apps Script project not registered in the manifest.
- **`npm run validate:env`**: environments, `config/*.json`, and that local deployment targets are git-ignored.
- **`npm run validate:security`**: secrets, data files, personal data, environment IDs, and template safety.
- **`npm run validate:deps`**: lockfiles, non-registry packages, Apps Script libraries, and that npm scripts point at files that exist.
- **`npm run test:apps`**: each app's own test suite (Local kind).
- **`npm run test:tools`**: the tests for these tools.
- **`node tools/validate/changed-apps.mjs --base <ref>`**: which apps a change affects.
- **`node tools/migration/import-app.mjs …`**: the clean import, plus `provenance.json`.
- **`node tools/migration/verify-provenance.mjs <slug>`**: shows the target still matches the import.

## Status values

Each registry field takes only these values. The list is repeated in the registry's `statusValues` and must equal `REGISTRY_STATUS` in `tools/validate/lib/schema.mjs`; change all three together.

### `migrationStatus` (the lifecycle, in order)

| Value | Meaning |
|---|---|
| `pending` | Registered; nothing done yet |
| `auditing` | Source audit and security audit in progress (phases 1–5) |
| `approved-for-import` | Audit reviewed; plan and method approved |
| `imported` | Source copied into `apps/<slug>/`, provenance recorded (phase 7) |
| `validating` | Configuration, dependency and test work (phases 8–10) |
| `dev-verified` | Deployed to its DEV project and checked there (phase 11) |
| `demo-verified` | DEMO project with synthetic data checked (phase 11) |
| `accepted` | Acceptance criteria met and approved (phase 14). LIVE may now be released from here |
| `archived` | Legacy repository archived (phase 15) |
| `blocked` | Stopped on a problem; `blockers` says which |
| `cancelled` | Not migrating; `notes` says why |

### The other fields

| Field | Values (meaning) |
|---|---|
| `migrationMethod` | `undecided`; `clean-import` (Option A: files from one commit, no history); `subtree` (Option B: history via git subtree); `filtered-history` (Option B after rewriting a **copy** of the source history) |
| `securityAuditStatus` | `not-started`; `in-progress`; `findings-open` (audit done, findings not yet closed); `passed` (no open findings) |
| `testStatus` | `not-run`; `no-tests` (the app has none; say so, never "passing"); `failing`; `partial` (some suites pass, others couldn't run); `passing` (every suite ran and passed) |
| `devStatus` / `demoStatus` | `not-configured`; `configured` (project + target exist); `deployed` (code pushed); `verified` (checked in a browser against that project); `failed` |
| `liveCompatibilityStatus` | `not-assessed`; `assessed` (differences listed); `compatible` (no change that LIVE would notice); `incompatible` (needs a planned LIVE change); `verified` (a LIVE release from here worked) |
| `rollbackStatus` | `not-prepared`; `documented` (LIVE version baseline recorded and the steps written); `verified` (rollback rehearsed on DEV or DEMO) |
| `legacyRepositoryStatus` | `active`; `frozen` (no changes during the migration); `archived` (read-only on GitHub; only after `accepted`) |
| `approvalStatus` | `not-requested`; `requested`; `approved`; `rejected` |
| `sourceVisibility` | `public`; `private`; `unknown` |

The validator also checks a few rules across fields:
- An imported migration records its source commit, method, import date and provenance.
- `accepted` needs approval, a passed security audit, passing tests, verified DEV, DEMO, LIVE compatibility and rollback, and no blockers.
- A legacy repository can't be `archived` before the migration is accepted.
