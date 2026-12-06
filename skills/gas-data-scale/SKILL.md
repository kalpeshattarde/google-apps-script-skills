---
name: gas-data-scale
description: Data that outgrows a Sheet - Sheets size ceilings, BigQuery (advanced service) for analytics, Cloud SQL and other databases over JDBC, and when to move hot data to a real database, Looker Studio or AppSheet. Use when tables get large or slow, for analytics over big datasets, or to connect an external database.
---

# Data at scale

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Sheets is the kit's default store (`gas-sheets-database`) and is fine for small operational tables; this skill is for when data outgrows it. Docs: `sheetsLimits`, `bigquery`, `jdbc`, `quotas`, `lookerStudio`, `appsheet`.

## 1. When a Sheet is no longer the store
Signs you've outgrown Sheets: a hot table pushing tens of thousands of rows, slow full-table reads, analytics across millions of rows, or many concurrent writers. The kit's guidance (`research/limitations.md`): keep Sheets for operational data, move **analytics-scale and very large hot tables** elsewhere.
- **Spreadsheet ceilings are real** (`sheetsLimits`): a single spreadsheet has a hard cell limit and column cap — treat Sheets as a store for thousands/low-tens-of-thousands of operational rows, not millions. Verify the current numbers on the source page before quoting them.
- One `getValues()` over a huge range will blow the 6-minute limit and memory; if you're paginating a Sheet heavily, that's the signal to move.

## 2. BigQuery (advanced service) — analytics scale
For reporting/analytics over large datasets, query BigQuery instead of scanning a Sheet (`bigquery`):
```js
const job = BigQuery.Jobs.query({ query: 'SELECT country, COUNT(*) n FROM `proj.ds.events` GROUP BY country', useLegacySql: false }, projectId);
// read job.rows, page with pageToken
```
- Enable the BigQuery advanced service and enable the API in the Cloud project (`gas-advanced-services`); billing applies to BigQuery usage.
- Write results to a Sheet for a dashboard (`gas-dashboard-builder`) or let **Looker Studio** (`lookerStudio`) read BigQuery directly for interactive BI — often better than rebuilding charts in Apps Script.
- Each query still runs inside the 6-minute execution limit and standard quotas (`quotas`); long-running work goes in a checkpointed job.

## 3. Cloud SQL / external databases over JDBC
`Jdbc` connects to Google Cloud SQL and other MySQL/SQL Server/PostgreSQL databases (`jdbc`):
```js
const conn = Jdbc.getConnection('jdbc:google:mysql://<instance>/<db>', user, getSecret_('DB_PASS'));
const stmt = conn.prepareStatement('SELECT id, name FROM customers WHERE active = ?');
stmt.setBoolean(1, true);
```
- **Always use parameterized `prepareStatement`** — never string-concatenate SQL (injection). Close statements/connections; batch with `addBatch()`/`executeBatch()`.
- Credentials via `getSecret_` (Script Properties), never in code. Connections count against URL-fetch-style limits and the execution budget; pool/batch and keep work bounded.
- JDBC needs the instance reachable and the connection authorized — verify on a real account/instance.

## 4. Decision table
| Situation | Move to |
|---|---|
| Operational data, thousands of rows, a few writers | Stay on Sheets (`gas-sheets-database`) |
| Multi-tenant or partitioned sheets | Sheet Sharding (`templates/backend/DbSharding.gs`) |
| Bi-directional Excel conversion | Excel Bridge (`templates/integrations/ExcelBridge.gs`) |
| Millions of rows, analytics/aggregation | BigQuery (`bigquery`) + Looker Studio |
| Relational data, transactions, an existing DB | Cloud SQL / external DB over `Jdbc` |
| Form-like CRUD app over big data, low/no code | AppSheet (`appsheet`) |
| Interactive BI dashboards | Looker Studio (`lookerStudio`) |

## 5. Limits (verify live — `gas-performance-quotas`)
- 6-minute execution and daily quotas bound every query/connection; page and checkpoint.
- **Unverified here (needs a real account):** exact current Sheets cell/column limits, BigQuery/JDBC throughput from Apps Script, Cloud SQL connection limits. Confirm against the source pages and your project before committing a design.

## 6. Checklist
- [ ] Chosen store matches the data shape and size (table 4), not "Sheets by default".
- [ ] BigQuery/JDBC services enabled; billing understood where it applies.
- [ ] All SQL parameterized; DB secrets in Script Properties only.
- [ ] Large reads/queries paginated and run in checkpointed jobs.
- [ ] Limits confirmed on a real account before production.
