# 36 · Pictures: upload a photo, get a link, show it on any page

**Problem.** A photo from a phone is 2–5 MB, so uploads fail or are refused (the logo upload used to say "must be 48 KB or smaller"). Every picture field wants an `https://` URL that nobody has. And a picture URL pasted into a page is an injection risk.

**Solution.** Shrink the picture in the browser (`UI.prepareImage`), store it in one Drive folder through `api('images.upload')`, and keep a **reference**: `app-image:<id>` for a private picture, or a public link if you choose "anyone with the link". Show any reference with `UI.image()`.

Files: `templates/modules/Images.gs`, `Images` in `templates/data/Schemas.gs`, `UI.image` / `UI.prepareImage` / `UI.pickImage` in `mockups/shared/ui.js` (→ `templates/frontend/UiKit.html`), mockup `mockups/forms/image-library.html` (page **Images**). Skill: [gas-image-urls](../skills/gas-image-urls/SKILL.md). Tests: `tests/modules.test.mjs` (images), `tests/browser.test.mjs`.

## 1. Why not a URL served by the app?

An Apps Script web app can't answer with picture bytes: `ContentService.MimeType` has CSV, ICAL, JAVASCRIPT, JSON, TEXT and VCARD only (checked 2026-10-22). Drive's `thumbnailLink` lasts only hours. So:

| Reference | Works where | How the page shows it |
|---|---|---|
| `app-image:<id>` (private, the default) | Inside the app, for people whose role may read `Images` | `UI.image` calls `images.get` once per page and gets a `data:` URI |
| Public link (`src`, after **Make public**) | Anywhere: emails, Docs, websites, signed-out visitors | It's an ordinary `https://` URL. The form `drive.google.com/thumbnail?id=…&sz=w1600` is a **community pattern, not documented** — test it on your account |
| Your own `https://` URL (website, CDN) | Anywhere | Shown as it is |

## 2. Set up

1. Add the **Images** page in the app maker, or add a **photo** field (`type: 'image'`) to any own table (or copy `templates/modules/Images.gs` and the `Images` table into an existing project). The `drive` scope comes with it automatically.
2. Create a Drive folder for the app's pictures and set Script Property `IMAGES_FOLDER_ID` to its id (the part after `/folders/` in its URL).
3. `setupDatabase()` creates the `Images` sheet.

## 3. Upload from your own page

```js
UI.pickImage({ maxSide: 1600, maxBytes: 900 * 1024 }).then(function (pic) {
  if (!pic) return null;                                    // cancelled
  return gasRun('images.upload', { name: pic.name, mimeType: pic.mimeType, base64: pic.base64,
    alt: 'Front of the shop', width: pic.width, height: pic.height });
}).then(function (img) {
  if (img) return gasRun('records.update', { table: 'Products', id: productId, patch: { photo: img.ref } });
}).catch(function (err) { UI.toast(err.message, { type: 'danger' }); });
```

`UI.prepareImage(file, { maxSide, maxBytes, types, accept })`:

- keeps a picture that already fits;
- otherwise draws it on a canvas at most `maxSide` pixels on the longest side;
- encodes it as WebP, JPEG or PNG (the first allowed type the browser really produces; `toBlob` falls back to PNG) at falling quality, then smaller, until it fits.

A 4000×3000 photo becomes about 20 KB as a 512 px logo, or a few hundred KB at 1600 px. It rejects other types with `{ code: 'VALIDATION' }`.

## 4. Show it

```js
UI.mount(cell, UI.image(product.photo, { alt: product.name, width: 64, height: 64, label: product.name }));
```

- Accepts `https://…`, `data:image/(png|jpeg|webp|gif);base64,…` and `app-image:<id>`; anything else shows a tile with the label's initials.
- Keeps its size while a private picture loads; one `images.get` per id per page (`UI.forgetImage(id)` after a replace or delete).

## 5. Public links

`gasRun('images.update', { id, share: true })` sets "anyone with the link can view" and returns `src`. Before turning it on:

- Anyone who gets the link can see the picture. Ask the owner.
- Workspace admins can disable link sharing. Then the route answers `CONFIG` and the picture stays private (an upload with `share: true` still succeeds, with `shareError`).
- `share: false` sets the file back to private, and `Images.gs` checks `getSharingAccess()` afterwards.

## 6. The logo fix

Settings → Branding now runs the chosen file through `UI.prepareImage({ maxSide: 512, maxBytes: 48 KB, types: PNG/JPEG/WebP, accept: +GIF })`. Any photo becomes a logo that fits the `_Assets` storage (recipe 30). The server still checks type, magic bytes and size.

## 7. Checklist

- [ ] `IMAGES_FOLDER_ID` set; the folder isn't shared more widely than the app needs.
- [ ] Picture fields hold `app-image:<id>` or `https://…`, checked on the server.
- [ ] Every picture has alt text (or `alt: ''` when decorative).
- [ ] Public links only where needed; the incognito-window check done on your account (recipe 35).
- [ ] Pages checked at 390 px: picture boxes have a width and height.

## Not verified (needs a Google account)

The `drive.google.com/thumbnail?id=…` link for link-shared files. That `setSharing(Access.PRIVATE, Permission.VIEW)` removes the link. data: URIs on a deployed page. Record results as recipe 35 says.

Docs: [ContentService MimeType](https://developers.google.com/apps-script/reference/content/mime-type) · [File](https://developers.google.com/apps-script/reference/drive/file) · [Access](https://developers.google.com/apps-script/reference/drive/access) · [Permission](https://developers.google.com/apps-script/reference/drive/permission) · [Drive API files](https://developers.google.com/workspace/drive/api/reference/rest/v3/files) · [MDN toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob)
