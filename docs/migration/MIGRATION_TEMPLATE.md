# Migration record: `<Application name>` (`<slug>`)

Copy this template to `docs/migration/migrations/<slug>/AUDIT.md` and fill it in as you go through `docs/migration/MIGRATION_GUIDE.md`. Facts only: say how each one was checked. Never paste a credential, ID or personal data; mask values (first characters + `…`).

## 1. Summary

| | |
|---|---|
| Application | |
| Slug / target | `apps/<slug>/` |
| Source repository | `https://github.com/<owner>/<repo>` (public / private) |
| Source commit | full SHA (branch) |
| Method | clean-import / subtree / filtered-history |
| Registry status | `migrationStatus` … (see `migration-registry.json`) |
| Owner / approver | |
| Dates | audit … · import … · acceptance … · archival … |

## 2. Source

- Clone used, and how it was checked against the remote:
- Branches and how far each is from `main`:
- Apps Script folder, and how it was verified (`.clasp.json` rootDir, `.claspignore`, `appsscript.json`):
- Version, as the source declares it:

## 3. Inventory

| Area | Finding (file:line where useful) |
|---|---|
| Apps Script files | |
| `appsscript.json` (scopes, advanced services, libraries, web-app access) | |
| Script ID / deployment ID references | |
| Triggers (installers, handlers, what deletes them) | |
| Spreadsheet / Drive dependencies | |
| External APIs (hosts, credentials) | |
| Mail / SMTP | |
| Script Properties (names) | |
| Node tooling and dependencies | |
| Tests | |
| Documentation | |
| Data files / exports / personal data | |

## 4. Baseline

| Check | Command | Result | Kind (Static / Local / Browser / Live) |
|---|---|---|---|
| Source tests | | | |
| What LIVE runs (version, deployment) | | | Live |

## 5. Security findings

| # | Severity | Finding | Action | Owner | Status |
|---|---|---|---|---|---|
| S1 | Critical / High / Medium / Low | | | | open / done |

History scan: which commands, over which refs, and the result.

## 6. Git history decision

Option chosen, and why (guide, phase 3):

## 7. Import

- **Plan:** `import-plan.json` (included N, excluded N in K groups, rewrites, edited, added, pseudonymised).
- **Pushed Apps Script files:** identical / differences, each explained.
- **Provenance:** `verify-provenance.mjs <slug> --source …` result.

| Excluded | Reason |
|---|---|

## 8. Compatibility changes

| Change | Files | Why | Behaviour change? |
|---|---|---|---|

## 9. Validation

| Command | Result |
|---|---|
| `npm run validate` | |
| `npm run test:apps -- --app <slug>` | |
| `npm run test:tools` | |

Not run, and why:

## 10. Environments

| Target | Project | Status | Checked how |
|---|---|---|---|
| DEV | | | |
| DEMO | | | |
| LIVE | | | |
| TEMPLATE | | | |

## 11. Production compatibility and rollback

- LIVE baseline (version, deployment ID, snapshot location):
- Differences between the master copy and what LIVE runs:
- Unchanged: Script ID, deployment URL, scopes, advanced services, Script Property names, triggers (confirm each):
- Rollback steps, and where they were rehearsed:

## 12. Remaining actions

| Action | Owner | Blocks |
|---|---|---|

## 13. Approval

| Gate | Approved by | Date |
|---|---|---|
| Import plan / method | | |
| Acceptance (phase 14) | | |
| First LIVE release from `main` | | |
| Legacy archival | | |
