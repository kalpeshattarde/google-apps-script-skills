---
name: gas-testing-debugging
description: Test and debug Apps Script - local Node tests of .gs files on in-memory fakes (load order, Sheets, locks, triggers, UrlFetch), headless browser checks of HTML UIs, in-editor smoke tests, execution logs and Cloud Logging, the debugger, test deployments, and a table of common errors with fixes. Use when writing tests or tracking down an Apps Script bug.
---

# Testing & debugging

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `tests/lib/load-gs.mjs`, `tests/lib/gas-mocks.mjs`, `tests/lib/sandbox.mjs`, `tools/sandbox.mjs`, `tests/lib/cdp.mjs`, `tests/*.test.mjs`, `tools/screenshot.mjs`. Recipes 19 (errors/logging), 20 (testing), 29 (safe staging sandbox, fault injection & edge cases). To see who an execution really runs as, and which spreadsheet and time zone it sees, add `contextProbe_('where')` from `templates/diagnostics/ContextProbe.gs` for one run (recipe 35).

## 1. Local unit tests (fast, no Google account)
`loadGs(files)` evaluates `.gs` files in one V8 context in the given order (like Apps Script) with fakes for SpreadsheetApp, LockService, CacheService, PropertiesService, ScriptApp triggers, UrlFetchApp, MailApp, DriveApp, CalendarApp, Utilities, Session.
```js
import test from 'node:test'; import assert from 'node:assert/strict';
import { loadGs, BACKEND_FILES } from '../tests/lib/load-gs.mjs';
test('creates a customer', () => {
  const { run } = loadGs([...BACKEND_FILES, 'src/MyFeature.gs']);
  run('setupDatabase()');
  const res = run(`api('records.create', { table: 'Customers', record: { name: 'Test Person', email: 't@example.com' } })`);
  assert.equal(res.ok, true);
});
```
Run: `node --test "tests/*.test.mjs"` (Node ≥ 22; quote the glob on Windows). Always include a **load-order test** (reverse/shuffle files) — it catches top-level cross-file dependencies.
Fakes are approximations: they model documented behaviour (batch ranges, formulas vs values, apostrophe text, re-entrant `tryLock`, quotas you configure), not every edge case. Anything that depends on real Google behaviour must also be checked in Apps Script.

### 1.1 In-Memory Sandbox & Chaos Edge-Case Testing
Use `tests/lib/sandbox.mjs` (`createSandbox`) for safe testing with fault injection and non-destructive rollbacks:
- **Snapshots & Rollbacks**: `const snap = sb.snapshot(); ... sb.restore(snap);` or `sb.withRollback(() => { ... })`.
- **Role Switching**: `sb.as('user@example.com', 'viewer')` tests row-level security and permission boundaries.
- **Protocol Dispatchers**: `sb.api(action, payload)`, `sb.doGet(params)`, `sb.doPost({ source, key, body })`, `sb.trigger(name)`, `sb.job(type)`, `sb.mcp(method, params)`.
- **Fault Injection Knobs**: `sb.injectLockContention(true)` (BUSY errors), `sb.injectExecutionBudget(ms)` (simulates 6-minute deadline cutoff & checkpointing), `sb.injectQuota({ mail: 0 })` (quota depletion), `sb.injectHttp(responder)` (503 retries & 4xx fail-fast).
- **CLI Runner**: `node tools/sandbox.mjs {api|webhook|job|mcp|migrate-check|run-suite}`.
- **Chaos Test Suite**: `tests/production-edge-cases.test.mjs` verifies 13 critical production failure scenarios.

### 1.2 Emulated deployment (URLs, redirects, identity, versions)
To see the app *as a deployment* — `/exec` vs `/dev`, webhooks through Google's one-time redirect, who may open it, `google.script.run`, `scripts.run`, triggers — run `node tools/gas-local.mjs serve --project <app>` (skill `gas-deployment-emulator`, recipe 33). It reports into an execution log like the Executions page; report its results as "emulated", never as deployed and verified.

## 2. UI checks (mockups / your HTML)
Pages using the kit run outside Apps Script with `MockServer`. `tests/lib/cdp.mjs` drives local Chrome/Edge headless: load page, collect console errors, check horizontal overflow at 390 px, toggle dark mode, click through flows, screenshot (`node tools/screenshot.mjs <file.html> <out.png> 390 844 dark`).

For an app project, `node tools/page-check.mjs --project <app> --as owner,editor,viewer` opens every page through the local emulator as each role, at 1366 px light and 390 px dark, and reports what a person would hit (script errors, failed calls, error boxes, sideways scroll, broken text) — skill `gas-frontend-quality`.

## 3. In Apps Script
- **Smoke test function** (`smokeTest()` in recipe 20): creates a test record, reads it back, calls key routes with a test ctx, cleans up; run from the editor after each deploy.
- **Test deployment**: Deploy → Test deployments → `/dev` URL runs HEAD code (editors only).
- **Debugger**: set breakpoints, choose the function, Debug. Can't debug web app requests directly — call the handler from a wrapper with a fake `e`.
- **Logs**: `console.log/warn/error` → Executions page and (with a standard Cloud project) Cloud Logging; `Logger.log` → editor log only. Kit `Log` adds structured entries + `_Logs` sheet.
- **Executions page**: filter by function/status; failed trigger runs also send failure emails to the trigger owner.

## 4. Common errors
| Error / symptom | Likely cause | Fix |
|---|---|---|
| `ReferenceError: X is not defined` at load | Top-level code using another file's constant | Resolve at call time (functions, `typeof` guards) |
| `TypeError: Cannot read properties of null (reading 'getSheetByName')` | `getActiveSpreadsheet()` in standalone/web app/trigger | `openById` (`getSpreadsheet_()`) |
| Success handler receives `null` | `Date` (or other unsupported type) in the return value | `toClientSafe_`, ISO strings |
| `Script function not found: X` | Private (`_`), renamed, not pushed, wrong deployment version | Check name, push, new version |
| `Authorization is required to perform that action` | New scope added; trigger owner never re-authorized | Run any function in the editor to re-authorize; reinstall triggers |
| `You do not have permission to call …` in `onEdit`/custom function | Simple trigger/custom function can't use authorized services | Installable trigger / menu action |
| `/dev` works, `/exec` doesn't | Deployment pinned to old version or different access | New version on the deployment |
| Google page "Sorry, unable to open the file at this time" (or "…at present") | Several Google accounts in the browser (Google Drive checks container ACL against browser Account 0 instead of Account 1), "Who has access" excludes person, `/dev` link, or replaced deployment | Set container Sheet/folder to `ANYONE_WITH_LINK, VIEW`, append `?authuser=0`, or launch via In-Sheet Panel (`showModalDialog`); see `skills/gas-web-app-access` (five-step diagnosis); `node tools/live-check.mjs --url …` |
| Google page "Sorry, the file you have requested does not exist" | Wrong or deleted deployment id; parameter `c` or `sid` | Copy the URL from Manage deployments; rename the parameter |
| CONFIG "The app cannot open its spreadsheet" / "You do not have permission to access the requested document" | The running account cannot open `SPREADSHEET_ID` (a copy that kept another account's id, or "user accessing" without sharing) | `setupDatabase()` in the copy re-pins its own file; Execute as me; `gas-web-app-access` §5 |
| Duplicate rows/messages | Retries without idempotency; duplicate triggers | Dedup keys, `Triggers.installAll()` |
| Dates off by hours/one day | Script vs spreadsheet vs client time zones | `appsscript.json` timeZone; `parseDateInput_`; ISO strings |
| `Exception: Service invoked too many times…` | Quota | See `skills/gas-performance-quotas` |
| `We're sorry, a server error occurred` | Transient backend error | Retry with back-off; if persistent, reduce payload/complexity |

## 5. Debugging workflow
Reproduce (exact input, user, deployment) → read the execution log and `_Logs` by `requestId` (kit errors return one) → reproduce locally with fakes if logic → minimal fix + regression test → verify in `/dev` → deploy a version → watch Executions.
