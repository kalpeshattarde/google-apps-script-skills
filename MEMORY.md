# Project memory

Durable facts, decisions and lessons for future work on this kit — the things a new session would otherwise have to rediscover. Keep entries short and dated. Background: [CONTEXT.md](CONTEXT.md). Rules: [AGENTS.md](AGENTS.md). History: [CHANGES.md](CHANGES.md).

## Facts to rely on (verified 2026-10-17)

- Location: `D:\Wellness Vibe Automation\google-apps-script-skills` (kit root). The user's original playbook sits one folder up and must stay untouched; the backup is `backup/App Script Skills.original.md`.
- Install names: personal skill folder `google-apps-script` → `/google-apps-script`; plugin `gas` → `/gas:<skill>` via `claude --plugin-dir <kit>`. Any agent: `node tools/install-skills.mjs --agent <id|all>` (2026-10-21).
- Counts (2026-10-22): 34 skills + master, 93 components, 51 mappings, 31 capabilities, 40 integrations, 127 doc links, 30 mockups, 35 recipes, 25 generated production pages, 9 blueprints. Test totals: VALIDATION-REPORT.md.
- Where agents load skills (checked 2026-10-21, sources in research/sources.md): project `.agents/skills/` (Codex, Antigravity, Gemini CLI, Cursor, Copilot) and `.claude/skills/` (Claude Code); user `~/.agents/skills/`, `~/.claude/skills/`, `~/.gemini/config/skills/` (Antigravity). Outside Claude Code only six frontmatter keys are valid (name, description, license, compatibility, metadata, allowed-tools). Gemini CLI's docs say it was replaced by Antigravity CLI on 2026-06-18.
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
- Skills are portable (2026-10-21, user's choice "portable pack" over a deep move): standard frontmatter only, the kit-root line `../google-apps-script/` else `../../`, no `/gas:` inside skills, descriptions ≤ 400 characters — `tests/static.test.mjs` enforces it. The installer links the kit root as `google-apps-script` next to the `gas-*` skills; it never installs inside the kit (a link back to the kit would make every directory walk loop).
- The deployment emulator (`tools/gas-local.mjs`) reuses `tests/lib/gas-mocks.mjs`: one shared fake state, a fresh VM context per execution, its own HtmlService/ContentService (`tools/lib/gas-html.mjs`). Requests without the dashboard cookie or `X-Gas-Local-User` header are anonymous — like webhook providers — so a domain-only app visibly refuses them.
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
| The AI Copilot route answered every question with a made-up "Processed request" text: wrong argument order into `AiTools`, a `catch (_) {}` that hid the error, and a fallback reply; no test sent a chat message (2026-10-21) | Routes throw `CONFIG` instead of inventing answers; tests send a message through `api('ai.chat')` with a faked model reply. Never write a fallback that looks like the real feature |
| A Phase 3 session wrote CHANGES.md through a PowerShell double-quoted string: backtick + `a`/`t` became BEL/TAB and other backticks vanished; it also described a CI workflow file that was never created | Write Markdown with the file tools; check claims about files with `git ls-files` before recording them |
| An emulator request without identity defaulted to the owner, so a webhook into a domain-only app "worked" — hiding the exact failure a real provider hits | Unidentified requests are anonymous; only the dashboard's cookie signs a browser in |

## Tooling lessons

- Complex edits through `node -e "…"` in a shell corrupt escapes (`\n`, regexes, `UI.$`). Use the editor's file-edit tool for code changes; use shell scripts only for mechanical, verified replacements.
- `node --test tests/` treats the folder as a file on this setup; use the quoted glob `node --test "tests/*.test.mjs"`.
- A formatter hook may rewrite files right after an edit; re-read before a second edit to the same region.
- Several Claude sessions may work in this folder at once. Agree on file ownership first (by folder), never revert another session's edits, and rebuild generated files after changing their inputs.
- Headless screenshots (`tools/screenshot.mjs`, `tests/lib/cdp.mjs`) catch layout problems that tests miss: check 1366 px light and 390 px dark for every changed page.
- Inline `<script>` content must not contain `</script` or `<!--`; the standalone build refuses such input.
- If `node tests/run-all.mjs` seems stuck, check for an old `tests/browser.test.mjs` or `pages.test.mjs` process with its headless Chrome (`--remote-debugging-port`), and kill only processes your own run started. Since 2026-10-19 a CDP command fails after 60 s, so a run should not hang any more; if one does, the file and command in the failure tell you where.
- The Write tool once turned `U+2028` inside a regular-expression literal into the raw character, which JavaScript treats as a line break ("Invalid regular expression: missing /"). Build such characters at run time (`String.fromCharCode(0x2028)`).
- Windows directory junctions: Node reports them as symbolic links, `fs.realpathSync` resolves them, `fs.unlinkSync` removes only the link, and `fs.rmSync(…, { recursive: true })` does not follow them (checked 2026-10-21) — the installer and its tests rely on this.
- A working copy cloned before `.gitattributes` (LF) kept CRLF or mixed line endings, so every `--check` reported stale files although the repository was fine (2026-10-22). Fix without resetting: convert files that `git ls-files --eol` lists as `w/crlf` or `w/mixed` (with `i/lf`) to LF, then `git add -u` — with `core.autocrlf=true` git otherwise keeps flagging them as modified even though `git diff` is empty; nothing gets staged. Leave `backup/` untouched.
- Every public function in a project is reachable from its web pages through `google.script.run` — including add-on and connector callbacks (Looker `getData`, Chat `onAppCommand`, link previews) that share the web app's project. Read data in them with `Auth.context()` (the active user), never a fixed role or `Session.getEffectiveUser()`; in a web app that runs as the developer, the effective user is the developer (found 2026-10-22 in `LookerConnector.gs`).
- Code from a session that could not run the tests needs a review, not only a green suite: the Looker connector passed its own tests while the production path called a non-existent builder.

- **Two sessions built the same feature in parallel (2026-10-21):** both wrote a local deployment emulator on different branches. Before starting a big feature, `git fetch` and check `origin/main` and other branches; when it happens anyway, keep one implementation and port the other's unique parts (done: spreadsheet UI and triggers moved into `gas-local`).
- **Line endings (fixed 2026-10-21):** `.gitattributes` forces LF in working copies. Before it, `core.autocrlf=true` on Windows gave files CRLF on checkout, the page generator turned that into an extra blank line, and `--check` failed on every fresh checkout. If a check fails right after a clone, look at `git ls-files --eol` before rebuilding.
- In shell pipelines, never let `grep` decide whether to commit or push: `cmd | grep …` exits 0 when it finds "FAILED". Capture the test command's own exit code (`rc=$?`) and gate on that.

- **Check what an agent really sees before trusting an install:** `codex debug prompt-input` prints the model-visible skills list offline (no login needed). It showed Codex listing nested skills twice and cutting descriptions — invisible from `--check`.

## Open items and ideas

- Verify the Workspace Studio steps on a Workspace account with Studio (recipe 34 "Unverified"): which manifest path works (`addOns.studio.flows` or `addOns.flows`), whose identity a step runs as, whether `Session.getActiveUser()` has the email there.
- Verify the Chat app (`templates/integrations/ChatAddOn.gs`, built 2026-10-22) in a real space: whose authorization `onAppCommand` runs with (the template relies on `Session.getActiveUser()` through `api()`; if each user's, they also need access to the spreadsheet), the `message.text`/`argumentText` values for slash commands, Chat's message size limit.
- Verify link previews (`templates/integrations/LinkPreviews.gs`, built 2026-10-22) with a test deployment: whether Docs/Sheets accept `script.google.com` patterns for an add-on, `Session.getActiveUser()` there, Card vs `LinkPreview` return (pages disagree).
- Add-on templates (Studio, Chat, link previews) need `SPREADSHEET_ID`: an add-on run has no container of the app, and in Sheets the active spreadsheet may be the user's own file.
- Verify the Looker Studio connector with a real data source: whether `Session.getActiveUser()` names the effective user there (else it answers "no access"), how Looker treats `''` for an empty NUMBER value.
- **Scope: Google Apps Script only** (user, 2026-10-22). No AppSheet templates, recipes or skill guidance; AppSheet appears only as a separate no-code alternative in comparisons. The AppSheet bridge was built (c5b91da) and removed at the user's request.
- Verify the sheet templates in a real spreadsheet: `#ERROR!` text for a thrown custom function, whether a cell holding `=TODAY()` keeps `DAYS_OVERDUE` current, which menu holds macros (Extensions or Tools — the pages disagree).
- Ask Google before publishing an add-on publicly: whether a private add-on needs OAuth verification, whether code-only updates are reviewed again (`skills/gas-workspace-addons/publishing.md`).
- Workspace Events (review item 8) was researched and deliberately not built: Pub/Sub-only delivery and Apps Script can't be a push endpoint (2026-10-22, `gas-advanced-services`). Revisit only if Google documents an Apps Script consumer.
- Review §4 is worked through (2026-10-22). Built: 1 (gas-local + live-check, 1.6.0), 2, 3, 4, 5, 7, 9, 10, 11. Researched, not built: 8 and 12. Out of scope: 6 (AppSheet). Follow-ups noted in the rows: Studio starters, link-preview cards in real hosts. New work should come from the user or a fresh release-notes check.

- Verify on a real Google account and record results: `/exec` behaviour and redirects, trigger timing, Drive/Calendar/Docs-to-PDF, provider webhooks (Meta, Razorpay), the `text/plain` CORS pattern, MailApp quota reporting; for the modules also WhatsApp template sends + status webhooks (campaigns, reminders), Razorpay payment links, Calendar event deletion on cancel, the two settings connection checks.
- **Done 2026-10-19:** every mockup action has a server route (ten feature modules in `templates/modules/`; only `projects.list` is demo-only). `tests/modules.test.mjs` fails if a new mockup action has no route.
- **Done 2026-10-21:** scheduled external-link check — `.github/workflows/doc-links.yml` (weekly + on demand). It runs once pushed; a red run means a URL in `catalog/src/docs.mjs` moved.
- Re-check the WhatsApp Graph API version and Apps Script release notes quarterly. Release notes last checked 2026-10-22; nothing after 2026-09-14.
- The real-account checks are written down as recipe 35; results go to `research/sources.md` (Unverified → Kit observation with date and edition).
- **Done 2026-10-21:** the "mockup → project" wizard — catalog tab **New project** (`renderProject` in `previews/app.js`) over `previews/planner.js`. When `planApp` changes, mirror the change in `planner.js` (the test fails until you do).
- Gaps ranked in [research/google-ecosystem-review.md](research/google-ecosystem-review.md#4-what-to-build-next) (2026-10-21): Workspace Studio steps, a Chat add-on template, link previews, a Looker Studio connector, AppSheet tasks, Docs tabs in `Reports.gs`, Workspace Events, Marketplace publishing.
- Try the skills inside Codex, Antigravity, Gemini CLI, Cursor and Copilot (only the install folders are tested) and run `claude plugin validate .` on the marketplace file.
- `.github/workflows/ci-cd.yml` (claimed in the Phase 3 changelog) does not exist; build a CI workflow only if the user wants one.

## Session log

| Date | What happened |
|---|---|
| 2026-10-17 | Original playbook audited and backed up; kit built: templates, tests, catalog, 25 mockups, recipes, skills, visual browser, standalone bundle, research and root docs. Two Claude sessions split the final work: one owned code, bundle, tests and validation; the other owned root docs, research and the corrected playbook. |
| 2026-10-17 (later) | Added PROMPT-GUIDE.md and PROJECT-STRUCTURE.md. Following the new guide in a scratch project exposed that "optional" modules weren't optional; fixed with call-time guards (Jobs, Triggers, Webhook, Http, DriveFiles) and a 16-combination test. State at handoff: 75/75 tests pass (`node tests/run-all.mjs`), 80/80 doc URLs reachable (`--external`), catalog and standalone bundle up to date. Work moved to another account; next task is the mock-only routes above. |
| 2026-10-19 | Another account continued from CONTINUATION.md (created that day; AGENTS.md section 8 makes agents checkpoint after every batch). Built the ten feature modules (37 routes, 2 jobs, 3 triggers), 8 tables, Jobs notBefore, usage counters; fixed four mockup page bugs and the runJobs kick loop. 113/113 tests. |
| 2026-10-19 (later) | Production pages generated from mockups (`Page<Name>.html` + `KitPages.gs`), production `AppShell.html`, `WebApp.gs` `?page=Name` router, and `tests/pages.test.mjs` running all 21 pages end-to-end against real server modules via CDP bridge. Added Orders schema. 116/116 tests. |
| 2026-10-19 (evening) | Page test now catches undefined/NaN/Infinity text; fixed the funnel (Analytics, Pipeline), Payments installments and receipt, Dashboard goal without `SETTING_MONTHLY_GOAL`. One full run hung in `browser.test.mjs` (not reproduced); CDP commands now time out after 60 s. |
| 2026-10-19 (1.5.0) | General-app work: new-app generator + blueprints, company branding, app-account sign-in, and 12 new skills (3 app-shape, 5 Workspace, 4 platform) + a provider-adapter section in `gas-api-integrations`. Skills + 11 doc links were authored on a machine without Node; facts WebFetch-verified against official pages. Node 24.20.0 was then installed (winget, user scope) and the full gate ran green: builds + `--check` clean, **154/154 tests**, **97/97 external URLs**. Lessons: (1) unused `DOC` keys are allowed (e.g. `rfc8018`), so doc links referenced only in skill prose don't break `build-catalog`; (2) **CONTINUATION.md is embedded in the standalone bundle — edit all hand-off docs first, then rebuild the bundle last**, or the "standalone up to date" static test fails. |
| 2026-10-21 | Another session (Phase 2–4: edge relays, adapters, PDF engine, sharding, AI copilot, I18n, SheetsPower…) committed and left; its CHANGES entry had mangled characters and a CI file that doesn't exist. Then (1.6.0): skills made portable for six agents + installer; APP-FLOWS.md; Google ecosystem review with 14 skill corrections; AI Copilot route fix; local deployment emulator + live check + skill + recipe 33. **204/204 tests, 120/120 URLs.** Committed and pushed at the user's request. |
| 2026-10-21 (later) | Another session's parallel emulator (branch `standalone-per-page-build`) was folded into `gas-local` at the user's request: bound-spreadsheet UI (menus, sidebar, dialog, alert, toast), simple and installable spreadsheet triggers, form responses, documented time-driven events, advanceable clock, file uploads; plus the browser planner and the link-check workflow. Rebuilt stale generated pages on main. |
