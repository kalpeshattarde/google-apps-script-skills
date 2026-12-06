# Deployment

| Path | What it is |
|---|---|
| [manifests/apps.json](manifests/apps.json) | The central app manifest: every app, its version, tests, dependencies and four release targets |
| [manifests/clients.example.json](manifests/clients.example.json) | The shape of the client registry (which client runs which app, plan, version). The real one, `manifests/clients.json`, is git-ignored |
| [scripts/](scripts/) | Master-repository commands: `package-app.mjs` (release package), `create-client-project.mjs`, `deploy-app.mjs` (one app to DEV/DEMO), `release-status.mjs` |
| [tooling/](tooling/README.md) | The client tooling (check, build, update-core, deploy). It ships inside every release package and becomes `tooling/` in each client repository |
| [RELEASE-PIPELINE.md](RELEASE-PIPELINE.md) | How releases flow (DEV → DEMO → LIVE, TEMPLATE, clients, rollback) and the workflow status |

Plain-language guides: [release & deployment](../docs/deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md), [client collaboration](../docs/collaboration/CLIENT_COLLABORATION_WORKFLOW.md), [client access & credentials](../docs/client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md).

**Status (2026-11-06):** the workflows exist, but none has run against a real Google project yet. Every app's DEV is still `not-configured`, so **Deploy to DEV** refuses until one is set up (see [docs/IMPLEMENTATION_STATUS.md](../docs/IMPLEMENTATION_STATUS.md)).

| Workflow | What it does |
|---|---|
| [validate.yml](../.github/workflows/validate.yml) | Repository checks, tests and a history-wide secret scan, on every push and pull request |
| [validate-app.yml](../.github/workflows/validate-app.yml) | The full check for one app; run first by the two below |
| [deploy-dev.yml](../.github/workflows/deploy-dev.yml) | One app to AKcelerateHQ's DEV project (manual) |
| [release-app.yml](../.github/workflows/release-app.yml) | Tag + GitHub Release + package for one app, from `main` (manual) |
| `deploy-client-test.yml`, `deploy-client-production.yml` | In each **client** repository (from [clients/client-template/](../clients/client-template/README.md)), not here |

Other deploy paths are unchanged and still manual:
- AKcelerateHQ Password Locker: `node apps/password-locker/tools/deploy.mjs <target>`.
- Cold Email Engine: `npm run gas:release -- <target>` in `apps/cold-email-engine`.
- LIVE and TEMPLATE workflows: designed in RELEASE-PIPELINE.md, not built.

## Where IDs and credentials live

**Never in this repository.** The manifest holds secret **names**; values live in one of two places:

| Place | Holds | Who reads it |
|---|---|---|
| GitHub Environments `dev`, `demo`, `live`, `template` (repo Settings → Environments) | `<PREFIX>_<ENV>_SCRIPT_ID`, `_DEPLOYMENT_ID`, `_SPREADSHEET_ID`, plus one clasp login per Google account (`CLASPRC_JSON`) | The future deploy workflows |
| Git-ignored `<app>/deployments/<target>.json` | The same IDs, for releases from a developer's machine | `apps/password-locker/tools/deploy.mjs`, `apps/cold-email-engine/scripts/gas-release.js` |

Each app commits only `deployments/example.json`. The root `.gitignore` ignores every other `deployments/*.json`, and `npm run validate:security` fails if one is committed.

The `live` and `template` environments need **required reviewers**, and deployment branches limited to `main`. `CLASPRC_JSON` is a long-lived OAuth refresh token for that environment's Google account:
- `live` → `live@example.com` (operator's configured production Google account);
- `template` → `templates@example.com` (operator's configured template publishing account).
Store it only in that environment, and never share one across environments.

## Google Drive folders, by environment (template account)

Decided 2026-11-12 by the owner. Everything in the account's Drive lives in one private folder, with one folder per environment. Only the template folder is public.

```text
AKcelerateHQ Workspace/                 private
  01 Development/                       DEV: test projects and their sheets, scratch scripts, App code backups/
  02 Test/                              DEMO / pre-release checks with sample data only
  03 Production/                        AKcelerateHQ's own live business files: the team folder "AKcelerateHQ"
                                        (keep that name: Invoice Generator finds it by name), CRM, outreach sheets
  04 Template/                          TEMPLATE: the template catalogue. PUBLIC (anyone with the link can view)
    <NN category>/<app>/                each template Sheet (code only) + its setup guide
  05 Client Deployments/<client>/       records and handover files per client (client data stays in the client's account)
  06 Research/                          lead lists, market and niche research, courses (private)
  07 Admin & Personal (private)/        passwords, personal documents
  08 Business Edition/                  the paid copies sold on Gumroad. PRIVATE: only each Sheet and its guide are shared
    <app>/                              (made by publish-template.mjs --edition; docs/templates/README.md)
  99 To review or delete/
```

| Folder | Rule |
|---|---|
| 01 Development, 02 Test | Sample data only (the same rule as the DEV and DEMO targets in `manifests/apps.json`). |
| 03 Production | Real business data. Never shared publicly as a whole. LIVE app deployments run in the operator's production account (`live@example.com`), not in the template account. |
| 04 Template | Code only, never data. It is the root folder of `deployment/scripts/publish-template.mjs` (`catalog.json` → `driveRoot`). `node deployment/scripts/publish-template.mjs root --share` opens it to anyone with the link, and `root --off` closes it. Put nothing else in it: anything inside becomes public. |
| 05 Client Deployments | Client projects run in the client's own account and repository ([docs/collaboration/](../docs/collaboration/CLIENT_COLLABORATION_WORKFLOW.md)). Here: the agreement, the access register, handover notes. |
| 06 Research, 07 Admin & Personal | Private. Lead files hold personal data. |
| 08 Business Edition | Code only, never data. The root of the paid copies (`catalog.json` → `edition.driveRoot`). Never share the folder and never move it into 04 Template (the tool refuses both pushes and `root --share` while it is there): each copy link is a product, shared only through Gumroad. |

**Status 2026-11-15: not done yet.** A read-only inventory of the Drive (6,057 items) shows no `AKcelerateHQ Workspace` folder and 22 items at the top of My Drive, `04 Template` among them. The organiser's plan, rebuilt from that inventory, is identical to the one pushed on 2026-11-12 (26 moves, no top-level item left out), and its simulation passes (access unchanged for every item, one folder left at the top, re-run changes nothing, undo restores everything, no e-mails). The owner runs it; clasp's login cannot move files it did not create.

The one-time move into this layout is done by the "AKcelerateHQ Drive Organiser" Apps Script in that account:
- `step1_preview` changes nothing;
- `step2_move` moves by file ID, keeps everyone's access, and sends no e-mails;
- `step3_undo` puts everything back.

It was tested on a copy of the Drive's 5,964-item inventory before being handed over. It is not in this repository, because it holds the account's file IDs.

## Manifest reference

Validated by `npm run validate:manifest` (`tools/validate/lib/schema.mjs`).

**Top level**

| Field | Meaning |
|---|---|
| `schemaVersion` | `1` |
| `environments.<env>` | `account` (null = not decided), `githubEnvironment`, `data` (`synthetic` / `production` / `none`), `requiresApproval`, `branches`, and for TEMPLATE `source: approved-release`. LIVE and TEMPLATE accounts, approvals and branches are fixed by the architecture decisions; the validator checks them. |
| `sharedInfrastructure` | Paths whose change affects every app: they re-test everything and, later, redeploy nothing without approval |

**`apps.<id>`** (the ID is the folder name for `apps/` apps)

| Field | Meaning |
|---|---|
| `name`, `description` | Display name, one-line summary |
| `path`, `srcDir` | App folder (repo-relative); Apps Script folder inside it (clasp `rootDir`) |
| `layout` | `standard` (`apps/<id>/` with `app.config.json`, `config/`, `tests/`, `docs/`). Every app uses it since 2026-11-06; `legacy-root` (a top-level folder) is still accepted by the validator but no longer used |
| `enabled` | Included in validation, tests and (later) deploys |
| `version` | Semver of the app's current release line |
| `status` | `active`, `prototype` (not for sale), `migrating`, `retired` |
| `secretPrefix` | Prefix for the app's secret names, e.g. `COLD_EMAIL` → `COLD_EMAIL_LIVE_SCRIPT_ID` |
| `tests` | `{ "run": ["node", "--test", "<glob>"] }`, run from the app folder without a shell, or `{ "none": "<why>" }` |
| `dependencies` | Other app IDs this app depends on (a change there re-tests this app) |
| `sharedPaths` | Repo paths outside the app it depends on, e.g. `tools/localindex/` for the kit apps' previews. Entries under `shared/` name the shared modules the app uses (`shared/kit/core/` = every module in that folder); `npm run validate` checks the app's copies match them ([shared/README.md](../shared/README.md)) |
| `gasLibraries` | Apps Script libraries (`{ userSymbol, libraryId }`, pinned version); required if `appsscript.json` uses any |
| `deployTool` | Optional: the app's own deploy script, when it needs a build step before clasp (AKcelerateHQ Password Locker fills in `Deployment.gs`). The generic DEV deploy and the client tooling then refuse the app |
| `environments.<env>` | See below |
| `template` | `enabled`, distribution (`standalone` script copy, `library`, `sheetCopy` = bound template sheet shared for Make a copy), and `blockers` (non-empty = not publishable; `validate templates --publish <id>` fails) |

**`apps.<id>.environments.<env>`**

| Field | Meaning |
|---|---|
| `enabled` | The app supports this target (every app supports all four unless it's a prototype) |
| `status` | `not-configured`, `configured` (project + IDs exist), `pre-existing` (a project that existed before this framework, with unchanged IDs), `deployed`, `verified`, `blocked`, `disabled` |
| `managedFrom` | `master` (released from this repo), `legacy-repository` (still released from the app's old repo, during a migration), `manual` |
| `scriptIdSecret`, `deploymentIdSecret`, `spreadsheetIdSecret` | GitHub secret **names**, `<PREFIX>_<ENV>_SCRIPT_ID` / `_DEPLOYMENT_ID` / `_SPREADSHEET_ID` |
| `localTarget` | The git-ignored local target file, relative to the app (the validator checks it is ignored) |
| `account` | DEV/DEMO only, when an app's project lives in an account other than the default |
| `notes` | Anything a release engineer must know |

## Client registry reference (`manifests/clients.json`)

Copy [clients.example.json](manifests/clients.example.json) to `manifests/clients.json`. It is **git-ignored**: the client list never enters git. It holds facts only (no people's names, e-mail addresses, IDs or credentials). Each client's own repository (`project.config.json`) is the source of truth. Validated by `npm run validate:clients` (`tools/validate/lib/distribution.mjs`).

| Field | Meaning |
|---|---|
| `client_id` | `CLIENT-001`… never reused |
| `label` | A short label for you (a company name is fine in the private file) |
| `application` | App ID from `apps.json` (prototypes and retired apps are refused) |
| `plan` | `master` or `middle` |
| `repository` | `ownership` (`akceleratehq` / `client`), `owner`, `name`, `transfer` (`after-acceptance` / `never` / `done`). Middle Plan = `akceleratehq` + `never`; Master Plan becomes `client` + `done` after the transfer |
| `environments.test`, `.production` | `github_environment` (= the key), `secret_prefix` (`TEST` / `PRODUCTION`), `google_owner` (production is always `client`), `status` |
| `deployed_version` | `{ test, production }`: x.y.z or `null` |
| `last_release` | `{ version, status, date }`. Status: `none`, `deployed-test`, `approved`, `deployed-production`, `rolled-back`, `failed` |
| `relationship` | `{ status, maintenance, access_revoked_on }`. `ended` needs `access_revoked_on` |

## Adding an app

1. Create it under `apps/<id>/` (new apps from the kit generator: `--out apps/<id>`; migrated apps: [docs/migration/](../docs/migration/README.md)).
2. Add its entry here, with all four environments `not-configured` and secret names following the convention.
3. Run `npm run validate` and `npm run test:apps -- --app <id>`.

## Google Drive

Drive holds deployment **metadata**, documentation and release reports: release records (app, version, Apps Script version number, deployment ID, who approved it, when), rollback notes, and verification evidence. It never holds source code: the code's single source is this repository. Planned layout and record format: [RELEASE-PIPELINE.md](RELEASE-PIPELINE.md#release-records-google-drive).
