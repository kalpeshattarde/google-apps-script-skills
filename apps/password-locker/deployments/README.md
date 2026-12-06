# Deployment targets

One JSON file per Apps Script project that runs AKcelerateHQ Password Locker (one per company, test copy or template). These files hold the project's IDs, so **they are not committed**: only this README and `example.json` are.

```json
{
  "scriptId": "1Abc…",
  "spreadsheetId": "1Xyz…",
  "webAppDeploymentId": "AKfyc…"
}
```

- `scriptId`: from the Apps Script editor URL, `https://script.google.com/…/projects/<scriptId>/edit`.
- `spreadsheetId`: **only for a standalone script** (created at script.google.com, not via a sheet's Extensions → Apps Script). It is the database spreadsheet, from `https://docs.google.com/spreadsheets/d/<spreadsheetId>/edit`. Setup then also adds the 🔒 AKcelerateHQ Password Locker menu to that sheet with an installable open trigger. Leave it out for a script bound to its sheet.
- `webAppDeploymentId`: written by the tool on the first `--release`. Later releases update that deployment, so the web-app URL stays the same.
- Other fields (e.g. `templateSpreadsheetId`) are notes for people; the tool ignores them.

Commands (from the repo root):
- `node apps/password-locker/tools/deploy.mjs <target>`:
  - copies `src/` to `.deploy/<target>/`, with these values filled into `Deployment.gs`;
  - runs `clasp push --force`;
  - deletes the copy.
- Add `--release` to also publish a new web-app version.
- Add `--dry-run` to only build, keeping the copy so you can inspect it.

`src/` stays generic. clasp must be logged in as an account that can edit the script (`npx @google/clasp show-authorized-user`).
