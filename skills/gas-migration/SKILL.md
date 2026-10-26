---
name: gas-migration
description: Migrate and modernize Apps Script projects - fix legacy Rhino scripts for V8, move from the online editor to clasp and git, replace deprecated services, and rebuild an ad-hoc script onto the kit's tested modules in safe, deployable steps. Use when upgrading an old script, fixing V8 breakages or bringing a project onto the kit.
---

# Migration and modernization

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Three kinds of migration: **runtime** (Rhino → V8), **workflow** (editor → clasp + git), and **architecture** (ad-hoc script → the kit's modules). Moving the old **data** (an old spreadsheet's rows into the new app's tables) is `gas-data-migration`. Docs: `v8`, `v8Migration`, `clasp`, `claspGuide`, `releaseNotes`, `libraries`, `contactsDeprecated`. Rebuild-onto-the-kit detail: `PROJECT-STRUCTURE.md`, `gas-project-audit`, `gas-project-scaffolding`.

## 1. Rhino → V8 runtime
**Rhino was deprecated on 2025-02-20 and stopped running scripts after 2026-01-31** (`releaseNotes`, `v8Migration`); all kit code is V8 only. Since 2026-09-14 Workspace data-region policies also exclude Rhino scripts (`releaseNotes`). If an old script still declares Rhino, switch the runtime (Project Settings, or `"runtimeVersion": "V8"` in `appsscript.json`) and fix these documented breakages:

| Rhino behaviour | V8 behaviour → fix |
|---|---|
| Reassigning a `const` silently ignored | Throws `TypeError` → use `let`, or stop reassigning |
| `setValue(undefined)` passed the string `"undefined"` | `undefined` acts like `null` → it **clears the cell**; guard your values |
| `for each (x in obj)` | Not supported → `for...in` + key lookup, or `for...of` |
| Reserved words (`class`, `import`, `export`) as names | Not allowed → rename those functions/variables |
| XML literals / `XML` object | Not supported → use `XmlService` |
| `Date.prototype.getYear()`, `Object.prototype.toSource()`, conditional `catch (e if …)` | Removed/changed → `getFullYear()`, remove `toSource`, move the condition inside `catch` |
| `toLocaleString()` long format | Now short by default and honours parameters → set options explicitly |
| `instanceof` across a library boundary | Can fail → don't rely on it across libraries |

After switching, re-test every path (`gas-testing-debugging`). V8 also *adds* modern JS (let/const, arrow functions, classes, template literals) — but remember the kit's rule: **`.gs` files share one global scope in file order**, so no top-level cross-file references even with `class` (`gas-project-audit`).

## 2. Editor → clasp + version control
Move off the in-browser editor to local files under git (`clasp`, `claspGuide`):
1. `clasp login`; `clasp clone-script <scriptId> --rootDir src` in an empty folder (or `clasp create-script` for a new project). clasp 3 details, 2.x names and pitfalls: `gas-clasp`.
2. Commit the pulled code as the baseline **before** changing anything.
3. Edit locally, `clasp push`, deploy new versions on the existing deployment (`gas-deployment-maintenance`).
Keep secrets out of git (Script Properties). See `PROJECT-STRUCTURE.md` for the `src/` + clasp layout the kit expects.

## 3. Replace deprecated services
Check the release notes and reference pages for deprecations before relying on a service (`releaseNotes`): e.g. `ContactsApp` is deprecated — use the People advanced service (`contactsDeprecated`, and `gas-advanced-services`). Prefer advanced services / current APIs over anything marked deprecated.

## 4. Ad-hoc script → kit architecture (in safe steps)
Rebuild an existing project onto the kit without a big-bang rewrite:
1. **Audit** first (`gas-project-audit`, `audit-checklist.md`): list every public function, trigger, sheet and external call; find load-order and injection risks.
2. Introduce one `api(action, payload)` entry point and route existing actions through it; keep old functions working until each is ported.
3. Adopt `SCHEMAS` + `Db.gs` for one table at a time; move writes under `Db.withLock_`.
4. Add `Auth` roles, `Log.gs`, and the error envelope; port triggers to `Triggers.gs` specs and long work to `Jobs.gs`.
5. Add tests on fakes as you port each piece (`gas-testing-debugging`); keep the sheet's existing columns/formulas (migrations add columns, never drop). When the new tables differ from the old sheet's, move the rows with `gas-data-migration` (it keeps every old row and its key).

Each step is deployable and reversible — commit and (ideally) test after each.

## 5. Checklist
- [ ] Runtime is V8; every Rhino breakage in table 1 checked and fixed; all paths re-tested.
- [ ] Code is local under clasp + git with a committed pre-change baseline.
- [ ] No deprecated services relied on; replacements chosen.
- [ ] Architecture ported in small, deployable, tested steps — not a rewrite.
- [ ] Existing data preserved (columns/formulas kept; migrations only add).
