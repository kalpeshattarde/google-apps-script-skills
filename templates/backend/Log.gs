/**
 * Log.gs — structured logging to Cloud Logging (console.*) plus an optional
 * capped _Logs sheet that the in-app log viewer can read.
 *
 * Fixes vs. the original AppLogger:
 *  - Entries are buffered and written on flush() (Api.gs flushes after each
 *    request) instead of appendRow + getLastRow + deleteRows on every call.
 *  - Pruning runs only when the sheet exceeds the cap by a slack margin.
 *  - Secrets in details are redacted; user email is opt-in (APP.LOG_USER_EMAIL).
 *  - console.log/console.error output reaches the Executions page and, with a
 *    standard Cloud project, Cloud Logging.
 */
const LOG_HEADERS = ['timestamp', 'level', 'category', 'message', 'user', 'details'];
const LOG_PRUNE_SLACK = 500;
const LOG_SECRET_KEY = /token|secret|password|passwd|authorization|api[-_]?key|signature|cookie/i;

const Log = {
  buffer_: [],

  info: function (category, message, details) { this.write_('INFO', category, message, details); },
  warn: function (category, message, details) { this.write_('WARN', category, message, details); },

  /** @param {Error=} err */
  error: function (category, message, err, details) {
    const info = Object.assign({}, details || {});
    if (err) {
      info.error = String(err.message || err);
      if (err.code) info.code = err.code;
      if (err.stack && !(err instanceof AppError)) info.stack = String(err.stack).split('\n').slice(0, 6).join('\n');
    }
    this.write_('ERROR', category, message, info);
  },

  write_: function (level, category, message, details) {
    const safeDetails = details ? this.redact_(details) : null;
    const entry = { level: level, category: category, message: String(message), details: safeDetails };
    if (level === 'ERROR') console.error(entry);
    else if (level === 'WARN') console.warn(entry);
    else console.log(entry);

    if (!APP.LOG_TO_SHEET) return;
    let user = '';
    if (APP.LOG_USER_EMAIL) {
      try { user = Session.getActiveUser().getEmail() || ''; } catch (e) { user = ''; }
    }
    let text = safeDetails ? JSON.stringify(safeDetails) : '';
    if (text.length > 45000) text = text.slice(0, 45000) + '…'; // a cell holds at most 50,000 characters
    this.buffer_.push([new Date(), level, String(category), sanitizeCellValue_(String(message)), user, sanitizeCellValue_(text)]);
  },

  /**
   * Writes buffered entries. Uses one appendRow per entry: appendRow finds
   * the last row itself, so concurrent executions do not compute the same
   * target row (the docs do not promise atomicity; logs are best-effort).
   */
  flush: function () {
    if (!this.buffer_.length) return;
    const rows = this.buffer_;
    this.buffer_ = [];
    try {
      const sheet = ensureSheet_(APP.LOG_SHEET, LOG_HEADERS);
      rows.forEach(r => sheet.appendRow(r));
      const last = sheet.getLastRow();
      if (last - 1 > APP.LOG_MAX_ROWS + LOG_PRUNE_SLACK) {
        sheet.deleteRows(2, last - 1 - APP.LOG_MAX_ROWS);
      }
    } catch (e) {
      console.error('Log.flush failed', String(e && e.message));
    }
  },

  /** Latest entries for the log viewer, newest first. */
  recent: function (limit, level) {
    const sheet = getSpreadsheet_().getSheetByName(APP.LOG_SHEET);
    if (!sheet || sheet.getLastRow() < 2) return [];
    const n = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 1000);
    const last = sheet.getLastRow();
    const start = Math.max(2, last - n * 3 + 1); // read extra rows so a level filter still fills the page
    const values = sheet.getRange(start, 1, last - start + 1, LOG_HEADERS.length).getValues();
    return values.reverse()
      .filter(r => !level || r[1] === level)
      .slice(0, n)
      .map(r => ({ timestamp: r[0], level: r[1], category: r[2], message: r[3], user: r[4], details: safeJsonParse_(r[5], r[5]) }));
  },

  redact_: function (value, depth) {
    const d = depth || 0;
    if (d > 4 || value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.slice(0, 50).map(v => this.redact_(v, d + 1));
    const out = {};
    Object.keys(value).forEach(k => {
      out[k] = LOG_SECRET_KEY.test(k) ? '[REDACTED]' : this.redact_(value[k], d + 1);
    });
    return out;
  }
};
