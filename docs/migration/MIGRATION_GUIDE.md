# Migration guide (SOP)

How to move a standalone Google Apps Script app repository into `google-apps-script-skills/apps/<slug>/` without losing work, leaking data or disturbing production. It applies to any app. The Cold Email Engine ([its record](migrations/cold-email-engine/AUDIT.md)) is the worked example.

Work in order. Each phase ends with exit criteria: don't start the next phase until they hold. Record every decision in `migrations/<slug>/AUDIT.md` (from [MIGRATION_TEMPLATE.md](MIGRATION_TEMPLATE.md)) and tick [MIGRATION_CHECKLIST.md](MIGRATION_CHECKLIST.md) as you go.

**Hard rules for the whole migration:**
- No production deployment, and no change to a LIVE Script ID, deployment URL, trigger or spreadsheet.
- Never copy production data, and never commit a credential.
- Don't archive or delete the source repository before acceptance.
- Never rewrite or force-push the master repository.
- Never claim a deployment works unless it was checked on the real Google project.

If a step seems to need a production change, stop. Write down the impact and get approval first.

## 1. Source repository audit

**Goal:** know exactly what you are moving.

1. Clone the source (or use an existing clean clone). Confirm `origin` and that the clone matches the remote:
   ```bash
   git -C <clone> remote -v
   git -C <clone> status --short
   git -C <clone> fetch && git -C <clone> rev-parse HEAD origin/main
   ```
2. Note its visibility. If anonymous `git ls-remote https://github.com/<owner>/<repo>.git` works, the repository is public.
3. List every branch and how far each is from `main`:
   ```bash
   git rev-list --count origin/main..<branch>
   ```
   A branch that is ahead holds unmerged work: decide whether it comes too.
4. Find the Apps Script source. **Verify it, don't assume it:** follow `.clasp.json` `rootDir`, `.claspignore` and `appsscript.json`.
5. Inventory:
   - Apps Script files and `appsscript.json` (scopes, advanced services, libraries, web-app access);
   - triggers (`ScriptApp.newTrigger`, `onOpen`/`onEdit`, `doGet`/`doPost`);
   - spreadsheets and Drive files (`openById`, bound container);
   - external APIs (`UrlFetchApp` hosts);
   - mail (GmailApp, MailApp, SMTP or REST);
   - Script Properties (`getProperty`/`setProperty` names);
   - Node tooling (`package.json` scripts and dependencies);
   - tests, docs, and data files.
6. Run the source's own tests and record the baseline (counts, what was skipped and why).
7. Find out **what LIVE runs**. The production version may be older than `main`. Record the Apps Script version number and the deployment ID's current version (Deploy → Manage deployments). This is the rollback baseline.

**Exit:** the audit sections "Source", "Inventory" and "Baseline" of `AUDIT.md` are filled in, and the registry entry is set to `auditing`.

## 2. Backup and migration freeze

**Goal:** a fixed point to migrate from and to fall back to.

1. Pick the source commit, a full 40-character SHA, and record it in the registry.
2. Back it up outside both repositories. Don't push the bundle anywhere public:
   ```bash
   git -C <clone> bundle create <backup-dir>/<slug>-<sha7>.bundle --all
   git bundle verify <backup-dir>/<slug>-<sha7>.bundle
   ```
3. Export the LIVE Apps Script project's current files as they are deployed, for example with `clasp pull` in a scratch folder using the LIVE Script ID. **Pull only**: never push from that folder. Keep it with the bundle.
4. **Freeze:** announce that no one commits to the source repository or edits the LIVE project until the migration is accepted. Set `legacyRepositoryStatus` to `frozen`.
5. **Hotfixes during the freeze:**
   - fix in the source repository and release LIVE from there, as before;
   - update the registry's `sourceCommit`;
   - re-run the import (phase 7) so the master repository picks it up.
   - Never fix LIVE from the master repository before acceptance.

**Exit:** the bundle is verified, the LIVE snapshot is saved, and the freeze is announced.

## 3. Git history: choose the method

**Goal:** decide whether history comes across. Record the reasons.

| | Option A: clean import (`clean-import`) | Option B: history (`subtree` / `filtered-history`) |
|---|---|---|
| What arrives | Files from one commit | Every commit of the app's files |
| Risk | Lowest: you review exactly what lands | Every blob in history lands, including deleted secrets and data |
| History | Stays in the archived source repository; provenance links each file to its source | Inside the master repository (`git log -- apps/<slug>`) |
| Use when | History holds data, secrets or noise, or is short | History is clean, long and worth keeping |

**Choose Option A** if any of these holds:
- a credential, a data file or personal data was **ever** committed;
- the master repository is public and the source history wasn't audited blob by blob.

**Option B is allowed only after:**
- a scan of every blob in every branch (`git grep -I -E '<patterns>' $(git rev-list --all)`) finds nothing; or
- the history has been rewritten on a **throwaway mirror** with `git filter-repo`.

Rewriting changes every SHA, so the original repository stays the reference. Never rewrite the master repository's history, and never force-push it. Bring history in with `git subtree add --prefix=apps/<slug> <mirror> <branch>` on a feature branch, as a normal merge.

**Exit:** `migrationMethod` is set, and the reason is in `AUDIT.md`.

## 4. Security audit

Follow [SECURITY_AUDIT.md](SECURITY_AUDIT.md). In short:
1. Scan the commit you'll import **and the full history** for credentials, data files and IDs. Inspect each hit by hand.
2. Classify every hit: credential (rotate or revoke), sensitive identifier (keep out of git), personal data (never migrate), or false positive (allowlist with a reason).
3. **Cross-check the fixtures against the real data.** Tests and comments are often written from real records. Replace any real value with an invented one of the same shape (step 7.4).
4. For each exposed credential, rotate or revoke it **first**, then remove it. Removing it from the files alone doesn't help: it stays in history and in every clone.
5. Write the findings into `AUDIT.md`, ranked by severity, each with an owner and an action.

**Exit:** `securityAuditStatus` is `findings-open` or `passed`, and every finding has an action.

## 5. Application source identification

**Goal:** an explicit decision for **every** file in the source commit.

Write `migrations/<slug>/import-plan.json`:
- **`include`:** folder or file mappings into `apps/<slug>/`. The Apps Script folder becomes `src/`, and tests go in `tests/`.
- **`exclude`:** every remaining path, each with a reason. Typical exclusions:
  - data and exports;
  - `.clasp.json` and deployment IDs;
  - editor files;
  - vendored typings;
  - generated output;
  - superseded scripts.
- **`rewrites`:** literal, scoped path changes that the rename requires. Exempt the pushed Apps Script files (`src/*.gs`, `src/*.html`, `src/*.json`) so they stay byte-identical.
- **`edited`:** files you'll change by hand after the import, each with a reason. The tool never overwrites them.
- **`added`:** new files that aren't from the source, each with a reason.
- **`pseudonymize`:** only if real values must be replaced (see 7.4).

The import tool refuses to run if a file is unclassified, so nothing is dropped silently.

**Exit:** a dry run (step 7.1) classifies every file and reports no blocking findings.

## 6. Target directory preparation

1. Check that `apps/<slug>/` doesn't exist and the slug isn't in the manifest or registry. Never import over another app.
2. Work on a feature branch from `develop`.
3. Plan the standard layout and write down any deviations the app needs:
   ```text
   apps/<slug>/
     src/            Apps Script files (clasp rootDir). Keep it flat unless the app already uses subfolders:
                     the .gs files share one global scope, and clasp derives file names and load order from paths.
     config/         defaults.json, dev.json, demo.json, live.json (no IDs, no secrets)
     tests/          the app's own tests (node --test)
     docs/           the app's docs, including MIGRATION.md
     app.config.json the app descriptor (id/version/srcDir must match the manifest)
     README.md
   ```

**Exit:** the target is free, the branch is created, and the deviations are recorded.

## 7. Source migration

1. **Dry run:**
   ```bash
   node tools/migration/import-app.mjs --plan docs/migration/migrations/<slug>/import-plan.json --source <clone> --dry-run
   ```
2. **Import.** It writes `migrations/<slug>/provenance.json`. Re-running it changes nothing.
   ```bash
   node tools/migration/import-app.mjs --plan … --source <clone>
   ```
3. **Compare the pushed files with the source.** Every `src/*.gs`, `src/*.html` and `src/appsscript.json` should be identical. Explain any difference in `docs/MIGRATION.md`.
4. **Pseudonymise real values in fixtures.**
   1. Put the map (real → invented, per file) in a private folder **outside every repository**.
   2. Pin its SHA-256 in `plan.pseudonymize.mapSha256`.
   3. Re-import with `--pseudonymize-map <file>`.
   - Invented values keep the shape the code relies on: country code, length, separators, keywords. The app's tests must still pass unchanged in meaning.
5. Make the hand edits listed under `edited` and create the `added` files.
6. **Verify:**
   ```bash
   node tools/migration/verify-provenance.mjs <slug> --source <clone> [--pseudonymize-map <file>]
   ```

**Exit:** verification shows OK, and the registry entry is `imported` with `importDate`.

## 8. Configuration integration

1. Add the app to [deployment/manifests/apps.json](../../deployment/manifests/apps.json):
   - path, `srcDir`, version, tests, dependencies, `sharedPaths`;
   - all four environments, with secret **names** following `<PREFIX>_<ENV>_SCRIPT_ID` / `_DEPLOYMENT_ID` / `_SPREADSHEET_ID`;
   - template options and blockers.
2. Mark an existing production project `"status": "pre-existing", "managedFrom": "legacy-repository"` until acceptance.
3. Write `config/defaults.json` (settings keys, Script Property names) and `config/{dev,demo,live}.json`:
   - DEV and DEMO use synthetic data, test mode on and no real sends;
   - LIVE has no overrides.
4. Replace any hardcoded Script ID or deployment ID in scripts with a git-ignored `deployments/<target>.json`. Add an `example.json` showing its shape.
5. Run `npm run validate:manifest` and `npm run validate:env`.

**Exit:** both validators pass.

## 9. Dependency integration

1. Keep the app's own `package.json` and `package-lock.json` inside the app folder; the root `package.json` has no dependencies. Never add `"type": "module"` at the root, because it would turn every app's CommonJS `.js` into ES modules.
2. Run `npm ci` in the app folder from the lockfile, and review any package that isn't from the npm registry.
3. Declare Apps Script libraries in the manifest's `gasLibraries` and pin their versions. List the advanced services each environment's project must enable.
4. If the app depends on shared repo code, list it in `sharedPaths`, so a change there re-tests and redeploys the app.
5. Run `npm run validate:deps`.

**Exit:** dependencies resolve from the lockfile and the validator passes.

## 10. Testing and validation

1. Run the app's tests with `npm run test:apps -- --app <slug>`, then `npm run validate` and `npm run test:tools`.
2. Compare with the phase 1 baseline: no test may be lost or weakened. New tests cover any new script (for example a release guard).
3. Report honestly, following the four kinds:
   - **Static:** files load, links and the scanners;
   - **Local:** logic on in-memory fakes;
   - **Browser:** headless Chrome;
   - **Live:** the real Google project.
   Mark every suite that didn't run as not run, with the reason; "no tests" is never "passing".

**Exit:** `testStatus` is set truthfully. The suites that ran are green, and the ones that couldn't are listed.

## 11. DEV and DEMO deployment verification

1. Create a DEV project and a DEMO project, each with its own spreadsheet and Drive folder. DEMO gets synthetic data only, on reserved domains (`*.example`, `*.test`).
2. Store their IDs:
   - **locally:** in git-ignored `apps/<slug>/deployments/{dev,demo}.json`;
   - **for CI:** as secrets in the `dev` and `demo` GitHub Environments, under the names in the manifest.
3. Push from the master repository (for example `npm run gas:push`, then the app's release command for `dev`), apply `config/dev.json`, and run the app's setup **in DEV**.
4. **Verify in a browser on the real project:**
   - the web app opens;
   - access control refuses an unauthorised user;
   - the main flows work;
   - mail goes only to the operator (test mode);
   - triggers behave as documented.
5. Repeat for DEMO. Record the version numbers you deployed.

**Exit:** `devStatus` and `demoStatus` are `verified`, with what was checked written in `AUDIT.md`.

## 12. Production compatibility

**Goal:** prove the first LIVE release from the master repository will change nothing LIVE doesn't expect.

1. Diff the master copy against what LIVE runs: the phase 2 snapshot, not `main` of the source. Every difference is either an intended release or a migration artefact.
2. **Confirm what stays:**
   - same Script ID and spreadsheet;
   - same web-app deployment ID, so the URL doesn't change;
   - same OAuth scopes, unless a scope change is approved, since a new scope makes users re-consent;
   - same advanced services, Script Property names and trigger handlers.
3. **Confirm nothing in the release runs setup** that deletes triggers or rewrites the LIVE sheet.
4. Plan the cutover release: the first LIVE release from `main`, with manual approval, out of business hours, with the rollback below ready.

**Exit:** `liveCompatibilityStatus` is `compatible`, or `incompatible` with an approved plan.

## 13. Rollback preparation

1. Record the LIVE baseline: Apps Script version number, deployment ID, and deployed file hashes (from the phase 2 snapshot).
2. **Rollback for code:** point the LIVE web-app deployment back at the recorded version. Apps Script keeps old versions; use Deploy → Manage deployments → Edit → Version, or clasp's update-deployment with its version option. Check the flag with `npx @google/clasp update-deployment --help` for the clasp version in use.
3. **Rollback for the project content (the editor's HEAD):** push the phase 2 snapshot back. Do this only with approval.
4. **Rehearse both on DEV or DEMO**, and write down the exact steps and timings.
5. **Data:** a release must not change LIVE data. If one ever must, take a copy of the sheet first (File → Make a copy, kept private).

**Exit:** `rollbackStatus` is `verified`: rehearsed, not just written.

## 14. Migration acceptance

**Accept only when all of these hold.** The registry validator enforces most of them.
- Security audit `passed`: no open findings, credentials rotated, and the public-history issue handled.
- Tests `passing` with no loss against the baseline.
- DEV and DEMO `verified`.
- LIVE compatibility `compatible` or `verified`.
- Rollback `verified`.
- Docs updated: the app's `docs/MIGRATION.md`, `CHANGES.md` and `CONTINUATION.md`, and the factory `docs/CHANGES.md`, `CONTINUATION.md` and `MEMORY.md`.
- Approval recorded (`approvalStatus: approved`, by whom and when, in `AUDIT.md`).

**Then:**
1. Set `migrationStatus: accepted` and `migrationDate`.
2. In the manifest, set LIVE's `managedFrom: master`.
3. Release LIVE from `main` with approval.
4. Set `liveCompatibilityStatus: verified` once that release has been checked.

## 15. Legacy repository archival

1. After acceptance and one successful LIVE release from the master repository, make the source repository **private**, if it wasn't already.
2. Update its README to say where the app lives now.
3. Archive it on GitHub (Settings → Archive), which makes it read-only.
4. **Never delete it.** It is the historical record, and Option A relies on it.
5. Keep the bundle from phase 2. Delete the pseudonymisation map, the scratch LIVE snapshot and any local copies of data once they're no longer needed.
6. Set `legacyRepositoryStatus: archived` and `migrationStatus: archived`.
