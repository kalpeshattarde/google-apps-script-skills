/**
 * SessionGuard.gs — Multi-Account Defense & Dual-Mode UI Launcher
 *
 * Solves Google's multi-account session conflict ("Sorry, unable to open the file at present"):
 * 1. Sanitizes URLs to strip /u/1/ or /u/0/ path segments that trigger 404s.
 * 2. Records canonical /exec links in ScriptProperties during doGet.
 * 3. Provides container-bound in-sheet modal dialog launcher (zero session conflict).
 * 4. Generates account-safe links for Sheets and Drive assets.
 */

/**
 * Sanitizes any Apps Script URL to canonical form by stripping /u/X/ prefixes.
 * @param {string} url - Raw URL.
 * @returns {string} Sanitized URL.
 */
function sanitizeCanonicalUrl_(url) {
  if (!url || typeof url !== 'string') return '';
  return url.replace(/\/u\/\d+\//g, '/');
}

/**
 * Records the canonical web app /exec URL in Script Properties during doGet.
 */
function recordWebAppUrl_() {
  try {
    var raw = ScriptApp.getService().getUrl();
    if (raw && raw.indexOf('/exec') !== -1) {
      var clean = sanitizeCanonicalUrl_(raw);
      var props = PropertiesService.getScriptProperties();
      if (props.getProperty('WEB_APP_URL') !== clean) {
        props.setProperty('WEB_APP_URL', clean);
      }
    }
  } catch (err) {
    Logger.log('recordWebAppUrl_: ' + err.message);
  }
}

/**
 * Returns the recorded web app URL, sanitized.
 * @returns {string}
 */
function getRecordedWebAppUrl_() {
  var props = PropertiesService.getScriptProperties();
  var stored = props.getProperty('WEB_APP_URL') || '';
  if (stored) return sanitizeCanonicalUrl_(stored);
  try {
    return sanitizeCanonicalUrl_(ScriptApp.getService().getUrl() || '');
  } catch (e) {
    return '';
  }
}

/**
 * Generates an account-safe link to the spreadsheet.
 * Uses Google's account chooser if multiple accounts exist.
 * @param {string} sheetId - Target Spreadsheet ID.
 * @returns {string} Safe Sheet URL.
 */
function getSafeSheetUrl_(sheetId) {
  if (!sheetId) return '';
  var email = '';
  try { email = Session.getEffectiveUser().getEmail(); } catch (e) {}
  var base = 'https://docs.google.com/spreadsheets/d/' + sheetId + '/edit';
  return email ? base + '?authuser=' + encodeURIComponent(email) : base;
}

/**
 * Opens an HTML file inside an in-sheet modal dialog.
 * Bypasses 3rd-party cookie blocking and multi-account session issues.
 * @param {string} filename - Name of HTML file (e.g. 'Index' or 'usersetup').
 * @param {string} title - Dialog header title.
 * @param {number} [width=3000] - Dialog width in px (clamped by Google to viewport).
 * @param {number} [height=2000] - Dialog height in px (clamped by Google to viewport).
 */
function launchInSheetModal_(filename, title, width, height) {
  var w = width || 3000;
  var h = height || 2000;
  var html = HtmlService.createHtmlOutputFromFile(filename)
    .setWidth(w)
    .setHeight(h)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  SpreadsheetApp.getUi().showModalDialog(html, title || 'Application');
}

/**
 * Opens a URL in a new browser tab from the Sheet menu.
 * Uses a tiny auto-closing popup dialog to trigger window.open cleanly.
 * @param {string} url - Target URL.
 * @param {string} [title='Opening Web App...'] - Dialog title.
 */
function launchInNewTab_(url, title) {
  var target = sanitizeCanonicalUrl_(url);
  if (!target) {
    SpreadsheetApp.getUi().alert('Web App Not Deployed',
      'Deploy the Web App first via Extensions → Apps Script → Deploy → New deployment.\n' +
      'Then open the Web app URL once to register it.',
      SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }

  var script = '<script>window.open(' + JSON.stringify(target) + ', "_blank");google.script.host.close();</script>';
  var html = HtmlService.createHtmlOutput(script)
    .setWidth(260)
    .setHeight(80);

  SpreadsheetApp.getUi().showModalDialog(html, title || 'Opening...');
}

