/**
 * Reports.gs — PDFs from a Google Docs template (invoices, receipts,
 * certificates, letters) and from a Sheets range.
 *
 * Scopes: https://www.googleapis.com/auth/documents and
 *         https://www.googleapis.com/auth/drive (copying a template you did not
 *         create with this script needs more than drive.file).
 *
 * Template: a Google Doc containing placeholders like {{customerName}}.
 * Quotas (checked 2026-10-17): Documents created 250/day consumer, 1,500/day
 * Workspace — each PDF made this way creates (and then trashes) one Doc.
 */
const Reports = {
  /**
   * @param {string} templateId Google Doc id
   * @param {string} folderId Drive folder for the PDF
   * @param {string} fileName without extension
   * @param {Object} values placeholder → value (inserted literally, never as regex/HTML)
   * @param {{keepDoc?: boolean}=} opts
   * @return {{pdfId: string, url: string, docId: (string|null)}}
   */
  pdfFromDocTemplate: function (templateId, folderId, fileName, values, opts) {
    const folder = DriveApp.getFolderById(folderId);
    const copy = DriveApp.getFileById(templateId).makeCopy(fileName, folder);
    try {
      const doc = DocumentApp.openById(copy.getId());
      const sections = [doc.getBody(), doc.getHeader(), doc.getFooter()].filter(Boolean);
      Object.keys(values || {}).forEach(key => {
        const v = values[key];
        const text = v instanceof Date ? formatDate_(v, 'd MMM yyyy') : String(v === null || v === undefined ? '' : v);
        sections.forEach(section => replaceLiteral_(section, '{{' + key + '}}', text));
      });
      doc.saveAndClose();
      const pdf = folder.createFile(copy.getAs(MimeType.PDF).setName(fileName + '.pdf'));
      return { pdfId: pdf.getId(), url: pdf.getUrl(), docId: opts && opts.keepDoc ? copy.getId() : null };
    } finally {
      if (!(opts && opts.keepDoc)) copy.setTrashed(true);
    }
  },

  /**
   * Exports one sheet (or a range) as PDF. Uses the Sheets export URL, which
   * is widely used but NOT a documented, versioned API — keep a fallback.
   */
  pdfFromSheet: function (spreadsheetId, sheetId, fileName, folderId, range) {
    const params = ['format=pdf', 'gid=' + sheetId, 'portrait=true', 'fitw=true', 'gridlines=false', 'sheetnames=false', 'printtitle=false'];
    if (range) params.push('range=' + encodeURIComponent(range));
    const url = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(spreadsheetId) + '/export?' + params.join('&');
    const res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new AppError('UPSTREAM', 'Sheet export failed with HTTP ' + res.getResponseCode());
    const file = DriveApp.getFolderById(folderId).createFile(res.getBlob().setName(fileName + '.pdf'));
    return { pdfId: file.getId(), url: file.getUrl() };
  }
};

/**
 * Replaces every occurrence of `placeholder` with `value` as plain text.
 * (Body.replaceText takes a regular expression; inserting via findText +
 * insertText avoids regex/replacement-pattern surprises with $ or \ in values.)
 */
function replaceLiteral_(section, placeholder, value) {
  const pattern = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let found = section.findText(pattern);
  let guard = 0; // a value that contains its own placeholder must not loop forever
  while (found && guard++ < 1000) {
    const text = found.getElement().asText();
    const start = found.getStartOffset();
    text.deleteText(start, found.getEndOffsetInclusive());
    if (value) text.insertText(start, value);
    found = section.findText(pattern, found);
  }
}
