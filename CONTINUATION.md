# Continuation — where to pick up

This file is the hand-off between Claude sessions and accounts. It is **rewritten at every checkpoint**, so the newest version always says exactly where work stopped and what to do next.

**Why checkpoints and not "at the end":** Claude cannot see how much usage quota is left and gets no warning before a session stops. So the rule (in [AGENTS.md](AGENTS.md#8-checkpoints-and-hand-off)) is to update this file after every finished step, before any long step, and whenever the user asks for a hand-off. Whatever the last checkpoint says is the truth; anything after it may be half-done — re-run the tests to find out.

---

## Resume prompt

Copy everything in the box into a new session (any account) opened in the kit folder. In Claude Code, `AGENTS.md` is loaded automatically and points here, so "continue the work in CONTINUATION.md" is also enough.

```text
Continue the work on the Google Apps Script Visual Skills Kit in D:\Wellness Vibe Automation\google-apps-script-skills.
You have no memory of earlier sessions. Read, in order: CONTINUATION.md (current task and exact next step),
AGENTS.md (rules), MEMORY.md (facts and lessons), CONTEXT.md (background). Never edit the parent folder's
"App Script Skills.md" or anything in backup/.
First verify the state: `node tests/run-all.mjs`, `node tools/build-catalog.mjs --check`,
`node tools/build-standalone.mjs --check`, `node tools/build-standalone-mockups.mjs --check`. If the results differ from CONTINUATION.md, the last session stopped
mid-step: find and finish or revert that step before anything else, and tell me what you found.
Then continue from "Next step" in CONTINUATION.md. Update CONTINUATION.md at every checkpoint (AGENTS.md section 8).
When you stop, tell me what was done, test results, and what is next.
```

---

## Current state

| | |
|---|---|
| Last checkpoint | 2026-10-20 — **per-page standalone build added** (`tools/build-standalone-mockups.mjs` → `dist/standalone/`: 26 mockups + Index/Sidebar template previews + gallery). Verified by headless render; new `--check` test added. (1.5.0 remains complete.) |
| Tests | **154/154 pass** (`node tests/run-all.mjs`, 2026-10-19). External docs: **97/97 URLs ok** (`--external`). |
| Builds | **Rebuilt and `--check` clean** — catalog (89 components, 96 doc links) and standalone bundle both up to date. |
| Other sessions | none running at last check |

> **Environment note (2026-10-19):** Node.js was initially **not installed** on this machine (`C:\Users\…\Downloads\…`), so batches 4–7 were first written and checked by static inspection. Node 24.20.0 was then installed via `winget install OpenJS.NodeJS.LTS --scope user` (portable, at `%LOCALAPPDATA%\Microsoft\WinGet\Packages\OpenJS.NodeJS.LTS_*\node-v24.20.0-win-x64\node.exe`; **not on PATH in a fresh shell — prepend that dir or open a new terminal**), and the full gate was run green: catalog build + `--check`, standalone build + `--check`, `tests/run-all.mjs` 154/154, `--external` 97/97. Batch 5–6 facts were WebFetch-verified against official Google pages before writing (see "Decisions").

## Current task

**General app: company branding, sign-in accounts (ID + password), app blueprints, and 12 new skills**

User request (2026-10-19): "build all" of the suggested skills (blueprints, Workspace add-ons, Docs/Drive automation, Gmail automation, advanced services, data at scale, Sheets power features, Chat apps, Workspace admin, migration, plus provider adapters in gas-api-integrations); "make it like a general app structure so a new user can change the names, logo and similar details for their company"; "add functions to add users to the app with their ID/password, an auth system"; "create skills for this also".

### Batches

| # | Work | Status |
|---|---|---|
| 1 | **Branding.** `templates/backend/Branding.gs` (`getBranding_()`: app name, company, address, tax id, logo, colour, locale, currency, support email; Script Properties over `APP.BRAND` defaults; cached). Settings.gs allowlist + `branding.uploadLogo` (only when DriveFiles.gs is present). WebApp.gs boot `brand` + titles. `UI.brand.apply()` (accessible colour variants) and `UI.format` locale/currency defaults in `mockups/shared/ui.js`; AppShell + mockup shell show logo/name; `KitShell.brand()`; replace hard-coded 'en-IN'/'INR'/"Kit Wellness" in page logic; Settings mockup "Branding" section with live preview. Tests. | done — also fixed: AppShell read boot data in <head> (empty nav in every generated page); pages test now checks nav + branding |
| 2 | **Sign-in accounts.** `templates/modules/Accounts.gs` (`_Credentials`, `_Sessions`; PBKDF2-HMAC-SHA256 on `Utilities.computeHmacSha256Signature` + pepper; lockout; reset codes by email; admin temp passwords; session revoke). `api(action, payload, token)`; `Auth.context(token)`; `AUTH_MODE` google/password/both; error code `UNAUTHENTICATED`. Client: `UI.session` + gate in `gasRun`, `UI.signIn()` screen (sign in, forgot, reset, forced change); AppShell gate + account menu; user-management mockup: sign-in method, set/reset password, unlock, sessions; new mockup `admin/sign-in.html`. Tests (modules + pages). | done — Accounts.gs + tests/accounts.test.mjs (7), password-mode production page test, sign-in + users mockup browser tests; min password length 15 (NIST SP 800-63-4) |
| 3 | **Blueprints + generator.** `tools/lib/blueprints.mjs` (starter, crm, services-booking, inventory-orders, approvals, events) and `tools/create-app.mjs` (name, company, colour, logo, auth mode, blueprint → clasp-ready folder with only the needed modules, tables, pages). `tests/create-app.test.mjs` loads each generated project in the VM. | done — tools/lib/kit-graph.mjs, blueprints.mjs, create-app.mjs, tools/create-app.mjs; APP.HOME_PAGE; tests/create-app.test.mjs (9) |
| 4 | **Skills for this task:** `gas-app-blueprints`, `gas-app-branding`, `gas-user-accounts` (+ recipes 30–32). | done & verified (3 SKILL.md, wired; part of 154/154) |
| 5 | **Workspace skills:** `gas-workspace-addons`, `gas-docs-drive-automation`, `gas-gmail-automation`, `gas-chat-apps`, `gas-workspace-admin` — facts verified on official pages (WebFetch), URLs into `catalog/src/docs.mjs` + `research/sources.md`. | done & verified — 5 SKILL.md; 8 DOC keys; routed + README; 97/97 external URLs ok |
| 6 | **Platform skills:** `gas-advanced-services`, `gas-data-scale`, `gas-sheets-power`, `gas-migration`; provider-adapter section in `gas-api-integrations`. | done & verified — 4 SKILL.md + provider-adapter section; 3 DOC keys; routed + README; static floor → 26 (154/154) |
| 7 | **Wiring and docs:** SKILL.md routing, README, plugin.json, USER-GUIDE (customise name/logo, add users), PROJECT-STRUCTURE, catalog components for the new mockups, CHANGES 1.5.0, MEMORY, VALIDATION-REPORT; builds + full tests + screenshots (1366 light / 390 dark). | docs done: SKILL.md routing, README (26), plugin.json → 1.5.0/26, USER-GUIDE §6 (blueprint/branding/accounts), PROJECT-STRUCTURE (Branding/Accounts rows + generator note), CHANGES 1.5.0, MEMORY counts+lesson. Catalog components for branding/sign-in **already existed** (batches 1–2); batches 5–6 added **no mockups** so none needed. Builds rebuilt + `--check` clean; 154/154 tests; 97/97 external URLs. VALIDATION-REPORT refreshed with the real per-suite counts (backend 41, modules 40, accounts 7, create-app 9, integrations 11, playbook 11, edge 13, static 11, browser 9, pages 2) and the new skills' unverified items. Nothing outstanding except screenshots (no pages changed this task). |

### Next step

**The 1.5.0 task is complete and verified** (builds rebuilt, 154/154 tests, 97/97 doc URLs). Nothing is outstanding for it except the optional polish of refreshing `VALIDATION-REPORT.md` with these numbers (not blocking).

The remaining work is the carried-over backlog in [MEMORY.md](MEMORY.md#open-items-and-ideas), none of which this session could do: **verify on a real Google account** (deployments/`/exec`, triggers & quotas, Drive/Calendar/Docs-PDF, provider webhooks, the CORS pattern, and now also add-on/Chat/Admin-SDK behaviour — the new skills mark these "Unverified"); a scheduled external-link check; the quarterly API-version review; and the "mockup → project" wizard idea.

### Decisions made in this task

- **Branding storage:** Script Properties (`SETTING_*`), falling back to `APP.BRAND` in Config.gs (what `tools/create-app.mjs` writes). Logo = an https URL (no extra OAuth scope) or, when DriveFiles.gs is in the project, an uploaded PNG/JPEG/WebP ≤ 50 KB (no SVG) served as a data URI from CacheService. Brand colour is adjusted on the client to keep 4.5:1 text contrast in light and dark themes.
- **Password accounts are optional.** `AUTH_MODE` defaults to `google` (current behaviour unchanged). Login ID = the `_Users` email (optional username later); identity and roles stay keyed by email so Db/ownRows rules are unchanged.
- **No cookies in HtmlService**, so the session token lives in the iframe's sessionStorage ("remember me" → localStorage) and `gasRun` sends it as `api()`'s third argument. Page HTML in password mode is served to anyone (it contains no data); every route still enforces roles. The sign-in screen is an overlay inside each page (no top-level navigation needed); page `gasRun` calls wait for it.
- **Hashing:** Apps Script has no bcrypt/scrypt/Argon2; PBKDF2-HMAC-SHA256 is built on `Utilities.computeHmacSha256Signature`. The iteration count is stored per hash so it can be raised later; the default is a kit convention, measured with `measurePasswordHashing()`, and is documented as below OWASP's recommendation. A pepper in Script Properties keeps sheet-only editors from cracking `_Credentials` offline.
- **Batch 5 facts (WebFetch-verified 2026-10-19, before writing):** Workspace add-ons use Card Service and an `addOns` manifest with per-host homepage/contextual triggers; Editor add-ons are the older type and Google says to upgrade Gmail/Editor add-ons to Workspace add-ons (`addonsOverview`, `gmailAddonManifest`). Gmail contextual triggers currently support only `unconditional` criteria. Chat apps built in Apps Script implement `onMessage`/`onAddToSpace`/`onRemoveFromSpace`/`onCardClick` and connect via the Chat API config using the head deployment id (`chatAppsScript`). Advanced services confirmed to exist with symbols `AdminDirectory`, `AdminReports`, `Gmail`, `Docs`, `Slides`, each "must be enabled before use". Anything quota/privilege-specific is marked **Unverified (needs a real account)** inside each skill, per rule #1 — do not upgrade those to fact without a live check.
- **Batch 5 skills are advisory (host integrations), not new kit templates/mockups.** They point back to existing kit code where it helps (`Reports.gs`, `DriveFiles.gs`, `Messaging.gs`, modules/routes, `Auth`) and are deliberately prose-only (no markdown links) so the link checker has nothing new to resolve. No catalog component was added for them (batch 7 decides whether any mockup/component is warranted).

## After this task

From [MEMORY.md](MEMORY.md#open-items-and-ideas): verify on a real Google account (needs the user), scheduled external-link check, quarterly API version review, "mockup → project" wizard idea.

## Checkpoint log

| When | Checkpoint |
|---|---|
| 2026-10-19 | Previous task done: server routes for every mockup action (10 feature modules, 113/113) — details in CHANGES.md 1.2.0. |
| 2026-10-19 | Production pages generated and tested end-to-end (21 pages, 116/116 tests) — details in CHANGES.md 1.3.0. |
| 2026-10-19 | Safe Staging Sandbox & Production Edge-Case Testing Suite complete (129/129 tests passing; CLI `tools/sandbox.mjs`; Recipe 29; docs updated) — details in CHANGES.md 1.4.0. |
| 2026-10-19 | Page test catches undefined/NaN/Infinity text; fixed Analytics, Pipeline, Payments, Dashboard goal; CDP command timeout (129/129) — details in CHANGES.md 1.4.1. |
| 2026-10-19 | Batch 4 skills (blueprints, branding, user-accounts) found already written and fully wired; verified by static inspection (no Node on this machine, so no tests/builds run). Next: install Node, re-verify, then batch 5. |
| 2026-10-19 | Batch 5 done at source level: 5 Workspace skills written (facts WebFetch-verified), 8 DOC keys added to docs.mjs + sources.md, routed in SKILL.md + README, static-test floor → 22. Builds/tests still pending (no Node). Next: install Node, rebuild + test, then batch 6. |
| 2026-10-19 | Batches 6–7 done at source level: 4 platform skills + provider-adapter section (3 DOC keys); plugin.json 1.5.0/26, CHANGES 1.5.0, MEMORY, USER-GUIDE, PROJECT-STRUCTURE updated; static floor → 26. All 26 skills + routing + docs.mjs statically verified. **Single remaining gate: Node rebuild + `tests/run-all.mjs`.** |
| 2026-10-19 | **1.5.0 complete.** Installed Node 24.20.0 (winget, user scope); rebuilt catalog + standalone (`--check` clean); `tests/run-all.mjs` 154/154; `--external` 97/97. All seven batches done and verified. Remaining = carried-over live-account backlog only. |
| 2026-10-19 | Consistency sweep: fixed stale current counts in README (17→26 skills ×3) and CONTEXT "Current state" (→26 skills, 89 components, 96 doc links, 26 mockups, 32 recipes, 154 tests, 97 URLs, dated 2026-10-19). Historical counts in CHANGES/MEMORY session logs left as dated records. Rebuilt bundle; builds `--check` clean; full suite was 154/154 green before this log line. |
| 2026-10-20 | **Standalone per-page build.** New `tools/build-standalone-mockups.mjs` → `dist/standalone/` (26 self-contained mockups with shared assets inlined; `templates/Index.html` + `Sidebar.html` as mock-backed previews — scriptlets resolved, `mock.js` + a `google.script`→`MockServer` stub injected; `index.html` gallery). Headless-verified: SPA dashboard/customers/jobs + sidebar all populate, 0 page errors. Added a `--check` + self-containment test to `tests/static.test.mjs`; CHANGES (Unreleased), MEMORY, AGENTS (commands + sources tables) updated; bundle rebuilt. Full suite green. |
| 2026-10-20 | Review of all 34 `.gs` + 26 frontend HTML + 26 mockups + 4 shared JS (DOM injection, scriptlet escaping, Date/UTC, getValue-in-loop, loose equality, empty catch, lock/sleep safety, parseInt radix, var, JSON.parse robustness, div-by-zero, page error handling) and a deep read of `Accounts.gs` crypto. Code was clean; the only change: hardened two raw `JSON.parse` of *kit-written cache values* (`Auth.users_` — on every request path; `Payments.paylink`) to `safeJsonParse_(…, null)` with fall-through, so a corrupt cache entry self-heals instead of throwing. Behaviour otherwise unchanged. Re-ran full suite: 154/154. |
