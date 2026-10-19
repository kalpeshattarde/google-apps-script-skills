# Validation report

**Date:** 2026-10-19 (first run 2026-10-17) · **Kit:** google-apps-script-skills · **Result:** all automated checks passed (**154 of 154 tests** and **97 of 97 documentation URLs reachable**, both on 2026-10-19, after the 1.5.0 release — branding, sign-in accounts, blueprints and 12 new skills).

Everything below was run on a local machine. **Nothing was run against a real Google account**, so anything that depends on live Google services is listed under [Not verified](#not-verified-needs-a-google-account) instead of being claimed as tested.

## How to reproduce

```powershell
node tests/run-all.mjs --external
```

Environment of this run: Windows 11, Node.js 24.20.0, Google Chrome (headless, driven over the DevTools protocol by `tests/lib/cdp.mjs`, no npm dependencies).

## Results

| Suite | Tests | Result | What it covers |
|---|---|---|---|
| `tests/backend.test.mjs` | 41 | pass | Backend and data templates on in-memory fakes of SpreadsheetApp, LockService, CacheService, PropertiesService, ScriptApp triggers, UrlFetchApp, Session: load order (files reversed and shuffled), `setupDatabase`, validation, formula-injection guard, changed-cell writes, conflicts, bulk ops, uniqueness, row-level access, `sheet.selection`, API envelope, re-entrant locks, BUSY, phone normalisation, date parsing in the project time zone, CSV export, HTTP retry rules, webhook inbox, Meta verification, jobs (progress, time budget, retries, cancel, `APP_JOB_HANDLERS` loaded before `Jobs.gs`), trigger installer, core templates with every combination of the optional modules (Http, Jobs, Triggers, Webhook) left out and `files.*` answering `CONFIG` without `DriveFiles.gs`, approvals, booking, public registration, KPIs, log redaction |
| `tests/modules.test.mjs` | 40 | pass | Feature modules (`templates/modules/`) and their wiring: module files load in any order; every module is listed in `kitModules_()`; route keys unique; every table a module declares exists in `SCHEMAS`; **every action any mockup calls has a server route** (only `projects.list` is demo-only); triggers skip handlers that are not in the project; usage counters. Per module: Ops (exact email quota, measured kit trigger time, URL Fetch not invented), Payments (summary maths, manual payment validation and audit, one reminder per day with consent-based channel and rollback, bulk reminder job, payment links scoped to the customer, overdue trigger), People (last-admin guard, permission matrix from SCHEMAS, server-time check-in), Settings (allowlist, write-only secrets never returned or logged, connection tests), Notifications (own rows only, prefs per user in a sheet, unsafe links dropped, pruning), Portal (own data only, 24-hour cancel rule, calendar cleanup), Inventory (stock under the lock, no negatives, formula kept, low-stock alerts), Analytics (dataset allowlist, joins, dashboard numbers against hand-computed values, scheduled reports with escaped HTML and owner re-check), Campaigns (consent + phone, daily limit, paced job with one row per recipient, email fallback, webhook-based delivered/read, scheduled start without kick triggers), Forms (validated versioned definitions, `schemaFor` + `Validate.record`) |
| `tests/accounts.test.mjs` | 7 | pass | App-account sign-in (`Accounts.gs`): PBKDF2 hash/verify with per-hash salt and iterations and a pepper; wrong-password lockout and identical replies for unknown accounts; emailed reset codes (expiry, attempt cap, rate limit); admin temporary passwords and forced change; session tokens (only SHA-256 stored, expiry, revoke); `AUTH_MODE` google/password/both and the `UNAUTHENTICATED` contract |
| `tests/create-app.test.mjs` | 9 | pass | The new-app generator (`tools/create-app.mjs`): each blueprint (starter, crm, services, inventory, approvals, portal) produces a project that loads in the VM; only the needed modules, tables, pages and OAuth scopes are copied; `APP.NAME`/`APP.BRAND`/`APP.AUTH_MODE`/`APP.HOME_PAGE` written; `Accounts.gs` included only when sign-in isn't Google-only; scopes follow the pages (no Calendar/Drive/URL-Fetch unless a page needs it) |
| `tests/integrations.test.mjs` | 11 | pass | Razorpay signatures and settlement, WhatsApp request shape and statuses, Drive upload allowlist and magic bytes, CSV import, Claude structured-output request and refusal handling, email escaping and quota, WhatsApp→email failover, Agent API (key, allowlist, rate limit), MCP bridge over stdio |
| `tests/playbook.test.mjs` | 11 | pass | Every JavaScript block of `App Script Skills.md` (v2 playbook), loaded in reverse order on the same fakes |
| `tests/production-edge-cases.test.mjs` | 13 | pass | Production edge cases and chaos testing in isolated sandbox: lock contention, nested re-entrant locks, 6-minute job budget pause & resumption, webhook malformed JSON resilience, webhook replay deduplication, Razorpay signature and status verification, upstream HTTP 503 retry and 4xx fail-fast, email quota depletion & messaging fallback, schema migration preserving custom user columns and formulas, formula injection defenses, system table isolation, secret credential log redaction, MCP table allowlist, viewer role write protection, and rate limiting |
| `tests/static.test.mjs` | 11 | pass | Generated files are current (`build-catalog --check`, `build-standalone --check`); catalog JSON valid; every mockup referenced by the catalog exists; plugin manifest and all 26 SKILL.md files valid (name matches folder, description 80–1024 chars, body present, root `SKILL.md` routes to all 26 in both directions and `README.md` lists all 26); **every relative link in all Markdown and HTML files resolves**; every `#anchor` link into Markdown matches a heading; no `innerHTML`/`insertAdjacentHTML`/`document.write` with data (two documented static-markup sinks allowed); templates only force-print `include()` and have no scriptlets inside HTML comments; no API keys, tokens or private keys; mockup emails only on reserved example domains; no top-level cross-file references in `.gs` |
| `tests/browser.test.mjs` | 9 | pass | All 26 mockups at 1366 px light and 390 px dark: no script errors, no horizontal overflow, mock-data bar present. Catalog browser: search, empty state, category/context filters, filter chips, clear, theme switch, all tabs, deep link. Detail page: all 10 questions, demo frame, device widths, prompt generator (placeholders filled), copy feedback, unknown id, pattern without mockup. Standalone bundle: in-page detail, link between mockups through the frame bridge, docs rendering, HTML/`javascript:` probes in Markdown stay inert. `templates/frontend`: Index + App and Sidebar rendered against the mock server (dashboard, customer search, create via drawer, jobs, no-role screen, hostile `<img onerror>` sheet data rendered as text, 390 px and 300 px widths) |
| `tests/pages.test.mjs` | 2 (21 pages) | pass | All 21 pre-generated production pages (`Page<Name>.html`) rendered with `AppShell.html`, `UiKit.html`, boot JSON and an in-memory Apps Script VM stubbing `google.script.run` via CDP bridge: zero uncaught JavaScript errors, zero failed API envelopes, zero `.error-state` DOM nodes, no `undefined`/`NaN`/`Infinity`/`Invalid Date`/`[object Object]` in page text (a field the page reads but the route doesn't send), and zero horizontal scroll overflow at 390 px — checked in the default (`google`) auth mode and again in `password` mode (the sign-in gate renders and holds `gasRun` until signed in) |
| `tests/external-links.mjs` (`--external`) | 97 URLs | pass | Every official documentation URL in `catalog/src/docs.mjs` (96 keys) and every https link in the kit's Markdown responded with 2xx/3xx — includes the 11 links added for the 1.5.0 Workspace/platform skills |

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
- **The 1.5.0 Workspace/platform skills are advisory and name their own unverified facts:** Workspace add-on triggers and Card Service rendering inside Gmail/Calendar/Drive/Editors; Google Chat app handlers and the Chat-API deployment-id connection; Admin SDK Directory/Reports operations, their exact quotas and the admin privileges each needs; advanced-service subset coverage; BigQuery/JDBC/Cloud SQL throughput; developer-metadata search at scale. Each skill labels these "Unverified (needs a real account)"; none was exercised against a live Google account or host app.

## Limits of these checks

- **Fakes model documented behaviour**; they are not Google's implementation. A passing test means the logic is right under those assumptions.
- **Mockups and production pages:** Mockups in `mockups/` use an in-browser mock server. Since 2026-10-19 every action they call has a matching server route in `templates/modules/` (only `projects.list` stays mock-only). The 21 production pages in `templates/frontend/pages/` drop mock fixtures and are tested end-to-end against real server modules in `tests/pages.test.mjs` on in-memory Google service fakes via the Chrome DevTools Protocol.
- **Module features that depend on live services** are tested only on fakes: WhatsApp sends and status webhooks (campaigns, reminders), Razorpay payment links, Calendar event deletion, the two settings connection tests (Graph API phone-number lookup, Razorpay payments list), MailApp quota numbers.
- **Browsers:** only Chromium (Chrome) was automated. Firefox and Safari were not tested.
- **Accessibility:** keyboard paths, labels and focus handling were built in and spot-checked; no screen-reader test and no automated contrast audit were run in this pass.
- **External link check** proves the pages respond, not that their content still matches what the kit says. Facts were verified against those pages on 2026-10-17; quotas and APIs change.
- **Research documents:** `research/sources.md` labels claims as Documented, Kit convention, Community pattern or Unverified. The product descriptions in `research/market-patterns.md` were **not re-verified on vendor sites** on this date (the file says so).
- **Sample data** is generated: names are fictional, emails use reserved example domains, phone numbers use the fake `9100000xxxxx` range. No real customer data or credentials were used.
