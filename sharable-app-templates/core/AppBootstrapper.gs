/**
 * AppBootstrapper.gs — Core Self-Bootstrapping Engine for Sharable Business Apps
 *
 * Provides:
 * 1. Dynamic ID discovery (never hardcodes Sheet ID or Script ID).
 * 2. Copy detection: if ScriptApp.getScriptId() differs from stored SCRIPT_ID,
 *    purges stale properties from the original template so the new copy gets fresh state.
 * 3. Idempotent sheet tab provisioning with styled headers, custom column widths,
 *    and default seeds.
 * 4. Safe property storage under PropertiesService.getScriptProperties().
 */

var BOOT_CFG_ = null;

/**
 * Returns the current runtime configuration, discovering IDs and detecting copies.
 * @returns {Object} { scriptId, sheetId, isCopy, ownerEmail, props, all }
 */
function bootConfig_() {
  if (BOOT_CFG_) return BOOT_CFG_;

  var props = PropertiesService.getScriptProperties();
  var all = props.getProperties() || {};
  var currentScriptId = ScriptApp.getScriptId();
  var isCopy = false;

  // 1. Copy Detection: if stored script ID differs, we are in a fresh copy
  if (all.SCRIPT_ID && all.SCRIPT_ID !== currentScriptId) {
    Logger.log('Detected new copy of the template. Purging stale properties...');
    props.deleteAllProperties();
    all = {};
    isCopy = true;
  }

  // 2. Discover container spreadsheet
  var ss = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch (err) {
    Logger.log('getActiveSpreadsheet: ' + err.message);
  }

  var sheetId = ss ? ss.getId() : (all.SHEET_ID || '');

  // 3. Discover effective owner
  var ownerEmail = '';
  try {
    ownerEmail = Session.getEffectiveUser().getEmail();
  } catch (e) {}
  if (!ownerEmail) {
    try { ownerEmail = Session.getActiveUser().getEmail(); } catch (e) {}
  }

  // 4. Save current IDs
  if (currentScriptId) props.setProperty('SCRIPT_ID', currentScriptId);
  if (sheetId) {
    props.setProperty('SHEET_ID', sheetId);
    props.setProperty('SPREADSHEET_ID', sheetId);
  }
  if (ownerEmail && !all.OWNER_EMAIL) {
    props.setProperty('OWNER_EMAIL', ownerEmail);
  }

  all.SCRIPT_ID = currentScriptId;
  all.SHEET_ID = sheetId;
  all.SPREADSHEET_ID = sheetId;
  if (ownerEmail && !all.OWNER_EMAIL) all.OWNER_EMAIL = ownerEmail;

  BOOT_CFG_ = {
    scriptId: currentScriptId,
    sheetId: sheetId,
    isCopy: isCopy,
    ownerEmail: all.OWNER_EMAIL || ownerEmail,
    props: props,
    all: all
  };

  return BOOT_CFG_;
}

/**
 * Idempotently creates and styles sheets defined in the schema.
 * Never deletes or overwrites existing data rows.
 * @param {Spreadsheet} ss - The spreadsheet to provision.
 * @param {Object} schemas - Schema dictionary { [sheetName]: { headers, widths, defaults, headerBg } }
 * @returns {Object} Report of created and existing sheets.
 */
function provisionAppSheets_(ss, schemas) {
  var report = { created: [], existing: [] };
  var existingSheets = {};

  ss.getSheets().forEach(function (sheet) {
    existingSheets[sheet.getName()] = sheet;
  });

  Object.keys(schemas).forEach(function (sheetName) {
    var def = schemas[sheetName];
    var sheet = existingSheets[sheetName];

    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      report.created.push(sheetName);
    } else {
      report.existing.push(sheetName);
    }

    // Provision headers if sheet is empty
    if (sheet.getLastRow() === 0 && def.headers && def.headers.length) {
      var headerRange = sheet.getRange(1, 1, 1, def.headers.length);
      headerRange.setValues([def.headers])
        .setFontWeight('bold')
        .setBackground(def.headerBg || '#0f172a')
        .setFontColor('#ffffff')
        .setHorizontalAlignment('center');

      sheet.setFrozenRows(1);

      // Set column widths if specified
      if (def.widths && def.widths.length) {
        def.widths.forEach(function (w, idx) {
          if (w) sheet.setColumnWidth(idx + 1, w);
        });
      }

      // Populate default seed records if provided
      if (def.defaults && def.defaults.length) {
        var numRows = def.defaults.length;
        var numCols = def.defaults[0].length;
        sheet.getRange(2, 1, numRows, numCols).setValues(def.defaults);
      }
    }
  });

  // Clean up default blank 'Sheet1' if application has its own tabs
  var defaultSheet1 = ss.getSheetByName('Sheet1');
  if (defaultSheet1 && ss.getSheets().length > 1) {
    try { ss.deleteSheet(defaultSheet1); } catch (e) {}
  }

  return report;
}

/**
 * Sets or retrieves a ScriptProperty.
 */
function bootGet_(key) {
  return bootConfig_().all[key] || '';
}

function bootSet_(key, value) {
  var cfg = bootConfig_();
  value = String(value == null ? '' : value);
  if (value) {
    cfg.props.setProperty(key, value);
    cfg.all[key] = value;
  } else {
    cfg.props.deleteProperty(key);
    delete cfg.all[key];
  }
}

