/**
 * ContextProbe.gs — what Apps Script reports about the current execution: who it runs as, which
 * spreadsheet it sees, which time zone, which app role. For checking the templates' "Unverified" items
 * on a real account (recipe 35).
 *
 * Add one line at the top of the function to check, trigger it for real, then read the execution log
 * (Executions page) or the app's _Logs sheet:
 *   contextProbe_('chat.onAppCommand');
 * Remove the line afterwards.
 *
 * It never throws: each reading is wrapped, and a refusal is reported as text. For example, a custom
 * function may not call Session, which is itself the answer you are looking for. Emails are masked
 * (a…@example.com), because the result goes into a log.
 *
 * Needs: nothing. Uses the kit backend (APP, Auth, Log) when it is in the project.
 */
function contextProbe_(where) {
  const read = function (fn) {
    try {
      const v = fn();
      return v === undefined || v === null ? '' : String(v);
    } catch (err) {
      return 'refused: ' + String((err && err.message) || err).slice(0, 120);
    }
  };
  const mask = function (email) {
    const m = /^([^@\s])[^@\s]*(@[^@\s]+)$/.exec(email);
    return m ? m[1] + '…' + m[2] : email; // '' and 'refused: …' pass through unchanged
  };
  const appSheetId = read(function () {
    return typeof APP !== 'undefined' ? (APP.SPREADSHEET_ID || getSetting_('SPREADSHEET_ID', '')) : '';
  });
  const report = {
    where: String(where || '').slice(0, 80),
    at: new Date().toISOString(),
    activeUser: mask(read(function () { return Session.getActiveUser().getEmail(); })),
    effectiveUser: mask(read(function () { return Session.getEffectiveUser().getEmail(); })),
    scriptTimeZone: read(function () { return Session.getScriptTimeZone(); }),
    activeSpreadsheet: read(function () {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      if (!ss) return 'none';
      return appSheetId && !/^refused/.test(appSheetId) ? (ss.getId() === appSheetId ? 'the app\'s' : 'another file') : 'present';
    }),
    spreadsheetTimeZone: read(function () {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      return ss ? ss.getSpreadsheetTimeZone() : '';
    }),
    appSpreadsheetIdSet: appSheetId && !/^refused/.test(appSheetId) ? 'yes' : 'no',
    appRole: read(function () { return typeof Auth !== 'undefined' ? Auth.context().role : 'no kit backend'; })
  };
  console.log('contextProbe ' + JSON.stringify(report));
  if (typeof Log !== 'undefined') {
    try { Log.info('probe', 'contextProbe ' + report.where, report); } catch (err) { /* a log failure must not break the caller */ }
  }
  return report;
}
