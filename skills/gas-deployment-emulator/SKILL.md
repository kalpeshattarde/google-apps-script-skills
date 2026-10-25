---
name: gas-deployment-emulator
description: Rehearse an Apps Script deployment locally - web app /exec and /dev URLs, versions, google.script.run, webhooks through doPost's redirect, the Execution API, triggers, spreadsheet menus/sidebars and access rules (tools/gas-local.mjs) - then check the real deployment (tools/live-check.mjs). Use before deploying, or to debug webhook, redirect, identity or version problems.
---

# Rehearse a deployment locally, then check the real one

Input: `[project folder]`. Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Tools: `tools/gas-local.mjs` (emulator; logic in `tools/lib/gas-local.mjs`, `gas-html.mjs`), `tools/live-check.mjs`. Recipe 33. Tests: `tests/gas-local.test.mjs`. Related: `gas-testing-debugging` (logic on fakes), `gas-deployment-maintenance` (real releases), `gas-api-integrations` (webhooks).

## 1. Which test answers which question
| Question | Use | Proves |
|---|---|---|
| Does my server logic work? | Node tests on fakes (`gas-testing-debugging`) | Logic, under the fakes' model |
| Does it behave like a deployment — URLs, redirects, who may open it, versions, triggers? | **Emulator** (this skill) | Behaviour against documented rules, on your machine |
| Does the real deployment answer? | **live-check** after deploying | That Google serves it as expected from outside |
| Does everything really work? | `/dev` click-through, the Executions page, a pilot | Only this proves a real deployment — never claim it from the emulator |

## 2. Run it
```
node tools/gas-local.mjs serve --project <app folder>        # http://127.0.0.1:8484/__gas/ (dashboard)
node tools/gas-local.mjs deploy --project <app folder> --description "v1"
node tools/gas-local.mjs run setupDatabase --project <app folder>
```
- The project is a clasp folder (`src/appsscript.json`); generated apps (`gas-app-blueprints`) work as they are.
- First start with no saved data runs `setupDatabase()` as the owner (`--owner`, default `owner@example.com`).
- Data (sheets, Script Properties, triggers, outbox) lives in `<app>/.gas-local/`, which ignores itself in git. Use test values only.
- It binds to 127.0.0.1, never contacts Google, sends no mail and makes no outside calls: `UrlFetchApp` answers come from `.gas-local/fetch-fixtures.json` (`[{ "match": "https://api.example.com/", "status": 200, "body": {…} }]`), otherwise `200 {}`.

## 3. What it reproduces
| Behaviour | In the emulator | Status |
|---|---|---|
| `/dev` runs the saved code for editors; `/exec` runs the deployment's version | `/macros/s/<head>/dev`, `/macros/s/<id>/exec` | Documented |
| A new version on the same deployment keeps the `/exec` URL | `deploy --deployment <id>` | Kit release rule (recipe 21) |
| `doGet`/`doPost` event object (`parameter`, `parameters`, `queryString`, `pathInfo`, `postData`, `contentLength` −1 on GET) | Same fields | Documented |
| No request headers in `doPost`; no custom status codes | Headers dropped; errors still HTTP 200 | Documented / community-observed |
| ContentService output through a one-time URL | 302 → `/macros/echo?…` once (Google: `script.googleusercontent.com`) | Documented (302: community-observed) |
| A client that re-POSTs to the redirect target gets 405 (doPost already ran) | Same | Community-observed |
| Parameters `c` and `sid` → HTTP 405 | Same | Documented |
| "Who has access" and "Execute as" | Sign-in for anonymous callers, 403 for other domains, `/dev` for editors | Documented values; Google's own pages emulated |
| `Session.getActiveUser()` when executing as the owner | Visitor email only inside the owner's Workspace domain | Kit model (`gas-auth-security`) |
| `google.script.run`: public functions only; Dates rejected | `_` functions refused; a Date in a result → `null` + warning | Documented; the null is the kit's rule |
| `scripts.run`: deployment id, `devMode` owner-only, `{done, response.result}` / `{done, error{code 3 or 10, details[0]}}` | Same, needs `executionApi` in the manifest | Documented (`@type` strings: kit assumption) |
| Every execution reloads all files (fresh globals); data persists | Same | Kit observation (top-level code runs every time) |
| 6-minute limit | `--time-limit <s>`; "Exceeded maximum execution time" | Documented |
| Installable triggers run as their creator | Run as the owner on the saved code; `--clock` fires due ones; the dashboard can advance an emulated clock | Documented (saved-code part: community-observed) |
| Time-driven event object (`e['day-of-month']`, `e['day-of-week']` 1 = Monday … 7 = Sunday, `hour`, `minute`, `timezone` "UTC", `triggerUid`, `week-of-year` …) | Same fields | Documented (Event objects guide) |
| Bound spreadsheet: `onOpen(e)` builds menus with `SpreadsheetApp.getUi()`; menu items open sidebars and dialogs; `alert`, `toast` | Dashboard → Spreadsheet: open, pick a menu item; sidebar (300 px) and dialog shown in iframes, `google.script.host.close/setHeight/setWidth` work | Documented services; the dashboard stands in for the Sheets editor |
| `getUi()` outside the spreadsheet (web app, Execution API, time-driven trigger) fails | Throws "Cannot call SpreadsheetApp.getUi() from this context." | Commonly seen message (emulator wording) |
| Simple triggers: 30 s; can't use services that need authorization | `onOpen`/`onEdit` run as simple triggers; MailApp, GmailApp, UrlFetchApp, CalendarApp, DriveApp, DocumentApp, FormApp, SlidesApp throw | Documented rules; the list and message are emulator choices |
| A person's cell edit fires `onEdit(e)` and installable edit/change triggers; script writes don't | Click a cell on the dashboard; `e.range`, `e.value`, `e.oldValue`, `e.user`, `e.authMode` (LIMITED simple, FULL installable) | Documented (Event objects guide, Simple triggers) |
| Form responses fire form-submit triggers | Dashboard → "Submit response": row in `Form Responses 1`, `e.namedValues`, `e.values`, `e.range` | Documented fields; the sheet layout is emulated |
| `google.script.run` with a `<form>` containing a file | The file arrives as a Blob (`getName`, `getContentType`, `getBytes`) | Documented (form parameter); size limits not modelled |
| HtmlService templates, `include()`, ignored `<title>`/viewport tags | Scriptlets evaluated; escaping approximated; ignored tags reported | Documented; contextual escaping approximated |

## 4. Test plans
**Webhook receiver**
1. Script Properties (dashboard): `WEBHOOK_KEY_<SOURCE>` = a test value.
2. Send it the way a provider does — follow the redirect with GET: `curl -s -L "<exec>?source=razorpay&key=<test>" -H "Content-Type: application/json" -d @event.json`. (`curl -X POST -L` keeps POSTing to the redirect target and gets 405 — on Google too.)
3. Expect `{"ok":true}` after one redirect; a wrong key → `{"ok":false,…}` with HTTP 200; a repeated event id → no second processing.
4. Triggers → Run now on `processInbox`; give the provider re-check a reply in `fetch-fixtures.json`; read the execution log.
5. App with access DOMAIN or MYSELF: anonymous callers are sent to sign-in — real providers can't reach it. Use "Anyone, even anonymous" for the receiver, or the edge relay (`templates/edge/`).

**Who can open what** — switch account on the dashboard (owner, `staff@<domain>`, `outsider@other.example`, anonymous) and open each page; compare with the audience in the brief (`gas-user-accounts`).

**Release rehearsal** — `deploy` (v1) → change code → `/dev` shows it, `/exec` doesn't → `deploy --deployment <id>` → same URL, new code. Then do the same for real (recipe 21).

**Execution API client** — add `"executionApi": { "access": "MYSELF" }`, deploy, `POST /v1/scripts/<id>:run` with header `X-Gas-Local-User: <email>` and body `{ "function": "…", "parameters": […] }`.

**Spreadsheet (bound) scripts** — dashboard → Spreadsheet → "Open spreadsheet (onOpen)": your menus appear; pick each item and check its sidebar/dialog at 300 px, its alerts and toasts. Click a cell to type as the signed-in person: the simple `onEdit` runs (a call to MailApp/UrlFetchApp there fails, as on Google), then installable edit triggers. Install your form-submit trigger and "Submit response" to test `e.namedValues` handling.

**Jobs and triggers** — run `installTriggers()`, start with `--clock`, start a job; the kick trigger and `runJobs` fire on their own. Or use "Advance" on the dashboard (e.g. 60 minutes) to fire hourly/daily triggers without waiting; handlers get the documented time-driven event. `--time-limit 20` shows where long work breaks before Google's 6 minutes do.

## 5. What it cannot tell you
Say these are unverified in every report: OAuth consent and scopes; quotas other than the email counter; simultaneous executions and lock contention between people (use `tests/lib/sandbox.mjs` fault injection); real Sheets/Drive/Calendar/Gmail behaviour; the real Sheets editor UI (the dashboard only stands in for menus, sidebars and dialogs; sidebar width, dialog chrome and add-on menus may differ); the IFRAME sandbox (pages are served top-level here — check `target="_top"` links on `/dev`); cold starts and latency; Google's exact error, sign-in and access pages; how each provider handles Google's redirect. "Passed in the emulator" ≠ "deployed and verified".

## 6. After the real deploy: live check
```
node tools/live-check.mjs --url https://script.google.com/macros/s/<id>/exec [--page Customers] [--expect-public]
```
Read-only GETs: the kit's `?health=1` route through Google's redirect, the home page (or Google sign-in), an optional page. Google's error pages are named with what they mean: "does not exist" (wrong or deleted id) and "Sorry, unable to open the file" (not served to a signed-out visitor — access not "Anyone", or archived; people with several Google accounts see it too: `gas-web-app-access`). Workspace URLs (`/a/macros/<domain>/s/…`) are accepted; a link with `/u/N/` is flagged. The emulator shows the same two Google texts for an unknown deployment and for an account its access refuses. `--post '<json>' --query "source=…&key=…"` runs `doPost` for real — ask the user first, use a test key and a payload the handlers ignore. Use `--expect-public` for webhook receivers and public forms.

## 7. Checklist
- [ ] Emulator: every page opens for each intended role; no execution errors or ignored-tag warnings.
- [ ] Webhooks: right key → ok after one redirect; wrong key → `ok:false`; duplicates ignored; inbox processed.
- [ ] Access results per account match the brief; receivers reachable without sign-in.
- [ ] Release rehearsal: `/exec` unchanged until the deployment is updated.
- [ ] Real deploy: live-check passes; `/dev` clicked through; Executions page clean; report states what stayed unverified.
