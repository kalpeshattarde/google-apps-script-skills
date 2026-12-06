---
name: gas-sheets-database
description: Use Google Sheets as an app database from Apps Script - schema-driven CRUD, batch reads/writes that keep formulas, server-side search/filter/pagination, locks, soft delete, row-level access, CSV import/export and formula-injection safety; plus when to move to a real database. Use for SpreadsheetApp data code.
---

# Sheets as a database

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/Db.gs`, `Validate.gs`, `templates/data/Schemas.gs`. Recipes 01 (I/O), 02 (CRUD), 03 (pagination), 07 (validation), 08 (dates), 09 (locks), 22 (import/upload), 24 (row security).

## Model
- One sheet = one table (sheet name = schema key, or `sheet: '_Users'` to override); row 1 = field names; one `type: 'id'` column (UUID on create). Human-readable numbers (`REG-000123`) come from `Db.nextNumber_` inside the lock.
- Declare each table in `SCHEMAS` (kit `Schemas.gs`):
```js
Customers: {
  key: 'id',
  access: { read: 'viewer', write: 'editor', delete: 'admin' },
  searchable: ['name', 'email', 'phone'],
  fields: {
    id: { type: 'id' },
    name: { type: 'string', required: true, max: 120 },
    email: { type: 'email', unique: true },
    phone: { type: 'phone' },
    status: { type: 'enum', values: ['Lead', 'Active', 'Paused'], default: 'Lead' },
    createdAt: { type: 'datetime', auto: 'create' },
    updatedAt: { type: 'datetime', auto: 'update' },
    archivedAt: { type: 'datetime', readOnly: true }   // soft delete
  }
}
```
- Row-level security: `access: { read: 'viewer', write: 'editor', delete: 'admin', ownRows: { field: 'customerEmail', role: 'customer', ops: ['read'] } }` — staff get the whole table; `customer` (below `read`) gets only rows whose field equals their server-side email, for the listed ops (enforced in `Db.access_`, never in the UI).
- Formula columns: `stockValue: { type: 'money', computed: true, formula: '=E{row}*F{row}' }` — written once on insert, never overwritten (keep column letters in sync with field order).
- All field flags: `required min max pattern values default readOnly hidden computed unique auto` (`recipes/07`).

## API (kit `Db`)
`Db.query(table, {search, filters, sort, page, pageSize≤500}, ctx)` · `Db.get` · `Db.create/createMany` · `Db.update(table, id, patch, ctx, {expectedUpdatedAt})` (optimistic concurrency → `CONFLICT`) · `Db.remove` (soft delete) · `Db.bulkUpdate/bulkRemove` (≤500 ids) · `Db.importRows` (per-row validation report) · `Db.all` (trusted server use, e.g. aggregates) · `Db.updateWhere` (block update preserving formulas).

## Rules that prevent data loss
1. **Read once, write once.** `getDataRange().getValues()` (or `getRange(2,1,lastRow-1,lastCol)`), work in memory, write with one `setValues` per contiguous run of changed cells (kit `writeCells_`). Never `getValue/setValue` in loops.
2. **Don't rewrite what you didn't change.** A full-sheet `setValues` overwrites formulas and edits other people made seconds ago. Write changed cells or restore formulas (`getFormulas()`).
3. **Lock read-modify-write.** `Db.withLock_` (re-entrant, `flush()` before release, BUSY after timeout). Keep work inside short; no HTTP calls under the lock.
4. **Find rows by key, not by cached row number** — rows move when users sort/delete.
5. **Text stays text.** Strings starting with `= + - @` are stored with a leading apostrophe (`sanitizeCellValue_`); set `@` number format on id/phone columns.
6. **Dates:** store real dates in date columns; send ISO strings to clients; parse inputs in the script time zone (`parseDateInput_`).
7. **Validate on the server** (`Validate.record`) — unknown keys dropped, readOnly fields protected, enums/emails/phones normalized.

## Search & pagination
Filter/sort in memory after one read (fine to ~tens of thousands of rows); return one page plus `total`. For big sheets: `TextFinder` (`sheet.createTextFinder(q).matchEntireCell(true).findAll()`) to locate keys, or a cached index (`CacheService`, invalidated on write). For dashboards, aggregate on the server and return numbers, not rows.

## Import / export
CSV: `Utilities.parseCsv(text)` → map headers → `Db.importRows` (validates each row, reports errors with row numbers, one write). Export: kit `toCsv_` (prefixes risky strings to stop CSV injection) + BOM for Excel. Moving a whole old sheet in (old keys kept, unconvertible values noted, every row archived, rollback): `gas-data-migration`.

## Limits & when to move
Spreadsheet cell limit 10 million (Apps Script guide, approaching it degrades) / 20 M per support page — plan for far less: sheets with >~50k hot rows, many concurrent writers, or relational queries feel slow. Options: archive old rows to another spreadsheet; BigQuery (advanced service) for analytics; JDBC to Cloud SQL or an external DB; Firestore/Supabase via REST (`Http.gs`). See `research/limitations.md`.

## Common failures
| Symptom | Cause | Fix |
|---|---|---|
| Formulas disappeared | Whole-range `setValues` | Write changed cells only |
| Duplicate ids / lost updates | No lock | `Db.withLock_` + counter inside lock |
| `getActiveSpreadsheet()` is null | Standalone script / web app | `SpreadsheetApp.openById(APP.SPREADSHEET_ID)` |
| Phone `9.19E+11` | Number format | `@` format + normalize to text |
| Very slow loop | Per-cell calls | Batch (recipe 01) |
