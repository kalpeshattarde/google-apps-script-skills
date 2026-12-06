# Validation report

**Current verification:** 2026-11-14, after Milestone Recipe 50 (Viral Sharable App Distribution), 10-Day Sharable Business App Suite Matrix, and Day 2 Visual Guide · **Result:** `node tests/run-all.mjs` passed (**454/454 tests**, 0 failed or skipped); all three generated-output checks passed; static analysis passed 14/14. Total skills: 71 specialized + 1 master = 72 skills. Total recipes: 50 recipes. Total UI components: 107 components. Total mockups: 45 mockups. Total UI themes: 10 themes.

Before that: 2026-11-13, after Day 10 Sharable App Template (Customer Support SLA Helpdesk & Ticket Portal), Mockup 45, Recipe 49 · **Result:** `node tests/run-all.mjs` passed (**453/453 tests**, 0 failed or skipped); all three generated-output checks passed; static analysis passed 14/14. Total skills: 71 specialized + 1 master = 72 skills. Total recipes: 49 recipes. Total UI components: 107 components. Total mockups: 45 mockups. Total UI themes: 10 themes.

Before that: 2026-11-13, after Day 7–9 Sharable App Templates (Appointment Booking, Clinic Patient Manager, Property Lead Tracker), Mockups 42–44, Recipes 46–48, and Core Theme Integration · **Result:** `node tests/run-all.mjs` passed (**452/452 tests**, 0 failed or skipped); all three generated-output checks passed; static analysis passed 14/14. Total skills: 71 specialized + 1 master = 72 skills. Total recipes: 48 recipes. Total UI components: 106 components. Total mockups: 44 mockups. Total UI themes: 10 themes.

Before that: 2026-11-13, after UI-UX Themes Review & Repair (UXR: 10 themes, 8 card architectures, `ThemeStudio.html`, generator in `build-catalog`, `starter-01` through `starter-10`, `tests/theme-options.test.mjs`) · **Result:** `node tests/run-all.mjs` passed (**449/449 tests**, 0 failed or skipped); all three generated-output checks passed; static analysis passed 14/14. Total skills: 71 specialized + 1 master = 72 skills. Total recipes: 45 recipes. Total UI themes: 10 themes.

Before that: 2026-10-27, after Skill & Recipe Selection Guide (`gas-skill-recipe-guide` skill and `SKILL-AND-RECIPE-GUIDE.md`) · **Result:** `node tests/run-all.mjs` passed (**402/402 tests**, 0 failed or skipped); all three generated-output checks passed; static analysis passed 14/14. Total skills: 48 specialized + 1 master = 49 skills. Total recipes: 40 recipes.

Before that: 2026-10-27, after Sharable Business App Templates system and skill (`gas-sharable-app-templates`, `sharable-app-templates/` directory, Day 1 Invoice Tracker template, boilerplate, core modules, generator CLI) · **Result:** `node tests/run-all.mjs` passed (**402/402 tests**, 0 failed or skipped); all three generated-output checks passed. New: `tests/sharable-templates.test.mjs` (6 tests: `toCopyUrl` transformations, dry-run CLI generation, full template scaffolding with token replacement, core `AppBootstrapper.gs` and `SessionGuard.gs` architecture hooks, boilerplate `doGet`/`doPost`/menu/visual guide integrity, and Day 1 invoice tax/LUT/TDS calculations). Builds: catalog and standalones up to date.

Before that: 2026-10-27, after delivery statuses and messages typed on the phone in the WhatsApp panel (OW5) · **Result:** `node tests/run-all.mjs` passed (**396/396 tests**, 0 failed or skipped); all three generated-output checks passed. `tests/openwa.test.mjs` now has 27 tests (statuses only move forward, phone-typed messages stored once and counted as new chats, the 48-hour window and page caps, no outgoing pass on an unfinished walk); 44 mutations of the client and panel rules, all caught. The page was driven in headless Chrome at 1366 px light and 390 px dark (statuses before and after receipts, "from the phone", "not delivered"): no page errors, no sideways scroll; page-check on a regenerated app 16/16 clean. No new documentation URLs. Still **not run against a real OpenWA server or Google account**.

Before that: 2026-10-26, after WhatsApp through a self-hosted OpenWA gateway (OW: `OpenWA.gs`, `WaPanel.gs` + the WhatsApp page, skill `gas-whatsapp-openwa`, recipe 40) · **Result:** `node tests/run-all.mjs` passed (**393/393 tests**, 0 failed or skipped); all three generated-output checks passed; `node tests/external-links.mjs` **200/200 URLs** answered. New: `tests/openwa.test.mjs` (24 tests against a fake OpenWA server that follows its API specification at v0.25.0: requests, idempotent sends and replays, error mapping without the key, the arrival-order poll with resume and restart, the webhook option, pruning, the panel routes and their safe-sending rules, recipe 40's example run from the Markdown); 35 mutations of the rules, all caught. The page was driven in headless Chrome (open a chat, reply, new chat with confirmation, number not on WhatsApp, refresh, four session states) with no page errors and no sideways scroll at 390 px, and screenshot-checked at 1366 px light and 390 px dark; page-check on a generated app with the page: 16/16 loads clean as owner, editor and viewer; `tools/security-scan.mjs` clean. **Not run against a real OpenWA server or Google account**: the end-to-end check is in recipe 40 ("Test").

Before that: 2026-10-26, after the frontend error work (FE: `UI.errors`, route `client.error`, `tools/page-check.mjs`, skill `gas-frontend-quality`), the page audit fixes (HF) and the mockups that run the hand-written templates' own code (TM), re-run on commit 01dbd78 with a clean working tree · **Result:** `node tests/run-all.mjs` passed (**369/369 tests**, 0 failed or skipped); all three generated-output checks passed; `node tests/external-links.mjs` **197/197 URLs** answered. New in FE/HF/TM: `tests/page-check.test.mjs` (a generated project passes, a broken page is caught), the `client.error` route and `UI.errors` browser tests, the template drift check in `tests/static.test.mjs`; the safety rules were mutation-checked (FE1: 10 mutations; page-check: 9, all caught). page-check swept all 10 blueprints (344 page loads) and an app with every page plus own tables as owner, editor, viewer and customer (152 loads), clean after the fixes; changed pages were screenshot-checked at 1366 px light and 390 px dark. All of this ran in the local emulator and headless Chrome, not on Google.

Before that: 2026-10-26 (first machine), after the sheet intake and legacy migration (SM) and the `gas-clasp` / `gas-security-review` skills with the clasp `create-script` fix (OC) · **Result:** `node tests/run-all.mjs` passed (**362/362 tests** after rebasing onto the second machine's 2026-10-25 work, 0 failed or skipped); all three generated-output checks passed; `node tests/external-links.mjs` **198/198 URLs** answered. OC added a README regression test (`tests/create-app.test.mjs`) and a static check that every kit path a skill names exists. clasp facts were checked against clasp 3.4.1's README, source and `clasp --help` on this machine (no `clasp login`, nothing run against Google). SM details: New: `tests/legacy-migration.test.mjs` (8) and `tests/sheet-intake.test.mjs` (11); each safety rule was broken on purpose and caught (36 mutations). The whole flow was also run by hand on a made-up members sheet (profile → decide → dry run → answers → `create-app` → install → the project's own tests, 6/6). No page or UI changed, so no screenshots. No real Google account was used: `legacyDryRun`/`legacyMigrate` on a real spreadsheet are not verified (`Range.getValues` types are documented; recipe 35 lists how to check).

Before that: 2026-10-25 (second machine), after the web app access work (skill `gas-web-app-access`, app ids in Script Properties, live-check and emulator error pages, `gasRun` hint) · **Result:** `node tests/run-all.mjs` passed (**338/338 tests**, 0 failed or skipped); all three generated-output checks passed; `node tests/external-links.mjs` **188/188 URLs**. The new safety rules were mutation-checked (8 mutations, all caught). The app maker's "Who can open the web app" field was screenshot-checked at 390 px dark and 1366 px light. One real deployment (a user's) was checked from outside, read-only (live-check, curl, headless Chrome with a fresh profile): Google answered a signed-out visitor with HTTP 404 "Sorry, unable to open the file at present." and an unknown id with "Sorry, the file you have requested does not exist." No Google account was signed in, so the pinning code has not run on Google yet.

Before that: 2026-10-23 (late evening, second machine), after the app maker's field options, page icons and table-from-a-spreadsheet (AM6) — 316/316 tests, all three generated-output checks; table editor, page order and spreadsheet dialog screenshot-reviewed at 1366 px light and 390 px dark.

Earlier that evening, after the Studio starter (bd77e19): 311/311 tests (the 10 new ones are `tests/studio-starters.test.mjs`), and `node tests/external-links.mjs` **174/174 URLs** answered. AM6 added no documentation URLs.

On this slower machine the first full run hung. Under the parallel run Chrome needed more than 15 s to start, so the first browser test failed and the other 12 failed at once. The browser that the failed launch had spawned was never killed, so the test process never exited. Run alone, `tests/browser.test.mjs` passed 13/13. `tests/lib/cdp.mjs` now allows 60 s for start-up and kills the browser when a launch fails; the full run then passed.

Earlier on 2026-10-23 (first machine): 301/301, all three generated-output checks, and app maker screenshots reviewed at 1366 px light and 390 px dark.

The app-maker browser tests initially exposed a null `.click()` target in the New project tab test and a `projectSel` temporal-dead-zone error during the app-maker page's deep-link save. After moving the selector initialization before its save closure, both focused tests passed with `node --test --test-name-pattern="App maker on its own page|New project tab" tests/browser.test.mjs`; the full suite then passed.

The detailed per-suite results below are the historical 2026-10-21 run (**204/204 tests, 120/120 documentation URLs**), retained as a breakdown; they are not the current counts. The latest external URL run recorded before this checkpoint was **176/176 reachable** on 2026-10-23. Everything was run locally. **Nothing was run against a real Google account**, so anything that depends on live Google services is listed under [Not verified](#not-verified-needs-a-google-account) instead of being claimed as tested.

## How to reproduce

```powershell
node tests/run-all.mjs
node tools/build-catalog.mjs --check
node tools/build-standalone.mjs --check
node tools/build-standalone-mockups.mjs --check
```

Environment of the current run: Windows, Node.js 24.20.0, Google Chrome (headless, driven over the DevTools protocol by `tests/lib/cdp.mjs`, no npm dependencies). Add `--external` to `node tests/run-all.mjs` to check documentation URLs over the network.

## Results

| Suite | Tests | Result | What it covers |
|---|---|---|---|
| `tests/backend.test.mjs` | 46 | pass | Backend and data templates on in-memory fakes: load order, setupDatabase, validation, formula-injection guard, changed-cell writes, conflicts, row-level access, API envelope, re-entrant locks, webhook inbox, jobs, trigger installer, optional-module combinations, approvals, booking, registration, KPIs, log redaction; Migrations, EventBus + WebhooksOut, DbSharding, SheetsPower, I18n |
| `tests/modules.test.mjs` | 43 | pass | Feature modules and their wiring: any load order, every module in `kitModules_()`, unique routes, declared tables exist, **every mockup action has a server route** (only `projects.list` is demo-only), per-module behaviour including Helpdesk, HR and Events |
| `tests/accounts.test.mjs` | 7 | pass | App-account sign-in: PBKDF2 with salt, iterations and pepper; lockout; reset codes; temporary passwords; sessions (only SHA-256 stored); `AUTH_MODE` and `UNAUTHENTICATED` |
| `tests/create-app.test.mjs` | 14 | pass | The generator: all 9 blueprints load in any order, set up and serve their pages with their branding; only needed files, tables and scopes; option and folder safety; the AI Copilot page brings `AiTools.gs`, `AiClient.gs`, its scope and key; generated `AGENTS.md`, `CLAUDE.md`, `.gitignore` |
| `tests/integrations.test.mjs` | 24 | pass | Razorpay, WhatsApp, Stripe, Shopify, Slack, Twilio, Drive uploads, CSV, Claude structured output, email, failover, Agent API, MCP over stdio, PdfEngine, Gmail/Calendar/Forms sync, OAuth2 PKCE, ExcelBridge, AiTools; **AI copilot routes answer from AiTools and never invent a reply** |
| `tests/playbook.test.mjs` | 11 | pass | Every JavaScript block of `App Script Skills.md`, loaded in reverse order |
| `tests/production-edge-cases.test.mjs` | 13 | pass | Staging sandbox chaos tests: lock contention, 6-minute budget, webhook replays, outages, quota exhaustion, migrations, injection, system tables, redaction, MCP allowlist, rate limits |
| `tests/edge.test.mjs` | 6 | pass | Edge relays in `templates/edge/`: HMAC checks, Slack handshake, relay key, server-sent events |
| `tests/install-skills.test.mjs` | 5 | pass | Skill installer: every agent's folders, links and marked copies, `--dry-run`, `--check`, `--uninstall`, kit reachable through `../google-apps-script/`, foreign and edited folders left alone, no install inside the kit |
| `tests/gas-local.test.mjs` | 12 | pass | Deployment emulator: event object, one-time ContentService URLs (405 on re-POST), reserved `c`/`sid`, templates, access and identity per manifest, `/exec` versions vs `/dev`, `google.script.run` rules, `scripts.run` shapes and codes, time limit, fresh globals and saved data, triggers and clock, fetch fixtures, generated apps end to end, a page in headless Chrome, `live-check` against it |
| `tests/static.test.mjs` | 12 | pass | Builds current; JSON and manifests (plugin, marketplace); **all 28 SKILL.md files follow the Agent Skills format** (standard keys, name rules, description 80–400 chars, ≤ 500 lines, no Claude-only variables or `/gas:` commands, portable kit-root line); every link and anchor resolves; no `innerHTML` with data; no secrets; no top-level cross-file references |
| `tests/browser.test.mjs` | 9 | pass | Mockups at 1366 px light and 390 px dark, catalog and detail pages, standalone bundle, frontend templates, branding contrast, sign-in screens |
| `tests/pages.test.mjs` | 2 (25 pages) | pass | All 25 production pages with the real server modules: no script errors, failed calls, error states or broken values, no horizontal scroll at 390 px, in `google` and `password` sign-in modes |
| `tests/external-links.mjs` (`--external`) | 120 URLs | pass | Every URL in `catalog/src/docs.mjs` (115 keys) and every https link in the Markdown answered 2xx/3xx, including the 19 links added on 2026-10-21 |

## Visual review

Screenshots were taken with `tools/screenshot.mjs` and the test browser and looked at by eye: catalog at 1366 px (light) and 390 px (dark); detail pages for the CRUD table (1366 px), KPI tiles (390 px, dark) and an unsupported pattern (offline PWA); the standalone bundle's Docs tab. The mockups were screenshot-reviewed while they were being designed; in this run they were checked automatically (errors, overflow, mock-data bar) rather than re-reviewed one by one.

## Defects found during validation and fixed

| Area | Problem | Fix |
|---|---|---|
| `templates/frontend/Index.html` | The header comment contained scriptlet syntax. HtmlService evaluates scriptlets even inside HTML comments, so UiKit would have been included a second time inside the comment (and the empty print scriptlet could fail to compile) | Comment rewritten; static test now forbids scriptlets inside comments |
| `UiKit.html` generator | Its header comment contained a literal `include('UiKit')` scriptlet; evaluating UiKit as a template would recurse | Comment rewritten without scriptlet syntax |
| `Jobs.gs` | Docs suggested `JOB_HANDLERS.x = …` from another file, which throws when that file loads before `Jobs.gs` | `APP_JOB_HANDLERS` registry resolved at call time; recipes 10 and 25 updated; test loads the registry first |
| `tools/build-catalog.mjs` | On a clean checkout `--check` reported stale files right after a build (UiKit.html was generated later in the same run) | Generated file counted as present; build is deterministic |
| `UI.icon` | Looked up inherited object keys (e.g. `constructor`) | Own keys only, otherwise the default icon |
| Standalone build | First version escaped `<` to itself (a no-op), which would let embedded `</script>` end the data block | Escapes built from character codes; tag balance checked |
| Catalog browser | Complexity filter clipped in the 270 px filter column; demo label overflowed at 390 px; desktop preview defaulted to 27 % on phones | Wrapping controls; phone-width default on small screens |
| Standalone Docs tab | `#doc/…` links did not open the tab; paths with spaces were not decoded | Route alias and decoding |
| Playbook | Its modules and `templates/` define the same global names; mixing them breaks a project | Warning added to `App Script Skills.md` |
| Page test generator | `String.prototype.replace(pattern, UI_KIT)` collapsed `UI.$$` to `UI.$` because `$$` is an escape sequence in replacement strings | Replaced with function replacer `html.replace(pattern, () => UI_KIT)` |
| `Schemas.gs` | `PageSearch.html` and recipe 03 query `Orders` table, which was missing from `SCHEMAS` | `Orders` schema added to `Schemas.gs` with full validation, searchable and money/date formatting |
| Production pages | With real rows, Analytics showed "Infinity%", Pipeline "NaN%", Payments "1/undefined", and the Dashboard goal a meaningless percentage. The page test passed anyway: the mock fixtures had fields and non-zero values that real data doesn't | Funnel guards a 0 stage; Payments tolerates a missing installment total; Dashboard shows "No goal set". The page test now fails on those words |
| AI Copilot route (`AppRoutes.gs`) | `ai.chat` passed the caller's context in the wrong argument, swallowed errors and answered "Processed request: …" — a made-up reply; the generator left out `AiTools.gs` | Correct call with a summary, `CONFIG` when AI or its allowlist is missing, errors reach the page; generator rule; tests (2026-10-21) |
| Skill text (7 skills) | 14 wrong, outdated or unsourced statements (simple-trigger limits on `doGet`, "1–30 s" `after()`, "<300 ms" acknowledgements, invented provider limits, the old Chat model…) | Corrected against official pages — [research/google-ecosystem-review.md](research/google-ecosystem-review.md) (2026-10-21) |
| `tests/lib/cdp.mjs` | One full run hung for over 30 minutes in `browser.test.mjs`: a CDP command got no reply and had no time limit (not reproduced) | Every command fails after 60 s with its name; closing the browser rejects pending commands |

## Not verified (needs a Google account)

- Deployments, versions and the `/exec` and `/dev` URLs; "Execute as" and access settings; what `Session.getActiveUser()` returns for different account types.
- Triggers firing in Apps Script, trigger ownership, daily runtime and other quotas, LockService under real contention.
- Real Sheets behaviour beyond the fakes: formatting, data validation, very large sheets, `onEdit`/`onChange` events.
- Drive, Calendar and Docs behaviour (uploads, events, PDF export; `pdfFromSheet` uses an undocumented export URL).
- Provider webhooks (Meta/WhatsApp, Razorpay) and how each provider handles the web app's 302 redirect.
- The external-site POST pattern without CORS preflight (`recipes/28`) — a community pattern, not in the official docs.
- Claude and Gemini calls against the live APIs (only the request building and response handling were tested, with fake responses shaped like the documented API).
- Camera, geolocation and clipboard inside the HtmlService iframe.
- **The local deployment emulator is a rehearsal, not a verification:** it reproduces documented behaviour (and a few community-observed details, labelled in its skill) on the same fakes; it says nothing about OAuth consent, quotas, concurrency, real Google services, the IFRAME sandbox or providers' handling of Google's redirect.
- **The skills inside agents other than Claude Code:** the installer is tested on each agent's documented folders, but Codex, Antigravity, Gemini CLI, Cursor and Copilot were not run; `.claude-plugin/marketplace.json` was not run through `claude plugin validate`.
- `tools/live-check.mjs` was run only against the emulator; a real check needs your `/exec` URL.
- **The 1.5.0 Workspace/platform skills are advisory and name their own unverified facts:** Workspace add-on triggers and Card Service rendering inside Gmail/Calendar/Drive/Editors; Google Chat app handlers and the Chat-API deployment-id connection; Admin SDK Directory/Reports operations, their exact quotas and the admin privileges each needs; advanced-service subset coverage; BigQuery/JDBC/Cloud SQL throughput; developer-metadata search at scale. Each skill labels these "Unverified (needs a real account)"; none was exercised against a live Google account or host app.

## Limits of these checks

- **Fakes model documented behaviour**; they are not Google's implementation. A passing test means the logic is right under those assumptions.
- **Mockups and production pages:** Mockups in `mockups/` use an in-browser mock server. Since 2026-10-19 every action they call has a matching server route in `templates/modules/` (only `projects.list` stays mock-only). The 25 production pages in `templates/frontend/pages/` drop mock fixtures and are tested end-to-end against real server modules in `tests/pages.test.mjs` on in-memory Google service fakes via the Chrome DevTools Protocol.
- **Module features that depend on live services** are tested only on fakes: WhatsApp sends and status webhooks (campaigns, reminders), Razorpay payment links, Calendar event deletion, the two settings connection tests (Graph API phone-number lookup, Razorpay payments list), MailApp quota numbers.
- **Browsers:** only Chromium (Chrome) was automated. Firefox and Safari were not tested.
- **Accessibility:** keyboard paths, labels and focus handling were built in and spot-checked; no screen-reader test and no automated contrast audit were run in this pass.
- **External link check** proves the pages respond, not that their content still matches what the kit says. Facts were verified against those pages on 2026-10-17; quotas and APIs change.
- **Research documents:** `research/sources.md` labels claims as Documented, Kit convention, Community pattern or Unverified. The product descriptions in `research/market-patterns.md` were **not re-verified on vendor sites** on this date (the file says so).
- **Sample data** is generated: names are fictional, emails use reserved example domains, phone numbers use the fake `9100000xxxxx` range. No real customer data or credentials were used.
