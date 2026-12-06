/**
 * Password Locker
 * Database.gs — Relational Sheet Engine, Schema Management & Concurrency Control
 *
 * Architecture:
 *  - 8 Normalized Relational Tables: _Config, _Assets, _Departments, _Users, _Credentials, _CredentialAcl, _Sessions, _AuditLogs.
 *  - Per-Execution Read Cache: a table is read from the sheet at most once per server request, so one
 *    RPC that touches the same table repeatedly stays fast. Every new request reads fresh rows, which
 *    keeps suspensions and direct sheet edits effective immediately (0ms revocation).
 *  - Re-entrant ScriptLock: all writes are serialized; nested writes reuse the held lock.
 *  - Whole-Row Writes: updates write one row in a single call, mapped by the sheet's real header order.
 *  - Exact Text: every value is written with a leading apostrophe, so it is stored as typed. A formula
 *    never runs, and Sheets never turns "0042", "+9198…" or "TRUE" into a number or boolean.
 *  - Spreadsheet: a standalone deployment names it in Deployment.gs; otherwise the Script Property,
 *    then the spreadsheet the script is bound to, then a new one.
 *  - The database spreadsheet is never re-shared by code; access stays exactly as its owner set it.
 */

var Database = (function() {

  var SPREADSHEET_ID_PROP = 'PASSLOCKER_DATABASE_SPREADSHEET_ID';
  var DEFAULT_SPREADSHEET_NAME = 'Password Locker Database';

  // Table Schema Definitions
  var SCHEMAS = {
    _Config: [
      'key', 'value', 'description', 'updatedAt'
    ],
    _Assets: [
      'key', 'mimeType', 'dataUri', 'sizeBytes', 'updatedBy', 'updatedAt'
    ],
    _Roles: [
      'roleId', 'name', 'description', 'scope', 'isSystem', 'permissions', 'createdAt', 'updatedAt'
    ],
    _Departments: [
      'deptId', 'name', 'code', 'description', 'managerEmail', 'isActive', 'sortOrder', 'createdAt', 'updatedAt'
    ],
    _Users: [
      'userId', 'email', 'fullName', 'departmentId', 'role', 'status', 'authMode', 'passwordHash', 'avatarUrl', 'lastLoginAt', 'createdAt', 'updatedAt'
    ],
    _Credentials: [
      'credId', 'title', 'category', 'username', 'email', 'encryptedSecret', 'url', 'notes', 'departmentId', 'sensitivityTier', 'tags', 'customIcon', 'isSynthetic', 'createdBy', 'updatedBy', 'createdAt', 'updatedAt'
    ],
    _CredentialAcl: [
      'grantId', 'credId', 'granteeType', 'granteeId', 'accessLevel', 'grantedBy', 'createdAt'
    ],
    _OfficeApps: [
      'appId', 'title', 'category', 'url', 'username', 'encryptedSecret', 'description', 'departmentId', 'sensitivityTier', 'customIcon', 'tags', 'isSynthetic', 'createdBy', 'updatedBy', 'createdAt', 'updatedAt'
    ],
    _OfficeAppAcl: [
      'grantId', 'appId', 'granteeType', 'granteeId', 'accessLevel', 'grantedBy', 'createdAt'
    ],
    _Sessions: [
      'tokenHash', 'userId', 'email', 'expiresAt', 'ipAddress', 'userAgent', 'createdAt'
    ],
    _AuditLogs: [
      'logId', 'timestamp', 'userId', 'userEmail', 'action', 'entityType', 'entityId', 'entityTitle', 'status', 'ipAddress', 'userAgent', 'detailsDigest'
    ]
  };

  var HEADER_COLOR = '#0a6fa8';

  // Mock in-memory database store for Node.js unit testing
  var memoryStore = {};

  // Per-execution caches (Apps Script starts every request with fresh globals)
  var spreadsheet_ = null;
  var sheetCache_ = {};
  var headerCache_ = {};
  var tableCache_ = {};
  var lockDepth_ = 0;

  function isNodeEnv_() {
    return typeof SpreadsheetApp === 'undefined';
  }

  function assertTable_(tableName) {
    if (!SCHEMAS[tableName]) throw new Error('Unknown table: ' + tableName);
  }

  function copy_(row) {
    var out = {};
    Object.keys(row).forEach(function(k) { out[k] = row[k]; });
    return out;
  }

  function invalidate_(tableName) {
    delete tableCache_[tableName];
  }

  // The database spreadsheet of a standalone deployment (Deployment.gs); '' for a bound script.
  function deploymentSpreadsheetId_() {
    return (typeof PASSLOCKER_DEPLOYMENT !== 'undefined' && PASSLOCKER_DEPLOYMENT && PASSLOCKER_DEPLOYMENT.SPREADSHEET_ID) || '';
  }

  function getSpreadsheet_() {
    if (spreadsheet_) return spreadsheet_;
    var props = PropertiesService.getScriptProperties();
    var sheetId = deploymentSpreadsheetId_() || props.getProperty(SPREADSHEET_ID_PROP) || props.getProperty('DATABASE_SPREADSHEET_ID');
    if (sheetId) {
      spreadsheet_ = SpreadsheetApp.openById(sheetId);
      return spreadsheet_;
    }

    // First run: use the spreadsheet this script is bound to; a standalone script creates its own
    var resolved = null;
    try { resolved = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
    if (!resolved) {
      resolved = SpreadsheetApp.create(DEFAULT_SPREADSHEET_NAME);
    }
    props.setProperty(SPREADSHEET_ID_PROP, resolved.getId());
    spreadsheet_ = resolved;
    return spreadsheet_;
  }

  function getSheet_(tableName) {
    if (sheetCache_[tableName]) return sheetCache_[tableName];
    var sheet = getSpreadsheet_().getSheetByName(tableName);
    if (sheet) sheetCache_[tableName] = sheet;
    return sheet;
  }

  // --- Concurrency Protection via ScriptLock (re-entrant within one execution) ---
  function withLock_(fn, timeoutMs) {
    if (isNodeEnv_()) {
      return fn();
    }
    if (lockDepth_ > 0) {
      lockDepth_++;
      try { return fn(); } finally { lockDepth_--; }
    }
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(timeoutMs || 15000)) {
      throw new Error('DATABASE_BUSY: Database is busy with another operation. Please retry in a few moments.');
    }
    lockDepth_ = 1;
    try {
      return fn();
    } finally {
      lockDepth_ = 0;
      try { lock.releaseLock(); } catch (e) {}
    }
  }

  // --- Cell values ---

  // What the app writes to a cell. Sheets treats written strings like typed input: it runs formulas,
  // turns "0042" or "+919876543210" into numbers and "TRUE" into a boolean, and swallows a leading
  // apostrophe. Prefixing an apostrophe stores every value as exactly this text.
  function toCellText_(val) {
    if (val === null || val === undefined) return '';
    var s = String(val);
    return s === '' ? '' : "'" + s;
  }

  // Formula-injection guard for text leaving the sheet (CSV exports): a leading = + - @ is neutralised.
  function sanitizeCellValue_(val) {
    if (val === null || val === undefined) return '';
    var s = String(val);
    if (s.length > 0 && (s[0] === '=' || s[0] === '+' || s[0] === '-' || s[0] === '@' || s[0] === '\t' || s[0] === '\r')) {
      return "'" + s; // Escape formula interpretation
    }
    return s;
  }

  function unsanitizeCellValue_(val) {
    if (val === null || val === undefined) return '';
    if (val instanceof Date) return val.toISOString();
    var s = String(val);
    if (s.length > 1 && s[0] === "'" && (s[1] === '=' || s[1] === '+' || s[1] === '-' || s[1] === '@' || s[1] === '\t' || s[1] === '\r')) {
      return s.substring(1);
    }
    return s;
  }

  function rowToObject_(headers, row) {
    var item = {};
    var hasData = false;
    for (var c = 0; c < headers.length; c++) {
      if (!headers[c]) continue;
      var raw = row[c];
      if (raw !== '' && raw !== null && raw !== undefined) hasData = true;
      item[headers[c]] = unsanitizeCellValue_(raw);
    }
    return hasData ? item : null;
  }

  function rowFromRecord_(headers, record) {
    return headers.map(function(h) {
      return (h && record[h] !== undefined) ? toCellText_(record[h]) : '';
    });
  }

  function cleanRecord_(tableName, record) {
    var clean = {};
    SCHEMAS[tableName].forEach(function(h) {
      clean[h] = record[h] !== undefined ? record[h] : '';
    });
    return clean;
  }

  // Returns the sheet's live header row, appending any schema columns that are missing.
  function headersFor_(tableName, sheet) {
    if (headerCache_[tableName]) return headerCache_[tableName];
    var lastCol = sheet.getLastColumn();
    var headers = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
    var missing = SCHEMAS[tableName].filter(function(h) { return headers.indexOf(h) === -1; });
    if (missing.length > 0) {
      sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
      headers = headers.concat(missing);
    }
    headerCache_[tableName] = headers;
    return headers;
  }

  function ensureSheet_(tableName) {
    var sheet = getSheet_(tableName);
    if (!sheet) {
      initDatabase();
      sheet = getSheet_(tableName);
    }
    return sheet;
  }

  function loadTable_(tableName) {
    if (tableCache_[tableName]) return tableCache_[tableName];
    var entry = { rows: [] };
    var sheet = getSheet_(tableName);
    if (sheet) {
      var values = sheet.getDataRange().getValues();
      if (values.length > 1) {
        var headers = values[0].map(String);
        for (var r = 1; r < values.length; r++) {
          var item = rowToObject_(headers, values[r]);
          if (item) entry.rows.push(item);
        }
      }
    }
    tableCache_[tableName] = entry;
    return entry;
  }

  // --- Sheet Initialization & Migration ---
  function initDatabase() {
    return withLock_(function() {
      if (isNodeEnv_()) {
        Object.keys(SCHEMAS).forEach(function(table) {
          if (!memoryStore[table]) memoryStore[table] = [];
        });
        return { success: true, mode: 'memory' };
      }

      var ss = getSpreadsheet_();
      Object.keys(SCHEMAS).forEach(function(tableName) {
        var sheet = ss.getSheetByName(tableName);
        var headers = SCHEMAS[tableName];
        if (!sheet) {
          sheet = ss.insertSheet(tableName);
          sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
          sheet.setFrozenRows(1);
          sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground(HEADER_COLOR).setFontColor('#ffffff');
        } else if (sheet.getLastColumn() === 0) {
          sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
          sheet.setFrozenRows(1);
        }
        delete headerCache_[tableName];
        headersFor_(tableName, sheet);
        sheetCache_[tableName] = sheet;
        invalidate_(tableName);
      });

      // Remove default 'Sheet1' if present
      var defaultSheet = ss.getSheetByName('Sheet1');
      if (defaultSheet && ss.getSheets().length > 1) {
        try { ss.deleteSheet(defaultSheet); } catch (e) {}
      }

      return { success: true, spreadsheetId: ss.getId(), url: ss.getUrl() };
    });
  }

  // --- Generic CRUD Operations ---

  function query(tableName, filterFn) {
    assertTable_(tableName);
    var rows = isNodeEnv_() ? (memoryStore[tableName] || []) : loadTable_(tableName).rows;
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      if (!filterFn || filterFn(rows[i])) out.push(copy_(rows[i]));
    }
    return out;
  }

  function getById(tableName, idKey, idVal) {
    var res = query(tableName, function(row) {
      return String(row[idKey]) === String(idVal);
    });
    return res.length > 0 ? res[0] : null;
  }

  /**
   * Reads only the newest rows of an append-only table (e.g. _AuditLogs) without loading the whole sheet.
   */
  function tail(tableName, count) {
    assertTable_(tableName);
    var n = Math.max(1, Number(count) || 100);
    if (isNodeEnv_() || tableCache_[tableName]) {
      var rows = isNodeEnv_() ? (memoryStore[tableName] || []) : tableCache_[tableName].rows;
      return rows.slice(Math.max(0, rows.length - n)).map(copy_);
    }
    var sheet = getSheet_(tableName);
    if (!sheet) return [];
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow <= 1 || lastCol === 0) return [];
    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    var startRow = Math.max(2, lastRow - n + 1);
    var values = sheet.getRange(startRow, 1, lastRow - startRow + 1, lastCol).getValues();
    var out = [];
    values.forEach(function(row) {
      var item = rowToObject_(headers, row);
      if (item) out.push(item);
    });
    return out;
  }

  /**
   * Raw table export (header row + data rows) used by BackupService.
   */
  function readRaw(tableName) {
    assertTable_(tableName);
    if (isNodeEnv_()) {
      var headers = SCHEMAS[tableName];
      var rows = (memoryStore[tableName] || []).map(function(rec) {
        return headers.map(function(h) { return rec[h] !== undefined ? rec[h] : ''; });
      });
      return [headers].concat(rows);
    }
    var sheet = getSheet_(tableName);
    if (!sheet) return [SCHEMAS[tableName]];
    return sheet.getDataRange().getValues().map(function(row) {
      return row.map(unsanitizeCellValue_);
    });
  }

  function insert(tableName, record) {
    assertTable_(tableName);
    return withLock_(function() {
      var clean = cleanRecord_(tableName, record);

      if (isNodeEnv_()) {
        if (!memoryStore[tableName]) memoryStore[tableName] = [];
        memoryStore[tableName].push(copy_(clean));
        return clean;
      }

      var sheet = ensureSheet_(tableName);
      sheet.appendRow(rowFromRecord_(headersFor_(tableName, sheet), clean));
      invalidate_(tableName);
      return clean;
    });
  }

  // Fast bulk insert
  function insertBatch(tableName, records) {
    assertTable_(tableName);
    if (!records || records.length === 0) return [];
    return withLock_(function() {
      var cleaned = records.map(function(rec) { return cleanRecord_(tableName, rec); });

      if (isNodeEnv_()) {
        if (!memoryStore[tableName]) memoryStore[tableName] = [];
        cleaned.forEach(function(rec) { memoryStore[tableName].push(copy_(rec)); });
        return cleaned;
      }

      var sheet = ensureSheet_(tableName);
      var headers = headersFor_(tableName, sheet);
      var rows = cleaned.map(function(rec) { return rowFromRecord_(headers, rec); });
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
      invalidate_(tableName);
      return cleaned;
    });
  }

  function update(tableName, idKey, idVal, patch) {
    assertTable_(tableName);
    var schema = SCHEMAS[tableName];

    return withLock_(function() {
      if (isNodeEnv_()) {
        var list = memoryStore[tableName] || [];
        for (var i = 0; i < list.length; i++) {
          if (String(list[i][idKey]) === String(idVal)) {
            Object.keys(patch).forEach(function(k) {
              if (schema.indexOf(k) !== -1 && patch[k] !== undefined) list[i][k] = patch[k];
            });
            return copy_(list[i]);
          }
        }
        return null;
      }

      var sheet = getSheet_(tableName);
      if (!sheet) return null;

      // Read fresh under the lock so concurrent inserts/deletes cannot shift the target row
      var values = sheet.getDataRange().getValues();
      if (values.length <= 1) return null;
      var headers = values[0].map(String);
      var keyIdx = headers.indexOf(idKey);
      if (keyIdx === -1) throw new Error('Key column ' + idKey + ' not found in ' + tableName);

      for (var r = 1; r < values.length; r++) {
        if (String(values[r][keyIdx]) !== String(idVal)) continue;

        var current = rowToObject_(headers, values[r]) || {};
        Object.keys(patch).forEach(function(k) {
          if (schema.indexOf(k) !== -1 && patch[k] !== undefined) current[k] = patch[k];
        });
        var rowValues = headers.map(function(h, c) {
          return h ? toCellText_(current[h]) : values[r][c];
        });
        sheet.getRange(r + 1, 1, 1, headers.length).setValues([rowValues]);
        invalidate_(tableName);
        return current;
      }

      return null;
    });
  }

  /**
   * Applies several patches in one locked pass: one sheet read, then one write per changed row.
   * patchesById maps an idKey value to its patch. Returns the number of rows updated.
   */
  function updateMany(tableName, idKey, patchesById) {
    assertTable_(tableName);
    var schema = SCHEMAS[tableName];
    var ids = Object.keys(patchesById || {});
    if (ids.length === 0) return 0;

    return withLock_(function() {
      var applyPatch = function(target, patch) {
        Object.keys(patch).forEach(function(k) {
          if (schema.indexOf(k) !== -1 && patch[k] !== undefined) target[k] = patch[k];
        });
      };

      if (isNodeEnv_()) {
        var updatedCount = 0;
        (memoryStore[tableName] || []).forEach(function(row) {
          var patch = patchesById[String(row[idKey])];
          if (!patch) return;
          applyPatch(row, patch);
          updatedCount++;
        });
        return updatedCount;
      }

      var sheet = getSheet_(tableName);
      if (!sheet) return 0;
      var values = sheet.getDataRange().getValues();
      if (values.length <= 1) return 0;
      var headers = values[0].map(String);
      var keyIdx = headers.indexOf(idKey);
      if (keyIdx === -1) throw new Error('Key column ' + idKey + ' not found in ' + tableName);

      var updated = 0;
      for (var r = 1; r < values.length; r++) {
        var patch = patchesById[String(values[r][keyIdx])];
        if (!patch) continue;
        var current = rowToObject_(headers, values[r]) || {};
        applyPatch(current, patch);
        var rowValues = headers.map(function(h, c) {
          return h ? toCellText_(current[h]) : values[r][c];
        });
        sheet.getRange(r + 1, 1, 1, headers.length).setValues([rowValues]);
        updated++;
      }
      if (updated) invalidate_(tableName);
      return updated;
    });
  }

  /**
   * Deletes every row matching predicate in contiguous blocks (bottom-up). Returns the number removed.
   */
  function removeWhere(tableName, predicate) {
    assertTable_(tableName);
    return withLock_(function() {
      if (isNodeEnv_()) {
        var list = memoryStore[tableName] || [];
        memoryStore[tableName] = list.filter(function(row) { return !predicate(row); });
        return list.length - memoryStore[tableName].length;
      }

      var sheet = getSheet_(tableName);
      if (!sheet) return 0;
      var values = sheet.getDataRange().getValues();
      if (values.length <= 1) return 0;
      var headers = values[0].map(String);

      var rowNumbers = [];
      for (var r = 1; r < values.length; r++) {
        var item = rowToObject_(headers, values[r]);
        if (item && predicate(item)) rowNumbers.push(r + 1);
      }
      if (rowNumbers.length === 0) return 0;

      // Sheets refuses to delete every non-frozen row, so keep one spare row available
      var maxRows = sheet.getMaxRows();
      if (maxRows - rowNumbers.length <= Math.max(1, sheet.getFrozenRows())) {
        sheet.insertRowsAfter(maxRows, 1);
      }

      var i = rowNumbers.length - 1;
      while (i >= 0) {
        var end = rowNumbers[i];
        var start = end;
        while (i > 0 && rowNumbers[i - 1] === start - 1) {
          i--;
          start--;
        }
        sheet.deleteRows(start, end - start + 1);
        i--;
      }

      invalidate_(tableName);
      return rowNumbers.length;
    });
  }

  function remove(tableName, idKey, idVal) {
    return removeWhere(tableName, function(row) {
      return String(row[idKey]) === String(idVal);
    }) > 0;
  }

  function clearMemoryStoreForTesting_() {
    memoryStore = {};
    Object.keys(SCHEMAS).forEach(function(k) { memoryStore[k] = []; });
  }

  function getSpreadsheetInfo() {
    if (isNodeEnv_()) {
      return {
        spreadsheetId: 'SIMULATED-LOCAL-SHEET-DB',
        spreadsheetUrl: '',
        spreadsheetName: DEFAULT_SPREADSHEET_NAME + ' (Local Simulation)',
        tables: Object.keys(SCHEMAS),
        connected: true
      };
    }
    var ss = getSpreadsheet_();
    return {
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      spreadsheetName: ss.getName(),
      tables: ss.getSheets().map(function(s) { return s.getName(); }),
      connected: true
    };
  }

  return {
    SCHEMAS: SCHEMAS,
    initDatabase: initDatabase,
    getSpreadsheetInfo: getSpreadsheetInfo,
    getSpreadsheet: getSpreadsheet_,
    deploymentSpreadsheetId: deploymentSpreadsheetId_,
    query: query,
    getById: getById,
    tail: tail,
    readRaw: readRaw,
    insert: insert,
    insertBatch: insertBatch,
    update: update,
    updateMany: updateMany,
    remove: remove,
    removeWhere: removeWhere,
    withLock_: withLock_,
    toCellText_: toCellText_,
    sanitizeCellValue_: sanitizeCellValue_,
    unsanitizeCellValue_: unsanitizeCellValue_,
    clearMemoryStoreForTesting_: clearMemoryStoreForTesting_
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Database;
}
