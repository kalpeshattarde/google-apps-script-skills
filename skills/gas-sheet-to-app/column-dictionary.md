# Column dictionary reference (`gas-sheet-dictionary/1`)

The JSON file `tools/sheet-intake.mjs profile` writes and people edit. It describes an uploaded spreadsheet column by column: what each column becomes in the app, what it means, whether it holds personal data, and how its old values convert. `sheet-intake check` validates it; `answers` turns it into the app maker's answers; `install` turns it into `LEGACY_PLAN` (`gas-data-migration`). Paths are relative to the kit root.

It holds **no rows** — only names, rules, counts and masked examples — so it can be committed with the app (`migration/<name>.dictionary.json`).

## Top level

| Key | Written by | Meaning |
|---|---|---|
| `format` | profile | Always `gas-sheet-dictionary/1` |
| `source.file`, `source.profiledAt` | profile | File name (no folder) and date |
| `source.sheets[]` | profile | Every sheet of the file: `name`, `rows`, `used` (profiled), `hidden` |
| `data.treatAs` | decide | `undecided` → `production` (real rows: migrate and protect) or `dummy` (replace with generated rows) |
| `data.decidedBy`, `data.decidedAt` | decide | Who decided, and when — required once decided |
| `data.suggestion`, `data.signals[]` | profile | The tool's reading of the rows; advice only |
| `tables[]` | profile, you | One per profiled sheet, in migration order (tables others link to first) |

## A table

| Key | Meaning |
|---|---|
| `name` | Table name in the app (`ClubMembers`: letters and digits, starting with a capital; not a kit table name) |
| `sheet`, `headerRow`, `rows` | The source sheet, its header row (title rows above are skipped) and its data rows |
| `keyColumn` | The source column that identifies a row (`"Member No"`), or `""` — then the sheet row number is the old key (`row 17`) |
| `legacyField` | Field that keeps the old key on each migrated record (default `legacyId`; read-only, unique, "Old record") |
| `notesField` | Text field that receives `note` columns and values that could not be converted (default `oldNotes`; added only when a column needs it) |
| `page`, `access`, `ownRows`, `ownWrite`, `view` | The app maker's table options (page, roles, customers' own rows, list or cards) |
| `notes[]` | What the profile renamed or noticed |
| `columns[]` | Every source column, in sheet order, exactly once |

## A column

| Key | Meaning |
|---|---|
| `source` | The column's label: its header text; `Column F` for an empty header; `Notes #2` for a second "Notes". The migration finds the column by it, so keep it as profiled |
| `header` | The header text when it differs from `source` (dummy files use it) |
| `col` | Column letter when profiled (information only) |
| `use` | `field` · `note` · `archive` |
| `field` | For `use: field`: an own-table field exactly as the app maker takes it — `name`, `type`, `required`, `unique`, `values`, `ref`, `min`, `max`, `default`, `label`, `help`, `list`, `hidden`, `readOnly`, `pattern`, `patternMessage`, `example`, `prefix`, `digits` (rules: recipe 32 §5) |
| `meaning` | What it means in the business (≤ 500 characters); becomes `help` when that is empty |
| `pii` | `none` · `contact` · `personal` · `identity` · `financial` · `health` |
| `migrate` | Conversion rules, below |
| `profile` | Written by profile: `filled`, `empty`, `distinct`, `examples` (masked), `outliers` `{ count, rows }`, `range` (numbers, dates), `shape` (old key, e.g. `M-999`), `notes` |

## `migrate`

| Key | Values | Effect |
|---|---|---|
| `steps` | `collapse`, `upper`, `lower`, `title`, `digits` | Applied in order to the text after trimming (`title`: "asha o'brien" → "Asha O'Brien") |
| `map` | `{ "A": "Active", "L": "Lapsed" }` | Old value → new value, case-insensitive, before conversion. For a choice field every new value must be a choice |
| `unmapped` | `keep` (default) · `error` | A value not in `map`: passed on, or treated as a conversion error |
| `dates` | `["dd/MM/yyyy", "yyyy-MM-dd"]` | Formats tried in order: `yyyy yy MMM MM M dd d HH H hh h mm ss a`, `'quoted'` text. Impossible dates (31/02) are refused. `yy`: 00–69 → 2000s, 70–99 → 1900s. Date cells in Sheets are used as they are |
| `decimal` | `.` (default) · `,` | Decimal separator. Grouping must be real (1,234,567 or 12,34,567), so `1,5` is refused rather than read as 15. Currency signs, `(1,200)` and `%` are understood |
| `onError` | `reject` · `blank` | A value that can't be converted: reject the row (kept in `_LegacyRows`), or leave the field empty (its default, if any) and write the old value with the reason into `notesField`. Required fields always reject when empty |
| `lookup` | `{ "table": "ClubMembers", "by": "legacyId" }` | For a link (`ref`) field: find the linked record by the old key (`legacyId`, needs that table's `keyColumn`) or by one of its fields (`email`). The linked table must come first |

## Example (one table, abridged)

```json
{
  "format": "gas-sheet-dictionary/1",
  "source": { "file": "members.xlsx", "profiledAt": "2026-10-26", "sheets": [{ "name": "Members 2023", "rows": 1840, "used": true }] },
  "data": { "treatAs": "production", "decidedBy": "Club secretary", "decidedAt": "2026-10-26", "suggestion": "production", "signals": [] },
  "tables": [{
    "name": "ClubMembers", "sheet": "Members 2023", "headerRow": 2, "rows": 1840, "keyColumn": "Member No",
    "legacyField": "legacyId", "notesField": "oldNotes", "page": true, "access": { "read": "viewer", "write": "editor", "delete": "admin" },
    "columns": [
      { "source": "Member No", "use": "field", "field": { "name": "memberNo", "type": "string", "required": true, "unique": true }, "meaning": "Card number since 2009", "pii": "none", "migrate": { "steps": ["upper"], "onError": "reject" } },
      { "source": "Status", "use": "field", "field": { "name": "status", "type": "enum", "values": ["Active", "Lapsed"], "default": "Active" }, "meaning": "C meant cancelled before 2021; now Lapsed", "pii": "none", "migrate": { "map": { "A": "Active", "L": "Lapsed", "C": "Lapsed" }, "unmapped": "error", "onError": "blank" } },
      { "source": "Joined", "use": "field", "field": { "name": "joinedOn", "type": "date" }, "pii": "none", "migrate": { "dates": ["dd/MM/yyyy"], "onError": "blank" } },
      { "source": "Remarks", "use": "note", "pii": "personal" },
      { "source": "Old code", "use": "archive", "meaning": "Code of the 2009 paper register; not used since", "pii": "none" }
    ]
  }]
}
```

`sheet-intake check` errors name the table and column ("Table ClubMembers, column "Status": map gives values that are not choices: Former."). Warnings say what a migration would do with the profiled rows ("required, but 3 row(s) are empty — they will be rejected").
