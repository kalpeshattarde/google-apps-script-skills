/**
 * ExcelBridge.gs — Bi-directional Microsoft Excel (.xlsx) & Google Sheets Converter.
 *
 * Capabilities:
 *  - exportSpreadsheet(spreadsheetId, fileName, folderId):
 *      Exports any Google Spreadsheet to a native .xlsx Blob/file using Drive export URL.
 *  - importXlsx(fileBlob, folderId, options):
 *      Converts an Excel (.xlsx) file Blob into a Google Spreadsheet using Drive API conversion.
 *  - importXlsxToSheets(fileBlob, targetSpreadsheetId, options):
 *      Converts an Excel file and copies its sheets directly into an existing Google Spreadsheet.
 *
 * Scopes needed in appsscript.json:
 *   https://www.googleapis.com/auth/drive
 *   https://www.googleapis.com/auth/spreadsheets
 */

const ExcelBridge = {
  /**
   * Exports a Google Spreadsheet as an Excel (.xlsx) file.
   *
   * @param {string} spreadsheetId ID of the Google Spreadsheet to export
   * @param {string=} fileName Output file name without or with .xlsx extension
   * @param {string=} folderId Optional Drive folder ID to save the converted file to
   * @return {Object|GoogleAppsScript.Base.Blob} File info { id, name, url } if folderId passed, else Blob
   */
  exportSpreadsheet: function (spreadsheetId, fileName, folderId) {
    if (!spreadsheetId) throw new AppError('VALIDATION', 'Spreadsheet ID is required for Excel export.');

    const name = (fileName || 'export').replace(/\.xlsx$/i, '') + '.xlsx';
    const url = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(spreadsheetId) + '/export?format=xlsx';

    const res = UrlFetchApp.fetch(url, {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true
    });

    if (res.getResponseCode() !== 200) {
      throw new AppError('UPSTREAM', 'Excel export failed with HTTP ' + res.getResponseCode());
    }

    const blob = res.getBlob()
      .setName(name)
      .setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    if (folderId) {
      const folder = DriveApp.getFolderById(folderId);
      const file = folder.createFile(blob);
      return {
        id: file.getId(),
        name: file.getName(),
        url: file.getUrl()
      };
    }

    return blob;
  },

  /**
   * Converts an Excel (.xlsx) Blob into a new native Google Spreadsheet.
   *
   * @param {GoogleAppsScript.Base.Blob} fileBlob Binary XLSX blob
   * @param {string=} folderId Target Drive folder ID (optional)
   * @param {Object=} options Optional settings { title }
   * @return {{ id: string, name: string, url: string }} Converted Google Spreadsheet metadata
   */
  importXlsx: function (fileBlob, folderId, options) {
    validateXlsxBlob_(fileBlob);

    const opts = options || {};
    const title = (opts.title || (fileBlob.getName && fileBlob.getName()) || 'Imported Spreadsheet')
      .replace(/\.xlsx$/i, '');

    // 1. If Advanced Drive Service is available, use it directly
    if (typeof Drive !== 'undefined' && Drive.Files && typeof Drive.Files.insert === 'function') {
      const fileResource = {
        title: title,
        mimeType: 'application/vnd.google-apps.spreadsheet',
        parents: folderId ? [{ id: folderId }] : []
      };
      const created = Drive.Files.insert(fileResource, fileBlob);
      return {
        id: created.id,
        name: created.title || title,
        url: 'https://docs.google.com/spreadsheets/d/' + created.id + '/edit'
      };
    }

    // 2. Otherwise use Drive REST API v3 via UrlFetchApp with multipart upload
    const boundary = '-------excel_bridge_' + Utilities.getUuid().replace(/-/g, '');
    const metadata = {
      name: title,
      mimeType: 'application/vnd.google-apps.spreadsheet',
      parents: folderId ? [folderId] : []
    };

    const dUrl = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    const headerBytes = Array.from(Utilities.newBlob(
      '--' + boundary + '\r\n' +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) + '\r\n' +
      '--' + boundary + '\r\n' +
      'Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n'
    ).getBytes());
    const fileBytes = Array.from(fileBlob.getBytes());
    const footerBytes = Array.from(Utilities.newBlob('\r\n--' + boundary + '--\r\n').getBytes());
    const payload = headerBytes.concat(fileBytes).concat(footerBytes);

    const res = UrlFetchApp.fetch(dUrl, {
      method: 'post',
      contentType: 'multipart/related; boundary=' + boundary,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: payload,
      muteHttpExceptions: true
    });

    if (res.getResponseCode() < 200 || res.getResponseCode() >= 300) {
      throw new AppError('UPSTREAM', 'Excel import failed with HTTP ' + res.getResponseCode() + ': ' + res.getContentText());
    }

    const result = JSON.parse(res.getContentText());
    return {
      id: result.id,
      name: result.name || title,
      url: 'https://docs.google.com/spreadsheets/d/' + result.id + '/edit'
    };
  },

  /**
   * Converts an Excel file and copies all its sheets into an existing target Google Spreadsheet.
   *
   * @param {GoogleAppsScript.Base.Blob} fileBlob Binary XLSX blob
   * @param {string} targetSpreadsheetId Target Google Spreadsheet ID
   * @param {Object=} options Optional settings { prefix }
   * @return {{ sheetsCopied: string[], targetId: string }}
   */
  importXlsxToSheets: function (fileBlob, targetSpreadsheetId, options) {
    if (!targetSpreadsheetId) throw new AppError('VALIDATION', 'Target spreadsheet ID is required.');

    const converted = this.importXlsx(fileBlob, null, options);
    const tempSs = SpreadsheetApp.openById(converted.id);
    const targetSs = SpreadsheetApp.openById(targetSpreadsheetId);

    const prefix = (options && options.prefix) ? String(options.prefix) + ' - ' : '';
    const copiedNames = [];

    try {
      const sheets = tempSs.getSheets();
      sheets.forEach(function (sheet) {
        const copied = sheet.copyTo(targetSs);
        const newName = prefix + sheet.getName();
        try {
          copied.setName(newName);
        } catch (_) {
          // If sheet name collides, append timestamp
          copied.setName(newName + ' (' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'HHmmss') + ')');
        }
        copiedNames.push(copied.getName());
      });
    } finally {
      // Trash temporary converted spreadsheet to prevent Drive clutter
      try {
        DriveApp.getFileById(converted.id).setTrashed(true);
      } catch (_) {}
    }

    return {
      sheetsCopied: copiedNames,
      targetId: targetSpreadsheetId
    };
  }
};

/**
 * Validates that the uploaded blob has valid XLSX ZIP archive headers.
 */
function validateXlsxBlob_(blob) {
  if (!blob) throw new AppError('VALIDATION', 'Excel blob is required.');
  const bytes = blob.getBytes ? blob.getBytes() : [];
  if (bytes.length < 4) throw new AppError('VALIDATION', 'File is too small to be a valid XLSX spreadsheet.');

  // Check PK\x03\x04 zip signature
  const b0 = bytes[0] & 0xff;
  const b1 = bytes[1] & 0xff;
  const b2 = bytes[2] & 0xff;

  const isZip = b0 === 0x50 && b1 === 0x4b && (b2 === 0x03 || b2 === 0x05 || b2 === 0x07);
  if (!isZip) {
    throw new AppError('VALIDATION', 'File content does not match Microsoft Excel (.xlsx) format.');
  }
}
