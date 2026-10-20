# Project memory

Durable facts, decisions and lessons for future work on this kit — the things a new session would otherwise have to rediscover. Keep entries short and dated. Background: [CONTEXT.md](CONTEXT.md). Rules: [AGENTS.md](AGENTS.md). History: [CHANGES.md](CHANGES.md).

## Facts to rely on (verified 2026-10-17)

- Location: `D:\Wellness Vibe Automation\google-apps-script-skills` (kit root). The user's original playbook sits one folder up and must stay untouched; the backup is `backup/App Script Skills.original.md`.
- Install names: personal skill folder `google-apps-script` → `/google-apps-script`; plugin `gas` → `/gas:<skill>` via `claude --plugin-dir <kit>`.
- Counts (2026-10-19, 1.5.0, built & tested): 26 skills, 89 components, 51 mappings, 31 capabilities, 38 integrations, 96 doc links, 26 mockups, 32 recipes, 21 generated production pages, **154 automated tests passing** (`node tests/run-all.mjs`), 97/97 documentation URLs reachable (`--external`). No new test *file* was added for the 12 new skills — they are validated by the existing "plugin manifest and skills have valid structure" static test, which loops every skill dir.
- Platform facts the design depends on are tabulated with sources in [research/sources.md](research/sources.md). Most important: V8 only; files share one global scope in file order; `google.script.run` rejects `Date`; `_` suffix = private; `doPost` has no headers and no status codes; 6-minute runtime; 20 triggers per user per script; web app releases = new version on the same deployment.
- Locale defaults are India (`Asia/Kolkata`, country code 91, INR, Razorpay) and live in configuration only.
- `AiClient.gs` uses model `claude-opus-5-5` with `fallbacks: 'default'` and the beta header `server-side-fallback-2026-07-01`; remove both to disable automatic fallback.

## Decisions (keep unless there's a strong reason)

- One public server entry point: `api(action, payload)`; routes in `API_ROUTES` (core) and `APP_ROUTES` (domain).
- Registries are object literals resolved at call time with `typeof` guards: `APP_ROUTES`, `APP_JOB_HANDLERS`, `WHATSAPP_*`/`RAZORPAY_*` webhook sources.
- Mockups and production pages share action names; mockups use `MockServer`, production uses `google.script.run.api`, both through `gasRun`.
- `UiKit.html` is generated from `mockups/shared` — never edit it by hand.
- Catalog JSON is generated from `catalog/src/*.mjs`; the browser reads `previews/catalog-data.js` because `file://` pages can't `fetch` local JSON.
- The kit ships no third-party JavaScript. Libraries are documented options in [research/compatibility.md](research/compatibility.md).
- Two standalone builds, not one: `tools/build-standalone.mjs` → `dist/gas-kit-standalone.html` (whole catalog in one explorer, mockups in iframe `srcdoc`); `tools/build-standalone-mockups.mjs` → `dist/standalone/**` (one self-contained file per mockup, plus mock-backed previews of `templates/frontend/Index.html` and `Sidebar.html`). The template previews work because `ui.js` `callServer` prefers `google.script.run` then falls back to `MockServer`: the tool injects a `google.script` stub routing `api()` to `MockServer` (and omits `google.script.history` so the router uses the hash). Both outputs are committed artifacts (no `.gitignore`); rebuild after changing `mockups/**`, `mockups/shared/*` or `templates/frontend/*.html`, and run `build-catalog` first so `UiKit.html` is current.

## Lessons learned (bugs we hit and how they were fixed)

| Lesson | Fix in the kit |
|---|---|
| `LockService.tryLock` returns true without re-locking when the lock is already held; an inner `releaseLock()` then releases the outer caller's lock | `Db.withLock_` is re-entrant (depth counter); only the outermost call releases, after `SpreadsheetApp.flush()` |
| A per-execution row cache let a request be decided twice after another writer changed the row | Cache cleared on the outermost lock entry; `setFields` invalidates |
| Unknown roles ranked as 0 silently granted strangers row access | `Auth.atLeast` fails closed (throws `CONFIG` for an unknown required role); `customer` added to `APP.ROLES` |
| Top-level `class HttpError extends AppError` broke when `Http.gs` loaded before `Utils.gs` | Factory `httpError_()`; load-order test shuffles files |
| `JOB_HANDLERS.x = …` in another file breaks the same way | `APP_JOB_HANDLERS` resolved at call time (test with a fixture loaded first) |
| `PAGES` referencing `APP.NAME` at load time | Empty title + runtime fallback |
| ISO date strings were sliced incorrectly in validation; `new Date('yyyy-MM-dd')` is UTC midnight | `parseDateInput_` with `Utilities.parseDate` in the script time zone |
| Aggregates computed from a paginated query were capped at the page size | Dashboards aggregate from `Db.all` |
| Booking created the calendar event and then failed to write the row, leaving an orphan event | Validate first; delete the event if the row write fails |
| Core files referenced optional modules' globals (`JOBS_HEADERS`, `INBOX_HEADERS`, `jsonOutput_`, `Jobs`, `Triggers`), so leaving out an "optional" module crashed setup or the health check | `typeof` guards at call time; a test loads the core with all 16 combinations of Http/Jobs/Triggers/Webhook. Any new cross-module call from a core file needs the same guard |
| `json` schema fields come back from Db as TEXT, and `Db.setFields` does not stringify objects (the fake rejects objects like Sheets does) | Store `JSON.stringify(value)`; parse with `safeJsonParse_` on read (Notifications prefs, Campaigns, Forms) |
| Rows created in the same second tie when sorted by timestamp, so "newest first" was random | Tie-break on row order for append-only tables (Inventory movements, Notifications) |
| Log.gs redacts values whose KEY contains token/secret/password/… — a detail key like `secretName` hid which secret changed | Use neutral detail keys (`property`) |
| While a job waited (retry back-off), `runJobs` created a one-off kick trigger about every minute | Kick only when a job is claimable now (`Jobs.nothingClaimable_`); scheduled jobs use `notBefore` |
| Mockup notes and pages had drifted from what Apps Script can do (invented URL Fetch usage, a 30-minute link expiry, "Never" for an untracked sign-in, UserProperties for per-user prefs in an Execute-as-me app) | Writing the real route exposed each one; mockups now show "Not measured"/"—" and notes name real files |
| `--check` reported stale files right after a build | `UiKit.html` is registered as a kit file before it is generated, so a clean build and a rebuild agree |
| Scriptlet examples written inside HTML comments (in `Index.html` and the generated `UiKit.html` header) | Treat scriptlet tags in comments as live code — HtmlService templates evaluate them. Comments describe scriptlets in words only |
| `String.prototype.replace(target, replacementString)` interprets `$$` as `$`, so replacing `include('UiKit')` with `UI_KIT` collapsed `UI.$$` to `UI.$` and wiped both functions | Pass a function replacer `html.replace(pattern, () => UI_KIT)`, which bypasses special replacement patterns |
| Client-side `google.script.run` was hard to test against real backend logic in Node | CDP bridge (`Runtime.addBinding` + `Page.addScriptToEvaluateOnNewDocument`) with a Proxy forwarding calls directly to `api(action, payload)` in the in-memory VM |
| Advanced search mockup and recipe 03 query `Orders` table, which was missing from `SCHEMAS` | `Orders` schema added to `Schemas.gs` |
| Staging and fault injection in Node VM needed sheet & cache invalidation across snapshot rollbacks | `sandbox.restore(snap)` clears `Db.cache_` and invokes `Auth.invalidate()` so restored memory states do not read stale cached rows |
| Cross-VM context assertions with `assert.deepEqual` fail on `Object.prototype` mismatch | Serialize breadcrumbs/objects with `JSON.stringify` before deep equality checks |
| `Validate.record` strips `field.type === 'id'` on `create` mode, causing custom seed IDs to be replaced by UUIDs | `seedTable` writes directly to sheet cells using `Db.table_` and `Db.toCell_` to preserve explicit IDs for deterministic test assertions |
| The page test passed (no errors, no error states) while pages showed "Infinity%", "NaN%" and "1/undefined": mock fixtures had fields and non-zero values that real rows don't | `tests/pages.test.mjs` fails on those words in page text. When a page reads a field, check the schema has it; when it divides, guard the 0 |

## Tooling lessons

- Complex edits through `node -e "…"` in a shell corrupt escapes (`\n`, regexes, `UI.$`). Use the editor's file-edit tool for code changes; use shell scripts only for mechanical, verified replacements.
- `node --test tests/` treats the folder as a file on this setup; use the quoted glob `node --test "tests/*.test.mjs"`.
- A formatter hook may rewrite files right after an edit; re-read before a second edit to the same region.
- Several Claude sessions may work in this folder at once. Agree on file ownership first (by folder), never revert another session's edits, and rebuild generated files after changing their inputs.
- Headless screenshots (`tools/screenshot.mjs`, `tests/lib/cdp.mjs`) catch layout problems that tests miss: check 1366 px light and 390 px dark for every changed page.
- Inline `<script>` content must not contain `</script` or `<!--`; the standalone build refuses such input.
- If `node tests/run-all.mjs` seems stuck, check for an old `tests/browser.test.mjs` or `pages.test.mjs` process with its headless Chrome (`--remote-debugging-port`), and kill only processes your own run started. Since 2026-10-19 a CDP command fails after 60 s, so a run should not hang any more; if one does, the file and command in the failure tell you where.

## Open items and ideas

- Verify on a real Google account and record results: `/exec` behaviour and redirects, trigger timing, Drive/Calendar/Docs-to-PDF, provider webhooks (Meta, Razorpay), the `text/plain` CORS pattern, MailApp quota reporting; for the modules also WhatsApp template sends + status webhooks (campaigns, reminders), Razorpay payment links, Calendar event deletion on cancel, the two settings connection checks.
- **Done 2026-10-19:** every mockup action has a server route (ten feature modules in `templates/modules/`; only `projects.list` is demo-only). `tests/modules.test.mjs` fails if a new mockup action has no route.
- Add a small external-link checker run (network) on a schedule; URLs in `catalog/src/docs.mjs` move occasionally.
- Re-check the WhatsApp Graph API version and Apps Script release notes quarterly.
- Possible next improvement: a guided "mockup → project" wizard inside the browser that also lists the Script Properties and scopes each component needs.

## Session log

| Date | What happened |
|---|---|
| 2026-10-17 | Original playbook audited and backed up; kit built: templates, tests, catalog, 25 mockups, recipes, skills, visual browser, standalone bundle, research and root docs. Two Claude sessions split the final work: one owned code, bundle, tests and validation; the other owned root docs, research and the corrected playbook. |
| 2026-10-17 (later) | Added PROMPT-GUIDE.md and PROJECT-STRUCTURE.md. Following the new guide in a scratch project exposed that "optional" modules weren't optional; fixed with call-time guards (Jobs, Triggers, Webhook, Http, DriveFiles) and a 16-combination test. State at handoff: 75/75 tests pass (`node tests/run-all.mjs`), 80/80 doc URLs reachable (`--external`), catalog and standalone bundle up to date. Work moved to another account; next task is the mock-only routes above. |
| 2026-10-19 | Another account continued from CONTINUATION.md (created that day; AGENTS.md section 8 makes agents checkpoint after every batch). Built the ten feature modules (37 routes, 2 jobs, 3 triggers), 8 tables, Jobs notBefore, usage counters; fixed four mockup page bugs and the runJobs kick loop. 113/113 tests. |
| 2026-10-19 (later) | Production pages generated from mockups (`Page<Name>.html` + `KitPages.gs`), production `AppShell.html`, `WebApp.gs` `?page=Name` router, and `tests/pages.test.mjs` running all 21 pages end-to-end against real server modules via CDP bridge. Added Orders schema. 116/116 tests. |
| 2026-10-19 (evening) | Page test now catches undefined/NaN/Infinity text; fixed the funnel (Analytics, Pipeline), Payments installments and receipt, Dashboard goal without `SETTING_MONTHLY_GOAL`. One full run hung in `browser.test.mjs` (not reproduced); CDP commands now time out after 60 s. |
| 2026-10-19 (1.5.0) | General-app work: new-app generator + blueprints, company branding, app-account sign-in, and 12 new skills (3 app-shape, 5 Workspace, 4 platform) + a provider-adapter section in `gas-api-integrations`. Skills + 11 doc links were authored on a machine without Node; facts WebFetch-verified against official pages. Node 24.20.0 was then installed (winget, user scope) and the full gate ran green: builds + `--check` clean, **154/154 tests**, **97/97 external URLs**. Lessons: (1) unused `DOC` keys are allowed (e.g. `rfc8018`), so doc links referenced only in skill prose don't break `build-catalog`; (2) **CONTINUATION.md is embedded in the standalone bundle — edit all hand-off docs first, then rebuild the bundle last**, or the "standalone up to date" static test fails. |
