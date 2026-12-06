# Project context

Background for anyone — person or AI agent — picking up this kit: why it exists, the constraints it was built under, how it fits together, and the decisions that shape it. For working rules see [AGENTS.md](AGENTS.md); for durable facts and lessons see [MEMORY.md](MEMORY.md).

## Why this exists

The kit is domain-agnostic. Its sample data and defaults (India time zone, WhatsApp, Razorpay, studio examples) are easily customized in configuration, and it can be used for any business workflow. The starting point was a single Markdown playbook (`backup/App Script Skills.original.md`) of Apps Script patterns meant to be pasted into AI coding assistants.

That playbook named the right problems but had unsafe and incorrect patterns (see [research/audit-original.md](research/audit-original.md)), and it was text-only: there was no way to *see* a UI pattern, check whether Apps Script can host it, and go from that picture to working code.

The goal of this kit: let someone who isn't an Apps Script expert pick a screen visually, understand what it takes, and have Claude Code implement it correctly in an existing or new project.

## Who uses it

| User | What they need |
|---|---|
| Vibe coders / business owners | A visual catalog, honest "can Apps Script do this?", a ready prompt |
| Developers | Tested modules, recipes, quotas, deployment practice |
| Claude Code | Skills with procedures, catalogs it can grep, templates it can adapt, tests it can run |

## Constraints from the brief (non-negotiable)

- Keep the original playbook backed up before changing anything. (Done: `backup/`; the parent folder's copy is untouched.)
- Research current official documentation; record sources and verification dates; separate facts from assumptions; **do not invent APIs, functions, quotas or compatibility guarantees**.
- **Never require real customer data or API credentials.** Mock data only; no secrets in the repo.
- **Never claim a static HTML preview is a working Apps Script integration.** Every demo is labelled as a mockup with mock data.
- Do not copy proprietary products, templates or designs; components and design system are original.
- No build step for the visual browser; it must open from the file system.
- **Do not report tests as passed unless they were run.** Mark what needs a Google account.
- Don't stop at outlines: real files, real mockups, real browser.

## Architecture

```
catalog/src/*.mjs  ──node tools/build-catalog.mjs──►  catalog/*.json          (machine-readable)
(source of truth)                                     reference/*.md          (readable)
                                                      previews/catalog-data.js (visual browser data)
mockups/shared/ui.css, ui.js, charts.js  ───────────►  templates/frontend/UiKit.html (same design system in production)
skills/*/SKILL.md frontmatter + prompt template ────►  previews/catalog-data.js (skills tab, prompt generator)

previews/ + mockups/ + docs  ──node tools/build-standalone.mjs──►  dist/gas-kit-standalone.html (one offline file)
```

**Runtime pieces of an app built with the kit**

```
Browser page (Index.html / Sidebar.html + UiKit.html)
   gasRun(action, payload)  ─ google.script.run ─►  api(action, payload)   Api.gs: one public entry point
                                                      ├─ Auth.context() / roles   Auth.gs (_Users sheet)
                                                      ├─ API_ROUTES (core) / APP_ROUTES (domain, AppRoutes.gs)
                                                      └─ Db (schemas, locks, row access)  Db.gs + Schemas.gs
Triggers ─► runJobs (Jobs.gs: _Jobs queue, leases, checkpoints)  ·  processInbox (Webhook.gs: _Inbox)
Providers ─► doPost ?source=<name>&key=… ─► _Inbox ─► handlers (WhatsApp.gs, Razorpay.gs, …)
Agents ─► mcp-bridge/server.mjs (stdio MCP) ─► doPost ?source=agent ─► AgentApi.gs (allowlists)
```

## Key decisions and why

| Decision | Why | Alternative rejected |
|---|---|---|
| One public `api(action, payload)` dispatcher with route tables | Every top-level function without `_` is callable from any page; one entry point means one place for roles, validation, error envelopes and request ids | One public function per UI action (the original's Module 5) |
| Route and job registries resolved at call time (`APP_ROUTES`, `APP_JOB_HANDLERS` looked up with `typeof`) | `.gs` files share a global scope evaluated in file order; top-level cross-file references break unpredictably | `JOB_HANDLERS.x = …` in another file |
| Schema-driven Sheets database (`SCHEMAS`) | One declaration drives validation, access rules, row-level security, sheet setup and the client forms | Ad-hoc column indexes per feature |
| Write only changed cells; restore formulas | Whole-range `setValues` destroys formulas and concurrent edits | The original SheetsDB batch write |
| Short locks + leases | A script lock held for minutes blocks webhooks and saves | Holding `LockService` for a whole batch run |
| Webhook inbox (`_Inbox`) + timer processing + durable dedupe | `doPost` can't read headers or set status codes; providers retry; cache dedupe alone can be evicted | Locking inside `doPost` and rejecting when busy |
| Money/security events re-fetched from the provider API | Signature headers are unreadable in Apps Script | Trusting webhook bodies |
| Mockups call the same action names as the server (`gasRun` → `MockServer` or `google.script.run.api`) | The page logic moves to production unchanged | Separate demo code and production code |
| Design system generated into `UiKit.html` from the mockup files | Mockups and production pages can't drift | Hand-copied CSS/JS |
| Server side of the mockups as feature modules (`templates/modules/`, found via `kitModules_()`) | Projects copy only the areas they use; each module declares routes, jobs, triggers and the tables it needs; a test requires a route for every mockup action | One ever-growing `AppRoutes.gs` every project must trim |
| Hand-off through `CONTINUATION.md`, rewritten at every checkpoint | Sessions end without warning (quota, context, account switch) and an agent cannot see its remaining quota | Writing a hand-off only at the end |
| Catalog authored as `.mjs`, compiled to JSON and a JS data file | Validation at build time; the browser works from `file://` where `fetch` of local JSON is blocked | Hand-edited JSON |
| Dependency-free kit (no CDN libraries in the core) | Works in sidebars and offline previews; no licence or supply-chain surprises | Shipping a UI framework |
| Charts follow a fixed, validated palette with table views | Accessibility and consistency in light and dark mode | Library defaults |
| Tests on in-memory fakes with Node's test runner | Fast, no Google account, catches load-order and logic bugs | Only manual testing in the editor |
| AI client via raw HTTP (`AiClient.gs`, model `claude-opus-5-5`, structured JSON output, `fallbacks: 'default'`) | Apps Script has no Anthropic SDK; fallbacks keep jobs running during capacity events | — |
| Skills follow the open Agent Skills format; the kit root *is* the master skill; installs put it next to the `gas-*` skills (`tools/install-skills.mjs`) | Claude Code, Codex, Antigravity, Gemini CLI, Cursor and Copilot all read `SKILL.md` folders; Claude-only variables (`${CLAUDE_SKILL_DIR}`) and keys (`argument-hint`) break the others; one portable line (`../google-apps-script/` else `../../`) reaches the shared library from any install | Moving templates, recipes and catalog under `skills/google-apps-script/` (a deep move of every path; the user chose the portable pack, 2026-10-21) |
| A local deployment emulator on the same fakes (`tools/gas-local.mjs`) | URLs, redirects, identity rules, versions and triggers could only be tried on a real account; the emulator rehearses them against documented behaviour and labels the rest | Testing deployment behaviour only by hand on `/dev` |

## Current state (2026-10-21, kit 1.6.0)

Built and checked locally:

- Master skill + 71 specialized skills in the Agent Skills format, segregated by use into [9 use-wise categories](SKILL-CATEGORIES.md) (generated from `catalog/src/skills.mjs`, which also feeds the in-sheet Skills Command Center), installable for six agents ([AGENT-SETUP.md](AGENT-SETUP.md)); plugin manifest (`gas`) and a marketplace file.
- Catalog: 107 components, 51 mappings, 31 capabilities, 42 integrations, 16 UI themes; 197 doc links; build validation passes and `--check` is deterministic.
- 45 mockups (27 of them generate the production pages; 4 run the hand-written templates' own code); visual browser; two standalone builds.
- Templates: backend, data, modules, integrations, edge relays, frontend; 50 recipes; research docs including the [Google ecosystem review](research/google-ecosystem-review.md); [APP-FLOWS.md](APP-FLOWS.md).
- Tools: app generator (10 blueprints), skill installer, local deployment emulator, live check, staging sandbox, security scanner, builds.
- Tests: see [VALIDATION-REPORT.md](VALIDATION-REPORT.md) for the latest full run.

Needs a real Google account to verify (not claimed as tested — the emulator rehearses some of these against documented behaviour, which is not proof): deployments and `/exec` behaviour, triggers firing and quotas, Drive/Calendar/Docs PDF behaviour, provider webhooks and redirect handling, the external CORS pattern, camera/geolocation in HTML Service; the skills inside agents other than Claude Code.

Since 2026-10-19 every action the mockups call has a server route: ten feature modules in `templates/modules/` (Ops, Payments, People, Settings, Notifications, Portal, Inventory, Analytics, Campaigns, Forms). Only `projects.list` (app-shell navigation demo) is mock-only, and a test enforces that no new mockup action appears without a route.

## Locale defaults

The templates default to India: time zone `Asia/Kolkata` in `appsscript.json`, country code `91` and 10-digit national numbers in `Config.gs`, INR formatting in the UI kit, Razorpay for payments. All are configuration, not code — change `APP` in `Config.gs` and the manifest time zone for another region.

## Related documents

- [README.md](README.md) — install and overview
- [USER-GUIDE.md](USER-GUIDE.md) — the visual-first workflow for users
- [APP-FLOWS.md](APP-FLOWS.md) — the kinds of app the kit builds, and the frontend, code and skill steps for each
- [AGENT-SETUP.md](AGENT-SETUP.md) — the skills in Claude Code, Codex, Antigravity, Gemini CLI, Cursor and Copilot
- [PROMPT-GUIDE.md](PROMPT-GUIDE.md) — how to brief an AI assistant, per stage and per app type
- [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md) — how to lay out each app project that uses the kit
- [AGENTS.md](AGENTS.md) — rules for maintaining the kit
- [CHANGES.md](CHANGES.md) — what changed and when
- [MEMORY.md](MEMORY.md) — durable facts, lessons and open items
- [research/](research/sources.md) — sources, compatibility, limitations, audit, market patterns
