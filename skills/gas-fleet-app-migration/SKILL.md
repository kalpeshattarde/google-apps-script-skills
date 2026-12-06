---
name: gas-fleet-app-migration
description: Migrate standalone Google Apps Script repositories into structured multi-app monorepos without downtime or data leaks. 7-phase SOP (audit, freeze, git strategy, security audit, sanitization, restructuring, framework linking), automated provenance tracking, credential scrubbing, and synthetic test fixture replacement. Use when importing standalone apps into a fleet.
---

# Standalone-to-Fleet Monorepo App Migration

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Standard operating procedure extracted from `docs/migration/` and `tools/migration/`.

## 1. The 7-Phase Migration Standard Operating Procedure (SOP)

Migrating an ad-hoc or standalone Google Apps Script repository into a governed multi-app fleet (`apps/<slug>/`) must follow strict sequential phases with exit criteria.

```
Phase 1: Source Audit ──> Phase 2: Freeze & Backup ──> Phase 3: Git History Strategy
                                                                   │
Phase 6: Structure (apps/<slug>/) <── Phase 5: Sanitization <── Phase 4: Security Audit
              │
Phase 7: Shared Framework Link & Provenance
```

---

## 2. Phase-by-Phase Execution Guide

### Phase 1: Source Repository Audit
- Verify remote branch tracking: `git status --short`, `git rev-parse HEAD origin/main`.
- Map external dependencies: `UrlFetchApp` domains, Gmail/Drive permissions, Script Properties.
- Inventory triggers: `ScriptApp.newTrigger`, `onOpen`, `doGet`, `doPost`.
- Establish test baseline: run source tests and record passing count and skips.
- Identify current LIVE deployment version as rollback baseline.

### Phase 2: Backup and Migration Freeze
- Create a verifiable git bundle backup outside the repository:
  ```bash
  git bundle create <backup-dir>/<slug>-<sha7>.bundle --all
  git bundle verify <backup-dir>/<slug>-<sha7>.bundle
  ```
- Snapshot LIVE Apps Script project files via `clasp pull` into an isolated scratch directory.
- Announce migration freeze: freeze source commits and LIVE edits until migration acceptance.

### Phase 3: Git History Strategy Selection
| Strategy | Method | Risk Level | Selection Criteria |
|---|---|---|---|
| **Clean Import** (Recommended) | Import single audited snapshot commit into `apps/<slug>/` | Lowest | History contains old client secrets, real customer emails, or high noise. |
| **Subtree Import** | `git subtree add --prefix=apps/<slug>` | Moderate | Long clean history, fully audited blob-by-blob with `git filter-repo`. |

### Phase 4: Deep Security & PII Audit
Scan full repository history for leaked credentials, customer identifiers, and secrets:
```bash
# Scan for hardcoded API keys, tokens, and Google Sheet IDs
git grep -I -E "(AIza|AKfyc|ghp_|sk_live_|https://hooks\.slack|[0-9a-zA-Z_-]{44})"
```
- Categorize findings: Credentials (rotate immediately), Sheet IDs (move to config), PII (replace with synthetic data).
- Record findings in `AUDIT.md`.

### Phase 5: Pre-Import Sanitization
- Replace real customer records in test fixtures with realistic dummy data (`example.com`, placeholder phones).
- Replace hardcoded spreadsheet IDs with dynamic lookups (`PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')`).
- Strip proprietary branding if converting to a reusable template.

### Phase 6: Monorepo Folder Reorganization
Structure the imported app under `apps/<slug>/`:
```
apps/<slug>/
  src/               # Apps Script production files (.gs, .html)
  tests/             # Automated test suite (runs in-memory fakes)
  config/            # Environment configurations (app.config.json)
  docs/              # Architecture specs, PRD, migration audit record
  README.md          # App overview and local testing guide
  localindex.html    # Standalone browser emulator
```

### Phase 7: Shared Framework Linkage & Provenance Verification
- Register the app in `deployment/manifests/apps.json`: version, test commands, dependencies.
- Synchronize shared framework modules (`Db.gs`, `Auth.gs`, `Log.gs`) using `npm run shared:sync`.
- Generate provenance record with `verify-provenance.mjs`, linking SHA-256 hashes of imported files to source commit.

---

## 3. Migration Verification Invariants

1. **Zero Production Mutation:** The migration must never touch the LIVE Google Apps Script project, production triggers, or client spreadsheets until formal release.
2. **Deterministic Parity:** `npm test` inside the migrated folder must pass 100% of the baseline tests from Phase 1.
3. **No Leaked Secrets:** Run git secret scanning tools (`gitleaks`) over the imported directory before merging.
4. **Shared Framework Uniformity:** `npm run validate` must confirm the app's core modules are identical to `shared/kit/core/`.

---

## 4. Verification Checklist

- [ ] Complete source inventory documented in `AUDIT.md`.
- [ ] Git bundle backup created and verified with `git bundle verify`.
- [ ] Codebase audited and zero plaintext credentials or customer PII committed.
- [ ] App structured into `apps/<slug>/` standard layout (`src/`, `tests/`, `config/`).
- [ ] Registered in `deployment/manifests/apps.json`.
- [ ] Core modules synchronized with `npm run shared:sync`.
- [ ] 100% test suite passing locally without network dependencies.
