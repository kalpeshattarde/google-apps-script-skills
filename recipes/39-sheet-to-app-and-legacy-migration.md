# 39 · From an uploaded sheet to an app, and old data in without losing context

**Problem.** Someone hands over the spreadsheet they have run the business on for years: a title row above the headers, dates typed three ways, status codes only one person understands, a "Remarks" column full of history, and a second tab of payments that refer to member numbers. They want an app with the same structure — and either the old rows moved in safely, or sample data instead of real people's details. A plain CSV import loses the codes' meaning, the remarks, the old numbers and the link between the tabs, and silently drops what doesn't fit.

**Recommended solution.**
1. Profile the file into a **column dictionary** (one entry per column: use, field, meaning, personal data, conversion rules) — `tools/sheet-intake.mjs profile`.
2. Have the data's **owner decide**: production (keep and protect) or dummy (replace) — `decide`.
3. Make the app from the dictionary — `answers` → `create-app --answers`.
4. Production: **rehearse locally**, install the migration, then migrate in Apps Script from a copy of the old spreadsheet. Every old row is kept in `_LegacyRows`; records carry their old key; what didn't convert is noted on the record.

**Prerequisites.** Node.js 22+ (the kit's tools). The app project made by `create-app`. For production data: a Google account that can open the old spreadsheet. Files: `tools/sheet-intake.mjs`, `tools/lib/sheet-intake.mjs`, `tools/lib/xlsx-read.mjs`, `templates/data/LegacyMigration.gs`. Skills: `gas-sheet-to-app`, `gas-data-migration`. Dictionary reference: [skills/gas-sheet-to-app/column-dictionary.md](../skills/gas-sheet-to-app/column-dictionary.md).

## 1. Profile and decide

```text
node tools/sheet-intake.mjs profile ../private/members.xlsx --table "Club Members"
node tools/sheet-intake.mjs report  ../private/members.dictionary.json
node tools/sheet-intake.mjs decide  ../private/members.dictionary.json --treat-as production --by "Club secretary"
node tools/sheet-intake.mjs check   ../private/members.dictionary.json
```

Keep the upload outside every repository (`profile` warns when it isn't). The dictionary holds no rows — masked examples only (`a***@gmail.com`; categories, numbers, dates and old keys shown as they are) — so it can be committed with the app.

| `--treat-as` | Tables get | Data |
|---|---|---|
| `production` | `legacyId` (read-only, unique, "Old record"), `oldNotes` when a column needs it | Migrated with `LegacyMigration.gs`; masked in everything the tools print |
| `dummy` | no legacy fields, `samples: 10` | Replaced: `addSampleRows` in the app, `sheet-intake fake` for files of the same shape |

## 2. Define each column

Edit the JSON with the owner: `use` (`field` · `note` · `archive`), the field (the app maker's own-table field: name, type, required, unique, choices, label, help…), `meaning`, `pii`, and for production data `migrate`:

| Old sheet says | Rule |
|---|---|
| Status `A` / `L` / `C` | `"map": { "A": "Active", "L": "Lapsed", "C": "Lapsed" }`, `"unmapped": "error"` |
| `05/03/2021`, sometimes `2021-03-05` | `"dates": ["dd/MM/yyyy", "yyyy-MM-dd"]` (31/02 is refused, never rolled over) |
| `1.234,56` | `"decimal": ","` |
| `₹ 1,23,456.50`, `(1,200)` | understood as they are |
| A value you can live without when it's wrong | `"onError": "blank"` → left empty, old value and reason in the notes |
| Payments → "Member No" | field `type: "ref"`, `"lookup": { "table": "ClubMembers", "by": "legacyId" }` |
| "Remarks" | `"use": "note"` → "Remarks: …" in the record's notes |
| A column nobody uses | `"use": "archive"` → kept in `_LegacyRows` only |

## 3. Make the app

```text
node tools/sheet-intake.mjs answers ../private/members.dictionary.json --app "Club Desk" --out ../private/club-answers.json
node tools/create-app.mjs --answers ../private/club-answers.json --out ../club-desk --dry-run
node tools/create-app.mjs --answers ../private/club-answers.json --out ../club-desk --company "Riverside Club" --currency INR
```

The answers are `gas-app-maker/1`: own tables with a page each, then Notifications, Users, Settings, Logs; the brief's *Data* part says how the rows are treated. Recipe 32 covers the rest of `create-app`.

## 4. Rehearse and install the migration (production)

```text
node tools/sheet-intake.mjs fake    ../private/members.dictionary.json --out ../private/dummy
node tools/sheet-intake.mjs dry-run ../private/members.dictionary.json "../private/dummy/Members 2023.csv"
node tools/sheet-intake.mjs dry-run ../private/members.dictionary.json ../private/members.xlsx
node tools/sheet-intake.mjs install ../private/members.dictionary.json --project ../club-desk --run first-load
cd ../club-desk && node --test "tests/*.test.mjs"
```

`dry-run` runs `LegacyMigration.gs` itself on the kit's fakes (exit code 2 when rows would be rejected). The output looks like this (illustrative numbers):

```text
Dry run "first-load": Dry run: nothing was written.
ClubMembers (sheet "Members 2023"): 1840 rows — would migrate 1831, already there 0, rejected 9, empty rows skipped 4.
  total fee: source 2140550.5 = would migrate 2131150.5 + already there 0 + rejected 9400
  row 212, Email ID "r***": Enter a valid email address. → rejected
  row 640, Joined "31/02/2019": Not a date written as dd/MM/yyyy. → left empty
```

`install` adds `src/LegacyMigration.gs`, `src/LegacyPlan.gs` (`LEGACY_PLAN`), `MIGRATION.md`, `migration/<dictionary>.json` and `tests/legacy-migration.test.mjs` — a rehearsal on dummy rows: dry run, migrate, a second run adds nothing, rollback removes it all. It refuses dummy data and a project whose tables differ from the dictionary.

## 5. Migrate on Google

1. File → Make a copy of the old spreadsheet; migrate from the copy. (An `.xlsx` only on a computer: File → Import into a new Google Sheet.)
2. Script Property `LEGACY_SOURCE_ID` = the copy's id (between `/d/` and `/edit` in its URL).
3. `clasp push`, `setupDatabase`.
4. `legacyDryRun` → read the execution log; fix; repeat.
5. Freeze the old sheet. `legacyMigrate` until the log says "Done." (each run stops after about 4.5 minutes).
6. `legacyStatus`; compare totals; search records by old key.
7. Wrong? `legacyRollback` (deletes the run's records nobody changed and nothing links to), fix, migrate again.

## What each piece guarantees

| Guarantee | Where | Test |
|---|---|---|
| Every source column is in the dictionary once; the source must still match it | `checkDictionary`, `LegacyMigration.read_` | "legacy plan and source: every problem is named…" |
| Every non-empty row is archived with all its columns, migrated or not | `_LegacyRows` (`archiveWrite_`) | "legacyMigrate: records with their old key…" |
| A second run creates nothing twice; a run cut between two writes is repaired | `legacyField` + `_LegacyRows` | "…a run stopped between the record and its archive entry…" |
| Old numbers kept, new ones continue after them; pages can't set either | `Db.createMany(…, { trusted: true })`, `assignNumbers_` | "trusted creates: …" |
| A stopped run continues | time budget, unchanged rejected rows not rewritten | "stops inside the time budget…" |
| Rollback touches only its run, only unchanged and unlinked records | `rollback_` | "legacyRollback: …" |
| No real values in the dictionary, the project test or prompts | `exampleOf`, `fakeTables`, `answers` | `tests/sheet-intake.test.mjs` |

## Common failures

| Symptom | Cause → fix |
|---|---|
| `does not match the plan; missing columns: …` | The old sheet changed after profiling → profile again, or fix the dictionary's `source` labels |
| `Missing Script Property "LEGACY_SOURCE_ID"` | Step 2 not done |
| `Could not open the spreadsheet in LEGACY_SOURCE_ID` | The running account can't open the copy → share it with that account |
| Many rows rejected for one column | A format or code the dictionary doesn't know → add it to `dates` / `map`, or `onError: blank` |
| `The database is busy` during `legacyMigrate` | Someone is saving in the app → run it when the app is quiet; re-running is safe |
| `install`: `… is money in the project, number in the dictionary` | The dictionary changed after `create-app` → make the project again from it, or change `src/Schemas.gs` to match |
| `.xls`, `.ods` or a password-protected file refused | Save as `.xlsx` or CSV first |

**Performance & security.** The migration reads each source sheet once per run and writes 200 rows per `setValues`, under `Db.withLock_` (no HTTP inside). All four functions are admin-only. The raw row cell is capped at 30,000 characters (the Sheets help names 32,000). Personal data never leaves Google during the real run; the tools only see the file the person gave you, and print masked values for production data.

Docs: [Range (getValues, getDisplayValues)](https://developers.google.com/apps-script/reference/spreadsheet/range) · [SpreadsheetApp.openById](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [Sheet.deleteRows](https://developers.google.com/apps-script/reference/spreadsheet/sheet) · [Import data sets](https://support.google.com/docs/answer/40608) · [Copy or download a file](https://support.google.com/docs/answer/49114) · [Quotas (6-minute runs)](https://developers.google.com/apps-script/guides/services/quotas)
