---
name: gas-sheet-to-app
description: Turn an uploaded spreadsheet (.xlsx, .csv, .tsv) into an Apps Script app - profile every column, define each one in an editable column dictionary, decide with the data's owner whether the rows are production data or dummy test data, then generate the project with create-app. Use when someone shares a sheet and wants an app built on its structure.
---

# From an uploaded sheet to an app

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Tool: `tools/sheet-intake.mjs` (logic in `tools/lib/sheet-intake.mjs`, `tools/lib/xlsx-read.mjs`). Dictionary reference: `column-dictionary.md` next to this file. Recipe 39. Tests: `tests/sheet-intake.test.mjs`. Related skills: `gas-data-migration` (moving real rows in), `gas-app-blueprints` (create-app), `gas-business-data-modeling` (designing tables).

Input: the uploaded file (or its path) and, if known, the app's name.

## 1. Before you open the file

The file may hold real people's data. Until its owner says otherwise, **treat it as production data**:

- Keep it **outside** every git repository (the kit, the app project). `profile` warns when the file sits in a work tree and is not ignored.
- Never paste its rows into chat, prompts, `BRIEF.md`, tests, sample data, screenshots, issues or commit messages. Talk about columns, counts and masked examples (`a***@gmail.com`), which is what the dictionary holds.
- Old binary `.xls`, `.ods` or password-protected files: ask for an `.xlsx` or CSV (in Sheets: File → Download, then choose a file type — `docsFileCopy`). A Google Sheet link you can't open: ask for a download; never ask for their password or a token.

## 2. Procedure

1. **Profile.** `node tools/sheet-intake.mjs profile <file> [--sheet "<tab>"]... [--header-row "<tab>=<n>"] [--table <Name>] [--out <dictionary.json>]`. It writes the column dictionary next to the file (never into the kit) and prints, per sheet, the table name, row count, header row and the old key column, plus the signals for "real or dummy?".
2. **Show the person the structure, not the data**: `node tools/sheet-intake.mjs report <dictionary.json>` prints a table per sheet — column, use, field, type, required, unique, meaning, personal data, fill rate, masked examples, notes (outliers, renamed names, links found).
3. **Ask the decision** (section 3) and record it: `node tools/sheet-intake.mjs decide <dictionary.json> --treat-as production|dummy --by "<owner's name>"`. Don't decide for them, even when the signals look clear.
4. **Define each column with the person** (section 4). Edit the JSON — or ask them to — then `node tools/sheet-intake.mjs check <dictionary.json>` until it says OK. Errors use the app maker's own messages for fields and `LegacyMigration.gs`'s for the migration plan.
5. **Make the app.** `node tools/sheet-intake.mjs answers <dictionary.json> --app "<App name>" --out <answers.json>`, then `node tools/create-app.mjs --answers <answers.json> --out ../<app-folder> --dry-run`; show the plan (pages, tables, scopes, Script Properties); write it without `--dry-run`. Add branding flags (`--company`, `--color`, `--locale`, `--currency`, `--timezone`) as `gas-app-blueprints` describes.
6. **Production data:** continue with `gas-data-migration` (install the migration, dry-run on a copy, migrate). **Dummy data:** the app's tables get `samples: 10` — run `addSampleRows` after `setupDatabase`; for files of the same shape (to share, or to try an import) run `node tools/sheet-intake.mjs fake <dictionary.json> --out <folder> [--rows 25]`. Then delete the uploaded file or give it back; nothing from it is kept.
7. `cd ../<app-folder> && node --test "tests/*.test.mjs"` must pass before any Google step. Keep the dictionary in the project (`migration/` — `install` copies it there; for dummy data copy it yourself): it records what every old column meant.

## 3. Production or dummy?

The tool only gives signals; the person who owns the data decides. Ask in these words: *"Are these rows real records (customers, members, payments) that the new app must keep, or sample rows that only show the shape?"*

| The person says… | `--treat-as` | What changes |
|---|---|---|
| Real records, keep them | `production` | Tables get `legacyId` ("Old record", read-only, unique) and `oldNotes` when needed; no sample rows; the rows move in with `gas-data-migration`; examples stay masked; dry runs print masked values |
| Only a sample, a template, test rows | `dummy` | No legacy fields; `samples: 10` per table; generated dummy rows replace them (`fake`, `addSampleRows`) |
| Not sure / mixed | `production` | When unsure, protect it. A mixed sheet: split the real rows out first, or treat it all as production |

Signals the profile prints (`data.signals`): share of real mail domains (gmail.com, company domains) vs placeholders (example.com), placeholder phone numbers (all zeros, 1234567890), placeholder words in names (Test, Demo, Lorem), and the row count. The suggestion is **production** whenever any personal column looks real.

## 4. Define each column

Every source column is listed exactly once in the dictionary — that is what guarantees nothing is silently dropped. Per column (full reference: `column-dictionary.md`):

| Key | Decide with the person |
|---|---|
| `use` | `field` (becomes a field), `note` (no field of its own: its text goes into the record's notes, "Remarks: …"), `archive` (kept only in `_LegacyRows`). Empty columns start as `archive` |
| `field` | The app maker's own-table field: `name`, `type` (string, text, email, phone, url, number, integer, money, boolean, date, datetime, enum, ref, autonumber, image), `required`, `unique`, `values` (choices), `ref`, `min`/`max`, `default`, `label` (the sheet's wording is kept), `help`, `list`, `hidden`, `readOnly`, `pattern` + `patternMessage` + `example`, `prefix`/`digits` |
| `meaning` | What the column means in the business, in the person's words (≤ 500). It becomes the field's help text when `help` is empty, and the data dictionary keeps it |
| `pii` | none, contact, personal, identity, financial, health — guessed from the header and type; correct it |
| `migrate` | How old values convert (production data): `steps`, `map` (old code → choice), `unmapped`, `dates` (formats in order), `decimal`, `onError` (`reject` or `blank`), `lookup` (links by old key) — see `gas-data-migration` |

Questions that find the context old sheets hide:

- Codes: "What does status **A** / **L** / **C** mean? Did it ever change meaning?" → `map` and `meaning`.
- Dates: "Is 05/03/2021 the 5th of March or the 3rd of May?" (the profile notes when every value reads both ways).
- Several meanings in one column ("Paid / Partly / 500 due") → a choice field plus a `note`, or a text field.
- Columns nobody uses any more → `archive` (kept, not shown), never deleted.
- Rows that are not records (totals, headings, blank separators) — the profile skips blank rows; ask about the rest.

## 5. What the profile guesses (so you know what to check)

| Guess | Rule | Check |
|---|---|---|
| Header row | First row in the top 20 that is wide and mostly words | Title rows above it are skipped; `--header-row` overrides |
| Type | The type 95% of the values read as (small columns: all but one in five); the rest are listed as outliers with row numbers | A type with outliers is not proposed as required, so a stray value doesn't reject its row |
| Dates | The fewest formats (≤ 3) that read the values, parsed by `LegacyMigration.gs` itself; day-first and month-first never together | Ambiguous columns say so |
| Choices | ≤ 12 distinct values, used about three times each on average (6+ values) | Codes need a `map` to readable choices |
| Old key | A filled, unique column named like an id or number (Member No, CustomerID, Code) | `keyColumn`; links in other sheets are found from it |
| Links | A column named like another sheet's key, 90% of whose values are its keys → `ref` + `lookup` | The linked table comes first |
| Names | camelCase from the header; `ID`/`createdAt` → `oldId`/`oldCreatedAt`; a kit table name gets a number (`Members` → `Members2`) with a note | Rename tables to the business word (`ClubMembers`) |
| Examples | Masked except categories, numbers, dates, yes/no and the old key; personal columns always masked | `check` warns about unmasked personal examples |

## 6. Checklist

- [ ] The uploaded file is outside every repository; no row was pasted anywhere.
- [ ] The owner decided production or dummy; `decidedBy` is filled.
- [ ] Every column has a `use`, a `meaning` where it isn't obvious, and the right `pii`.
- [ ] `sheet-intake check` says OK; warnings were read with the person.
- [ ] `create-app --dry-run` plan reviewed; the generated project's tests pass.
- [ ] Production: `gas-data-migration` next. Dummy: sample rows, and the upload deleted or returned.
