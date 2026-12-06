---
name: gas-sheets-power
description: Advanced Google Sheets features from Apps Script beyond CRUD - Sheets API batchUpdate for pivot tables, conditional formatting, data validation and banding; developer metadata; named ranges; custom functions; onEdit triggers. Use for spreadsheet-native power features the schema-driven Db layer does not cover.
---

# Sheets power features

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. The kit's `Db.gs` + `SCHEMAS` handle validation, row-level access and plain CRUD (`gas-sheets-database`) — stay there for app data. This skill is for spreadsheet-native features on top. Docs: `sheetsAdvanced`, `developerMetadata`, `embeddedChart`, `customFunctions`, `range`, `sheet`, `events`, `quotas`.

## 1. Built-in vs advanced Sheets service
| Do with `SpreadsheetApp` | Do with the advanced `Sheets` service (`batchUpdate`) |
|---|---|
| Read/write values, add sheets, set a few formats, native charts (`embeddedChart`) | Pivot tables, conditional-format rules, data-validation rules, banding, frozen rows, filter views, protected ranges at scale |
| A handful of edits | Many structural edits in **one** `Sheets.Spreadsheets.batchUpdate({ requests: [...] }, id)` call |

Enable the advanced Sheets service first (`gas-advanced-services`). Batch all requests into one call — not a loop — to stay fast and under the 6-minute limit. The kit provides `templates/backend/SheetsPower.gs` for native Sheets pivots (`createPivotTable`), embedded charts (`insertChart`), heatmap conditional formatting (`addHeatmapRule`), and slicers (`insertSlicer`).

## 2. Structural edits via batchUpdate
```js
Sheets.Spreadsheets.batchUpdate({ requests: [
  { addConditionalFormatRule: { rule: { ranges: [...], booleanRule: {...} }, index: 0 } },
  { setDataValidation: { range: {...}, rule: {...} } },
  { updateDimensionProperties: {...} }   // e.g. freeze, resize
] }, spreadsheetId);
```
Each request type mirrors the Sheets REST API. Fetch the current structure with `Sheets.Spreadsheets.get(id, { ranges, fields })` using `fields` to limit the payload.

## 3. Developer metadata — hidden keyed data
Attach key/value metadata to a cell range, row, column, sheet or the whole spreadsheet; it moves with the data and can be searched later (`developerMetadata`):
```js
range.addDeveloperMetadata('rowId', uuid);          // on a Range, Sheet or Spreadsheet
// find it later with a DeveloperMetadataFinder (see the reference for the finder accessor)
```
Use it to tag rows with a stable id that survives sorting/inserting (sturdier than a row number), or to stamp a sheet with a schema version. Don't store secrets in it — it's data in the file.

## 4. Named ranges, custom functions, onEdit
- **Named ranges:** `ss.setNamedRange('TaxRate', range)` / `getRangeByName` — readable references instead of `A1` strings.
- **Custom functions** (`=MYFUNC(A1)`; template `templates/sheets/CustomFunctions.gs`: `DAYS_OVERDUE`, `AGEING_BUCKET`, `TAX_SPLIT`, `INVOICE_NUMBER`, `PHONE_E164`, `EMAIL_OK`, `CLEAN_TEXT`, `IS_DUPLICATE`, `APP_LINK`). Checked 2026-10-22 (`customFunctions`):
  - Each call must return within 30 seconds.
  - Only services that need no authorization: Spreadsheet read-only (`get*`, no `set*`, no `openById`), Utilities, URL Fetch, Cache, Lock, Properties, JDBC, Language, Maps, XML and HTML. Not `Session`, so read the zone with `getSpreadsheetTimeZone()`.
  - Each use is a separate server call: take a range (2-D array) and return a 2-D array, one formula per column.
  - Dates arrive as `Date`, and 10% arrives as 0.1.
  - Volatile `NOW()`/`RAND()` aren't allowed as arguments: pass an "as of" date in a cell.
  - Names can't end in `_` or match a built-in; `@customfunction` adds autocomplete. Don't use them for writes.
- **Macros** (`templates/sheets/Macros.gs` + `templates/sheets/manifest-fragment.json`; `sheetsMacros`, `macrosManifest`):
  - `sheets.macros: [{ menuName, functionName, defaultShortcut }]`. Shortcuts are `Ctrl+Alt+Shift+Number`, unique, at most ten per sheet.
  - The functions take no arguments. Bound scripts only: ignored in standalone projects, web apps, add-ons and libraries.
  - The kit's four macros (header style, trim spaces, fit columns, freeze first column) don't edit the app's own tables.
- **onEdit:** the *simple* `onEdit(e)` trigger is limited (30 s, no services that need auth, no cross-file). For anything real (writing elsewhere, calling a service), use an *installable* edit trigger (`gas-automation-engine`, `events`); keep handlers tiny and idempotent, and never do slow work on every keystroke.

## 5. Keep it consistent with the kit
- Writes still go through locks and change-only `setValues` thinking — whole-range writes destroy formulas and concurrent edits (`gas-sheets-database`). Restore formulas when rewriting blocks.
- Untrusted text to cells stays sanitized (`= + - @` → formula injection); the kit's `sanitizeCellValue_` already does this.

## 6. Limits (verify live — `gas-performance-quotas`)
- 6 min per execution; custom functions 30 s; standard daily quotas (`quotas`).
- **Unverified here (needs a real sheet):** exact per-request batchUpdate limits, developer-metadata search performance at scale, simple-vs-installable onEdit nuances. Confirm on a real spreadsheet.

## 7. Checklist
- [ ] App data stays in `Db`/`SCHEMAS`; power features are additive, not a parallel store.
- [ ] Structural edits batched into one `batchUpdate`; `fields` used on reads.
- [ ] Developer metadata for stable row ids (not secrets); custom functions pure and fast.
- [ ] Real edit-side-effects use installable triggers, tiny and idempotent.
- [ ] Formula preservation and cell sanitization intact.
