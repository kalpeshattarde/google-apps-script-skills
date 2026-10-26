---
name: gas-business-data-modeling
description: Design and evolve Google Apps Script business-app data models, including Sheets schemas, relationships, validation, stable IDs, ownership, audit fields, imports, migrations and scale limits. Use before adding entities or changing persisted business data.
---

# Business data modeling

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `templates/data/Schemas.gs`, `templates/backend/Db.gs` and `skills/gas-business-data-modeling/data-modeling-guide.md`.
## Design procedure
1. Identify entities, relationships, lifecycle/status, ownership, retention and source of truth. Draw a simple ER diagram before implementation.
2. Use stable UUIDs as primary IDs; never use row numbers as identifiers. Define foreign keys and missing/deleted-reference behavior.
3. For each table specify field type, required/optional, default, validation, enum values, sensitivity, searchable/sortable, ownership (`ownRows`) and allowed roles.
4. Keep derived totals/balances/state transitions consistent. Financial values need explicit currency and integer minor units or a validated decimal convention; define rounding rules.
5. Enforce validation on the server. Frontend validation is for usability, not security.
6. Make schema migrations additive and restartable. Detect existing headers, preserve data, back up before destructive changes, report row-level errors, never silently delete/rename columns.
7. Imports require size/type checks, formula-injection defense, duplicate detection, preview/dry-run, mapping confirmation and an import summary.
8. Data that already lives in a spreadsheet: start from it — `gas-sheet-to-app` profiles it into a column dictionary (every column's use, type, meaning, personal data) and `gas-data-migration` moves the rows in with their old keys, notes and an archive of every row (recipe 39).
8. Audit history records actor, action, record ID, time, request ID and minimal before/after diff; avoid secrets and unnecessary personal information.
9. Estimate volume/concurrency; use batched I/O, locks around read-modify-write, paging, cache invalidation and archives. Consult `gas-data-scale` when Sheets no longer fits.

## Test cases
Missing/extra fields; duplicate IDs; invalid references; conflicting updates; row access; concurrent writes/lock busy; formulas/CSV injection; migration of populated data; repeated migration; partial import failure; timezone/currency boundaries.
