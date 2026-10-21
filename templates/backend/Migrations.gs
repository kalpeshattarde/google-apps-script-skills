/**
 * Migrations.gs — Declarative schema evolution and data backfills for Google Apps Script.
 *
 * Why this is needed:
 *  - setupDatabase() adds missing sheets and appended columns, but cannot rename
 *    columns, backfill computed values, transform legacy row data, or track
 *    which schema migrations have run.
 *  - Sheets have no native DDL rollback. Migrations here run inside Db.withLock_,
 *    audit each applied version in the `_Migrations` sheet, and provide safe primitives
 *    (renameColumn, backfillColumn, addColumn, transformRows).
 *
 * Apps Script constraints:
 *  - Must run within execution limits (<6 min).
 *  - Runs under Db.withLock_ to prevent concurrent modifications during migrations.
 *  - Registries are looked up at call time (APP_MIGRATIONS).
 */

const MIGRATIONS_TABLE = '_Migrations';

const Migrations = {
  /**
   * Applies all pending migrations in sequence under a database lock.
   *
   * @param {{email?: string, role?: string}} ctx caller context (requires admin)
   * @return {{applied: Array<string>, total: number, message: string}}
   */
  run: function (ctx) {
    const role = (ctx && ctx.role) || 'admin';
    if (role !== 'admin') {
      throw new AppError('FORBIDDEN', 'Only administrators can run database migrations.');
    }

    return Db.withLock_(function () {
      const ss = getSpreadsheet_();
      Migrations.ensureMigrationsSheet_(ss);

      const appliedVersions = Migrations.getAppliedVersions_(ss);
      const registry = typeof APP_MIGRATIONS !== 'undefined' && Array.isArray(APP_MIGRATIONS)
        ? APP_MIGRATIONS
        : [];

      // Sort migrations by version string or number ascending
      const sorted = registry.slice().sort(function (a, b) {
        return String(a.version).localeCompare(String(b.version), undefined, { numeric: true });
      });

      const applied = [];
      const api = Migrations.createApi_(ss);

      for (let i = 0; i < sorted.length; i++) {
        const m = sorted[i];
        const vKey = String(m.version);
        if (appliedVersions[vKey]) continue; // already applied

        Log.info('migrations', 'Running migration ' + vKey + ' (' + (m.name || 'unnamed') + ')');
        try {
          if (typeof m.up === 'function') {
            m.up(api);
          }
          Migrations.recordApplied_(ss, vKey, m.name || '');
          applied.push(vKey + ': ' + (m.name || 'unnamed'));
        } catch (err) {
          Log.error('migrations', 'Migration ' + vKey + ' failed', err);
          throw new AppError('UPSTREAM', 'Migration ' + vKey + ' failed: ' + (err.message || String(err)));
        }
      }

      Db.invalidate_(); // flush cached Db headers
      return {
        applied: applied,
        total: sorted.length,
        message: applied.length === 0
          ? 'Database is already up to date.'
          : 'Successfully applied ' + applied.length + ' migration(s).'
      };
    });
  },

  /**
   * Ensures the `_Migrations` audit sheet exists.
   * @private
   */
  ensureMigrationsSheet_: function (ss) {
    let sheet = ss.getSheetByName(MIGRATIONS_TABLE);
    if (!sheet) {
      sheet = ss.insertSheet(MIGRATIONS_TABLE);
      sheet.getRange(1, 1, 1, 3).setValues([['version', 'name', 'appliedAt']]);
      if (typeof sheet.hideSheet === 'function') sheet.hideSheet();
    }
  },

  /**
   * Returns a map of previously applied migration versions.
   * @private
   */
  getAppliedVersions_: function (ss) {
    const sheet = ss.getSheetByName(MIGRATIONS_TABLE);
    if (!sheet) return {};
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return {};

    const values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    const map = {};
    for (let i = 0; i < values.length; i++) {
      const v = String(values[i][0]).trim();
      if (v) map[v] = true;
    }
    return map;
  },

  /**
   * Records a successfully executed migration into the `_Migrations` sheet.
   * @private
   */
  recordApplied_: function (ss, version, name) {
    const sheet = ss.getSheetByName(MIGRATIONS_TABLE);
    sheet.appendRow([version, name, new Date().toISOString()]);
  },

  /**
   * Factory providing safe, transactional migration operations.
   * @private
   */
  createApi_: function (ss) {
    return {
      /**
       * Safely renames an existing column header without deleting data.
       */
      renameColumn: function (sheetName, oldCol, newCol) {
        const sheet = ss.getSheetByName(sheetName);
        if (!sheet) throw new AppError('NOT_FOUND', 'Sheet "' + sheetName + '" not found.');
        const lastCol = sheet.getLastColumn();
        if (lastCol === 0) return false;

        const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
        const idx = headers.indexOf(oldCol);
        if (idx === -1) return false; // column doesn't exist, nothing to rename

        sheet.getRange(1, idx + 1).setValue(newCol);
        return true;
      },

      /**
       * Appends a new column with an optional default value across existing rows.
       */
      addColumn: function (sheetName, colName, defaultValue) {
        const sheet = ss.getSheetByName(sheetName);
        if (!sheet) throw new AppError('NOT_FOUND', 'Sheet "' + sheetName + '" not found.');
        const lastCol = sheet.getLastColumn();
        const headers = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim()) : [];
        if (headers.indexOf(colName) !== -1) return false; // column already exists

        const newColIdx = lastCol + 1;
        sheet.getRange(1, newColIdx).setValue(colName);

        const lastRow = sheet.getLastRow();
        if (lastRow > 1 && defaultValue !== undefined) {
          const fillValues = Array(lastRow - 1).fill([defaultValue]);
          sheet.getRange(2, newColIdx, lastRow - 1, 1).setValues(fillValues);
        }
        return true;
      },

      /**
       * Backfills values into an existing or new column using a compute function (row => value).
       */
      backfillColumn: function (sheetName, colName, computeFn) {
        const sheet = ss.getSheetByName(sheetName);
        if (!sheet) throw new AppError('NOT_FOUND', 'Sheet "' + sheetName + '" not found.');
        const lastCol = sheet.getLastColumn();
        const lastRow = sheet.getLastRow();
        if (lastCol === 0 || lastRow <= 1) return 0;

        const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
        let colIdx = headers.indexOf(colName);
        if (colIdx === -1) {
          colIdx = lastCol;
          sheet.getRange(1, colIdx + 1).setValue(colName);
        }

        const dataRows = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
        const updates = [];

        for (let r = 0; r < dataRows.length; r++) {
          const rowObj = {};
          headers.forEach((h, c) => { rowObj[h] = dataRows[r][c]; });
          const computed = computeFn(rowObj);
          updates.push([computed === undefined ? '' : computed]);
        }

        sheet.getRange(2, colIdx + 1, lastRow - 1, 1).setValues(updates);
        return updates.length;
      },

      /**
       * Transforms existing row data safely in batch.
       */
      transformRows: function (sheetName, transformFn) {
        const sheet = ss.getSheetByName(sheetName);
        if (!sheet) throw new AppError('NOT_FOUND', 'Sheet "' + sheetName + '" not found.');
        const lastCol = sheet.getLastColumn();
        const lastRow = sheet.getLastRow();
        if (lastCol === 0 || lastRow <= 1) return 0;

        const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
        const range = sheet.getRange(2, 1, lastRow - 1, lastCol);
        const dataRows = range.getValues();
        let changed = 0;

        for (let r = 0; r < dataRows.length; r++) {
          const rowObj = {};
          headers.forEach((h, c) => { rowObj[h] = dataRows[r][c]; });
          const transformed = transformFn(rowObj);
          if (transformed) {
            headers.forEach((h, c) => {
              if (transformed[h] !== undefined) {
                dataRows[r][c] = transformed[h];
              }
            });
            changed++;
          }
        }

        if (changed > 0) {
          range.setValues(dataRows);
        }
        return changed;
      }
    };
  }
};

/**
 * Public trigger/menu action to execute database migrations.
 */
function runMigrations() {
  return Migrations.run({ role: 'admin' });
}
