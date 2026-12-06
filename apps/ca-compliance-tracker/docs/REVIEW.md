# CA Practice & Compliance Tracker — review checkpoint

Reviewed against the repository's `docs/CODE.md` on 2026-11-13. This is a targeted local code review, not an independent security review or pilot sign-off.

| Area | Evidence / limit |
|---|---|
| A1–A3 permissions | Product routes require viewer/editor/admin server-side (`requireRole_`). Internal tables reject generic records CRUD (`Clients`, `Filings`, `ChecklistItems`, `PracticeEvents`). Setup entry points require owner/admin (`requireOwnerOrAdmin_`). Daily digest handler ends in `_` (`complianceDailyDigest_`). Filed returns are locked against edits unless caller is admin. Inherited framework trigger globals still have the workspace's known limited public surface. |
| A4–A5 injection | Writes use shared `Db` (sanitised writes, injection-safe); UI data is escaped via DOM text nodes or `h()` helper. Browser workflow test includes an HTML injection payload (`<img src=x onerror="window.injected=1">`) and verifies no script execution. Shared free-text Sheets coercion limitations remain. |
| A6–A10 credentials/scopes | No provider credentials or real IDs in source. Scopes in `appsscript.json` are minimal: `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email`. No broad Drive or external fetch scopes. |
| A11 identity | Bound Sheet dialog is the primary staff surface. Google account identity is checked via `Auth.email_()`. Not tested live without real Google account. |
| A12–A14 validation/state | No eval or dynamic Function. Client saves require non-empty name, format-validated PAN (10 chars uppercase), and 15-character GSTIN. Filing generation enforces unique composite key `clientId#returnType#period` (`periodKey`). Marking as Filed strictly requires ARN / acknowledgement number. Checklist toggles advance status automatically when all items are received. Plain JSON crosses the browser bridge (no raw Date objects). |
| B1–B4 I/O/locks | Shared `Db` memoises reads and flushes before lock release. Client saves, obligation generation, status transitions, checklist updates, and filing updates all run under reentrant `Db` locks (`LOCK_TIMEOUT_MS = 30000`). Sample seeding uses a single lock and refuses non-empty offices. |
| B5–B8 scale | Server pagination covers filings and clients with pageSize 30 (max 100). Small-to-mid CA firm target (up to 200 active clients, ~1000 filings/year). In-memory index scans target small-to-mid practices. |
| B9–B11 automation | One private daily digest spec (`complianceDailyDigest_`), installed via shared trigger manager at 8 AM. Digest lease prevents concurrent or overlapping runs; deduplicates each recipient across runs. Quota is checked before sending; failure is logged. |
| Verification | Static load checks, local workflow regressions, and headless Chrome browser tests (desktop + phone widths, light/dark themes, injection safety, full workflow). 15/15 tests passing locally. No real Google copy, concurrent live users, triggers, email arrival or portal integrations. |

Full independent security review, larger-data pagination, and live access verification remain required before a production pilot.
