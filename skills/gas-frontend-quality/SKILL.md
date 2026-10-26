---
name: gas-frontend-quality
description: Keep Apps Script pages free of errors - the HtmlService error catalogue (google.script.run, Dates, private functions, templates, links, layout, accessibility), the UI kit's guards, page errors reported to the app's log, and tools/page-check.mjs, which opens every page as each role at 1366 and 390 px. Use when building or changing pages, before a release, or when a page shows errors.
---

# Pages without errors

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Checker: `tools/page-check.mjs` (logic `tools/lib/page-check.mjs`, runs on `tools/lib/gas-local.mjs`). Client guard: `UI.errors` in `mockups/shared/ui.js` (→ `templates/frontend/UiKit.html`); server route `client.error` in `templates/backend/Api.gs`. Tests: `tests/page-check.test.mjs`, `tests/pages.test.mjs`, `tests/browser.test.mjs`. Docs: `scriptRun`, `htmlRestrictions`, `htmlBest`, `webApps`, `mdnCrossorigin`, `mdnResizeObserver`. Related skills: `gas-ui-ux-builder` (building a page), `gas-html-service` (HtmlService rules), `gas-responsive-app-builder` (sizes), `gas-testing-debugging`, `gas-deployment-emulator`, `gas-security-review`.

Input: a page, a mockup or an app project, and (if any) the error someone saw.

## 1. Three layers

| Layer | When | Tool |
|---|---|---|
| **Prevent** | While writing the page | The UI kit's patterns (§2): `UI.h`, `gasRun`, `UI.busy`, `UI.errorState`, `toClientSafe_` |
| **Catch before release** | After every change, before `clasp push` | `node tools/page-check.mjs --project <app>` + the project's tests (§3) |
| **Hear about it after release** | In production | `UI.errors` reports what still slips through to `_Logs` (category `client`, §5) |

## 2. The error catalogue

| What people see | Cause | Prevent with | Caught by |
|---|---|---|---|
| A list stays empty; `null` where data should be | A `Date` (or function, `Map`) in the value a server function returns — `google.script.run` hands the page `null` | Return ISO strings: `toClientSafe_` (every `api()` result goes through it) | page-check (the emulator returns `null` as Google does, and logs why); mockups: `MockServer` refuses Dates (`SERIALIZATION`) |
| "Script function not found: x_" | Calling a private function (`_`), or a function not pushed / renamed | One entry point: `gasRun(action, payload)` → `api()` → a route | page-check `call` |
| A button does nothing; the error is only in the console | A server call without a failure path; a promise nobody catches | `gasRun` (a Promise with `{ code, message }`), `.catch` showing `UI.errorState(err, retry)`; `UI.busy(button, promise)` | `UI.errors` (rejection), page-check `script` |
| "Cannot read properties of null" | An element id missing on this page or in this state; code running before the DOM | Build nodes with `UI.h`; look them up once; scripts at the end of `<body>` | page-check `script` |
| The page is replaced by Google's error text | The template failed on the server (`<?= x ?>` with `x` undefined), `doGet` threw | Pass data as boot JSON (`data-boot`), not scriptlet variables; `<?!= ?>` only for `include()` | page-check `render` |
| "Something went wrong on the server. Reference: …" | An unexpected server error (`INTERNAL`) | Throw `AppError` with a real code (`VALIDATION`, `CONFIG`, …) for anything you expect | page-check `call` — it prints the server's own log line for the reference |
| "Missing Script Property …" | Set-up not done | Document every property in the module header; `CONFIG` names the setting | page-check `setup` warning (`--prop NAME=value` for the check) |
| Old data overwrites new, or two results flash | Responses arriving out of order | A sequence number: ignore replies to calls that are no longer the latest (AGENTS.md) | Review (timing-dependent) |
| Duplicate records after a double click | The button stays active while the call runs | `UI.busy(button, promise)`; idempotent routes | Review, server tests |
| A link leaves the app or shows a blank frame | `href="#"`, an in-page link without `target="_self"` under `<base target="_top">`, `location.reload()` | The page generator refuses all three (`tools/lib/pages.mjs`); links to pages through the shell | `tests/static.test.mjs`, generator |
| Markup from data (`<b>` in a name), or script injection | `innerHTML` with data | `UI.h` + `textContent` only | `tests/static.test.mjs`, `tools/security-scan.mjs` |
| "undefined", "NaN", "Infinity%", "[object Object]" on screen | A field the server doesn't send; dividing by zero; an object where text was expected | Check the schema has the field; guard 0 | page-check `text` |
| Sideways scrolling on a phone | Fixed widths, wide tables, long words | `.table-wrap`, `min-width: 0` in grids (UI kit) | page-check `layout` (390 px) |
| A screen reader announces "edit text" with no name | An input without a label; an icon button without a name | `<label for>`, `aria-label`; an icon-only button (`UI.icon` inside) needs its own `aria-label` | page-check `a11y` warnings |
| Errors only for people signed in to several Google accounts | Google's multi-account limitation | `withAccountHint` in the UI kit; skill `gas-web-app-access` | `UI.errors` (`call`) |
| The page jumps for a moment after loading or resizing; "ResizeObserver loop completed with undelivered notifications." in the log | Code inside a `ResizeObserver` callback changes the size of what it observes (e.g. drawing a chart there) | Do that work in `requestAnimationFrame` (as `Charts` does) | page-check `resize` warning; `UI.errors` (`resize`, no message on screen) |

Platform facts behind the table: `research/sources.md` (google.script.run return values, private functions, the 6-minute limit). Browsers limit what `window.onerror` sees of scripts from another origin (`mdnCrossorigin`); Chrome reports them as "Script error." with no details (observed), so `UI.errors` skips those. A ResizeObserver loop is an `error` event on `window`, not an exception (`mdnResizeObserver`): Chrome's console and DevTools show nothing, so only the page's own report (`UI.errors`) reveals it.

## 3. Before you ship a page

1. Build it in its mockup first (`gas-ui-ux-builder`): the mock bar simulates latency, failures and empty results — try all three.
2. `node tools/build-catalog.mjs` (production pages are generated from mockups), then the app project's own tests: `node --test "tests/*.test.mjs"`.
3. Run the checker on the app project, as every kind of person who uses it:
   ```text
   node tools/page-check.mjs --project ../my-app --as owner,editor,viewer,customer
   ```
   Options: `--pages A,B` (only these), `--sizes 1366x900:light,390x844:dark` (the default), `--prop NAME=value` (Script Properties for this run only; e.g. a folder id), `--setup addSampleRows` (functions run first as the owner; `addSampleRows` is the default when the project has it, `none` skips), `--as anonymous` (the sign-in screen of app accounts), `--strict` (warnings fail too), `--json report.json`. Exit code 0 clean, 1 problems, 2 could not run. It changes no files: the emulator keeps its data in memory.
4. Fix every **error** before pushing; fix **warnings** unless you can say why not.
5. For looks (spacing, colours, dark mode), take screenshots: `node tools/screenshot.mjs <page.html> out.png 390 844 dark` (`gas-responsive-app-builder`).

What it does: starts the app in the local emulator (the project's own `.gs` files on the kit's fakes, real `google.script.run` round trips with Apps Script's rules), adds people with the roles you ask for, opens each page their navigation shows them, waits until no server call is running, then reads what the page shows.

## 4. Reading the report

| Kind | Level | Meaning → what to do |
|---|---|---|
| `render` | error | The page didn't render (doGet failed): the text shown is Google's error — fix the template or `doGet` |
| `script` | error | An exception, `console.error`, a failed load, or an error the page reported itself ("the page reported: …" — an error event that was no exception) — the message has file and line |
| `call` | error | A server call failed: `api <action> → CODE: message` (for `INTERNAL`, the server's log line follows) |
| `error state` | error | The page shows an error box — usually the same cause as a `call` |
| `layout` | error | Horizontal scroll at that width |
| `text` | error | "undefined", "NaN", "Infinity" or "[object Object]" on screen |
| `sign-in` | error | The page asked a Google-identified person to sign in (app accounts) |
| `setup` | warning | A Script Property the page needs is missing in this run — set it in the app; `--prop` here |
| `a11y` | warning | Unlabeled input, nameless button or link, image without `alt`, tabindex above 0 |
| `html` | warning | Duplicate ids, a label or ARIA reference to an id not on the page, a `<button>` in a form without `type` (it submits) |
| `resize` | warning | A ResizeObserver loop: the layout changed while it was measured and settled a frame later — move the resize work into `requestAnimationFrame` |

Not checked by page-check (review or other tests): what happens after clicks and form submits (`tests/browser.test.mjs` covers the kit's own flows), colour contrast, timing races, and pages of apps that only use app accounts (`--as anonymous` shows their sign-in screen).

## 5. After release: page errors in the log

Every page with the UI kit reports errors nobody handled — script errors, rejected promises, `google.script.run` failures and ResizeObserver loops — to the route `client.error`, which writes a WARN line in category `client` to `_Logs` (Logs page): message, page, kind (`error`, `rejection`, `call`, `resize`), source and line, the failed action, a short stack and the browser. The person sees one calm message ("Something went wrong on this page…"), once per page load — not for a failed call (the page shows its own error) or a layout loop (nothing failed).

Limits (so a broken page can't flood the log): each error once per page load, at most 5 reports per page load, 20 per person and 100 for all anonymous visitors together per 10 minutes; fields are cut short and control characters removed. Errors from scripts of another origin ("Script error.") are skipped — they carry no details.

Read them like this: the same message on many page loads is a bug to fix (reproduce with page-check or the mockup); `kind: call` with `Exceeded maximum execution time` is a slow route (`gas-performance-quotas`); `call` errors naming permissions are usually the multi-account case (`gas-web-app-access`).

## 6. shadcn/ui designs in an Apps Script app

Designs often come from shadcn/ui admin templates (e.g. the Laravel + React starter `shadcn-lar`, MIT). Their React/Tailwind components don't run in HtmlService as they are; rebuild the pattern with the UI kit (vanilla JS, no CDN, no build step — the kit's rule):

| shadcn/ui | UI kit |
|---|---|
| Button (variants, sizes) | `.btn` + `.btn-primary` / `.btn-danger` / `.btn-ghost`, `.btn-sm` / `.btn-lg` / `.btn-icon` |
| Card | `.card`, `.card-header`, `.card-body` |
| Dialog, Alert dialog | `UI.modal`, `UI.confirm` |
| Sheet, Drawer | `UI.drawer` |
| Toast, Sonner | `UI.toast` |
| Tabs | `UI.tabs` |
| Form + schema validation (react-hook-form + zod) | The server's `Validate.record` is the rule; `UI.showFieldErrors` / `UI.clearFieldErrors` show its `VALIDATION` details per field |
| Data table (sort, filter, paginate, select) | Records pages (`templates/frontend/RecordsPage.html`, route `records.list` with a query) |
| Skeleton | `UI.skeletonRows` |
| Empty and error states, error pages | `UI.emptyState`, `UI.errorState` (with retry); `doGet` answers pages a role can't open |
| Badge | `.badge` |
| Avatar | `UI.format.initials` |
| Combobox | The link picker of records pages (route `records.options`) |
| Date picker | `<input type="date">` |
| Charts | `Charts` (`mockups/shared/charts.js`): line, bar, donut, scatter, funnel, sparkline — with a table view |
| Theme switch | `UI.theme` |
| App sidebar | `templates/frontend/AppShell.html` |
| Command menu (⌘K) | Not in the kit: `UI.modal` + `UI.h` over the page list in the boot data (`boot.pages`) |

Bundling React and shadcn into one HtmlService file with a build tool is possible but outside the kit (a build step, large single files, its own `google.script.run` wrapper); treat it as a community pattern and test it with page-check like any other page.

## 7. Checklist

- [ ] Built in the mockup; tried slow, failing and empty server answers.
- [ ] Every server call through `gasRun`, with loading, empty, error (retry) and success states; buttons busy while it runs.
- [ ] No `innerHTML` with data; boot data instead of scriptlet variables.
- [ ] `node tools/page-check.mjs --project <app> --as <every role that uses it>` — no errors; warnings fixed or explained.
- [ ] Looked at 1366 px light and 390 px dark (sidebars: 300 px).
- [ ] After release: `_Logs`, category `client`, checked in the first days.
