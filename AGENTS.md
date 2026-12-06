# Working on this kit — rules for agents and contributors

> **Starting a session?** Read [CONTINUATION.md](CONTINUATION.md) first — it says what is in progress and the exact next step. Keep it current while you work (section 8).

Instructions for AI coding agents (Claude Code, Codex, Cursor, others) and people who **change the kit itself**. To *use* the kit in an Apps Script project, start from [SKILL.md](SKILL.md) instead. Background and decisions: [CONTEXT.md](CONTEXT.md). Durable facts and lessons: [MEMORY.md](MEMORY.md).

## 1. Ground rules

1. **No invented facts.** Every Apps Script API, quota or compatibility claim must come from an official page. Add the URL to `catalog/src/docs.mjs` and the fact to [research/sources.md](research/sources.md) with a status label (Documented / Kit convention / Community pattern / Unverified). If you can't verify it, say "unverified" where you use it.
2. **No real data, no secrets.** Mock people use `example.com` emails and placeholder phone numbers from `MockData` in `mockups/shared/mock.js`. Never commit keys, tokens, spreadsheet ids of real files, or customer data.
3. **Mockups are mockups.** Never label a static page as a working integration. Keep the "STATIC MOCKUP" dev bar and the browser's "Mock data only" labels.
4. **Original work only.** Don't copy designs, templates, text or assets from commercial products.
5. **Don't report a test as passed unless you ran it**, and say what you couldn't run.
6. **Keep the backup.** `backup/App Script Skills.original.md` and the parent folder's `App Script Skills.md` are never edited.
7. **Smallest change that works.** Preserve working behaviour; justify removals.

## 2. Commands

Node.js 22+. Run from the kit root.

| Command | What it does |
|---|---|
| `node tools/build-catalog.mjs` | Validates `catalog/src`, then writes `catalog/*.json`, `reference/*.md`, `previews/catalog-data.js`, `templates/frontend/UiKit.html`, and the production pages `templates/frontend/pages/Page*.html` + `KitPages.gs` (from the mockups), plus `SKILL-CATEGORIES.md`, `catalog/skills.json`, `reference/skills.md` and the skills data inside `SkillPanel.gs` (+ its mirror) and `mockups/navigation/skills-panel.html` (from `catalog/src/skills.mjs`), plus the UI theme starters (`starter-NN-*.html`), `ThemeStudio.html` generated blocks, and `reference/ui-ux-templates-guide.md` (from `theme-tokens.css`) |
| `node tools/build-catalog.mjs --check` | Exit 1 if any generated file is stale or a reference is broken |
| `node tools/build-standalone.mjs` | Writes `dist/gas-kit-standalone.html` (catalog + mockups + docs in one file) and `dist/gas-app-maker.html` (the app maker alone) |
| `node tools/build-standalone.mjs --check` | Exit 1 if either file is missing or stale |
| `node tools/build-standalone-mockups.mjs` | Writes `dist/standalone/` — one self-contained HTML per mockup, plus `templates/Index.html` & `Sidebar.html` as mock-backed previews, plus an `index.html` gallery. Run `build-catalog` first (it regenerates `UiKit.html`, which the template previews inline) |
| `node tools/build-standalone-mockups.mjs --check` | Exit 1 if any file in `dist/standalone/` is missing or stale |
| `node tests/run-all.mjs` | Unit, integration, static and headless-browser tests in one run (`--external` adds a network check of the documentation URLs) |
| `node --test "tests/*.test.mjs"` | The test files directly (quote the glob on Windows) |
| `node tools/screenshot.mjs <page.html> <out.png> [width] [height] [light\|dark] [full]` | Screenshot a page with local Chrome/Edge (headless) |
| `node tools/install-skills.mjs --agent <claude\|codex\|antigravity\|gemini\|cursor\|copilot\|all>` | Install the skills where each agent looks (`--scope project`, `--mode copy`, `--check`, `--uninstall`, `--dry-run`); never inside the kit ([AGENT-SETUP.md](AGENT-SETUP.md)) |
| `node tools/gas-local.mjs serve --project <app>` | Local deployment emulator for an app project (dashboard `/__gas/`; `deploy`, `deployments`, `run <fn>`) — recipe 33 |
| `node tools/sheet-intake.mjs profile <file.xlsx\|.csv>` | Column dictionary from an uploaded sheet; then `decide`, `check`, `report`, `answers` (→ `create-app --answers`), `fake`, `dry-run`, `install --project <app>` — recipe 39. Never writes into the kit |
| `node tools/page-check.mjs --project <app> [--as owner,editor,viewer]` | Opens every page of an app project through the local emulator in headless Chrome, as each role, at 1366 px light and 390 px dark: script errors, failed calls, error boxes, sideways scroll, broken text (exit 1), accessibility and set-up warnings — skill `gas-frontend-quality` |
| `node tools/live-check.mjs --url <…/exec>` | Read-only check of a real deployment from outside (`--post` runs `doPost` for real: ask first) |
| `node tools/understand-project.mjs <folder> [--out report.md --json graph.json --html dashboard.html --compare old.json]` | Heuristic source map: Markdown/Mermaid, graph JSON, offline dashboard, snapshot comparison; `--exclude a,b` skips extra path fragments. Keep outputs outside the scanned project |
| `npm run validate` | Validates `apps/`, manifests, security rules, shared framework sync, and template safety (`0 error(s)`) |
| `npm run shared:sync` / `npm run shared:check` | Syncs `shared/kit/` and `shared/ui/` into all 30 consolidated apps under `apps/` (`shared:check` verifies parity) |
| `npm run test:tools` / `npm run test:apps` | Runs validator/migration/packaging tool tests (`tools/tests/`) and per-app suites across `apps/` |
| `node tools/build-localindex.mjs <app>` | Rebuilds an app's offline interactive `localindex.html` preview after changing `apps/<app>/src/` |

Run both builds and the tests before you finish any change that touches their inputs.

## 3. Sources of truth — edit these, never the generated files

| Generated file | Edit instead |
|---|---|
| `catalog/*.json`, `reference/*.md`, `previews/catalog-data.js` | `catalog/src/components.mjs`, `mapping.mjs`, `capabilities.mjs`, `integrations.mjs`, `docs.mjs` |
| `templates/frontend/UiKit.html` | `mockups/shared/ui.css`, `ui.js`, `charts.js` |
| `templates/frontend/pages/Page*.html`, `KitPages.gs` | the page's mockup (`PAGE_SPECS` in `tools/lib/pages.mjs` names it) and `tools/lib/pages.mjs` |
| Skills list and prompt in the browser | `skills/*/SKILL.md` frontmatter, `skills/gas-ui-ux-builder/feature-prompt-template.md` |
| `dist/gas-kit-standalone.html`, `dist/gas-app-maker.html` | `previews/` (app maker: `app-maker.html`, `project.js`, `brief.js`, `planner.js`), `mockups/`, the Markdown docs |
| `dist/standalone/**` (per-page standalone build) | `mockups/**`, `mockups/shared/*`, `templates/frontend/*.html`, and the mock harness in `tools/build-standalone-mockups.mjs` |
| Day 6 `sharable-app-templates/examples/day-06-gst-invoicing-quote-to-cash/{Index.html,Math.gs,UiKit.html}` | `mockups/business/invoice-quote-to-cash.html` (markup, style, PAGE LOGIC), `mockups/shared/quote-cash.js` (arithmetic), shared kit UI; generated by `tools/lib/quote-cash-template.mjs` through `build-catalog` |
| `SKILL-CATEGORIES.md`, `catalog/skills.json`, `reference/skills.md`, the generated block in `templates/sharable-app-templates/core/SkillPanel.gs`, both mirrors in `sharable-app-templates/core/` (`SkillPanel.gs`, `SkillPanel.html`), the MOCK data in `mockups/navigation/skills-panel.html` | `catalog/src/skills.mjs` (categories, when/how, key files, prompts) and each `skills/*/SKILL.md` frontmatter; the hand-written parts of `SkillPanel.gs`, `SkillPanel.html` and the mockup outside the markers (generator: `tools/lib/skills-catalog.mjs`) |
| UI options `templates/sharable-app-templates/ui-options/{starter-*.html,ThemeStudio.html}` generated blocks, `reference/ui-ux-templates-guide.md` | `templates/sharable-app-templates/ui-options/theme-tokens.css`, `ThemeStudio.html` outside markers, `tools/lib/theme-options.mjs` (generator: `themeOutputs` through `build-catalog`) |
| `apps/<id>/src/Code.gs` (`// MODULE:` framework blocks) & `Index.html` shared theme block | `shared/kit/`, `shared/ui/` (run `npm run shared:sync` to sync into all 30 consolidated apps) |

## 4. Code conventions

### Apps Script (`.gs`)

- **No top-level code that reads another file's globals.** Files share one scope and load in file order. No `class X extends Y` across files (use factories like `httpError_`), no `const A = B.c` at top level, no `REGISTRY.x = …` from another file. Registries are object literals looked up at call time with `typeof` guards (`APP_ROUTES`, `APP_JOB_HANDLERS`, `getWebhookSources_`). The load-order test in `tests/backend.test.mjs` enforces this.
- Private helpers end with `_`. Public top-level functions are only: `api`, `doGet`, `doPost`, `include`, menu actions, trigger handlers, setup functions, functions a manifest names (add-on, Chat, Studio and connector callbacks; macros) and pure custom functions (`templates/sheets/`). Each must be harmless to call: any public function is reachable from the app's pages through `google.script.run`, so ones that read or write data go through `api()`/`Auth.context()` as the active user.
- New server actions are routes (`{ role, handler }`) in `API_ROUTES` (core) or `APP_ROUTES` (domain), never new public functions.
- Throw `AppError(code, message, details)` with codes in use: `VALIDATION`, `NOT_FOUND`, `FORBIDDEN`, `CONFLICT`, `BUSY`, `CONFIG`, `RATE_LIMIT`, `UPSTREAM`, `UNAUTHENTICATED` (password sign-in: sign in, or sign in again). Unknown errors reach clients as `INTERNAL` with a request id.
- Return client-safe values (`toClientSafe_`, ISO date strings). Never return `Date` objects through `google.script.run`.
- Writes inside `Db.withLock_`; no HTTP calls or sleeps under a lock; leases for long work.
- Untrusted strings to sheets go through validation and `sanitizeCellValue_`; HTML built on the server uses `escapeHtml_`.
- Secrets via `getSecret_('NAME')` (Script Properties). Document every new property in the module header.
- JSDoc on public module functions; comments explain *why*, citing the platform rule.

### HTML / client JavaScript

- Build DOM with `UI.h(...)`; text via `textContent`. No `innerHTML`, `insertAdjacentHTML` or `outerHTML` with data. Scriptlets: `<?= ?>` for values, `<?!= ?>` only for `include()` of your own files.
- Every server call: `gasRun(action, payload)` with loading, empty, error and success states; disable buttons while busy (`UI.busy`); guard out-of-order responses with a sequence number.
- Keyboard access, visible focus, labels on inputs, `aria-*` where the pattern needs it (APG patterns linked in `docs.mjs`).
- Must work at 390 px wide without horizontal scroll; sidebar UIs at 300 px.
- Colours from CSS tokens in `ui.css`; charts use the series tokens and keep a table view; one y-axis.
- Vanilla JS, no build step, no external CDN in the kit's own files.

### Mockups (`mockups/<area>/<name>.html`)

Follow an existing mockup's structure exactly:

1. `<meta name="kit-root" content="../../">` and `<link rel="stylesheet" href="../shared/ui.css">`.
2. `<main id="main">` content.
3. `<script type="application/json" id="gas-notes">` with `title`, `catalogId`, `summary`, `contexts`, `services`, `server`, `client`, `files`, `production`, `limits`.
4. Scripts: `../shared/ui.js`, `../shared/mock.js`, `../shared/shell.js` (+ `charts.js` if needed).
5. A **MOCK ROUTES** block (`MockServer.routes({...})` or `MockServer.table(...)`) using the same action names and payloads as the real server.
6. A **PAGE LOGIC** block that only talks to the server through `gasRun` — this is the part that moves to production.
7. `KitShell.mount({ active: '<nav id>', title })` unless the page simulates its own chrome.
8. Demo-only markup (a gallery of toasts, a fake banner) goes between `<!-- MOCKUP ONLY … -->` and `<!-- /MOCKUP ONLY -->`, and its script in the MOCK block: production pages leave both out.

Mockups listed in `PAGE_SPECS` become production pages, which run in the HtmlService frame with `<base target="_top">`. The generator refuses `href="#"` placeholders, in-page links (`#id`) without `target="_self"`, and `location.reload()` (re-render or retry the call instead). Links to other pages use the mockup's file path, which the generator turns into the full `/exec?page=` URL; a `?page=…` link that arrives as data must go through `KitShell.url` (production shell only — see the Notifications page), never into `href` as it is. Copy with `UI.copy`, tabs with `UI.tabs`.

Mockups listed in `TEMPLATE_MOCKUPS` (`tools/lib/pages.mjs`) run a hand-written template's own code (`Index.html` + `App.html`, `RecordsPage.html`, `AppShell.html`, `Sidebar.html`): their PAGE LOGIC is the template's script byte for byte, plus its style and markup where listed. Change both files together — `tests/static.test.mjs` fails while they differ. Demo-only choices that change what the "server" sends (a layout, a role) come from `MockServer.switches(...)` in the MOCK block.

Add the page to `NAV` in `mockups/shared/shell.js` and reference it from a component's `mockup` field.

### Skills (`skills/<name>/SKILL.md`)

- Skills follow the [Agent Skills](https://agentskills.io/specification) standard so every agent can load them (Claude Code, Codex, Antigravity, Gemini CLI, Cursor, Copilot — see [AGENT-SETUP.md](AGENT-SETUP.md)). Frontmatter: only `name` (matches the folder: lowercase letters, digits, single hyphens) and a `description` that says what it does and when to use it (≤ 400 characters, kit convention — every description is loaded into the model's context, and Codex budgets the whole list). Optional standard keys: `license`, `compatibility`, `metadata`. **No tool-specific keys** such as Claude Code's `argument-hint` — other agents reject them; write inputs in the body (`Input: …`).
- Refer to kit files relative to the kit root, opening with the standard line: "Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` …". Never `${CLAUDE_SKILL_DIR}` or other agent-specific variables, and never `/gas:<skill>` commands inside a skill — name the skill (`the gas-ui-ux-builder skill`).
- Keep `SKILL.md` under 500 lines; move long reference material to a file next to it.
- Procedures, decision tables and checklists over prose; code only where it is tested in `templates/` or a recipe.
- Add the skill to the routing table in [SKILL.md](SKILL.md), to the README table, and as an entry in `catalog/src/skills.mjs` (its use-wise categories, when and how to use it, key files, agent prompt), then run `node tools/build-catalog.mjs` — the build refuses a skill folder without an entry, and `tests/skills-catalog.test.mjs` checks the skill counts the docs quote.

### Docs (`*.md`)

- Link only to paths that exist (a link checker runs over all Markdown). Encode spaces in link targets (`App%20Script%20Skills.md`).
- Date-stamp facts that can change; keep status labels.

## 5. Common tasks

**Add a component.** Add an entry to `catalog/src/components.mjs` with every required field (`id`, `name`, `category`, `summary`, `problem`, `implementation`, `complexity`, `contexts` for all four contexts as `yes`/`limited`/`no`, `thumb`) plus `mockup` *or* `limitationNote`, `mappings` (ids from `mapping.mjs`), `recipes` (existing files), `docs` (from `DOC`). Use an existing `thumb` type (the list is `THUMBS` in `previews/app.js`). Build, then open the browser and check the card and detail page.

**Add a server route.** For a mockup's feature area, add it to that area's module in `templates/modules/` (`routes: { 'area.action': { role, handler: (p, ctx) => XModule.method_(p, ctx) } }` — refer to the module by name, never `this`); for a one-off domain route, use `APP_ROUTES` in `templates/data/AppRoutes.gs`. Validate input; lock writes; test in `tests/modules.test.mjs` (module) or `tests/backend.test.mjs` (core/AppRoutes); mention the route in the related component's `functions` and the mockup's notes. Every `gasRun('…')` action in a mockup must have a route — `tests/modules.test.mjs` fails otherwise (demo-only actions go in its `MOCK_ONLY` list with a reason).

**Add a feature module.** New file `templates/modules/X.gs` defining `const XModule = { name, tables, routes, jobs?, triggers? }`; add a `typeof XModule` line to `kitModules_()` in `templates/backend/Config.gs`; put needed tables in `Schemas.gs` (the module's `tables` are checked by a test); trigger handlers are global functions that end with `usageAdd_('TRIGGER_MS', …)`; document it in `templates/README.md` (feature modules table).

**Add a background job type.** Add an entry to an `APP_JOB_HANDLERS` object (`init`, `step` returning `{ cursor, processed, done, message }`, optional `clientCanStart`, `maxAttempts`). Make each step bounded and idempotent. Test with `loadGs` like `tests/fixtures/AppJobs.gs`.

**Add a skill.** Create `skills/<name>/SKILL.md` (frontmatter rules in section 4), add an entry to `catalog/src/skills.mjs` (1–3 categories from `SKILL_CATEGORIES`, summary ≤ 200 characters, 2–4 `whenToUse`, 3–6 `howToUse`, `inputs`, `keyFiles` that exist, a `prompt` that names the skill id, `quickAction` null or one that `SkillPanel.gs` executes), a row in the [SKILL.md](SKILL.md) routing table and in the README table, and a cross-reference row in [SKILL-AND-RECIPE-GUIDE.md](SKILL-AND-RECIPE-GUIDE.md); update the skill counts those docs quote (`tests/skills-catalog.test.mjs` lists the files). Run `node tools/build-catalog.mjs` (regenerates SKILL-CATEGORIES.md, catalog/skills.json, reference/skills.md and the Skills Command Center data), then both standalone builds and the tests.

**Add a doc link.** Add it to `DOC` in `catalog/src/docs.mjs` (https only), reference it by key, rebuild, and add a row for it to the matching table at the end of [research/sources.md](research/sources.md) (those tables mirror `docs.mjs`).

## 6. Definition of done

- [ ] Builds run clean; `--check` passes for both builds.
- [ ] `node tests/run-all.mjs` passes; new logic has a test.
- [ ] Changed pages checked at 1366 px and 390 px, light and dark, with no console errors and no horizontal scroll.
- [ ] No secrets, real personal data, `innerHTML` with data, or new top-level cross-file references.
- [ ] Facts sourced; unverified items labelled.
- [ ] [CHANGES.md](CHANGES.md) updated; [MEMORY.md](MEMORY.md) updated if you learned something durable.

## 7. Several sessions at once

More than one agent session may work in this folder. Before editing, check who owns what (ask the other session, or check recent changes) and split by folder. Never revert another session's edits; if a file changed under you, re-read it and build on it. Generated files are rebuilt by whoever changed their inputs.

## 8. Checkpoints and hand-off

Sessions end without warning: usage quotas run out, context fills up, the user switches accounts. An agent cannot see its remaining quota, so **never wait until "the end" to write the hand-off** — keep [CONTINUATION.md](CONTINUATION.md) current instead.

Update CONTINUATION.md (current state, batch table, "Next step", decisions, checkpoint log):

1. When you start a task — write the plan as batches before changing code.
2. After every finished batch — only once tests pass and builds are rebuilt, so a checkpoint never describes broken work as done.
3. Before a long or risky step (large refactor, many files) — say what you are about to do, so a cut-off mid-step can be detected and finished or reverted.
4. When the user asks for a hand-off, mentions limits or switching accounts, or the conversation is getting long.
5. When you stop for any reason.

Rules for the file:

- "Next step" is one concrete action someone with no memory can start on immediately (file, function, command).
- Record decisions that aren't obvious from the code (route contracts, things deliberately left as mock, user choices).
- Keep the resume prompt block working for any tool and account; it must not depend on this session's memory.
- Keep the checkpoint log short (one line per checkpoint); move durable lessons to [MEMORY.md](MEMORY.md) and finished work to [CHANGES.md](CHANGES.md).
- The file is embedded in the standalone bundle — rebuild (`node tools/build-standalone.mjs`) after updating it, or the static tests flag the bundle as stale.
