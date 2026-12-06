/**
 * Macros.gs — four macros for the bound spreadsheet: Extensions → Macros, or a keyboard shortcut.
 *
 *   Header style             Ctrl+Alt+Shift+1  bold, frozen first row on the current sheet
 *   Trim spaces in selection Ctrl+Alt+Shift+2  tidy pasted text in the selected cells
 *   Fit columns to content   Ctrl+Alt+Shift+3  resize every used column on the current sheet
 *   Freeze first column      Ctrl+Alt+Shift+4  keep names visible while scrolling sideways
 *
 * The manifest part is templates/sheets/manifest-fragment.json (sheets.macros).
 *
 * Documented (macros guide and manifest reference, checked 2026-10-22 — research/sources.md):
 *  - sheets.macros: [{ menuName, functionName, defaultShortcut? }]; a shortcut is
 *    Ctrl+Alt+Shift+Number, each unique; at most ten macros with shortcuts per sheet.
 *  - Macro functions take no arguments and return nothing; keep them light.
 *  - Bound scripts in Google Sheets only: ignored in standalone scripts, web apps, add-ons and
 *    libraries. A generated app is bound unless created with --standalone.
 * The app's own tables (SCHEMAS sheets and "_" sheets) change only through the app, so validation,
 * locks and history apply: "Trim spaces" refuses them. Formatting the header is harmless anywhere.
 *
 * Needs: nothing (uses SCHEMAS when present, to recognise the app's tables).
 */

/** Bold, frozen first row on the current sheet. */
function macroHeaderStyle() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (!sheet) return;
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).setFontWeight('bold');
}

/** Resizes every used column of the current sheet to fit its content. */
function macroFitColumns() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (!sheet || sheet.getLastColumn() < 1) return;
  sheet.autoResizeColumns(1, sheet.getLastColumn());
}

/** Freezes the first column of the current sheet. */
function macroFreezeFirstColumn() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet) sheet.setFrozenColumns(1);
}

/** Trims spaces, tabs and line breaks in the selected cells (formulas untouched). */
function macroTrimSelection() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const range = ss.getActiveRange();
  if (!range) return;
  const name = range.getSheet().getName();
  if (name.charAt(0) === '_' || (typeof SCHEMAS !== 'undefined' && Object.prototype.hasOwnProperty.call(SCHEMAS, name))) {
    ss.toast('"' + name + '" is one of the app\'s tables. Change its data in the app, so validation and history apply.', 'Not changed');
    return;
  }
  range.trimWhitespace();
}
