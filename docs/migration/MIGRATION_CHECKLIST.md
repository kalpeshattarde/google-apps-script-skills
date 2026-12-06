# Migration checklist

Copy this file to `migrations/<slug>/CHECKLIST.md` and tick items as they are done. Each item links to its phase in [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md). An item that doesn't apply gets `N/A` and a reason, never a silent tick.

App: `<slug>` · Source: `<owner>/<repo>` @ `<sha>` · Owner: `<name>` · Started: `<date>`

## 1. Repository backup (phases 1–2)

- [ ] Clean clone; `origin` and `HEAD` match the remote
- [ ] Visibility recorded (public / private)
- [ ] Every branch compared with `main`; unmerged work decided
- [ ] Source commit chosen (full SHA) and recorded in the registry
- [ ] `git bundle` of all refs created, verified and stored outside both repositories
- [ ] LIVE project snapshot pulled into a scratch folder (pull only, never push from it)
- [ ] Freeze announced; `legacyRepositoryStatus: frozen`; hotfix path agreed

## 2. Source integrity (phases 5, 7)

- [ ] Apps Script source located from `.clasp.json` / `.claspignore` / `appsscript.json`, not assumed
- [ ] `import-plan.json` classifies every file (the dry run shows no unclassified files)
- [ ] Pushed Apps Script files exempt from rewrites; byte-identical, or each difference explained in `docs/MIGRATION.md`
- [ ] Import done; re-run changes nothing
- [ ] `verify-provenance.mjs <slug> --source <clone>` shows OK
- [ ] Every edited file has a reason; every added file is listed

## 3. Git history (phase 3)

- [ ] Option A or B chosen, with the reason in `AUDIT.md`
- [ ] Option B only: every blob in every branch scanned, or the history filtered on a throwaway mirror
- [ ] Master repository history not rewritten; no force-push

## 4. Secrets (phase 4, [SECURITY_AUDIT.md](SECURITY_AUDIT.md))

- [ ] Current commit **and** full history scanned for credentials (patterns + manual review)
- [ ] `.clasprc.json`, `.env`, keys, service-account files: none tracked, none imported
- [ ] `.clasp.json` and deployment IDs moved to git-ignored targets / GitHub secrets
- [ ] Every exposed credential rotated or revoked (who, when)
- [ ] Secrets in the app live in Script Properties, and the app never writes them to a sheet or returns them to the browser
- [ ] `npm run validate:security` passes; every allowlist entry has a reason and date

## 5. Customer data (phase 4)

- [ ] Data files (xlsx/csv/json exports, seed files) excluded and git-ignored
- [ ] Fixtures and comments cross-checked against the real dataset
- [ ] Real values in fixtures pseudonymised (the map kept outside every repository)
- [ ] No production spreadsheet ID or data in docs, tests or config
- [ ] Source repository's public exposure handled (made private; purge decision recorded)

## 6. Dependencies (phase 9)

- [ ] App `package.json` + `package-lock.json` inside the app folder; `npm ci` works
- [ ] Non-registry packages reviewed
- [ ] Apps Script libraries declared in the manifest (`gasLibraries`) with pinned versions
- [ ] Advanced services listed for every environment's project
- [ ] Shared repo code the app uses is listed in `sharedPaths`
- [ ] `npm run validate:deps` passes

## 7. Apps Script configuration (phase 8)

- [ ] `appsscript.json` unchanged (scopes, web-app access, advanced services), or each change approved
- [ ] App in `deployment/manifests/apps.json` with all four environments and secret **names** only
- [ ] Existing LIVE marked `pre-existing`, `managedFrom: legacy-repository`
- [ ] `app.config.json` and `config/{defaults,dev,demo,live}.json` written; DEV/DEMO synthetic and in test mode; LIVE has no overrides
- [ ] Hardcoded IDs replaced by git-ignored `deployments/<target>.json`, with an `example.json`
- [ ] `npm run validate:manifest` and `npm run validate:env` pass

## 8. Tests (phase 10)

- [ ] Source baseline recorded (counts, skipped and why)
- [ ] `npm run test:apps -- --app <slug>` passes, with no test lost or weakened against the baseline
- [ ] New scripts have tests
- [ ] Suites that couldn't run are listed with the reason (`testStatus` is `partial` or `no-tests`, not `passing`)
- [ ] `npm run validate` and `npm run test:tools` pass

## 9. Deployment resources (phase 11)

- [ ] DEV project + spreadsheet created; IDs in `deployments/dev.json` and the `dev` GitHub Environment
- [ ] DEMO project + spreadsheet + Drive folder created; synthetic data only
- [ ] Deployed to DEV from the master repository; verified in a browser
- [ ] Deployed to DEMO; verified in a browser; deployed version numbers recorded
- [ ] Release metadata and reports saved to Google Drive (not source code)

## 10. Production compatibility & rollback (phases 12–13)

- [ ] LIVE version baseline recorded (Apps Script version, deployment ID, file hashes)
- [ ] Master copy diffed against what LIVE runs; every difference explained
- [ ] Same Script ID, deployment ID (URL), scopes, advanced services, Script Property names and trigger handlers
- [ ] No release step runs setup that deletes triggers or rewrites LIVE data
- [ ] Rollback steps written **and rehearsed** on DEV or DEMO

## 11. Documentation (phase 14)

- [ ] `migrations/<slug>/AUDIT.md` complete
- [ ] App `docs/MIGRATION.md`, `CHANGES.md` and `CONTINUATION.md` updated
- [ ] Factory `docs/CHANGES.md`, `CONTINUATION.md` and `MEMORY.md` updated
- [ ] Registry entry current; `npm run validate` passes

## 12. Acceptance & archival approval (phases 14–15)

- [ ] Acceptance criteria met (guide, phase 14); approver and date recorded
- [ ] First LIVE release from `main` approved, done and checked; manifest `managedFrom: master`
- [ ] Source repository private, README points to the master repository, archived (never deleted)
- [ ] Bundle kept; pseudonymisation map, LIVE snapshot and local data copies deleted when no longer needed
- [ ] Registry: `migrationStatus: archived`, `legacyRepositoryStatus: archived`
