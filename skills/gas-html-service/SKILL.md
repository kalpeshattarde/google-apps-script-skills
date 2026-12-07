---
name: gas-html-service
description: Build Apps Script HTML Service UIs - Sheets/Docs sidebars and dialogs, custom menus, templated web app pages, include() partials, google.script.run calls, google.script.host/url/history, IFRAME sandbox rules and mobile layout. Use for any HtmlService, doGet, sidebar, dialog or google.script.run work.
---

# HTML Service: sidebars, dialogs, web app pages

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/WebApp.gs`, `templates/frontend/*.html`, `templates/frontend/UiKit.html`. Recipes 04 (menus/sidebars/dialogs), 05 (templated web app), 06 (client↔server calls), 17 (search), 18 (live status).

## Choose the surface
| Surface | Open with | Size | Notes |
|---|---|---|---|
| Sidebar | `SpreadsheetApp.getUi().showSidebar(html)` | fixed ~300 px wide | Single column; one per editor; stays open while the user edits |
| Modal dialog | `ui.showModalDialog(html.setWidth(w).setHeight(h), title)` | you set it | Blocks the editor; close with `google.script.host.close()` |
| Modeless dialog | `ui.showModelessDialog(html, title)` | you set it | Editor stays usable |
| Web app page | `doGet(e)` returns `HtmlOutput` | full page | Needs a deployment; `e.parameter`, `e.pathInfo` |
| Alert/prompt | `ui.alert()` / `ui.prompt()` | native | Server waits for the answer; no HTML |

Menus: `onOpen(e)` → `SpreadsheetApp.getUi().createMenu('App').addItem('Open', 'showSidebar').addToUi()` (simple trigger: no authorized services inside, keep it fast).

## Page structure (kit pattern)
```html
<!-- Index.html -->
<!DOCTYPE html><html><head><base target="_top"><?!= include('UiKit'); ?></head>
<body data-boot="<?= bootJson ?>"> … <script> /* page logic calling gasRun('records.list', {...}) */ </script></body></html>
```
```js
// WebApp.gs (kit): template + escaped boot data + viewport
const t = HtmlService.createTemplateFromFile('Index'); t.bootJson = JSON.stringify(boot);
return t.evaluate().setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
```
- `<?= ?>` HTML-escapes; `<?!= ?>` prints raw — use it **only** for your own `include()` partials.
- Keep boot data tiny (identity, role, settings). Load records asynchronously so the page paints fast.
- Templates run on the server at evaluate time; they cannot see client state.

## Calling the server
```js
google.script.run
  .withSuccessHandler(res => …)
  .withFailureHandler(err => …)   // ALWAYS — errors are silent otherwise
  .withUserObject(ctx)            // optional, passed as 2nd arg to handlers
  .api('records.list', { table: 'Customers', page: 1 });
```
- Arguments/returns: primitives, plain objects, arrays, or a single `<form>` element. `Date`, functions, DOM nodes, `undefined` inside arrays don't survive — `Date` makes the whole result `null`. Kit: `toClientSafe_()` + ISO strings.
- Calls are asynchronous and can finish out of order — guard search results with a sequence number (`recipes/17`).
- Every top-level server function without a trailing `_` is callable by anyone who can open the page. Expose one `api(action, payload)` (kit `Api.gs`) and keep the rest private.
- Kit client helper `gasRun(action, payload)` returns a Promise and unwraps the `{ok,data|error}` envelope; outside Apps Script it hits `MockServer` so mockups run locally.

## Client APIs
- `google.script.host.close()`, `.editor.focus()`, `.setWidth()/.setHeight()` (dialogs).
- Web apps only: `google.script.url.getLocation(cb)` (query + hash), `google.script.history.push/replace/setChangeHandler` (deep links; kit Router in `mockups/navigation/app-shell.html`).

## Sandbox & browser rules
- Only the IFRAME sandbox remains: links that leave the app need `target="_top"` or `_blank` (`<base target="_top">`); top navigation needs a user gesture (`allow-top-navigation` is not set). Links to other pages of the app use the full `/exec` URL (`KitShell.url('Page')`), never a relative `?page=…`, which resolves against the sandbox frame's address.
- `<base target="_top">` applies to **every** link, in-page ones too: `href="#section"` or `href="#"` would send the whole tab to the frame's own URL. Give in-page links `target="_self"` (skip links, section menus) or use a `<button>`; never use `href="#"` as a placeholder. Kit convention: derived from how `<base>` works, not stated by Google (`research/sources.md`).
- Don't `location.reload()` a page: retry the server call or re-render the view (`App.html` does this).
- Downloads work (`allow-downloads`; `UI.download`). Clipboard writes may be refused in the frame: use `UI.copy(text)`, which falls back and says honestly when copying failed.
- Meta tags in the HTML file are ignored — use `addMetaTag` (viewport, mobile-web-app-capable, apple-mobile-web-app-capable, google-site-verification).
- Load external JS/CSS over HTTPS with pinned versions; prefer inline kit files (`UiKit.html`).
- Embedding a web app in Google Sites or another site: enable `ALLOW_EMBED` in `templates/backend/Config.gs` (or Script Property `ALLOW_EMBED=true` for `setXFrameOptionsMode(ALLOWALL)`) and add your own clickjacking protection; see skill `gas-google-sites`.
- `localStorage` works but is per-origin and per-user-browser; never store secrets or authoritative data there.

## UI quality bar
Loading, empty, error and success states; buttons disabled while busy (`UI.busy`); `textContent` only; labels tied to inputs; focus visible; works at 300 px (sidebar), 390 px (phone) and 1366 px; dark mode via `prefers-color-scheme`; no layout shift when data arrives (skeleton rows).

## Multi-Account Immunity & In-Sheet Panels
Google Web Apps frequently fail in multi-account browser sessions with Drive 404 errors (*"Sorry, unable to open the file at present"*). Two architectural rules ensure 100% resilience:

### 1. In-Sheet Panel Pattern (`showModalDialog`)
When users access tools from within a spreadsheet, open the interface as a modal dialog instead of an external browser tab:
```javascript
function openToolkitPanel() {
  const html = HtmlService.createHtmlOutputFromFile('Index')
    .setWidth(1200)
    .setHeight(800);
  SpreadsheetApp.getUi().showModalDialog(html, 'App Title');
}
```
- **Why it is 100% immune:** It executes directly inside the authenticated spreadsheet document session. It completely bypasses browser URL rewrites (`/macros/u/1/`), Google Drive container proxy ACL checks, and third-party iframe cookie blocking.

### 2. Pure, Instant `doGet(e)` (<50ms)
- `doGet(e)` must **never** execute synchronous database initialization, sheet writes (`setValues()`, `syncConfigSheet()`), or heavy external API calls.
- Synchronous mutations during page evaluation trigger permission exceptions or execution timeouts while Google's proxy is resolving account tokens.
- Return the evaluated HTML output immediately. Let the client frontend fetch dynamic data asynchronously via `gasRun()` after initial paint.

## Common failures
The full catalogue of page errors (cause → prevention → how it is caught), the page checker and page errors in the app's log: skill `gas-frontend-quality`.

| Symptom | Cause | Fix |
|---|---|---|
| "Sorry, unable to open the file at present / at this time" | Multi-account browser redirect (`/macros/u/1/`) failing Drive ACL container check against Account 0 | Set container Sheet/folder to `ANYONE_WITH_LINK, VIEW`, append `?authuser=0`, or launch as In-Sheet Panel (`showModalDialog`) |
| Success handler gets `null` | `Date` in the result | `toClientSafe_` / ISO strings |
| Nothing happens on click | No failure handler; server threw | Add `withFailureHandler`, check Executions |
| "Script function not found" | Function private (`_`) or file not saved/pushed | Expose via `api()`; push |
| Link opens blank inside frame | Missing `target="_top"` | `<base target="_top">` |
| Clicking a `#section` link or a breadcrumb leaves the app | `<base target="_top">` also targets in-page links | `target="_self"`, or a button |
| Page tiny on phone | Viewport meta in file | `addMetaTag('viewport', …)` |
| `google.script.run` fails with "PERMISSION_DENIED" / "Authorization is required"; the page itself shows "Sorry, unable to open the file" | Browser signed in to several Google accounts (Google: not supported for Apps Script, add-ons or web apps); or new scopes not yet approved | Private window or sign out of the other accounts (`gasRun` adds this hint); run any function in the editor to approve scopes — `gas-web-app-access` |
| A link built from `ScriptApp.getService().getUrl()` opens the error page for others | In the test deployment `getUrl()` returns the `/dev` URL, which only editors can open | Links that leave the page: `publicAppUrl_()` (pinned `/exec`, `gas-web-app-access`) |
| Test says "no overflow at 390 px" but phones overflow | Test page rendered without the viewport tag `addMetaTag` adds → laid out 980 px wide | Add `<meta name="viewport" content="width=device-width, initial-scale=1">` when rendering templates in tests |
| Sidebar layout broken | Desktop grid in 300 px | Single column, `min-width:0` |
