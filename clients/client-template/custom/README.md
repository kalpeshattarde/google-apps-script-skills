# custom/: this client's own changes

Everything that makes this client's application different from the standard one lives here, and **only** here. Updates from AKcelerateHQ replace `core/` and never touch this folder.

## Choose the lightest way to customise

1. **Settings inside the app first.** Logo, colours, company name, users, prices and most options are set on the app's **Settings** page. That needs no code and survives every update.
2. **Add a new file.** A new feature goes in a new file in `custom/src/`, for example `custom/src/ClientReports.gs`. It is added to the build next to the core files.
3. **Replace a core file: last resort.** Only when 1 and 2 can't do it. You then own that whole file, and every core update to it must be reviewed by hand.

## Rules (the build enforces them)

- **Never edit `core/`.** The check fails with "edited by hand".
- **A new file must not reuse a name from core.** Apps Script puts every `.gs` file in one shared space, and the file loaded last wins. A custom `function api()` would silently replace the core one, so the build refuses it. Give custom functions their own prefix, e.g. `client_weeklyReport_()`.
- **A same-name file is an override, and must be declared:**
  ```powershell
  node tooling/build.mjs --record-override Index.html --reason "Client header and colours"
  ```
  This copies `core/src/Index.html` to `custom/src/Index.html` (edit that copy) and records which core version it came from in `overrides.json`. Never edit `overrides.json` by hand.
- **`appsscript.json` can be overridden too,** but it decides which Google permissions the app asks for. Only do it with the client's agreement.

## After an update: "core changed X since it was overridden"

The new release changed a file this client replaced. The build stops so nothing is lost or silently broken:

1. In the update pull request, look at the change to `core/src/X` (the **Files changed** tab).
2. Copy the parts you need into `custom/src/X`, keeping the client's changes.
3. Test it, then mark the review done:
   ```powershell
   node tooling/build.mjs --accept-override X
   node tooling/build.mjs
   ```
4. Commit `custom/` in the same pull request.

## Folder layout

```text
custom/
  README.md        this file
  overrides.json   which core files are replaced (managed by tooling/build.mjs)
  src/             the client's .gs and .html files (create it when you add the first one)
```
