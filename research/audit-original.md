# Audit of the original playbook

Audited file: `backup/App Script Skills.original.md` (a byte-identical copy of the user's original `App Script Skills.md`; the copy in the parent folder was not modified). Audit date: 2026-10-17. Facts are checked against the official pages listed in [sources.md](sources.md).

Line numbers refer to the backup copy.

## Summary

The original is a strong starting point: it names the right problems (the 6-minute limit, batch I/O, webhook buffering, trigger hygiene, phone normalization, quotas, secrets in Script Properties) and its structure — skeletons, modules, problem/solution matrices, utilities, checklist — is worth keeping. The corrected version is the kit-root `App Script Skills.md`, and tested implementations live in `templates/`.

The problems fall into four groups:

| Group | Worst examples |
|---|---|
| Security | Agent bridge can call **any** global function (Module 9); webhook auth fails open when the key is unset; formula injection on every insert |
| Data integrity | Whole-range `setValues` overwrites formulas and concurrent edits; phone normalizer strips the trunk zero after the country-code check; non-idempotent retries of POST requests |
| Incorrect platform facts | "Dates are serialized to UTC strings" (they make the call fail); "triggers default to UTC"; `setWidth` on a sidebar; HMAC header auth in `doPost` |
| Reliability / maintainability | Script lock held for minutes; continuation chain dies on any error; hard-coded Graph API version; broken table-of-contents anchors |

Severity: **critical** = data loss, security hole, or wrong money/messages; **high** = frequent failure; **medium** = slow or fragile; **low** = docs or style.

## Header and table of contents

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| H1 | 4–8 | Claims "100% domain-agnostic … zero project-specific assumptions", but defaults hard-code `Asia/Kolkata` and country code `91` (lines 649, 746, 989, 997). | low | Configuration in one place (`Config.gs` `APP.DEFAULT_COUNTRY_CODE`, manifest `timeZone`). |
| H2 | 8, 17, 29, 36 | Claims "no dead internal links", but three TOC anchors don't match their headings under GitHub's slug rules: Skeleton C (`…web-app--sidebar…` vs heading slug `…web-app-sidebar…`), section 3 ("Matrices" vs heading "Matrix"), section 5 ("Master Production Deployment & Refactoring Checklist" vs heading "Master Production Checklist for Any Project"). The checklist's link to Module 1 works. | low | Headings and TOC regenerated together in the corrected playbook. |

## Section 1 — Skeletons

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| S1 | 42 | Mentions the shared global scope but not its consequence: top-level code in one file that reads another file's constants (`class A extends B`, `const X = Y.z`) breaks depending on file order. | high | Rule 1 of the master skill; load-order test in `tests/backend.test.mjs`. |
| S2 | 60 | Skeleton B's `Auth.gs` offers "HMAC signature, or header authentication". `doPost(e)` cannot read request headers, so header signatures cannot be verified in Apps Script. | high | URL key + provider API re-fetch (`Webhook.gs`, `Razorpay.gs`), or a relay in front. |
| S3 | 73 | Suggests Tailwind in an inlined `Styles.html`. Tailwind needs a build step; its Play CDN is for prototyping. | low | Build CSS locally or use the kit's `ui.css`. |

## Module 1 — Continuation worker (lines 93–198)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M1.1 | 114–117, 173 | Holds `LockService.getScriptLock()` for the whole run (up to 4.5 minutes). Every other script-lock user — webhooks, saves from the UI — waits or fails for that long. | high | Short lock only to claim a job; a time-limited lease prevents double runners (`Jobs.gs`). |
| M1.2 | 95, 186 | "Schedules a continuation trigger for 1 second in the future." `after(ms)` is a minimum; real start times vary. | medium | Recurring worker trigger as the backbone; one-off "kick" only reduces latency. |
| M1.3 | 169–171 | On any thrown error the run ends without scheduling a continuation, and a run killed at the hard limit schedules nothing either — the job stalls silently. | high | Recurring trigger resumes from the last checkpoint; retries with back-off; `FAILED` status after `maxAttempts`. |
| M1.4 | 155–161 | The cursor is saved after each chunk, but items are not marked done; a crash mid-chunk repeats side effects (duplicate emails/messages). | critical | Handlers mark each item done in the same step (recipe 10). |
| M1.5 | 108 | One global cursor property: only one job type can exist. No progress visible to users. | medium | `_Jobs` sheet with type, status, cursor, processed/total; `jobs.get` for UI polling. |
| M1.6 | 126 | `getActiveSpreadsheet()` returns `null` in standalone scripts and web apps. | medium | `getSpreadsheet_()` uses `openById` when an id is configured. |

## Module 2 — SheetsDB (lines 202–317)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M2.1 | 286–310 | `batchUpdate` reads the whole data range and writes it all back with one `setValues`. That replaces every formula with its current value and overwrites any cell someone edited in between. | critical | Write only the changed cells, in contiguous runs; restore formulas (`Db.update`, `Db.updateWhere`). |
| M2.2 | 266–268 | `insert` appends raw values: strings starting with `=`, `+`, `-` or `@` become formulas (formula injection). No validation or type coercion. | critical | `Validate.record` + `sanitizeCellValue_` (leading apostrophe). |
| M2.3 | 258–272, 279–314 | Lock released without `SpreadsheetApp.flush()`, so pending writes can land after another process acquires the lock. `waitLock` throws a raw "Lock timeout" error to callers. | high | `Db.withLock_`: re-entrant, `flush()` before release, `BUSY` error the UI can show. |
| M2.4 | 251 | `findById` falls back to `r[Object.keys(r)[1]]` (whatever the first header is) when `id` is falsy, so an id of `0` or `''` matches the wrong column. | medium | Schema-declared key column. |
| M2.5 | 229 | Caches `_rowIndex`; rows move when users sort or delete, so later writes hit the wrong row. | high | Locate rows by key inside the lock at write time. |
| M2.6 | — | No access control: any caller can read or write any table. | high | `SCHEMAS[*].access` and `ownRows`, enforced in `Db.access_`. |

## Module 3 — Webhook gateway (lines 321–402)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M3.1 | 357–361 | Takes the script lock for every request and answers "Server busy" if it can't get it in 5 s. Apps Script still returns HTTP 200, so many providers treat the event as delivered — it is lost. | critical | Append to `_Inbox` even when busy; de-duplicate; process with a trigger. |
| M3.2 | 368–373 | API key check is skipped entirely when `API_SECRET_KEY` is not set (fails open), and uses `!==` rather than a constant-time compare. | high | Missing key = reject; `safeEqual_`; one key per source (`WEBHOOK_KEY_<SOURCE>`). |
| M3.3 | 365, 385 | Parses the body before authenticating and returns `err.message` to the caller. | medium | Authenticate first; generic errors with a request id. |
| M3.4 | 322 | Promises "< 3 s" responses. Execution start-up time is outside the script's control. | low | Keep `doPost` minimal; don't promise latency. |
| M3.5 | 392–401 | Buffer has a `Processed` column but nothing processes it, no de-duplication, and very large payloads can exceed the per-cell character limit. | high | `processInbox` with statuses `DONE/RETRY/FAILED/DUPLICATE/IGNORED`, durable dedupe by event id, payload size check. |

## Module 4 — HTTP client (lines 406–505)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M4.1 | 459–466 | The `throw` for 4xx responses is caught by the surrounding `catch`, so 400/401/404 are retried three times with sleeps. | high | Retry only 408/429/5xx (`Http.gs`). |
| M4.2 | 452–457 | Retries POST requests on 5xx — duplicate payments or messages when the first attempt actually succeeded. | critical | Non-idempotent requests retry only on 429 or network errors; use provider idempotency keys. |
| M4.3 | 453–455 | Ignores `Retry-After`; sleeps even after the final attempt. | medium | Honour `Retry-After`; cap total sleep; no sleep after the last attempt. |
| M4.4 | 459 | Error message includes the full response body (may contain personal data) and flows into logs. | medium | Truncated body in error details; log redaction. |
| M4.5 | 474 | "Executes up to 20 requests in parallel" — no such limit is documented for `fetchAll`. | low | Statement removed; batch by quota and runtime instead. |

## Module 5 — HTML Service (lines 509–622)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M5.1 | 522 | `.setWidth(350)` on a sidebar. Width applies to dialogs; sidebar width is fixed by Google. | low | Design sidebars for about 300 px. |
| M5.2 | 536–549 | Each UI action becomes another public top-level function with no permission check; the try/catch only rethrows. | high | One `api(action, payload)` dispatcher with roles per route and an error envelope. |
| M5.3 | 510 | "Prevents external scripts" — external scripts and styles load fine over HTTPS. | low | Corrected in the matrix. |
| M5.4 | — | No guidance on `<?= ?>` vs `<?!= ?>`, `innerHTML` with data, or returning `Date` objects. | high | Rules 4 and 5 of the master skill; recipe 06 and 07. |

## Module 6 — Messaging (lines 626–727)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M6.1 | 648–650, 990–992 | Phone normalization checks `length === 10` **before** stripping the trunk zero. `09876543210` becomes `9876543210` — no country code — and the message fails. | critical | `normalizePhone_`: handle `+`/`00`, strip trunk zeros, then add the country code; reject impossible lengths. |
| M6.2 | 645 | Graph API version `v21.0` hard-coded; Meta retires versions on a schedule. | medium | `GRAPH_API_VERSION` Script Property with a current default. |
| M6.3 | 678–682 | WhatsApp send goes through the retrying client — a 5xx after acceptance resends the message. | high | No automatic retry of sends; status webhooks confirm delivery. |
| M6.4 | 689–697 | Checks `MailApp` quota but sends with `GmailApp`, which needs the full Gmail scope. Quotas count recipients, not emails. | medium | `MailApp.sendEmail` with `script.send_mail`; recipient-count guard. |
| M6.5 | 719 | HTML email bodies built from data without escaping. | high | `Messaging.render`: `{{x}}` escaped, `{{{x}}}` raw by explicit choice. |
| M6.6 | 711 | Treats "API accepted" as "delivered". | medium | Report `status: 'accepted'`; record delivery statuses from webhooks. |

## Module 7 — Trigger manager (lines 731–800)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M7.1 | 733 | "Projects are limited to 20 triggers." The limit is 20 per user per script. | low | Corrected wording. |
| M7.2 | 791–798 | `getProjectTriggers()` returns only the current user's triggers; triggers created by other people are neither seen nor removed. | high | Install from one owner/service account; document trigger owners. |
| M7.3 | 762–768 | `everyMinutes` accepts only 1, 5, 10, 15 or 30; other values fail at runtime. | medium | Validate the interval. |
| M7.4 | 746 | Default `Asia/Kolkata` contradicts the portability claim; `atHour` runs at some time within that hour. | low | Manifest time zone; document the window. |

## Module 8 — Logger (lines 804–858)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M8.1 | 805 | "`Logger.log()` messages are lost after execution ends." They appear in the Executions page (and Cloud Logging with a standard Cloud project) for a retention period. | low | Corrected; `console.*` used alongside the sheet log. |
| M8.2 | 831–844 | One `appendRow` per log line plus a `deleteRows` check each time — slow in loops. | medium | Buffer entries; flush once per execution; prune occasionally. |
| M8.3 | 836–837 | Logs every user's email and raw details/stack (possible secrets, tokens, personal data). | high | Redaction of token/secret/password/authorization/api key/signature/cookie; user email off by default. |

## Module 9 — AI agent bridge (lines 862–910)

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| M9.1 | 898–904 | `this[params.functionName]()` — in a plain function call `this` is the global object, so a caller can run **any** top-level function in the project (including destructive ones). | critical | Allowlisted tables and job types only; no arbitrary function calls (`AgentApi.gs`). |
| M9.2 | 878–896 | Exposes every sheet (including logs and system sheets) and lets agents append unvalidated records to any table. | critical | `AGENT_TABLES` allowlist, schema validation, role for the agent key, rate limit. |
| M9.3 | 862 | Called an "MCP bridge" but is a custom RPC; MCP is a JSON-RPC 2.0 protocol with `initialize`, `tools/list` and `tools/call`. | medium | A real stdio MCP server (`templates/integrations/mcp-bridge/server.mjs`) that calls the web app. |

## Section 3 — Problem/solution matrices

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| X1 | 920 | 1-second continuation trigger (see M1.2, M1.3). | medium | Checkpointed jobs. |
| X2 | 921 | `waitLock(30000)` around operations encourages long waits and long-held locks. | medium | `tryLock` with short critical sections; `BUSY` to the user. |
| X3 | 923 | "Commit with a single `range.setValues(data)`" (see M2.1). | critical | Changed cells only; preserve formulas. |
| X4 | 925 | "Project defaults to UTC timezone." Triggers use the script time zone from `appsscript.json`. | low | Set `timeZone` in the manifest. |
| X5 | 937 | "Apps Script serializes native Date objects to UTC strings." The docs say requests fail when a `Date` (or function, or DOM element) is passed, even nested inside objects or arrays; in practice a `Date` in a return value leaves the success handler with `null`. | high | Return ISO strings (`toClientSafe_`). |
| X6 | 938 | "Parameter payload limit (~10 MB)" is not documented; "upload directly via the Drive REST API using an ephemeral OAuth token" hands the browser a token carrying all of the script's scopes. | high | 5 MB cap with type checks; Google Picker limited to `drive.file`; backend-assisted resumable upload for large files. |
| X7 | 947 | "Return 200 OK immediately" — scripts can't set status codes, and ContentService replies through a redirect. | medium | Acknowledge with JSON; test each provider's redirect handling. |
| X8 | 948 | CacheService de-duplication alone: cache entries can be evicted before 6 hours. | high | Cache as a fast path plus durable dedupe in `_Inbox`. |
| X9 | 950 | CORS advice: `mode: 'no-cors'` makes the response unreadable. | medium | `text/plain` POST pattern (community pattern, recipe 28) or a proxy. |
| X10 | 962 | "`UrlFetchApp` 60-second execution timeout" — not stated on the quotas page as of the audit date. | low | Marked unverified; design for slow APIs with pagination and jobs. |
| X11 | 971 | "MCP client expects a response in < 30 seconds" — client-specific, not a protocol rule. | low | Long work → job id + polling (`jobs.start`/`jobs.get`). |

## Section 4 — Utility suite

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| U1 | 989–994 | Same phone-normalization order bug as M6.1. | critical | `normalizePhone_`. |
| U2 | 997 | Date formatter defaults to `Asia/Kolkata` instead of the script time zone. | low | `formatDate_` uses `Session.getScriptTimeZone()`. |
| U3 | 1016–1027 | `ensureSheetWithHeaders` can race (two runs both call `insertSheet`) and uses `getActiveSpreadsheet()`. | low | `ensureSheet_` inside the lock with `getSpreadsheet_()`. |

## Section 5 — Checklist

| # | Line | Finding | Severity | Correction |
|---|---|---|---|---|
| C1 | 1055 | "Wrap every multi-row write in `waitLock(30000)`" (see X2). | medium | Short locks; leases for long work. |
| C2 | 1057 | "> 100 rows must use the continuation worker" — the trigger is time, not row count. | low | Estimate runtime; jobs when it can exceed ~4 minutes. |
| C3 | 1062 | Recommends exposing Module 9 — unsafe as written (M9.1). | critical | Allowlisted agent API. |
| C4 | — | Missing: escaping/XSS, formula injection, OAuth scopes and granular consent, identity per deployment type, private `_` functions, `Date` serialization, tests, trigger ownership, rollback. | high | Added to the corrected checklist and to `skills/gas-project-audit/audit-checklist.md`. |

## What was kept

- The four skeleton shapes (batch worker, webhook gateway, full-stack UI, Sheets database) — now backed by `templates/`.
- Batch I/O as the first performance rule.
- Buffer-then-process for webhooks, de-duplication by event id, Meta `hub.challenge` handshake.
- Exponential back-off and `fetchAll` for parallel requests.
- Script Properties for secrets; manifest V8 and time zone; versioned web app deployments.
- E.164 normalization, paise for Razorpay, text format for long numeric ids.
- Log pruning, idempotent trigger installation, quota guard before sending mail.
- The idea of an agent interface, rebuilt with allowlists and a real MCP server.
