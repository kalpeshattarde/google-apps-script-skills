---
name: gas-image-urls
description: Pictures in Apps Script apps - upload a photo (resized in the browser), store it in Drive, get a link, and show pictures by URL on pages with UI.image. Private pictures as app-image:<id> (data: URIs through api()), public ones with "anyone with the link". Use for product photos, avatars, logos and image fields.
---

# Pictures and picture links

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/modules/Images.gs` (routes `images.*`), `templates/data/Schemas.gs` (`Images`), `mockups/shared/ui.js` → `templates/frontend/UiKit.html` (`UI.image`, `UI.prepareImage`, `UI.pickImage`, `UI.imageSrcOk`). Mockup: `mockups/forms/image-library.html` (page `Images`). Recipe 36. Tests: `tests/modules.test.mjs` (images), `tests/browser.test.mjs` (image library, logo upload). Docs: `contentMimeType`, `driveFile`, `driveAccess`, `drivePermission`, `driveApiFiles`, `mdnCanvasToBlob`, `htmlRestrictions`.

## 1. What Apps Script can and can't do (checked 2026-10-22)

| Fact | Consequence |
|---|---|
| A web app can't answer with image bytes: `ContentService.MimeType` is CSV, ICAL, JAVASCRIPT, JSON, TEXT, VCARD only | No `…/exec?img=…` picture URLs. Private pictures reach the page as `data:` URIs through `api('images.get')` |
| Drive API `thumbnailLink` lasts hours and needs credentials unless the file is public | Never store it |
| `File.setSharing(Access.ANYONE_WITH_LINK, Permission.VIEW)` makes a file viewable by anyone who has the link; admins can turn that off (then it throws) | Public links are a per-picture choice, and may be unavailable |
| `https://drive.google.com/thumbnail?id=<id>&sz=w1600` shows a link-shared picture | **Community pattern, unverified** — `Images.gs` stores it as `src`; the app itself shows pictures through `app-image:` so it doesn't depend on it |
| `google.script.run`'s payload limit is not documented | Shrink in the browser first (`UI.prepareImage`); the server takes at most 2 MB |

## 2. Choose where a picture lives

| Need | Use | Reference stored in your table |
|---|---|---|
| Picture only people with a role in the app may see (staff photos, receipts) | Images module, private (default) | `app-image:<id>` |
| Picture shown in emails, Docs, a website or to signed-out visitors | Images module with **Make public** (anyone with the link) — confirm it with the owner first | the `src` link |
| Picture already on a website or CDN you control | Nothing to upload | its `https://` URL |
| The app's own logo | Settings → Branding (stored in `_Assets`, ≤ 48 KB, any photo is resized) | — (recipe 30, `gas-app-branding`) |
| Many large pictures, video, public galleries at scale | Outside Apps Script (Cloud Storage or a CDN) | `https://` URL |

## 3. Procedure

1. Add `templates/modules/Images.gs` and the `Images` table (or pick the **Images** page in the app maker — `create-app` then copies both and adds the `drive` scope). Set Script Property `IMAGES_FOLDER_ID` to a folder only the app's account uses.
2. Picture field in your own table: a `string` (or `url` if you allow only public links) holding `app-image:<id>` or `https://…`. Validate on the server that a value is one of those two forms.
3. Upload from a page:
   ```js
   UI.pickImage({ maxSide: 1600, maxBytes: 900 * 1024 }).then(function (pic) {
     if (!pic) return; // cancelled
     return gasRun('images.upload', { name: pic.name, mimeType: pic.mimeType, base64: pic.base64, alt: altText, width: pic.width, height: pic.height });
   }).then(function (img) { record.photo = img.ref; });
   ```
4. Show it anywhere: `UI.image(record.photo, { alt: record.name, width: 64, height: 64, label: record.name })`. Missing, broken or refused references (`javascript:`, `http:`, SVG) show a tile with initials; nothing is ever put into the page as HTML.
5. Public link only when needed: `gasRun('images.update', { id, share: true })` → `src`. Handle `CONFIG` (link sharing disabled) by keeping the picture private.
6. Test: `node --test tests/modules.test.mjs` (images) on fakes; then on a real account check the public link in an incognito window and that `images.get` works for each role (recipe 35).

## 4. Rules

- Types PNG, JPEG, WebP, GIF, checked by magic bytes on the server; **SVG is refused** (it can carry script).
- Drive calls are made outside `Db.withLock_`; a failed row write trashes the new file (no orphans).
- The Drive file id is a hidden field: it never reaches the browser. `shared` and `src` are read-only for clients.
- Deleting trashes the file only if it is inside `IMAGES_FOLDER_ID`.
- Every picture gets alt text; decorative ones pass `alt: ''`.
- Never put `ScriptApp.getOAuthToken()` into a page to fetch Drive files from the browser (it carries every scope).

## 5. Unverified — check on a real account

- The `drive.google.com/thumbnail?id=…` link for link-shared files (does it show in an `<img>` signed out, at what sizes).
- That `setSharing(Access.PRIVATE, Permission.VIEW)` removes the link again (`Images.gs` reads `getSharingAccess()` back).
- data: URIs in HtmlService pages on a deployment (checked only in local browsers).
