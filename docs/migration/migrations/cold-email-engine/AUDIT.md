# Migration record: Cold Email Engine (`cold-email-engine`)

Following [MIGRATION_GUIDE.md](../../MIGRATION_GUIDE.md). IDs and personal data are masked or omitted on purpose.

## 1. Summary

| | |
|---|---|
| Application | Cold Email Engine ("AKcelerateHQ Outreach OS") |
| Slug / target | `apps/cold-email-engine/` |
| Source repository | `https://github.com/example-org/legacy-cold-email-engine` (archived legacy source) |
| Source commit | `310bfbba13ef80368736286060aff9be9f22a90a` (`main`, v1.9.0) |
| Method | `clean-import` (Option A), approved by the owner 2026-11-06 |
| Registry status | `imported`, security `findings-open`, tests `partial`, DEV/DEMO `not-configured`, LIVE `assessed` |
| Owner / approver | Repository maintainer |
| Dates | audit 2026-11-05 · import 2026-11-06 · acceptance — · archival — |

## 2. Source

- **Clone:** local clone at `Downloads/AKcelerateHQ leads`; `origin` is the source URL. `main` = `origin/main` = `310bfbb`, and the working tree was clean (2026-11-05).
- **Branches:** `feat/hostinger-sending-pilot-copy` and `feature/outreach-os-v2` are 0 commits ahead of `main` (fully merged). Only `main` matters.
- **Apps Script folder: `gas-cold-email-system/`**, verified three ways:
  - `.clasp.json` has `rootDir: gas-cold-email-system`;
  - `.claspignore` pushes only `appsscript.json`, `*.gs` and `*.html`;
  - the manifest is in that folder.
- **Version:** v1.9.0. `docs/CONTINUATION.md` says so (Milestone 10); `docs/CHANGES.md` stops at v1.8.0.
- **History:** 21 commits (2026-11-02 → 11-05).

## 3. Inventory

| Area | Finding |
|---|---|
| Apps Script files | 16 `.gs` files + `WebApp.html` + `appsscript.json` (6,682 lines) |
| `appsscript.json` | V8, Asia/Kolkata, advanced service Gmail v1, web app `USER_DEPLOYING` + `ANYONE_ANONYMOUS`. Scopes: spreadsheets, script.container.ui, script.send_mail, script.scriptapp, userinfo.email, script.external_request, `https://mail.google.com/` (full Gmail) |
| Script / deployment IDs | **Tracked** `.clasp.json`: LIVE scriptId `16UQFM…` + parentId (spreadsheet) `1qIjVb…`. `package.json` `gas:release` hardcoded the LIVE web-app deployment ID `AKfycby1im…` |
| Access control | `doGet`, `doPost` (Lead Finder endpoint) and `api()` all require `DASHBOARD_KEY`: 40 random characters in Script Properties, resettable from the menu |
| Triggers | `onOpen` (simple). `dailyAutomatedSweepAndNotify`: daily, installed only by the operator. `autoSendTick`: a stub that deletes its old 10-minute trigger. **`uninstallTriggers_()`** (Setup.gs) deletes triggers: setup removes leftovers, and "remove scheduled runs" deletes all |
| Spreadsheet | Bound to the leads spreadsheet; `SPREADSHEET_ID` pinned in Script Properties. Tabs: Master Leads, Settings, CampaignSends, Suppression, SelfTest … (`docs/CONNECTED_SHEETS.md`) |
| External APIs | Hostinger Mail REST (`api.mail.hostinger.com`); Anthropic, OpenAI, Gemini, OpenRouter, any OpenAI-compatible API (optional, bring your own key); `dns.google`; Google Fonts |
| Mail / SMTP | Gmail API + GmailApp, or Hostinger REST. **No SMTP, no SMTP password** |
| Script Properties | Secrets: `HOSTINGER_TOKEN`, `AI_API_KEY`, `OPENROUTER_API_KEY`, `DASHBOARD_KEY`. Config: `HOSTINGER_MAILBOX_ID/ADDRESS/INBOX/SENT`, `AI_PROVIDER/MODEL/BASE_URL`. App state: `SPREADSHEET_ID`, `WEB_APP_URL`, warm-up and usage counters |
| Node tooling | `xlsx`, `@google/clasp` 3.4.1, `puppeteer-core`; `lib/copywriter.js`; `scripts/` (sheet build/upload/seed); `lead-finder/` (local server over an external IndiaMart export of about 2M leads, outside the repo); `portal/` (local pages) |
| Tests | 76 `node:test` tests on in-memory Google, Hostinger and AI mocks; `test:ui` (puppeteer) needs `dist/` built from the lead workbook |
| Documentation | README, AGENTS, GEMINI, 15 files in `docs/` |
| Data | **`data/Combined_All_Leads_Final.xlsx` (43 MB), `data/leads_emails_data.json` (17.7 MB), `portal/leads_data.js` (17.7 MB): 6,348 lead records** (names, e-mails, phones, WhatsApp, research notes), in every commit since the first |

## 4. Baseline

| Check | Command | Result | Kind |
|---|---|---|---|
| Source unit tests | `node --test test/*.test.js` (Node 24.20.0) | **76/76 pass** | Local |
| Source UI check | `npm run test:ui` | **Not run**: it needs `npm run build:sheet`, which reads the lead workbook | Browser |
| What LIVE runs | Apps Script → Manage deployments | **Unknown, unverified.** The source's own notes say v1.8.0 "not deployed yet", so LIVE is probably older than `310bfbb` | Live |

## 5. Security findings

| # | Severity | Finding | Action | Owner | Status |
|---|---|---|---|---|---|
| S1 | **Critical** | The source repository is public, and 6,348 lead records with personal data are in its current tree and every commit since the first | Make it private now; check forks and traffic; decide on a history purge on a mirror (SECURITY_AUDIT.md); consider DPDP/GDPR obligations (not legal advice). The data was **not** migrated | Owner | open |
| S2 | High | The master repository is public too. Its history holds `docs/LIVE-DEPLOYMENT-MANIFEST.json` (added `e48eb1a`, removed `71b12cb`) with 12 Script/Drive IDs from earlier deployments of the six kit apps | Check whether those Drive files still exist or are link-shared; trash any that are unused. History is not rewritten | Owner | open |
| S3 | Medium | `AiCopywriter.saveApiKey` also writes the OpenRouter API key into the Settings sheet; `getOpenRouterApiKey_` reads it back | Rotate the key if it was ever saved that way on a shared or copied sheet; fix in a separate change. Blocks TEMPLATE | Owner / next change | open |
| S4 | Medium | The source tracks `.clasp.json` (LIVE IDs), and `package.json` held the LIVE deployment ID; both are public. Mitigated by `DASHBOARD_KEY` | Not migrated: `.clasp.json` excluded, `gas:release` reads a git-ignored target | Migration | **done** |
| S5 | Medium | Test fixtures and two comments copied real lead values (9 phone numbers, addresses on 4 lead domains, 6 business names/websites, 3 contact first names, a street address) | Pseudonymised during the import (78 occurrences, 6 files); the map is kept outside every repository. A cross-check of the imported app against the dataset leaves only word collisions | Migration | **done** |
| S6 | Low | The local `.env` in the clone holds a real OpenRouter key: git-ignored, never committed (history checked) | Not copied (the import reads the commit, not the working tree) | — | done |
| S7 | Info | Broad scopes: full Gmail + `ANYONE_ANONYMOUS` (protected by `DASHBOARD_KEY`) | Recorded; no change in a migration | — | noted |

**History scan:**
- **Every path ever committed:** `git log --all --name-only`. Lead files appear from the first commit, including at the old root before a restructure.
- **Credentials:** `git grep` over all 21 commits for OpenRouter, Anthropic, OpenAI and Google keys, GitHub tokens, private keys, OAuth tokens and client secrets. **No real credential found.** Only the LIVE deployment ID matched, and the test keys (`sk-ant-test…`) are fakes.
- `lead-finder/config.json` (the private dashboard link) was never committed.

## 6. Git history decision

**Option A (clean import).**
- Every commit carries the personal data, and the master repository is public.
- Option B would mean rewriting a mirror's history, which changes all 21 SHAs, to keep 3 days of history.
- Provenance is kept by the registry's source SHA, `provenance.json` (SHA-256 per file) and the archived source repository.

## 7. Import

- **Plan:** [import-plan.json](import-plan.json):
  - 145 source files: **66 included** (35 verbatim, 21 rewritten, 6 pseudonymised, 4 edited) and **79 excluded** in 7 groups;
  - 11 files added;
  - rewrites: `src-path` ×53, `tests-path` ×18, `release-target` ×9.
- **Pushed Apps Script files:** 17 of 18 are byte-identical (checked with `cmp` against the clone). `src/LeadUtils.gs` differs in one doc-comment line, where two real numbers were replaced.
- **Provenance:** `node tools/migration/verify-provenance.mjs cold-email-engine --source <clone> --pseudonymize-map <private map>` → **OK** (62 re-derived exactly, 4 edited for review, 11 added, 79 excluded, no unrecorded file). Re-running the import changes nothing.

| Excluded | Files | Reason |
|---|---|---|
| `data/` | 2 | Lead workbook + JSON export (personal data) |
| `portal/leads_data.js` | 1 | The same leads as a JS bundle |
| `.clasp.json` | 1 | LIVE Script ID + spreadsheet ID |
| `.gas-sync/`, `jsconfig.json`, `.vscode/` | 68 | Editor typings and settings (vendored, regenerable) |
| `scripts/legacy/` | 7 | Superseded scripts; one enriches the lead workbook |

## 8. Compatibility changes

| Change | Files | Why | Behaviour change? |
|---|---|---|---|
| `gas-cold-email-system/` → `src/`, `test/` → `tests/` | Paths in 21 rewritten files, plus inside the pseudonymised and edited ones | Standard layout | No (tests prove it) |
| `gas:release` takes a target; LIVE guard | `package.json`, `scripts/gas-release.js` (+ 5 tests) | Removes the hardcoded LIVE deployment ID | Same clasp commands; LIVE refused until acceptance |
| Fixture pseudonymisation | 3 tests, 2 comments, 1 doc | S5 | No (76 original tests pass) |
| Master-repo ignores | `.gitignore` | `data/`, `portal/leads_data.js`, `.clasp.json`, `deployments/*.json` | No |
| Standard files | `app.config.json`, `config/*.json` (+ 4 drift tests), `deployments/example.json`, `.env.example`, `docs/MIGRATION.md` | Standard layout | No (the runtime reads none of them) |

**Layout deviation:** `src/` stays flat. All `.gs` files share one global scope and load alphabetically, and subfolders would rename every file in the Apps Script project.

## 9. Validation (2026-11-06)

| Command | Result |
|---|---|
| `npm run validate` | 0 errors, 0 warnings (19 notes) |
| `npm run test:apps -- --app cold-email-engine` | **85/85 pass** (76 original + 5 release guard + 4 config drift), Local |
| `npm test` (tools + all 8 apps) | tools 15/15; apps **350/350** (Local) |
| Lead cross-check of `apps/cold-email-engine/` | 0 real values (4 word collisions: "Mark", "Vikas", "Sara") |

**Not run:**
- `npm run test:ui`: it needs a lead workbook. A synthetic DEMO workbook would fix that.
- Anything Live: no Google account was used, and nothing was pushed.
- The cross-check covers the 6,348-record dataset only, not the external IndiaMart export the Lead Finder reads. Its fixtures use `.example` domains.

## 10. Environments

| Target | Project | Status | Checked how |
|---|---|---|---|
| DEV | none yet | not-configured | — |
| DEMO | none yet | not-configured | — |
| LIVE | existing project (`live@example.com`), released from the legacy repository | pre-existing, untouched | not checked (no access) |
| TEMPLATE | none | blocked (S3, no DEMO) | — |

## 11. Production compatibility and rollback

- **LIVE baseline:** **not recorded yet.** Record the Apps Script version and the deployment's version before any LIVE change, and pull a snapshot (guide, phase 2).
- **Differences:** master `src/` = source `310bfbb` except one comment. But LIVE probably runs an older version, so the first LIVE release from here will also ship v1.8.0–v1.9.0. That makes it a feature release, not a no-op.
- **Unchanged by this migration:** the Script ID, deployment URL, scopes, advanced services, Script Property names and trigger handlers. Nothing was pushed.
- **Rollback:** not prepared. Plan it with phase 13 and rehearse on DEV.

## 12. Remaining actions

| Action | Owner | Blocks |
|---|---|---|
| Make the source repository private; decide on a history purge (S1) | Owner | acceptance |
| Check or trash the 12 Drive files from the old manifest (S2) | Owner | — |
| Rotate the OpenRouter key if exposed; fix S3 in its own change | Owner / dev | TEMPLATE, acceptance |
| Record the LIVE version baseline and pull a snapshot | Owner (`live@example.com`) | rollback, compatibility |
| Freeze the source repository (no commits until acceptance) | Owner | — |
| Create DEV and DEMO projects with synthetic leads; a synthetic workbook for `test:ui` | Dev | dev/demo verification |
| Push `develop`, protect `main`/`develop`, create the GitHub Environments | Owner | CI, deploy workflows |

## 13. Approval

| Gate | Approved by | Date |
|---|---|---|
| Import plan / method (Option A, scope, Pass-Locker DEV, candidate #2) | Owner (chat) | 2026-11-06 |
| Acceptance (phase 14) | | |
| First LIVE release from `main` | | |
| Legacy archival | | |
