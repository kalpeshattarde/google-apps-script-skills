# Repository audit: client collaboration readiness (2026-11-06)

**What this is:** a historical snapshot from `2026-11-06` before the client-collaboration system was added (prior to merging the apps portfolio into `google-apps-script-skills`). It records what already worked, what was missing, and what was found along the way. What was built afterwards is tracked in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

**How it was checked:** every tracked file was listed; the README, AGENTS, rules, deployment and migration docs, the validator and the deploy scripts were read; the baseline checks were run; GitHub was queried read-only (`gh`); the official clasp, Apps Script and GitHub docs were read; gitleaks 8.30.1 scanned the working tree and the full git history. Nothing was deployed, pushed or changed on Google or GitHub.

## 1. Summary

The repository was already a well-organised **master repository**: one manifest for every app, a strict validator, a migration process and CI. It had **no client layer**: no client repositories, no client manifest, no release packages, no deploy workflows and no plain-language guides for GitHub or clasp. The main gaps were in the **production approval** and **credential isolation** design, which assumed GitHub features this plan doesn't have (section 5).

## 2. What already exists (keep it)

| Area | What is there | State |
|---|---|---|
| Apps | 8 apps: LeadFlow, SlotFlow, InvoiceFlow, CoachFlow, StockFlow, ReachFlow (prototype), Pass-Locker (repo root, "legacy-root" layout) and the Cold Email Engine (`apps/cold-email-engine/`, standard layout, still migrating) | 350/350 local tests pass |
| App manifest | [deployment/manifests/apps.json](../deployment/manifests/apps.json): ID, name, version, folders, tests, dependencies, status, and four release targets per app (DEV, DEMO, LIVE, TEMPLATE) with secret **names** only | Validated |
| Validator | `npm run validate`: manifest, migration registry, app structure, environments, secrets & personal data, template safety, dependencies. Node built-ins only | 0 errors |
| Tool tests | `npm run test:tools` | 15/15 |
| CI | [.github/workflows/validate.yml](../.github/workflows/validate.yml): checks + tests on push/PR to `develop` and `main`, no secrets | Exists, but **the last run failed** (section 4) |
| Migration process | [docs/migration/](migration/README.md): SOP, checklist, security rules, registry, import + provenance tools | Used once (Cold Email Engine) |
| Deploy scripts | `passlocker/tools/deploy.mjs` and `apps/cold-email-engine/scripts/gas-release.js`, both clasp-based, both reading git-ignored `deployments/<target>.json` files | Manual, per app |
| Release design | [deployment/RELEASE-PIPELINE.md](../deployment/RELEASE-PIPELINE.md): planned DEV/DEMO/LIVE/TEMPLATE workflows, tags `<app>-v<version>`, release records | Designed, not built |
| Secrets hygiene | `.gitignore` covers `.clasp.json`, `.clasprc.json`, `.env*`, keys and deployment targets. The validator fails on credentials, data files and committed targets | Good |
| Local preview | `localindex.html` per app, so an app can be tried with no Google account | Good |

## 3. What was missing

| Needed for | Missing |
|---|---|
| Client projects | A client repository template, a script that creates one, a way to keep client customisations apart from core code |
| Releases | Versioned release **packages** (the files a client receives), and a release workflow that records the commit |
| Deploying | Any deploy workflow (DEV or client production), an approval gate that works on a private repository, deployment logs |
| Tracking clients | A client manifest (which client runs which app, version and plan) |
| People | Plain-English guides for GitHub, clasp and the client journey; `SECURITY.md`; `CONTRIBUTING.md` |

## 4. Findings

Ordered by importance. "Owner" means it needs your decision or your account.

| # | Finding | Impact | Action |
|---|---|---|---|
| F1 | **GitHub "required reviewers" don't work on private repositories** on the Free, Pro or Team plans (GitHub Docs: "required reviewers are only available for public repositories"). This repository is private, and client repositories will be too. The existing design relied on them for LIVE approval. | The planned manual-approval gate would silently not exist | Approval is now enforced by an **approval record merged into `main`** plus a typed confirmation (built). Required reviewers stay optional for GitHub Enterprise |
| F2 | **Environment secrets in private repositories need GitHub Pro (personal account) or Team (organisation).** On Free they don't work at all | Without them, anyone with write access can push a workflow that uses a production credential | Owner: put client repositories in an AKcelerateHQ **organisation on GitHub Team** |
| F3 | **Actions secrets stay with a repository when it is transferred** (GitHub Docs: they "remain associated after the transfer"). | A Master Plan transfer would hand AKcelerateHQ's deploy credential to the client | The handover checklist now deletes and revokes every AKcelerateHQ credential **before** transfer |
| F4 | **One Google identity reaching every client is a shared credential**, even with one clasp login per client: any one token can edit every client project that identity can reach | One leaked token exposes every client | Built so each client environment holds its own login. Owner decides whether production uses a **separate deploy identity per client** (recommended) |
| F5 | **Who the app runs as is not settled.** Installable triggers "always run under the account of the person who created them" (official). For web apps, Google's docs say both "the owner of the script" and "the user who deployed it". | If the agency account deploys or installs triggers, mail may go out from the agency's mailbox, and automations stop when access is removed | The client's account installs triggers. Who the web app runs as **must be tested in the pilot** (test listed) |
| F6 | **CI is red on `develop`.** Run 42116289666 (2026-11-05 21:52 UTC): `slotflow/tests/localindex.test.mjs` reported 1 server-side error; it passes on this PC (also with `TZ=UTC`). That run started after 18:30 UTC, when India is already on the next day, so a date mismatch between browser and server is the likely cause | Branch protection on "Validate" would block merges in the evening (UTC) | Separate SlotFlow fix (not done here: it is product code). **Fixed 2026-11-07** (Appointment Booking uses the business time zone; regression test; CI green) |
| F7 | **Local `main` was 3 commits ahead of `origin/main`** (fast-forwarded to `develop`, not pushed). The project rule is that `main` changes only by an approved release | A `git push` from this PC would publish unreviewed work to `main` | Owner: `git branch -f main origin/main` (from another branch) |
| F8 | **No branch protection and no GitHub Environments** on the repository (checked with `gh api`) | Nothing enforces the `develop` → `main` flow yet | Owner (settings), see IMPLEMENTATION_STATUS |
| F9 | **The repository is now private.** `docs/MEMORY.md` still said "public" | The docs were wrong | Corrected |
| F10 | **Duplicated kit code: about 19,800 lines.** 12 framework modules (Db, Auth, Api, Utils, Validate, Log, Triggers, Accounts, People, Settings, Messaging, Branding) are byte-identical in all six kit apps' `Code.gs`. Notifications already has 2 versions. The tests' helper files are also copied in each app | A fix to `Db` must be made six times, and copies drift | **Fixed 2026-11-07** for the server code. The 16 framework modules now live once in [shared/](../shared/README.md); `npm run shared:sync` copies them into the apps, and `npm run validate` fails on a differing copy. The apps keep their 2-file deployed form. WebApp and Notifications were made identical first (product settings moved into each app's Config). Still copied: the test helpers (`tests/lib/cdp.mjs` and `gas-mocks.mjs`, two versions each) and each app's `Index.html` |
| F11 | **Node 20 actions.** CI warned that `actions/checkout@v4` and `actions/setup-node@v4` target Node 20 and are forced onto Node 24 | Future breakage | Updated to v5 (Node 24) |
| F12 | **Untracked editor files.** `.gas-sync/` (editor typings) caused the validator's 5 warnings; `jsconfig.json` points at it | Noise; the typings could be committed by mistake | `.gas-sync/` is now git-ignored; `jsconfig.json` is left alone |
| F13 | **A stale remote branch,** `origin/claude/zealous-pasteur-pypy8m` (an old pre-pilot review) | Clutter | Owner: delete it if it's no longer needed |
| F14 | **One fixture e-mail to double-check:** `apps/cold-email-engine/tests/lead-finder.test.js:34` uses a Gmail address and a business name. The import audit says fixtures were pseudonymised and cross-checked | Possible real lead data | Owner: confirm against the private pseudonymisation map |

## 5. Security scan results

- **Validator** (`npm run validate:security`): 0 errors; 8 reviewed, allowlisted findings (fake test keys, published Pass-Locker links).
- **gitleaks 8.30.1:** `gitleaks dir .` → **no leaks**; `gitleaks git .` (all 34 commits) → **no leaks**.
- **Client-specific code:** none found in the master repository. The only real deployment IDs are Pass-Locker's published DEV and template links (allowlisted on purpose). Old Script/Drive IDs remain in history (commits `e48eb1a` → `71b12cb`), as already recorded in [MEMORY.md](MEMORY.md).
- **Credentials:** none committed, none in history.

## 6. Branches and release conventions found

- `main`: approved releases; `develop`: shared work branch (pushed). Both documented in AGENTS.md.
- No tags exist yet. The planned format, `<app>-v<version>` (e.g. `leadflow-v0.4.0`), is kept.
- Versions are per app in the manifest (`version`), and also in `app.config.json` for standard-layout apps. The validator checks that they match.

## 7. Decisions taken in this change (and why)

1. **Client production deploys run from each client's own repository, never from the master.** That repository holds exactly one client's code and credentials. So credentials can't be shared across clients, and the repository still works after a Master Plan transfer. The `deploy-client-production.yml` workflow therefore ships in the client template.
2. **The core code in a client repository is a copy of a released package (`core/`)**, never edited by hand. Client changes go in `custom/`. Updates replace `core/` only, and the build stops if an update touches a file the client overrode.
3. **Script and deployment IDs stay out of committed files, client repositories included.** That follows the master rule. Your example config's `script_id` therefore names a GitHub secret instead of holding the ID.
4. **`shared/` exists since 2026-11-07** (F10); there is no `templates/distribution/` folder. The distribution role is covered by `clients/client-template/` and `deployment/tooling/`, which every release package carries.
5. **`validate.yml` keeps its name.** Its check name, "Validate", is what branch protection will require. `validate-app.yml` was added next to it, as the per-app check every deploy and release runs first.
