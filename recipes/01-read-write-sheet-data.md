# 01 · Read and write spreadsheet data efficiently

**Problem.** Scripts that call `getValue()`/`setValue()` inside loops take minutes, hit "Service invoked too many times", and still corrupt formulas when they write whole ranges back.

**Recommended solution.** Read a table with one `getValues()`, work on the 2-D array in memory, write back with one `setValues()` — but only for the cells you changed, so formulas, rich text and other people's columns are untouched. `templates/backend/Db.gs` implements this; the code below is the standalone version.

**Prerequisites.** A sheet whose row 1 holds headers. V8 runtime (`"runtimeVersion": "V8"`).

## Code — `Table.gs` (new file)

```javascript
/** Reads a sheet into objects. One API call for the data. */
function readTable_(sheetName) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet not found: ' + sheetName);
  const lastRow = sheet.getLastRow(), lastCol = sheet.getLastColumn();
  if (lastRow < 2) return { sheet, headers: [], rows: [] };
  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(h => String(h).trim());
  const rows = values.slice(1).map((r, i) => {
    const obj = { _row: i + 2 };
    headers.forEach((h, c) => { if (h) obj[h] = r[c]; });
    return obj;
  });
  return { sheet, headers, rows };
}

/**
 * Writes only the given fields of one row, grouped into contiguous runs.
 * Untrusted strings that start with = + - @ are stored as text.
 */
function writeFields_(sheet, headers, rowNumber, changes) {
  const cols = Object.keys(changes).map(f => headers.indexOf(f)).filter(c => c >= 0).sort((a, b) => a - b);
  const runs = [];
  cols.forEach(c => { const last = runs[runs.length - 1]; if (last && c === last[last.length - 1] + 1) last.push(c); else runs.push([c]); });
  runs.forEach(run => {
    const values = run.map(c => {
      const v = changes[headers[c]];
      return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
    });
    sheet.getRange(rowNumber, run[0] + 1, 1, run.length).setValues([values]);
  });
}

/** Example: mark every overdue row in one pass, writing only status cells. */
function markOverdue() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Busy, try again');
  try {
    const { sheet, headers, rows } = readTable_('Payments');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let n = 0;
    rows.forEach(r => {
      if (r.status === 'Due' && r.dueDate instanceof Date && r.dueDate < today) {
        writeFields_(sheet, headers, r._row, { status: 'Overdue' });
        n++;
      }
    });
    SpreadsheetApp.flush(); // documented: flush before releasing the lock
    return n;
  } finally {
    lock.releaseLock();
  }
}
```

For hundreds of changed rows, write one block per changed column run instead (see `Db.updateWhere` in `templates/backend/Db.gs`, which also restores formulas inside the block).

## Scopes
`https://www.googleapis.com/auth/spreadsheets.currentonly` (bound script) or `.../spreadsheets` (`openById`).

## Example
Input sheet `Payments`: `id | customerName | amount | dueDate | status` with 3 rows, one past due → `markOverdue()` returns `1` and changes one cell.

## Test
1. Run `markOverdue` from the editor; check Executions for the duration (should be ~1 s for thousands of rows).
2. Put a formula in another column; confirm it survives.
3. Locally: `node --test tests/backend.test.mjs` exercises the same logic in `Db.gs` on fakes.

## Common failures
| Symptom | Cause | Fix |
|---|---|---|
| `The number of columns in the data does not match` | 2-D array shape ≠ range shape | Build `[[...]]` with exactly `numColumns` values |
| Formulas replaced by numbers | Wrote the whole `getDataRange()` back | Write changed cells only, or restore from `getFormulas()` |
| `getActiveSpreadsheet()` is null | Standalone script / web app | `SpreadsheetApp.openById(id)` |
| Dates off by a day | Sheet and script time zones differ | Set `timeZone` in `appsscript.json`; see recipe 08 |

## Performance & security
- One read per table per execution; cache within the execution.
- The Sheets support page allows up to 20 million cells/100 MB per spreadsheet, but performance degrades far earlier; see the `large-data` mapping.
- Text from users or webhooks can become a live formula when written (`appendRow` and `setValues` interpret `=`); always sanitize.

Docs: [Range](https://developers.google.com/apps-script/reference/spreadsheet/range) · [Best practices](https://developers.google.com/apps-script/guides/support/best-practices) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)
