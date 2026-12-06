# Implementation status: client collaboration system

**For:** the AKcelerateHQ owner. **As of:** 2026-11-07. **Audit before this work:** [REPOSITORY_AUDIT.md](REPOSITORY_AUDIT.md).

**Status words:**
- ✅ **Completed**: built and tested on this computer.
- 🟡 **Partially completed**: part of it works; the rest is listed.
- 🔧 **Requires manual setup**: built, but needs your account, settings or a decision before it can run.
- ⬜ **Not implemented**: on purpose for now, with the reason.

"Tested" here means **local** tests (fake Google services and a fake clasp). Nothing has been deployed to a real Google project or run on GitHub yet.

## 1. Feature status

| Area | Feature | Status | Notes |
|---|---|---|---|
| Audit | Repository audit report | ✅ | [REPOSITORY_AUDIT.md](REPOSITORY_AUDIT.md) |
| Structure | One folder per app, all under `apps/` | ✅ | All 8 apps live in `apps/<app-id>/` with the standard layout (`src/`, `tests/`, `config/`, `docs/`, `app.config.json`, `README.md`). Moved on 2026-11-06 with `git mv` (history kept) |
| Structure | Product names "AKcelerateHQ …" | ✅ | Manifest `name`, folder names and app IDs (`sales-crm`, `password-locker`…), in-app default names and page titles, README titles, guides. Stored keys inside the apps (e.g. Password Locker's `PASSLOCKER_*` Script Properties) are unchanged on purpose |
| Structure | `shared/` modules | ✅ | Done 2026-11-07 ([shared/README.md](../shared/README.md)). The 16 framework modules of the six kit apps (Sheets database, sign-in and roles, input checks, logging, e-mail, web page and menu, jobs, payments…) live once in `shared/kit/`. `npm run shared:sync` copies a change into every app that lists it in `sharedPaths`; `npm run validate` fails on a differing copy; 8 tool tests. Each app keeps its complete 2-file `Code.gs`, so it still deploys on its own. Still copied per app: the test helpers (`tests/lib/`) and each `Index.html` (mostly product screens). Password Locker and Cold Email Engine have their own designs |
| Structure | `templates/distribution/` | ⬜ | Not needed as a folder: [clients/client-template/](../clients/client-template/README.md) plus [deployment/tooling/](../deployment/tooling/README.md), which ships inside every release package, do that job |
| Docs | Start here + glossary | ✅ | [getting-started/START_HERE.md](getting-started/START_HERE.md) |
| Docs | Computer setup from zero | ✅ | [getting-started/SETUP_YOUR_COMPUTER.md](getting-started/SETUP_YOUR_COMPUTER.md) |
| Docs | GitHub collaboration guide | ✅ | [github-guide/GITHUB_COLLABORATION_GUIDE.md](github-guide/GITHUB_COLLABORATION_GUIDE.md) |
| Docs | clasp getting started | ✅ | [clasp-guide/CLASP_GETTING_STARTED.md](clasp-guide/CLASP_GETTING_STARTED.md). Checked against Google's guide, the clasp README and `clasp --help` 3.4.1 |
| Docs | Client access & credentials (format, storage, expiry, rotation, revocation) | ✅ | [client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md](client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md) |
| Docs | Client collaboration workflow (11 stages, both plans) | ✅ | [collaboration/CLIENT_COLLABORATION_WORKFLOW.md](collaboration/CLIENT_COLLABORATION_WORKFLOW.md) |
| Docs | Release & deployment guide | ✅ | [deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md](deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md) |
| Docs | Shared code guide | ✅ | [shared/README.md](../shared/README.md): what is shared, how to change it once for every app, common problems |
| Docs | Troubleshooting | ✅ | Each guide has its own "Common errors" / "Common mistakes" section; [troubleshooting/README.md](troubleshooting/README.md) (2026-11-07) maps a message or symptom to the right one |
| Docs | SECURITY.md, CONTRIBUTING.md, README | ✅ | Root of the repository |
| Client template | README, CLIENT_SETUP, PROJECT_CONFIG.example.json, DEPLOYMENT_GUIDE, HANDOVER_CHECKLIST | ✅ | Plus `RELEASE_APPROVAL.json`, `ACCESS_REGISTER.json`, `custom/`, `.gitignore`, three workflows |
| Manifests | App manifest (`apps.json`) | ✅ | Existing; added `deployTool`, new names, tooling as shared infrastructure. Release state comes from git tags (`npm run release:status`) |
| Manifests | Client registry example + validation | ✅ | `clients.example.json`; the real `clients.json` is git-ignored; `npm run validate:clients` |
| Releases | Versioned release packages with commit + SHA-256 per file | ✅ | `deployment/scripts/package-app.mjs` |
| Releases | `release-app.yml` (tag + GitHub Release) | 🔧 | Needs this work merged into `main`, then a first run |
| Clients | Create a client project | ✅ | `deployment/scripts/create-client-project.mjs` |
| Clients | Check / build / update-core / deploy tooling | ✅ | Customisations kept apart from core; overrides re-reviewed after updates; new scopes reported |
| Clients | Access register with expiry warnings | ✅ | Check fails on expired or pasted secrets; warns 30 days ahead and on clasp logins unused for 150+ days |
| CI | `validate.yml` | ✅ | Node 24 actions and gitleaks. Green on `main` and `develop` (2026-11-07). Fixed on 2026-11-07: audit F6 (Appointment Booking's evening failure, a real time-zone bug), and the 15-minute hang after a slow browser start (every app's `tests/lib/cdp.mjs`) |
| CI | `validate-app.yml` | ✅ | Structure-checked; first GitHub run comes with the first deploy or release |
| CI | Secret scanning | ✅ | Validator rules + gitleaks 8.30.1 (checksum-pinned); full history scanned locally: no leaks |
| Deploy | `deploy-dev.yml` (one app, manual) | 🔧 | Needs a DEV project, the `dev` environment secrets, and the app's DEV status set to `configured` |
| Deploy | Client `deploy-client-test.yml` / `deploy-client-production.yml` | 🔧 | Needs a client repository, its `test` / `production` environments and secrets |
| Deploy | Production approval gate | ✅ | From `main` only + typed confirmation + `RELEASE_APPROVAL.json` for that exact version |
| Deploy | GitHub "required reviewers" | ⬜ | Not available for private repositories on Free, Pro or Team (Enterprise only) |
| Deploy | Isolated credentials per client | 🔧 | Built in (each client repository has its own secrets). Which Google account deploys for each client is your decision (section 3) |
| Deploy | Deployment logs | ✅ | Job summary + artifact (90 days) per run, IDs masked |
| Deploy | DEMO, LIVE, TEMPLATE, rollback, health workflows | ⬜ | Designed in [RELEASE-PIPELINE.md](../deployment/RELEASE-PIPELINE.md); build after DEV has worked on a real project. Rollback: manual steps documented |
| Deploy | Release records on Google Drive | ⬜ | Designed; the GitHub run log and artifact serve for now |
| Security | `.gitignore` | ✅ | Login files, editor typings, release packages, the client registry, and anything under `clients/` except the template |
| Security | Branch protection, GitHub Environments | 🔧 | None exist yet (checked with `gh`) |

## 2. Verification (what was actually run)

| Check | Command | Result |
|---|---|---|
| Repository checks | `npm run validate` | 0 errors, 0 warnings (11 notes, all known); includes the `shared` check since 2026-11-07 |
| Tool tests | `npm run test:tools` | 35/35 pass (2026-11-07: 27 + 8 for shared modules) |
| App tests | `npm run test:apps` | 386/386 pass across 8 apps, 0 skipped (2026-11-07, after the Sales CRM security review, the set-up fix in the other five kit apps and Password Locker v1.3.2) |
| New tooling tests | `node --test tools/tests/tooling.test.mjs tools/tests/distribution.test.mjs` | 12/12 pass (package, create, build, update, approval, access register, deploy with fake clasp, DEV guards, client registry, workflows) |
| End-to-end smoke | package → create client project → `git commit` → check → build → deploy `--dry-run` → production refused without approval; integrity survives a Windows CRLF checkout; hand edits and a committed key are caught | All as expected |
| Workflow files | Structural lint of all 7 workflows (YAML parse, jobs/steps, `needs`, reusable inputs, expression references, no secrets/inputs pasted into `run:`) | 7/7 pass; 4 deliberately broken copies caught |
| JSON files | Parse every JSON file in the repository | 36/36 valid |
| Secrets | gitleaks 8.30.1 `dir` (master tree + a generated client project) and `git` (all history) | No leaks |

**Not verified:** anything on GitHub Actions, and anything against a real Google project (clasp push, update-deployment, consent screens, triggers, who the app runs as). See the pilot tests (section 5).

## 3. Manual configuration still required (in this order)

### A. GitHub (owner, about 1 hour)

1. [x] **Commit and push this work.** Done 2026-11-06: committed on `develop`, pushed to `develop` and (at the owner's instruction) to `main`.
2. [x] ~~Reset local `main`~~: not needed. `main` was fast-forwarded to `develop` and pushed, at the owner's instruction (audit F7 closed).
3. [ ] **Choose where the repositories live:** create (or confirm) a **GitHub organisation** on **GitHub Team** if private client deployments are managed under an org (Team is needed for environment secrets, environment branch rules and branch protection on **private** repositories; on a personal account, those features need **GitHub Pro**).
4. [ ] **Branch protection** (master). Needs the repository owner's **admin** rights. Rules: `main` requires a pull request and the **Validate** check, no force-push; `develop` requires **Validate**.
5. [ ] **Environment `dev`** (master): deployment branches `develop` and `main`; secrets `CLASPRC_JSON` (development account) and per app `<PREFIX>_DEV_SCRIPT_ID`, `<PREFIX>_DEV_DEPLOYMENT_ID`.
6. [ ] **Actions permissions:** if **Release app** fails with "403" when creating the release, go to **Settings → Actions → General → Workflow permissions** and allow it.
7. [ ] Optional: delete the stale branch `origin/claude/zealous-pasteur-pypy8m`.

### B. Google (owner)

8. [ ] **Decide the development account** (DEV projects; editing client TEST projects).
9. [ ] **Decide the production deploy account policy:** one deploy account per client (recommended), or the development account with one login per client environment ([credentials guide, section 5](client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md#5-make-a-clasp-login-for-one-client-environment-our-publishing-login)).
10. [ ] Turn on the **Apps Script API** for each of those accounts (https://script.google.com/home/usersettings).
11. [ ] **First DEV project** for the pilot app: create it, push once by hand, create the web-app deployment, add the secrets (step 5), set `environments.dev.status` to `configured` in `apps.json`, then run **Deploy to DEV**.

### C. This computer

12. [x] Configure local git identity (`git config user.name "…"` and `git config user.email "…"`).
13. [ ] Create `deployment/manifests/clients.json` from the example when the first client starts (it stays git-ignored).

### D. Fix before relying on CI

14. [x] **AKcelerateHQ Appointment Booking preview test failed on GitHub's runner** (audit F6). Fixed 2026-11-07: the page now uses the business's time zone for "today", with a regression test. Branch protection can require the **Validate** check.

## 4. Implementation checklist (next changes, one at a time)

1. [ ] **Pilot**: one client end to end with this system (section 5). Fix what the pilot finds before the second client.
2. [x] **Fix AKcelerateHQ Appointment Booking's CI test** (D14). Done 2026-11-07, together with the same date bug in Sales CRM, Coaching Academy Manager and Invoice Manager.
3. [x] **Move the 7 root apps under `apps/`, with their new names** (done 2026-11-06).
4. [x] **`shared/` for the kit framework code** (done 2026-11-07): the 2-file `Code.gs` stays the deployed form; its framework sections are synced from `shared/kit/`, and the `shared` check fails when a copy drifts. A fix to `Db` is now made once.
5. [ ] **DEMO and LIVE workflows**, reusing `deploy-app.mjs` and the approval-record pattern, after DEV has worked once.
6. [ ] **Rollback workflow**, after rolling back by hand once on DEV.

### Bringing an existing client onto this system

For a client who already runs one of our apps that was set up by hand:

1. [ ] Back up their current project: `clasp clone <Script ID>` into a scratch folder; keep it.
2. [ ] Compare it with the matching release (`core/src` of a new client project). List the differences: those become `custom/` (or settings).
3. [ ] Create the client project and repository (CLIENT_SETUP.md); put the differences in `custom/`, declaring overrides.
4. [ ] Make a TEST copy of their Sheet with sample data; deploy there; have them test.
5. [ ] Record approval; deploy to production with their **existing** deployment ID (the web address stays the same).
6. [ ] Fill in the access register; remove any old access that is no longer needed.

## 5. What to test with the first pilot client

Run these on the pilot's **TEST** project first, and record each result here.

| # | Test | Why it matters | Pass when |
|---|---|---|---|
| 1 | Client shares the TEST Sheet with our account; `clasp clone` works | The access model | Clone succeeds with our account only |
| 2 | Workspace client: sharing outside their domain is allowed | Admins can block it | Sharing works, or the admin allowlists our domain |
| 3 | **Deploy client TEST** from GitHub with the TEST login secret | First real run of clasp 3.4.1 in CI | Green run; web address unchanged; log shows success |
| 4 | **Who does the web app run as** after our account updates the deployment? Check the sender of an e-mail the app sends, or show `Session.getEffectiveUser()` on an admin page | Google's docs say both "the owner" and "the user who deployed" | Recorded. If it becomes our account, production deployments must be updated by the client's account (adjust DEPLOYMENT_GUIDE) |
| 5 | Triggers created by the client's account keep running after our update | Triggers run as their creator | Next scheduled run succeeds |
| 6 | The consent screen ("unverified app") for a client user | First-use experience | Client can approve; screenshot added to the guides |
| 7 | Production refuses without approval, with a wrong typed ID, from a branch | The approval gate | All three refused before any login is used |
| 8 | A full update: release 0.x.1 → `update-core` → TEST → approval → production | The selective update path | Customisations untouched; new scopes listed |
| 9 | An override reviewed after an update (`--accept-override`) | Customisation safety | Build stops, then passes after review |
| 10 | Rollback by **Manage deployments → Edit → previous version** | Recovery | Old version live in minutes, same address |
| 11 | Revocation: client removes our sharing; a deploy then fails cleanly | End-of-relationship | Clear "permission" error; nothing changed |
| 12 | Access register warnings show in the Check (set a `rotate_by` 10 days ahead) | Expiry tracking | ⚠ warning visible on GitHub |

## 6. Decisions waiting on you

- **Deploy account per client** vs one shared development account (section 3, step 9).
- **GitHub organisation and plan** (Team), and whether to move the master repository into the organisation.
- **Real client registry:** keep it git-ignored on one PC (default), or keep it in a private place the team shares (for example a private repository or a protected Drive file).
- ~~Whether to start the `apps/` move and the `shared/` work~~: both done (2026-11-06 and 2026-11-07).
