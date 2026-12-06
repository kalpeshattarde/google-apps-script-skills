# Release pipeline (design)

The GitHub Actions for releasing apps from this repository.

**Status (2026-11-06):**
- **Built:** `validate.yml`, `validate-app.yml`, `deploy-dev.yml`, `release-app.yml`, and the client repository workflows (`clients/client-template/.github/workflows/`: `check.yml`, `deploy-client-test.yml`, `deploy-client-production.yml`).
- **Tested:** the deploy and release logic with local tests on a fake clasp (`tools/tests/tooling.test.mjs`).
- **Not yet run** on GitHub against a real Google project. The deploy workflows refuse every app until its environment is `configured`, so the first real run is a deliberate step.
- **Still designed only:** DEMO, LIVE, rollback and health (below).
- **TEMPLATE (2026-11-12):** built as a local tool, not a workflow: `deployment/scripts/publish-template.mjs` (adapted from `share-template.js`), with 10 tests. Tested against the operator's template account. At the owner's request it publishes **Preview** templates before an approved release; see [docs/templates/README.md](../docs/templates/README.md). `publish-template.yml` below is still the design for releases.

> **Approval finding (2026-11-06):** GitHub "required reviewers" on environments are only available for **public** repositories on the Free, Pro and Team plans. This repository and all client repositories are private. Manual approval for client production is therefore enforced by the workflow itself: it runs from `main` only, needs a typed confirmation, and checks that `RELEASE_APPROVAL.json` approves that exact version. The LIVE workflow below must use the same approach unless the organisation moves to GitHub Enterprise.
>
> **Client production** deploys run from each client's repository, never from here ([docs/deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md](../docs/deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md)).

## Principles

- **One shared `develop` branch, one stable `main`.** Feature branches merge into `develop`. `main` receives approved releases only, by pull request from `develop`; no direct pushes once branch protection is on.
- **Changed-app detection.** A change deploys only the apps it affects: the app's folder, its `sharedPaths`, apps it depends on (`tools/validate/changed-apps.mjs`).
  - Shared infrastructure (`sharedInfrastructure` in the manifest) re-tests every app but **never auto-deploys all of them**: a deploy of every app is a deliberate, manual run.
- **Independent deployments.** One app per job, its own secrets, its own concurrency group (`deploy-<env>-<app>`), so one app's failure never blocks or rolls back another.
- **DEV and DEMO first.** Code reaches LIVE only after the same commit passed on DEMO.
- **Manual approval for LIVE and TEMPLATE**, through protected GitHub Environments (required reviewers, `main` only).
- **Templates come from approved releases**: from the commit and version that were released to LIVE, never from `develop`.
- **Rollback to a recorded version.** Every release records the Apps Script version it created. Rollback points the deployment back at a recorded version; it never rebuilds old code.
- **No credentials in workflow files.** Secrets come from the GitHub Environment only; workflows have `permissions: contents: read` unless a step needs more.

## Planned workflows

| Workflow | Trigger | Environment | What it does | Guards |
|---|---|---|---|---|
| **validate.yml** (built) | push / PR to `develop`, `main` | none | `npm run validate`, `npm run test:tools`, app tests (affected apps on PRs) | read-only; no secrets |
| **validate-app.yml** (built) | called by the deploy/release workflows; manual (`app`) | none | validate, tool tests, the app's tests, release-package dry run, gitleaks | read-only; no secrets |
| **deploy-dev.yml** (built: manual, one app) | manual (`app` input). Push-triggered deploys are deliberately not enabled yet | `dev` | validate-app, then `deploy-app.mjs`: `clasp push --force`, `clasp update-deployment` (same URL), deployment log artifact | DEV secrets only; refuses apps whose DEV isn't `configured`, legacy-managed targets and apps with a `deployTool` |
| **release-app.yml** (built) | manual (`app`), from `main` | none (`contents: write`) | validate-app, `package-app.mjs --require-new-tag`, tag `<app>-v<version>` + GitHub Release with the package | refuses outside `main`, released versions and prototypes |
| **deploy-demo.yml** | manual (`app`, `ref`) | `demo` | Same as DEV, against DEMO; records the version | DEMO secrets; synthetic data; the ref must have passed validate |
| **deploy-live.yml** | manual (`app`, `release tag`) | `live` (required reviewers, `main` only) | Checks the tag is on `main` and the same commit was deployed to DEMO, then pushes, versions and updates the LIVE deployment (same deployment ID → same URL). Writes a release record | Manual approval; refuses apps whose LIVE is `managedFrom: legacy-repository`; never runs setup or touches triggers or data |
| **publish-template.yml** | manual (`app`, `release tag`) | `template` (required reviewers) | `validate templates --publish <app>` (fails on blockers), then pushes the released code to the TEMPLATE project (code only) and records it | Only tags already released to LIVE; never a live spreadsheet; sharing changes are manual |
| **rollback.yml** | manual (`app`, `env`, `version`) | the target's environment | Points the web-app deployment back at a recorded Apps Script version and records the rollback | LIVE rollback needs the `live` approval; the version must be in the release records |
| **deployment-health.yml** | schedule (daily) + manual | none, or read-only secrets | For each deployed environment: does the web-app URL answer, and does the deployment point at the recorded version? Opens an issue on drift | Read-only: never deploys or fixes anything itself |

**Order to build them.** Build `deploy-dev.yml` only after a manual DEV deploy of one app has worked. Then DEMO, then health, then LIVE and rollback, which need a rehearsed rollback first. TEMPLATE comes last: reuse and adapt the `share-template.js` design from the `akceleratehq-apps` repository (migration candidate #2) rather than writing it from scratch.

## Deploy job outline (for when they are built)

```yaml
# deploy-<env>.yml (sketch, not a working file)
permissions: { contents: read }
jobs:
  plan:            # which apps: changed-apps.mjs --base <previous deployed sha> --json; filter on environments.<env>.status
  deploy:
    needs: plan
    strategy: { matrix: { app: ${{ fromJson(needs.plan.outputs.apps) }} }, fail-fast: false }
    environment: <env>                 # protected for live/template
    concurrency: deploy-<env>-${{ matrix.app }}
    steps:
      - checkout; setup-node 24; npm run validate; npm run test:apps -- --app ${{ matrix.app }}
      - write ~/.clasprc.json from secrets.CLASPRC_JSON (file mode 600; never echoed)
      - write <app>/.clasp.json from the app's <PREFIX>_<ENV>_SCRIPT_ID secret (rootDir = srcDir)
      - npx @google/clasp push --force
      - npx @google/clasp create-version "<app> <version> <sha7>"        → version number
      - npx @google/clasp update-deployment <deployment id> -V <version> → same URL
      - write the release record (below); upload it as a run artifact and to Drive
      - always: delete ~/.clasprc.json and .clasp.json
```

Confirm the exact clasp 3 command names and flags (`create-version`, `update-deployment`, its version option) with `npx @google/clasp --help` before the first build. This outline hasn't been run.

## Release records (Google Drive)

One JSON file per release, uploaded to a Drive folder per app and environment (`AKcelerateHQ Releases/<app>/<env>/`), and attached to the workflow run:

```json
{ "app": "cold-email-engine", "env": "live", "appVersion": "1.9.0", "commit": "<sha>", "tag": "cold-email-engine-v1.9.0",
  "appsScriptVersion": 42, "deploymentSecret": "COLD_EMAIL_LIVE_DEPLOYMENT_ID", "previousAppsScriptVersion": 41,
  "approvedBy": "<GitHub user>", "releasedAt": "<ISO time>", "checks": ["validate", "tests 85/85", "demo verified <date>"] }
```

Records name secrets, never their values. They are the source of truth for rollback (`previousAppsScriptVersion`) and for the health check. Drive holds metadata and reports only: never source code, never data.

## Release tags

`<app>-v<version>`, for example `cold-email-engine-v1.9.0`, on `main`, created when a release is approved. Each app versions independently. The version in `deployment/manifests/apps.json` and the app's `app.config.json` / docs must match the tag (the LIVE workflow will check).

## Branch protection to set up (manual, repository settings)

- `main`: require a pull request and the **Validate** check; no force-push; no deletion.
- `develop`: require the **Validate** check; no force-push.
- Environments `live`, `template`: deployment branches `main` only. Required reviewers only if the plan allows it (Enterprise); otherwise the workflow-level approval record (see the finding at the top).
