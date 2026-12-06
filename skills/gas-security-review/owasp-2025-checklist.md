# OWASP Top 10:2025 — what to check in an Apps Script project

Companion to `SKILL.md`. Categories and order are OWASP's (top10.owasp.org/2025, CC BY 3.0; doc key `owaspTop10`); everything under them is the kit's own reading for Apps Script. Paths are relative to the project unless they start with `templates/` (the kit). "Search" lines are starting points for `rg`/grep, not proof: follow each hit to its entry point.

## A01:2025 Broken Access Control (includes SSRF)

- **Entry points**: every top-level function without a trailing `_` is callable from any page with `google.script.run` — including add-on, Chat, Studio and Looker callbacks in the same project. Search: `^function [a-zA-Z0-9]*[^_]\(` in `.gs` files.
- **Red flags**: a public function that reads or writes data without `Auth.context()`/`Auth.require`; a route whose `role` is lower than what its handler does; `Db.*` calls without `ctx` on client-reachable paths (no `ctx` = trusted, all rows); a handler trusting `payload.email`, `payload.role` or an id from the client to decide access; `Session.getEffectiveUser()` used as "the user" (in an execute-as-me web app it is the developer); `KIT_PAGES` `minRole` looser than the routes the page calls; hidden fields returned to pages.
- **Deployment**: `webapp.access` `ANYONE`/`ANYONE_ANONYMOUS` with Google sign-in — anyone can call; is that intended (app accounts need `ANYONE_ANONYMOUS`, `gas-user-accounts`)?
- **SSRF**: `UrlFetchApp.fetch` or `Http.request` with a URL built from user input. Search: `fetch(` / `Http.request(`. Fixed when URLs come from fixed bases plus validated ids, and the manifest's `urlFetchWhitelist` lists the hosts the app may call.
- **Kit control**: `api()` routes `{ role, handler }`, `Auth.require`, `SCHEMAS.<T>.access` and `ownRows`, `Db.access_`; tests that call each route at its minimum role (`tests/modules.test.mjs` pattern).

## A02:2025 Security Misconfiguration

- **Manifest**: `oauthScopes` broader than the code needs (`drive` where `drive.file` would do, `spreadsheets` where `spreadsheets.currentonly` would do); missing explicit scopes (Apps Script then infers them); `executeAs`/`access` not what the README promises; `executionApi.access: "ANYONE"` left on after using `clasp run-function`.
- **Pages**: `setXFrameOptionsMode(ALLOWALL)` without a reason (the kit uses `DEFAULT` — `templates/backend/WebApp.gs`); debug pages or test routes left in `APP_ROUTES`.
- **Errors**: stack traces or raw exception text sent to pages (the kit's `api()` returns `INTERNAL` with a request id).
- **Properties**: settings that should be secrets kept in sheets readable by editors; `SPREADSHEET_ID` pointing at a file wider-shared than the app.
- **Kit control**: generated manifests with minimal scopes (`tools/lib/create-app.mjs` works them out from the code), `gas-auth-security` §scopes, `gas-deployment-maintenance` settings table.

## A03:2025 Software Supply Chain Failures

- **Libraries**: `dependencies.libraries` in the manifest with `developmentMode: true` (runs the library's latest code, not a version) or a library you don't control. Pin a version; prefer copying small code in.
- **Pages**: `<script src="https://…">` from CDNs (the kit's own pages load none); if needed, pin exact versions and add Subresource Integrity where the host supports it.
- **Tools with your Google tokens**: clasp plugins and MCP servers, other npm CLIs run with a signed-in account — install only what you trust (`gas-clasp` §6). `~/.clasprc.json` never in a repo or CI log.
- **Build**: if a bundler is used, its lockfile is committed and dependencies reviewed; generated `.gs` pushed with `clasp push` is what runs — review the output, not only the sources.
- **Code from AI agents**: treat as third-party code — this review applies to it in full.

## A04:2025 Cryptographic Failures

- **Secrets**: keys, tokens, passwords in code, pages, sheets, logs, prompts or commits. Search: `key|token|secret|password|Bearer` in `.gs`/`.html`; `tools/security-scan.mjs` rule SEC-001.
- **Passwords** (app accounts): never stored or compared in plain text; the kit uses PBKDF2-HMAC-SHA256 with a per-user salt and a pepper Script Property (`gas-user-accounts`, `owaspPasswords`).
- **Comparisons**: tokens and keys compared with `safeEqual_` (constant time), not `===`.
- **Randomness**: ids and codes from `Utilities.getUuid()`, not `Math.random()`, wherever guessing one gives access.
- **Transport**: every outbound URL `https://`; no secrets in query strings sent to third parties (they end up in their logs).

## A05:2025 Injection

- **XSS in pages**: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` with data; `<?!= ?>` printing anything but `include()`; HTML built by string concatenation on the server without `escapeHtml_`. Search: those names and `<?!=`. Kit control: `UI.h` + `textContent`, `<?= ?>`.
- **Formula injection**: user text written to cells starting with `= + - @` (runs as a formula for everyone who opens the sheet — `IMPORTXML`/`HYPERLINK` can leak data). Kit control: `sanitizeCellValue_`, `Db.toCell_`. Search: `setValue(`/`setValues(` outside `Db`.
- **CSV injection** in exports (`csvInjection`): kit `toCsv_` prefixes risky cells.
- **Email**: HTML mail bodies with unescaped user text; header injection through names/subjects with line breaks.
- **Code**: `eval`, `new Function`, `setTimeout(string)` anywhere; Gmail/Drive search queries built from raw user text (`GmailApp.search`, `DriveApp.searchFiles`) — quote and validate.
- **JDBC** (only if used): parameterized statements (`gas-data-scale`).

## A06:2025 Insecure Design

- Business rules only in the page (price, limits, approval state) — the server must enforce them.
- Multi-step operations without a lock or idempotency (double booking, double payment, double send). Kit: `Db.withLock_`, idempotency keys (recipe 14), validate first then write, undo the external side effect if the row write fails.
- No limits on costly actions (mail, AI calls, exports) per person: `RATE_LIMIT` errors, quotas (`gas-performance-quotas`).
- Sensitive actions without confirmation or audit (role changes, deletes, exports).
- Plan mode questions: who are the users, what can each do, what is the worst a viewer / a stranger / a former employee can do?

## A07:2025 Authentication Failures

- Assuming `Session.getActiveUser().getEmail()` is always set: empty for some consumer accounts and execute-as-me deployments, and for anonymous access — must mean "no access".
- App accounts (`Accounts.gs`): lockout after failed attempts, reset codes that expire and are single-use, temporary passwords that must be changed, sessions that end, no user enumeration in messages.
- A login ID or session token in a URL that gets shared or logged.
- Admin rights given by email domain alone, or the first visitor becoming admin after setup (the kit makes the person who runs `setupDatabase` the first admin — run it yourself).

## A08:2025 Software or Data Integrity Failures

- Webhooks (`doPost`): accepted without the shared key (`safeEqual_` against a Script Property), or payment events trusted without re-checking with the provider's API (`templates/integrations/Razorpay.gs` pattern).
- Untrusted JSON (`JSON.parse` of payloads, cells, properties) used without validation (`Validate.record`, `safeJsonParse_` with a fallback).
- Triggers installed by a person who later leaves (they run as that person) — check `installTriggers` ownership (`gas-automation-engine`).
- Data imports or migrations that skip validation or silently drop rows (`gas-data-migration` keeps every row and validates with the same rules).

## A09:2025 Security Logging and Alerting Failures

- No record of who did what for admin actions (role changes, deletes, exports, settings): `Log.info` with the action and the person, not the data.
- Secrets or personal data in logs: the kit's `Log.gs` redacts values whose key looks secret; check custom `console.log` calls and error details.
- Nobody looks: repeated `FORBIDDEN`, failed sign-ins or webhook key failures should reach someone (a daily summary, `gas-automated-reporting`).
- `Logger.log` only: visible to editors, gone quickly; `console.log` goes to Cloud Logging (`clasp tail-logs`, `gas-clasp`).

## A10:2025 Mishandling of Exceptional Conditions

- `catch (e) {}` or a catch that returns made-up success ("Processed request") — errors must reach the caller as `AppError` codes; the kit learned this on its AI route (MEMORY).
- Failing open: an unknown role, a missing setting or an unreadable row treated as "allowed" (the kit's `Auth.atLeast` throws `CONFIG` for unknown roles).
- Half-done work at the 6-minute limit or on `BUSY`: long work in `Jobs.gs` checkpoints; writes under `Db.withLock_`; external side effects undone when the row write fails.
- Error messages that reveal internals (sheet names, ids of other people's records, stack traces).
- Retries without limits or back-off against an external API (`Http.gs` retries with back-off and a time budget).
