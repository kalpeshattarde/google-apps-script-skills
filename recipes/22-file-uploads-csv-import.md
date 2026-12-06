# 22 · File uploads to Drive and CSV import

**Problem.** Upload buttons that fail silently on big files, executable files renamed to `.pdf`, CSV imports that half-succeed with no way to tell which rows failed.

**Recommended solution.**
- Uploads: browser reads the file (`FileReader.readAsDataURL`), sends base64 to `files.upload`; `DriveFiles.gs` allowlists types, matches extension to MIME type, **sniffs magic bytes**, caps size, strips path characters, and stores the file in one folder.
- CSV: parse in the browser for a mapped, validated preview; send ≤500 rows per call to `records.import`, which validates each row server-side, rejects duplicates and writes the valid rows in one batch, returning per-row errors.

**Prerequisites.** `templates/integrations/DriveFiles.gs`, routes in `AppRoutes.gs` (`files.*`), `Db.importRows` (core). Script Property `UPLOAD_FOLDER_ID`. Scope `drive` (or `drive.file`).

## Upload (client)

```javascript
function uploadFile(file) {
  return new Promise((resolve, reject) => {
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) return reject({ message: 'Only PDF, JPG or PNG.' });
    if (file.size > 5 * 1024 * 1024) return reject({ message: 'Max 5 MB.' });   // UX only; server re-checks
    const reader = new FileReader();
    reader.onprogress = e => e.lengthComputable && onProgress(Math.round(e.loaded / e.total * 60));
    reader.onerror = () => reject({ message: 'Could not read the file.' });
    reader.onload = () => gasRun('files.upload', { name: file.name, mimeType: file.type, base64: String(reader.result).split(',')[1] }).then(resolve, reject);
    reader.readAsDataURL(file);
  });
}
```

## Upload (server) — `DriveFiles.upload` (complete in templates)
Checks: type allowlist → extension matches → base64 length bound → decode → size ≤ 5 MB → magic bytes (`%PDF`, PNG `89 50 4E 47`, JPEG `FF D8 FF`) → `folder.createFile(Utilities.newBlob(bytes, mime, safeName))` → returns `{ id, name, mimeType, size, url, createdAt }`. `files.trash` only trashes files whose parent is the upload folder.

## CSV import

```javascript
const rows = parseCsv(text);                    // RFC 4180 parser in the upload mockup, or Utilities.parseCsv server-side
const records = rows.slice(1).map(r => mapRow(r, mapping));   // { name, email, phone, city, status }
let created = 0, failed = [];
for (let i = 0; i < records.length; i += 500) {
  const res = await gasRun('records.import', { table: 'Customers', rows: records.slice(i, i + 500), offset: i });
  created += res.created; failed = failed.concat(res.failed);   // [{ row: 7, details: { email: 'Already exists.' } }]
}
```
Row numbers in `failed` match the CSV (header = row 1).

## Large files
`google.script.run` payload limits are not documented. Keep single-call uploads to a few MB and test your largest file. For large media use Google Picker's upload view in a dialog, or a resumable Drive API upload with a narrowly scoped token issued by a backend. Do **not** hand `ScriptApp.getOAuthToken()` to the page — it carries every scope the script has.

## Example
Upload `fake.pdf` whose bytes start with `MZ` (a Windows executable) → `VALIDATION: File content does not match its type.`
Import 6 rows (1 valid, 5 problems) → `{ created: 1, failed: [{ row: 3, … }, …] }`.

## Test
`tests/integrations.test.mjs` → "Drive uploads: type allowlist, extension match, magic bytes, size, folder-scoped trash", "records.import validates rows independently…". Mockup: `mockups/forms/file-upload-manager.html`.

## Common failures
| Symptom | Cause |
|---|---|
| Upload hangs on big files | Payload too large for one call → smaller limit or Picker |
| Excel shows garbled ₹ | CSV without UTF-8 BOM (UI.download adds one) |
| Formulas executed from CSV data | Missing formula-injection guard (Db stores `'=…` as text) |

Docs: [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) · [Utilities.parseCsv](https://developers.google.com/apps-script/reference/utilities/utilities) · [FileReader](https://developer.mozilla.org/en-US/docs/Web/API/FileReader)
