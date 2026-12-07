---
name: gas-google-sites
description: Deploy and embed Apps Script web apps on modern Google Sites - why Classic Sites Data API and SitesApp cannot edit modern Sites, enabling XFrameOptionsMode.ALLOWALL (ALLOW_EMBED), Insert > Embed vs Full page embed, custom domains, permissions and iframe auth trade-offs, clickjacking safety. Use for Google Sites deployment or embedding.
---

# Deploy & embed Apps Script web apps on Google Sites

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/WebApp.gs` (`xFrameOptionsMode_()`), `templates/backend/Config.gs` (`APP.ALLOW_EMBED`, `WEB_APP_URL`), `tools/live-check.mjs`, `tools/gas-local.mjs`. Sources and dates: `research/sources.md` ("Added 2026-12-07"). Related: `gas-web-app-access`, `gas-deployment-maintenance`, `gas-html-service`, `gas-user-accounts`, `gas-responsive-app-builder`.

## 1. Reality check: Classic Sites API vs modern Google Sites

Do **not** try to push pages, HTML, or deployments into modern Google Sites through an API:

| API / Mechanism | Status (verified 2026-12-07) | What to do instead |
|---|---|---|
| **Google Sites Data API** (`sitesDevelopersGuide`, Java / Python / GData HTTP/XML) | **Deprecated** ("might stop working at any time"); **can only access Classic Sites** and **cannot access** rebuilt Google Sites (launched Nov 22, 2016) | Deploy your project as an Apps Script **Web App** (`/exec`) and embed it in Google Sites via **Insert > Embed** or **Pages > Full page embed** (§4) |
| **Apps Script `SitesApp`** | Classic Sites only; reference pages redirect to `/apps-script/reference` (no rebuilt-Sites API) | Same — never generate `SitesApp` calls for new Sites |
| **Classic Sites XML Gadgets** | Built for Classic Sites gadget containers | Use modern HTML Service (`doGet`) + **Insert > Embed > By URL**, or static client HTML in **Insert > Embed > Embed code** |

## 2. Prepare the Apps Script web app for framing

By default, Apps Script sets `X-Frame-Options` (`HtmlService.XFrameOptionsMode.DEFAULT`), so Google Sites refuses to render the app inside an iframe.

### Enable `ALLOWALL` safely (`WebApp.gs` + `Config.gs`)
`WebApp.gs` resolves framing per request via `xFrameOptionsMode_()`, keeping `DEFAULT` unless you opt in:

- **Option A — Script Property (no code edit):** Open **Project Settings → Script properties** and add `ALLOW_EMBED` = `true`. Applies immediately on the next `doGet(e)` call.
- **Option B — App config default:** Set `ALLOW_EMBED: true` inside `APP` in `templates/backend/Config.gs`, push with `clasp push`, and publish a **new version** on the existing deployment.
- **Standalone Apps Script snippet** (when not using the kit `WebApp.gs`):
  ```javascript
  function doGet() {
    return HtmlService.createTemplateFromFile('Index')
      .evaluate()
      .setTitle('My App')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  ```

### Clickjacking & frame safety (Documented requirement)
Setting `XFrameOptionsMode.ALLOWALL` removes `X-Frame-Options` for **all** websites — Google's `XFrameOptionsMode` reference warns that developers must add their own clickjacking protection. `HtmlOutput` has no method to set custom `Content-Security-Policy: frame-ancestors` headers (`research/sources.md`). Follow these rules whenever `ALLOW_EMBED` is enabled:

1. **Keep `ALLOW_EMBED: false` on internal/admin apps** that do not need Google Sites embedding.
2. **Keep `doGet(e)` strictly read-only** — never mutate data or run state-changing triggers during page load (`gas-web-app-access`).
3. **Require deliberate user confirmation** (modal confirmation or form submit) before destructive or financial actions inside `api()`, and keep admin-only routes gated by `Auth.require`.
4. **Add an "Open full app" fallback link** (`target="_blank" rel="noopener"`) for users whose browser blocks third-party cookies or cross-site Google authentication inside frames (§3, §4).

### Navigation, history API, and mobile layout inside Google Sites
- **Do not use `google.script.history` or rely on `google.script.url`:** Google's Web Apps guide explicitly states both are **not recommended for web apps embedded in Google Sites**.
- **Single-page vs multi-page embeds:** Generated kit pages (`AppShell.html`) use `<base target="_top">` and `target="_top"` links for standalone tabs; inside Google Sites, top-level navigation would try to replace the Site window (or may be restricted depending on Sites' outer embed sandbox — unverified). Prefer one of these patterns:
  1. **Single-page app (`templates/frontend/Index.html` + `templates/frontend/App.html`):** View switching happens inside the DOM without reloading or escaping the Google Sites frame.
  2. **Per-page Full Page Embed:** Create separate pages in Google Sites (**Pages > Full page embed**), each pointing to `/exec?page=Dashboard`, `/exec?page=Customers`, `/exec?page=Register`, and hide in-app links when embedding one view per Sites page.
- **Responsive layout:** Set `.addMetaTag('viewport', 'width=device-width, initial-scale=1')` in `WebApp.gs` (HTML file `<meta>` tags are ignored) and verify at 390 px width (`gas-responsive-app-builder`) so embedded sections on phones and tablets do not scroll horizontally.
- **Outbound links back to your Google Site (`WEB_APP_URL`):** Manually set Script Property `WEB_APP_URL` to your published Google Site URL (e.g. `https://sites.google.com/view/your-portal` or custom domain). `pinAppIds_()` in `templates/backend/Config.gs` preserves non-`/exec` URLs, so `publicAppUrl_()` in emails/messages links people to the Google Site while `boot.baseUrl` keeps the `/exec` URL.

## 3. Match Web App access to Google Sites audience

First deploy the script (**Deploy → New deployment → Web app**, or `clasp push` → `clasp create-version` → `clasp update-deployment`). Copy the canonical **`/exec`** URL (never `/dev`, never `/u/1/`, never `?authuser=1`; see `gas-web-app-access`).

| Google Site visibility (`Publish / Share`) | Web App `executeAs` / `access` | Recommended `/exec` URL | What happens for visitors |
|---|---|---|---|
| **Public** site (open to anyone) | `USER_DEPLOYING` (**Me**) + `ANYONE_ANONYMOUS` (**Anyone**) | `https://script.google.com/macros/s/<ID>/exec` | Zero Google sign-in wall inside the iframe; immune to multi-account clashes. Ideal for public forms, calculators, directories, custom domains. |
| **Public** site with login / customer portal | `USER_DEPLOYING` (**Me**) + `ANYONE_ANONYMOUS` + kit app accounts (`AUTH_MODE='password'`, `templates/modules/Accounts.gs`) | `https://script.google.com/macros/s/<ID>/exec` | Customers sign in inside your UI without Google accounts (`gas-user-accounts`). Test session storage in a live published Google Site with third-party cookies restricted. |
| **Restricted** Workspace intranet | `USER_DEPLOYING` (**Me**) + `DOMAIN` (**Anyone within domain**) | `https://script.google.com/a/macros/<domain>/s/<ID>/exec` | Workspace domain URL steers multi-login browsers to the corporate account. Set container Sheet/folder ACL carefully (`gas-web-app-access`) and provide a `target="_blank"` launch button if cookies fail. |
| Per-user Google identity required | `USER_ACCESSING` + `DOMAIN` or `ANYONE` | Domain URL or `/macros/s/<ID>/exec` | Unauthorized visitors may get an authorization prompt inside the frame (`webApps`); strict browser privacy/third-party cookie settings or Google sign-in framing policies often break interactive OAuth inside an iframe — always show an **"Open in new tab"** (`target="_blank"`) fallback to `/exec`. |

**Updating the app later:** Release through **Deploy → Manage deployments → Edit → Version: New version** (`gas-deployment-maintenance`). Keeping the same `/exec` URL updates the embedded Google Site automatically without touching Google Sites.

## 4. Embed, publish & connect a custom domain in Google Sites

Steps from Google Sites Help (`sitesEmbedHelp`, `sitesPublishHelp`, `sitesCustomDomain`):

1. **Choose how to embed the `/exec` URL:**
   - **Full-page app (recommended for portals/dashboards):** Right sidebar → **Pages** → hover **Add (+)** → **Full page embed** → name the page → **By URL** → paste `/exec` (or `/exec?page=<PageName>`) → **Insert**.
   - **Section inside an existing page:** Right sidebar → **Insert → Embed → By URL** → paste `/exec` → select **Whole page** (live app frame) → **Insert** → resize width and height so inner scrollbars are minimized.
   - **Fallback launch card via Embed code:** **Insert → Embed → Embed code** accepts static HTML, `<style>` CSS, and `<script>` JS (it runs in Sites' own embed sandbox and cannot call `google.script.run` directly, so use it only for a styled launch card linking `<a href="<execUrl>" target="_blank" rel="noopener">`).
2. **Publish & align sharing:**
   - Click **Publish** (top right) after any embed edit.
   - Click **Share** → **Published site** and set **Public** or **Restricted** (specific users, Google Groups, or Workspace domain) to match §3.
3. **Optional custom domain (`sitesCustomDomain`):**
   - Click **Settings (gear icon) → Custom domains → Start setup**.
   - Complete Search Console domain verification and configure the DNS record (e.g. `CNAME`) at your domain registrar as instructed by the wizard (up to 5 custom domains per site; allow up to 48 hours for DNS visibility). For Workspace accounts, admin console URL mapping may be required.

## 5. Troubleshoot & verify

| Symptom in Google Sites | Cause | Fix |
|---|---|---|
| Blank box, sad-face icon, or "refused to connect" | `WebApp.gs` still emits `XFrameOptionsMode.DEFAULT` | Set `ALLOW_EMBED=true` (Script Property or `Config.gs` + new deployment version) and check `page.headers['x-frame-options']` locally via `gas-local.mjs`. |
| "Sorry, unable to open the file at present / at this time" | `/dev` URL embedded, `/u/1/` index in URL, `Who has access` excludes viewer, or multi-account Drive ACL collision | Embed the canonical `/exec` URL (`cleanAppUrl_()`), align `access` (`ANYONE_ANONYMOUS` or `DOMAIN`), and follow `gas-web-app-access`. |
| App loads but API calls (`google.script.run`) fail inside iframe in strict browsers | Cross-site cookie partitioning / multi-login session clash | Use `USER_DEPLOYING` + `ANYONE_ANONYMOUS` (or kit `doPost` relay), or provide a clear `target="_blank" rel="noopener"` "Open in full window" fallback button. |
| Links inside embedded page escape or fail | `<base target="_top">` in multi-page kit pages | Embed single-page `Index.html`, use one Google Sites **Full page embed** per `?page=`, and keep external links `target="_blank" rel="noopener"`. |
| Bottom of app cut off or tiny mobile view | Fixed short container in Google Sites or missing viewport meta | Use **Full page embed** or drag container taller; ensure `addMetaTag('viewport', 'width=device-width, initial-scale=1')` is in `WebApp.gs`. |

### Pre-release checklist
- [ ] `ALLOW_EMBED` enabled only if framing is intentional; `doGet` is read-only and destructive `api()` routes require confirmation + roles.
- [ ] Latest code pushed, versioned, and verified via `node tools/gas-local.mjs serve` (`X-Frame-Options` omitted) and `node tools/live-check.mjs --url <.../exec> [--expect-public]`.
- [ ] Embedded URL in Google Sites is the canonical `/exec` URL (or Workspace `/a/macros/<domain>/s/<id>/exec`), never `/dev` or `/u/N/`.
- [ ] Google Site **Publish** clicked and **Share → Published site** visibility matches Web App `access`.
- [ ] Tested on the **published Google Site** (not only Sites editor preview!) in an incognito window as a non-owner on desktop and phone width.
