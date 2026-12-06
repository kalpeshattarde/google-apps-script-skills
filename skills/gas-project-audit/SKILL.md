---
name: gas-project-audit
description: Audit and improve an EXISTING Google Apps Script project - inspect manifest, files, triggers and UI-to-server wiring, find bugs, slow code, security risks and missing error handling, then make the smallest safe fix with tests and a deployment/rollback note. Use when fixing, extending or reviewing Apps Script code.
---

# Existing project: audit → plan → smallest fix

Input: `[project folder or script id] [goal]`. Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Detailed checks with search commands: `audit-checklist.md` (same folder).

**Principle:** preserve working behaviour. Prefer a focused fix over a rewrite; justify every removal. Do not paste kit modules over existing code that works — adapt.

## Workflow

1. **Inventory** (read, don't edit yet)
   - `appsscript.json`: `runtimeVersion` (must be V8), `timeZone`, `oauthScopes`, `webapp.executeAs/access`, advanced services, libraries.
   - List every `.gs`/`.html`/`.js` file; note top-level code (load-order risk), global constants, duplicated helpers.
   - If local files are missing, pull them: `clasp clone-script <id>` / `clasp pull` (ask before pushing anything).
2. **Understand the business workflow**: who uses it (sheet users, web app visitors, triggers, webhooks), main data sheets and their columns, what "done" looks like for the user's request.
3. **Map UI → server**: for each HTML file, list `google.script.run.X` calls and the server functions they hit; list menu items (`onOpen`), triggers (Triggers page or `ScriptApp.getProjectTriggers()` code), `doGet/doPost` routes. Flag public functions that should be private (`_`).
4. **Find problems** using `audit-checklist.md` — correctness, concurrency, performance, security, error handling, quotas, deployment. Rank by impact × likelihood.
5. **Decide what to keep**: list features that must not change. Note tests or manual checks that prove them.
6. **Pick kit material** that fits the gap (skills, recipes, templates, catalog components). Reuse the project's conventions (names, file layout) when adding code.
7. **Propose the smallest plan**: bullet list of changes, files touched, risks, and what will NOT change. Get confirmation for anything destructive, outward-facing (emails, WhatsApp, sharing, deployments) or schema-changing.
8. **Implement**: small commits/steps; keep each change reviewable. Never introduce top-level cross-file dependencies; keep locks short; return ISO strings to clients; escape output.
9. **Verify**: run existing tests; add focused tests with `tests/lib/load-gs.mjs` when feasible (copy the kit's `tests/lib` into the project or point at it); check the UI (mockup-style browser check or `/dev` URL); re-read diffs for accidental behaviour changes.
10. **Validate important workflows** end-to-end in Apps Script when possible (smoke test function from recipe 20) — say clearly what you could not run (needs a Google account, real webhooks, quotas).
11. **Document**: what changed, Script Properties to add, triggers to (re)install and from which account, deployment steps (new version on the existing deployment), rollback (previous version), remaining limitations and follow-ups.

## Output format for the audit (before changing code)

```
Project summary: <purpose, users, surfaces (sidebar/web app/triggers/webhooks), data sheets>
Keep as-is: <features that must not change>
Findings (ranked):
  1. [severity] <problem> — <evidence: file:line> — <fix> — <effort>
Plan (smallest effective): <steps>
Not doing (and why): <…>
Needs the user: <decisions, secrets, account actions>
```

Severity guide: **critical** (data loss, security hole, wrong money/messages) · **high** (frequent failure, quota blowups) · **medium** (slow, fragile) · **low** (style, maintainability).

## Typical high-value fixes (with kit references)
- `getValue/setValue` loops → batch I/O (`recipes/01`).
- Whole-range `setValues` destroying formulas → write changed cells (`templates/backend/Db.gs`).
- Missing/oversized locks, races, duplicate sends → `recipes/09`, `recipes/14`.
- 6-minute failures → checkpointed jobs (`recipes/10`).
- Duplicate triggers / wrong owner → `recipes/11`.
- Webhooks dropping events or trusting bodies → `recipes/13`.
- `Date` objects returned to `google.script.run` (null results) → `toClientSafe_`.
- `innerHTML`/`<?!= ?>` with data, formula injection → `recipes/07`.
- Secrets in code → Script Properties (`recipes/24`).
- Phone numbers normalized after country-code logic (classic bug) → `normalizePhone_`.
