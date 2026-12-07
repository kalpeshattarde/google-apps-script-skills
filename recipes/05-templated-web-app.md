# 05 · Templated web app (pages, partials, boot data, routing)

**Problem.** One giant HTML file, data printed into `<script>` blocks with `<?!= ?>` (XSS), meta tags that don't work, and code changes that never reach users.

**Recommended solution.** One `doGet` router, an allowlisted `PAGES` map, partials via `include()`, small boot data passed through an escaped data attribute, data loaded asynchronously, viewport set with `addMetaTag`.

**Prerequisites.** `templates/backend/WebApp.gs`, `templates/frontend/Index.html`, `UiKit.html`, `App.html`.

## Code

`WebApp.gs` (from templates):

```javascript
const PAGES = { Index: { title: '', minRole: 'none' }, Admin: { title: 'Admin', minRole: 'admin' } };

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params['hub.mode']) return handleMetaVerification_(params);       // webhook verification
  if (params.health === '1') return jsonOutput_({ ok: true });            // uptime checks
  const name = Object.prototype.hasOwnProperty.call(PAGES, params.page) ? params.page : 'Index';
  const ctx = Auth.context();
  if (!Auth.atLeast(ctx.role, PAGES[name].minRole)) return HtmlService.createHtmlOutput('No access');
  return renderPage_(name, PAGES[name].title, { page: name, route: params.route || '' });
}

function renderPage_(file, title, boot) {
  const t = HtmlService.createTemplateFromFile(file);
  t.bootJson = JSON.stringify(boot || {});
  return t.evaluate()
    .setTitle(title || APP.NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')   // <meta> tags inside files are ignored
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}
function include(filename) { return HtmlService.createHtmlOutputFromFile(filename).getContent(); }
```

`Index.html` (abridged; full file in templates):

```html
<!DOCTYPE html>
<html>
<head><base target="_top"><?!= include('UiKit'); ?></head>
<body data-boot="<?= bootJson ?>">   <!-- <?= ?> HTML-escapes; never <?!= ?> with data -->
  <main id="main">…</main>
  <?!= include('App'); ?>           <!-- page script last so HTML renders first -->
</body>
</html>
```

`App.html`:

```html
<script>
  const boot = UI.boot();                       // JSON.parse(document.body.dataset.boot)
  gasRun('session.get').then(s => { document.getElementById('who').textContent = s.email || 'Guest'; });
</script>
```

Client-side routing inside the page: use the Router from `mockups/navigation/app-shell.html` (google.script.history in web apps, location.hash elsewhere).

## Deploy
1. Deploy → New deployment → Web app. *Execute as*: Me (shared data, anonymous allowed) or User accessing (reliable identity). *Who has access*: Only me / Domain / Anyone with Google account / Anyone.
2. After every change: Deploy → Manage deployments → Edit → Version: **New version** → Deploy. The `/exec` URL stays the same; `/dev` always runs the latest saved code but only for editors.

## Scopes
From the services you call; `userinfo.email` for identity.

## Example
`https://script.google.com/macros/s/AKfy…/exec?page=Admin` → admin page for admins, "No access" otherwise.

## Test
- `/dev` URL while developing; `/exec` after deploying a version.
- Check mobile layout (viewport set) and that `?page=unknown` falls back to Index.
- `?health=1` returns JSON.

## Common failures
| Symptom | Cause | Fix |
|---|---|---|
| Changes not visible to users | Deployment still on an old version | Create a new version on the same deployment |
| "Sorry, unable to open the file at present / at this time" | Google Drive validates container ACL against browser Account 0 instead of Account 1 | Set sheet/folder to `ANYONE_WITH_LINK, VIEW`, append `?authuser=0`, or launch via In-Sheet Panel (`showModalDialog`) |
| HTTP 405 "file does not exist" | Query parameter named `c` or `sid` | Rename it (reserved) |
| Page tiny on phones | Viewport meta in HTML is ignored | `addMetaTag('viewport', …)` |
| Links break inside the iframe | Missing target | `<base target="_top">` or `target="_blank"` |
| Blank page, no error | Exception inside a scriptlet | Keep templates simple; load data via google.script.run |

## Performance & security
- "No content is sent to the client until the processing is complete" for templates — keep scriptlets trivial.
- **Pure, instant `doGet(e)` (<50ms):** Never run synchronous database writes, schema syncs, or heavy Drive calls in `doGet`. Return HTML immediately and fetch dynamic records asynchronously via `gasRun()` after render.
- Any public top-level function is callable from the page: keep helpers `private_`, route everything through `api()`.
- `XFrameOptionsMode.ALLOWALL` only when embedding in Google Sites or elsewhere (`APP.ALLOW_EMBED` / Script Property `ALLOW_EMBED=true` in kit `Config.gs`/`WebApp.gs`), then defend against clickjacking yourself — see [gas-google-sites](../skills/gas-google-sites/SKILL.md).

Docs: [Web apps](https://developers.google.com/apps-script/guides/web) · [XFrameOptionsMode](https://developers.google.com/apps-script/reference/html/x-frame-options-mode) · [Templates](https://developers.google.com/apps-script/guides/html/templates) · [HtmlOutput.addMetaTag](https://developers.google.com/apps-script/guides/html/best-practices)
