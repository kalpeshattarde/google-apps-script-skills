---
name: gas-security-review
description: Security review of an Apps Script project (often AI-written) against the OWASP Top 10:2025 - plan, build and review modes, an Apps Script checklist per category, tools/security-scan.mjs, findings with severity, file:line, attack scenario, fix and test. Use before a release, after an AI agent wrote code, or when someone asks whether an app is secure.
---

# Security review (OWASP Top 10:2025, for Apps Script)

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Checklist per category: `owasp-2025-checklist.md` next to this file. Scanner: `tools/security-scan.mjs`. Docs: `owaspTop10`, `csvInjection`, `owaspPasswords`, `scriptRun`, `webApps`, `manifestWebApp`, `scopes`. Related skills: `gas-auth-security` (how to build it securely — the controls this review checks), `gas-production-readiness` (the release gate this review feeds), `gas-user-accounts`, `gas-business-ai-agent` (AI features), `gas-project-audit` (non-security problems).

The three modes follow the idea of the community **OWASP AI Security Prompts** (`owaspAiPrompts`: a planning, an in-editor and a review prompt). Those prompts target OWASP Top 10:**2021** and generic web stacks; this skill is the kit's own text for **2025** and Apps Script, where several generic findings don't apply and others are easy to miss (§5).

Input: the project folder (or files), how it is deployed (execute as, who has access), who uses it, and what data it holds.

## 1. Pick the mode

| Mode | When | Output |
|---|---|---|
| **Plan** | Before building, or before a new feature | A short threat list: who can call what (pages, `google.script.run`, `doPost`, triggers, add-on callbacks), which data is sensitive, which OWASP categories matter here, and the kit control for each |
| **Build** | While writing code (you or another agent) | The rules of `gas-auth-security` and `AGENTS.md` §4 applied as you go; stop and flag anything the checklist calls a red flag |
| **Review** | Before a release, after an AI agent wrote code, on request | Findings (§3), each verified, with a fix and a test; a "checked, nothing found" list; a "not checked" list |

## 2. Review procedure

1. **Context first.** Read `src/appsscript.json` (`webapp.executeAs`, `webapp.access`, `oauthScopes`, `urlFetchWhitelist`, libraries), `app.json` if the project came from `create-app`, and list every **entry point**: every top-level function without a trailing `_` (all are callable from a page with `google.script.run`), `doGet`/`doPost`, trigger handlers, menu items, add-on/Chat/Studio callbacks, `api()` routes with their `role`.
2. **Scanner.** `node <kit>/tools/security-scan.mjs --dir <project>/src` — hard-coded secrets, HTML built from data, unescaped scriptlets, unlocked multi-cell writes, top-level cross-file references. Its findings are leads: confirm each in the code.
3. **Walk the checklist** (`owasp-2025-checklist.md`) category by category. For each: the red flags to search for, the kit control that should be there, and what "fixed" looks like.
4. **Verify every finding** by following the code path from the entry point to the effect (who can reach it, with which role, what they get). No speculative findings: if you can't show the path, put it under "to check" with what would confirm it.
5. **Write the findings** (§3), most severe first.
6. **Fix** only with the person's go-ahead: the smallest change, a test that fails before the fix (run it on the fakes — `gas-testing-debugging`; the kit breaks each safety rule on purpose once to see the test catch it), the project's tests green, `security-scan` clean.
7. **Hand over** to `gas-production-readiness`: what was reviewed, what was found and fixed, what remains (including anything only a real Google account can confirm — recipe 35).

## 3. Findings format

| # | OWASP 2025 | Severity | Where | What an attacker does | Fix | Test |
|---|---|---|---|---|---|---|
| 1 | A01 Broken Access Control | Critical | `src/Reports.gs:42` `exportAll()` | Any signed-in visitor runs `google.script.run.exportAll()` from the browser console and gets every customer row | Make it private (`exportAll_`) behind an `api()` route with `role: 'admin'` | Route test as a viewer → `FORBIDDEN` |

Severity in this kit's setting:

| Severity | Typical Apps Script case |
|---|---|
| Critical | Anyone (or any domain user) reads or changes data they shouldn't, through an `ANYONE`/`ANYONE_ANONYMOUS` or `DOMAIN` web app; a secret in code or in a page; code injected into pages or formulas run for other people |
| High | A role can do more than its role allows (row rules skipped, an editor deletes); a webhook accepts forged calls; a public function with side effects |
| Medium | Information leaks in errors or logs; missing lock causing lost writes; broader OAuth scopes than needed; unpinned library |
| Low | Defence in depth missing where another control already holds; hygiene |

Also list **Checked, nothing found** (category → what you looked at) and **Not checked** (and why) — a review that only lists findings hides its gaps.

## 4. Kit controls to expect (the review checks they are used, not reinvented)

| Need | Kit control |
|---|---|
| One entry point with roles and an error envelope | `api(action, payload)`, routes `{ role, handler }` in `API_ROUTES`/`APP_ROUTES`, errors as `{ ok: false, error: { code, message }, requestId }` (`INTERNAL` hides internals) |
| Who is calling | `Auth.context()` (active user, role from `_Users`), `Auth.require(ctx, role)`; unknown roles fail closed |
| Row-level rules | `SCHEMAS.<T>.access` incl. `ownRows`; `Db.*` with `ctx`; hidden fields never leave the server |
| Secrets | Script Properties via `getSecret_('NAME')`; never in code, pages, logs or prompts |
| Injection | `UI.h`/`textContent` on pages, `<?= ?>` for values, `escapeHtml_` for server HTML, `sanitizeCellValue_` / `Db.toCell_` for cells, `toCsv_` for exports, `Validate.record` for input |
| Webhooks | `doPost` gets no headers: a shared key in the URL compared with `safeEqual_`, money-moving events re-checked with the provider's API (`Webhook.gs`, `Razorpay.gs`) |
| Concurrency and limits | `Db.withLock_`, idempotency keys, `Jobs.gs` checkpoints, `RATE_LIMIT` errors |
| Logging | `Log.gs` (secrets redacted by key name, capped `_Logs`), request ids |

## 5. What generic AI reviews get wrong here

| Generic advice | In Apps Script |
|---|---|
| "Verify the webhook's signature header" | `doPost(e)` has no request headers (`research/sources.md`): use the kit's shared-key + provider re-check pattern instead |
| "Use parameterized SQL" | Only relevant with JDBC (`gas-data-scale`); the usual injection here is HTML/scriptlet, **formula** (`=IMPORTXML(…)` typed into a cell) and CSV |
| "Add CSRF tokens to forms" | Pages call the server through `google.script.run`, not form posts; check the functions it can reach instead (every public one) |
| "Hide the function from the UI" | Not a control: any public function is callable from the browser console |
| "Run `npm audit`" | Apps Script runs no npm packages unless a bundler adds them; supply-chain risk is libraries (`developmentMode`, unpinned versions), CDN scripts in pages, and tools with your Google tokens (clasp plugins, MCP servers) |
| "The user is authenticated, so it's fine" | `Session.getActiveUser()` can be empty (consumer accounts, execute-as-me deployments, anonymous access); the kit's `Auth.context()` treats that as no access |

## 6. Checklist

- [ ] Context recorded: deployment settings, entry points, data sensitivity, who uses it.
- [ ] `security-scan` run and every lead confirmed or dismissed with a reason.
- [ ] All ten categories walked (`owasp-2025-checklist.md`); each has findings, "nothing found" or "not checked".
- [ ] Every finding has a concrete attack path, a fix and a test; Critical/High fixed or explicitly accepted by the person.
- [ ] Project tests green after fixes; the review summary handed to `gas-production-readiness`.
