---
name: gas-data-migration
description: Move old spreadsheet data into a kit app without losing its context - every old row kept in _LegacyRows, old keys and numbers on the new records, unconvertible values noted, strict date and number rules, a dry run with totals, resumable re-runs and rollback (sheet-intake, LegacyMigration.gs). Use for legacy or production data imports into a new or changed app.
---

# Old data in, context kept

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Engine: `templates/data/LegacyMigration.gs` (plan: `LEGACY_PLAN` in the project's `src/LegacyPlan.gs`). Tool: `tools/sheet-intake.mjs` (`dry-run`, `fake`, `install`). Recipe 39. Tests: `tests/legacy-migration.test.mjs`, `tests/sheet-intake.test.mjs`. Docs: `range`, `spreadsheetApp`, `sheet`, `quotas`, `properties`, `sheetsImport`, `docsFileCopy`. Related skills: `gas-sheet-to-app` (the column dictionary comes first), `gas-business-data-modeling`, `gas-migration` (code, not data).

Input: the column dictionary (`treatAs: production`) and the app project made from it.

## 1. What "without losing context" means here

| Context that usually gets lost | How the kit keeps it |
|---|---|
| Columns the new app has no field for | `use: note` → a line in the record's notes ("Remarks: …"); `use: archive` → kept in `_LegacyRows` |
| Values that don't convert (31/02/2021, "approx 500", "Q") | `onError: blank` → field left empty and "Joined (not converted: …): 31/02/2021" in the notes; `reject` → the row stays out, kept with its reasons |
| Where a record came from | `legacyId` on the record ("M-0017", or "row 17"), searchable; `_LegacyRows` links old row → new id |
| Old reference numbers (invoices, members) | An `autonumber` field fed by the old column keeps the old numbers; new ones continue after the highest |
| Links between old sheets (payments → member no) | `migrate.lookup` finds the new record by its old key; tables migrate parents first |
| The exact old row, as people saw it | `_LegacyRows.raw`: every non-empty column, as displayed (`getDisplayValues`), also for rejected rows |
| What codes meant | `migrate.map` + the column's `meaning` in the dictionary (kept in the project) |
| Totals | The dry run sums number columns: source = migrated + already there + rejected |

`_LegacyRows` columns: `table, legacyId, sourceRow, status (migrated | rejected | rolled back), recordId, run, raw, issues, updatedAt`. It is internal (not served to pages); keep it after the migration.

## 2. Procedure

1. **Dictionary ready**: `node tools/sheet-intake.mjs check <dictionary.json>` → OK, `treatAs: production` (`gas-sheet-to-app`).
2. **Rehearse locally**:
   - On dummy rows of the same shape: `node tools/sheet-intake.mjs fake <dictionary.json> --out <folder>` then `node tools/sheet-intake.mjs dry-run <dictionary.json> <folder>/*.csv` — proves the rules.
   - On the real file (it stays where it is, outside any repository): `node tools/sheet-intake.mjs dry-run <dictionary.json> <file>` — same engine as Apps Script; personal values are masked in what it prints; exit code 2 when rows would be rejected.
   - Fix the dictionary (maps, formats, `onError`, `use`) until the rejected rows are the ones the owner agrees to leave out.
3. **Install into the app**: `node tools/sheet-intake.mjs install <dictionary.json> --project ../<app> [--run <label>]` → `src/LegacyMigration.gs`, `src/LegacyPlan.gs`, `MIGRATION.md`, `migration/<dictionary>.json`, `tests/legacy-migration.test.mjs` (dummy rows). It refuses dummy data and a project whose tables differ from the dictionary. Then `node --test "tests/*.test.mjs"` in the project.
4. **On Google** (the steps are in the project's `MIGRATION.md`; do them with the person):
   1. Copy the old spreadsheet (File → Make a copy — `docsFileCopy`); migrate from the copy, never from the file people use. An `.xlsx`/CSV only on someone's computer: File → Import into a new Google Sheet (`sheetsImport`).
   2. Script Property `LEGACY_SOURCE_ID` = the copy's id (the part of its URL between `/d/` and `/edit` — `spreadsheetApp`). The account that runs the functions must be able to open it.
   3. `clasp push`; `setupDatabase` if the tables are new.
   4. `legacyDryRun` in the editor; read the log (rows, rejected rows and why, totals). Writes nothing. Repeat after fixes.
   5. Freeze the old sheet (tell people to stop editing it).
   6. `legacyMigrate`; run it again until the log says "Done." — each run stops after about 4.5 minutes (6-minute limit, `quotas`).
   7. Check `legacyStatus`, compare the totals with the old sheet, search a few records by their old key.
5. **Undo if needed**: `legacyRollback` deletes the records of `LEGACY_PLAN.run` that nobody changed since and nothing links to (children first); changed or linked ones stay and are listed. Fix, then `legacyMigrate` again. A different run label is never touched.

All four functions are admin-only (`Auth.require`), take no arguments and print their result to the execution log; the dry run, the migration and the rollback also write a summary to `_Logs`.

## 3. Rules the engine applies (so you can explain a rejected row)

| Situation | Result |
|---|---|
| Empty row | Skipped, counted as empty |
| Old key empty | "row N" is used, noted |
| Same old key twice | The second row is rejected ("The old key is also on row 3"), archived as "KEY (row N)" |
| Old key already in the table | Skipped as "already there" — a second run never creates twice; a missing `_LegacyRows` entry (run cut between writes) is written |
| Value doesn't convert | `onError` decides; a required field rejects |
| Unique value taken | Rejected ("Already in the app." / "Same as row 3.") |
| Link not found | Rejected ("No ClubMembers record with legacyId "M-999".") |
| Notes longer than the notes field | Cut, noted; the whole row is in `_LegacyRows` |
| Source sheet changed since profiling (a column missing, a new column with data) | Nothing runs; the error names the columns — profile again or fix the dictionary |
| A row rejected the same way as last run | Not rewritten, so a stopped run moves on |

Values: text types use the displayed text; numbers, dates and checkboxes use the Sheets value when it has one (`range`: `getValues` returns Number, Boolean, Date or String). Old text dates go through the dictionary's formats, strictly; `Utilities.parseDate` (Java `SimpleDateFormat` rules) is not used for them. Writes use `Db.createMany(…, null, { trusted: true })`: read-only fields (`legacyId`) and given autonumbers are accepted from this server code only — pages can never send them.

## 4. Not a sheet-to-app migration?

| Case | Use |
|---|---|
| Renaming or backfilling columns of the app's own tables | `templates/backend/Migrations.gs` (`APP_MIGRATIONS`: renameColumn, addColumn, backfillColumn, transformRows), `gas-business-data-modeling` |
| A one-off CSV import by a person, row errors shown on the page | `records.import` (recipe 22) — no provenance or archive |
| More rows than a spreadsheet should hold | `gas-data-scale` first |
| Old Apps Script code (Rhino, editor-only) | `gas-migration` |

## 5. Checklist

- [ ] Dictionary `check` OK; production decided by the owner; every column has a `use`.
- [ ] Local dry run on dummy rows and on the real file; the owner agreed to every rejected row.
- [ ] `install` done; the project's tests (including the rehearsal) pass.
- [ ] Migrated from a **copy**; `LEGACY_SOURCE_ID` set; the old sheet frozen.
- [ ] `legacyMigrate` says Done; totals match the old sheet; spot checks by old key.
- [ ] `_LegacyRows` and the dictionary kept; no row of real data in the repository, tests or prompts.
