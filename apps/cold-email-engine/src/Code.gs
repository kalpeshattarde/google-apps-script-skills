/**
 * Code.gs — Google Sheets menu, Web App entry point and the API router used by WebApp.html.
 * Open-source Google Apps Script Outreach OS.
 */

function onOpen(e) {
  // Pin this sheet's ID: the web app, triggers and digests run without an open sheet and look it up here.
  try {
    const ss = e && e.source ? e.source : SpreadsheetApp.getActiveSpreadsheet();
    const props = PropertiesService.getScriptProperties();
    if (ss && props.getProperty('SPREADSHEET_ID') !== ss.getId()) props.setProperty('SPREADSHEET_ID', ss.getId());
  } catch (err) {
    // Setup pins it as well; never block the menu.
  }
  SpreadsheetApp.getUi()
    .createMenu('⚡ AKcelerateHQ Outreach')
    .addItem('🚀 Open Dashboard', 'openDashboard')
    .addItem('🔗 Dashboard Link (any browser)', 'menuDashboardLink')
    .addSeparator()
    .addItem('✅ Setup & Self-Test (run this first)', 'runSelfTest')
    .addItem('🔌 Connect Hostinger Mailbox', 'menuConnectHostinger')
    .addSeparator()
    .addItem('📥 Scan Inbox For Replies Now', 'menuScanReplies')
    .addItem('✉️ Send Next Batch (Initial Emails)', 'menuSendBatch')
    .addItem('🔄 Send Due Follow-Ups', 'menuRunFollowUps')
    .addItem('🔀 Toggle Follow-Ups (Allow/Disallow)', 'menuToggleFollowups')
    .addItem('🔔 Run Full Daily Sweep & Send Digest Now', 'menuDailySweep')
    .addItem('🧪 Send Test Sequence To Myself', 'menuTestSequence')
    .addSeparator()
    .addItem('🤖 Connect OpenRouter Free AI', 'menuConnectOpenRouter')
    .addSeparator()
    .addItem('⚙️ Initialize Sheets & Settings', 'setupDatabase')
    .addItem('📝 Update Email Copy From Rebuilt Sheet', 'menuUpdateCopy')
    .addItem('⏰ Schedule Daily Digest (optional, 1 run/day)', 'installDailyTrigger')
    .addItem('🛑 Remove All Scheduled Runs', 'uninstallTriggers')
    .addItem('🔌 Disconnect Hostinger Mailbox (back to Gmail)', 'menuDisconnectHostinger')
    .addItem('♻️ Reset Dashboard Link', 'menuResetDashboardLink')
    .addToUi();
}

/**
 * Opens the dashboard as a near-full-screen dialog over the sheet. It runs inside the already signed-in
 * Sheets session, so it works even when the browser is signed in to several Google accounts
 * (the /exec link can fail there with "Sorry, unable to open the file at this time").
 */
function openDashboard() {
  const html = dashboardHtml_()
    .setWidth(3000)
    .setHeight(2000);
  SpreadsheetApp.getUi().showModalDialog(html, 'AKcelerateHQ | Cold Email OS');
}

/**
 * The private key in the dashboard link. The web app is open to "Anyone" (so it opens in any browser,
 * whichever Google accounts are signed in, or none), and this key is what keeps the dashboard yours:
 * doGet only serves it with the key, and api() refuses calls without it.
 */
function dashboardKey_() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('DASHBOARD_KEY');
  if (!key) {
    key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
    props.setProperty('DASHBOARD_KEY', key);
  }
  return key;
}

/** The dashboard page with its key built in, so every call it makes back to api() carries the key. */
function dashboardHtml_() {
  const page = HtmlService.createHtmlOutputFromFile('WebApp').getContent();
  return HtmlService.createHtmlOutput(page.replace('<head>', '<head><script>window.DASHBOARD_KEY = ' + JSON.stringify(dashboardKey_()) + ';</script>'));
}

/** Shows the private dashboard link (opens in any browser, any Google account). */
function menuDashboardLink() {
  const url = dashboardUrl_();
  if (!url) {
    notify_('Dashboard Link', 'The web app link isn\'t known yet. Open "🚀 Open Dashboard" once, then try again.');
    return;
  }
  const safe = escapeHtml_(url);
  const html = HtmlService.createHtmlOutput(
    '<div style="font:14px Arial,sans-serif;line-height:1.5;padding:4px 8px">' +
    '<p>This private link opens your dashboard in <b>any browser</b>, with any Google account signed in, or none (phone too):</p>' +
    '<p><a href="' + safe + '" target="_blank" rel="noopener" style="word-break:break-all">' + safe + '</a></p>' +
    '<p style="color:#666">Anyone who has this link can use the dashboard, so keep it to yourself. ' +
    'If it leaks, use "♻️ Reset Dashboard Link" in this menu and the old link stops working.</p></div>')
    .setWidth(640).setHeight(260);
  SpreadsheetApp.getUi().showModalDialog(html, 'Dashboard Link');
}

/** Replaces the dashboard key, so any copy of the old link stops working. */
function menuResetDashboardLink() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Reset Dashboard Link', 'Make a new private dashboard link? The current link stops working immediately.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  PropertiesService.getScriptProperties().deleteProperty('DASHBOARD_KEY');
  dashboardKey_();
  menuDashboardLink();
}

function modeNote_(res) {
  return res && res.testMode ? '\n\nTEST_MODE is ON: previews went to your inbox, no lead was emailed.' : '';
}

function menuScanReplies() {
  const res = CampaignEngine.scanInboxForReplies();
  notify_('Inbox Scan Complete',
    'New replies: ' + res.repliesFound.length + '\nBounces: ' + res.bounces + '\nUnsubscribes: ' + res.unsubscribes +
    '\nAuto-replies ignored: ' + res.autoReplies + '\nThreads checked: ' + res.threadsScanned);
}

function menuSendBatch() {
  const ui = SpreadsheetApp.getUi();
  const size = settingNum_('DEFAULT_BATCH_SIZE');
  const mode = isTestMode_() ? ' (TEST MODE: previews to you only)' : ' to real leads';
  if (ui.alert('Confirm Send Batch', 'Send the next ' + size + ' initial cold emails' + mode + '?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const res = CampaignEngine.sendNextBatch(size, 'ALL');
  notify_('Batch Complete', 'Sent: ' + res.sentCount + '\nErrors: ' + res.errorCount + '\nDuplicates skipped: ' + res.skippedDuplicates +
    '\nSends left today: ' + res.sendsLeftToday + (res.message ? '\n\n' + res.message : '') + modeNote_(res));
}

/**
 * The 10-minute auto-send was removed (it ran 144 times a day). Older versions installed a trigger that
 * calls this function, so it stays as a stub: the first time that trigger fires, it deletes itself and
 * sends nothing.
 */
function autoSendTick() {
  return { ran: false, removedTriggers: removeLegacyAutoSendTriggers_(), reason: 'Auto-send was removed; this old trigger deleted itself.' };
}

function menuRunFollowUps() {
  const res = CampaignEngine.checkAndSendFollowUps();
  notify_('Follow-Ups Complete', 'Due: ' + res.dueCount + '\nBumps sent: ' + res.bumps + '\nBreakups sent: ' + res.breakups +
    '\nSkipped (lead replied): ' + res.skippedReplied + '\nSends left today: ' + res.sendsLeftToday + modeNote_(res));
}

function menuToggleFollowups() {
  const res = CampaignEngine.toggleFollowups();
  notify_('Follow-Up Setting Changed', res.message);
}

function menuConnectOpenRouter() {
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    'Connect OpenRouter Free AI',
    'Paste your OpenRouter API key (sk-or-v1-...):\nFree models available: xingchen-agi/xing4.0-29b-a4b:free, nvidia/nemotron-3.5-lightning:free, etc.',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  const key = resp.getResponseText().trim();
  if (!key) {
    notify_('OpenRouter Setup', 'No API key entered.');
    return;
  }
  try {
    const res = aiConnect_({
      provider: 'openrouter',
      model: getOpenRouterModel_(),
      key: key
    });
    notify_('OpenRouter AI Connected', 'Successfully connected model: ' + res.model + '\nCalls left today: ' + res.callsLeftToday);
  } catch (err) {
    notify_('OpenRouter AI Connection Failed', err.message);
  }
}

function menuDailySweep() {
  const res = CampaignEngine.dailyAutomatedSweepAndNotify();
  notify_('Daily Sweep Complete', 'Digest emailed to ' + res.digestTo + '.\nNew replies: ' + res.scanResult.repliesFound.length +
    '\nFollow-ups sent: ' + res.followupResult.sentCount + (res.errors.length ? '\n\nErrors:\n' + res.errors.join('\n') : ''));
}

function menuTestSequence() {
  const res = CampaignEngine.sendTestSequence();
  notify_('Test Sequence Sent', 'Email 1 + Bump for ' + res.company + ' were sent from ' + res.from + ' to ' + res.to + '.\n' +
    (res.threaded ? 'The Bump landed in the same thread as Email 1.' : 'WARNING: the Bump did not thread with Email 1.') +
    (res.threadUrl ? '\n\n' + res.threadUrl : ''));
}

/** Target of the optional daily trigger (only installed when you schedule it: menu or dashboard). */
function dailyAutomatedSweepAndNotify() {
  try {
    return CampaignEngine.dailyAutomatedSweepAndNotify();
  } catch (err) {
    MailApp.sendEmail(notifyAddress_(), '⚠️ [AKcelerateHQ Outreach] Daily sweep failed',
      'The automated daily sweep failed:\n\n' + err.message + '\n\n' + (err.stack || ''));
    throw err;
  }
}

/**
 * Web app entry. Kept instant: no sheet reads/writes here, only Script Properties.
 * Without the right key it returns plain text, not an HtmlService page: an HtmlService page could call
 * the script's public functions, so only key holders ever get one.
 */
function doGet(e) {
  pinWebAppUrl_();
  const key = String((e && e.parameter && e.parameter.key) || '');
  if (key !== dashboardKey_()) {
    return ContentService.createTextOutput('This AKcelerateHQ dashboard link is private or out of date.\n\n' +
      'Get the current link from your leads Google Sheet: ⚡ AKcelerateHQ Outreach → 🔗 Dashboard Link (any browser).');
  }
  return dashboardHtml_()
    .setTitle('AKcelerateHQ | Cold Email Campaign OS')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Lead Finder endpoint (lead-finder/ on your PC). JSON in, JSON out; needs the same private key as the dashboard.
 *   { key, action: 'contacts' }             → every email/phone already in the campaign, for de-duplication
 *   { key, action: 'importLeads', leads }   → append up to 500 new leads (objects keyed by Master Leads columns)
 */
function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return jsonOut_({ ok: false, error: 'The request body must be JSON.' });
  }
  if (String(body.key || '') !== dashboardKey_()) return jsonOut_({ ok: false, error: 'Wrong or missing key. Paste the current private dashboard link into the Lead Finder.' });
  try {
    if (body.action === 'contacts') return jsonOut_({ ok: true, data: campaignContacts_() });
    if (body.action === 'importLeads') return jsonOut_({ ok: true, data: withLock_(() => importLeads_(body.leads)) });
    return jsonOut_({ ok: false, error: 'Unknown action: ' + body.action });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** "…/macros/u/1/s/ID/exec?authuser=1" → "…/macros/s/ID/exec" (account indexes differ per browser). */
function cleanAppUrl_(url) {
  return String(url || '')
    .replace(/\/macros\/u\/\d+\/s\//, '/macros/s/')
    .replace(/([?&])authuser=[^&]*&?/, '$1')
    .replace(/[?&]$/, '');
}

/** Remembers the real /exec URL (never /dev) the first time the deployed web app is opened. */
function pinWebAppUrl_() {
  try {
    const url = cleanAppUrl_(ScriptApp.getService().getUrl());
    const props = PropertiesService.getScriptProperties();
    if (/\/exec$/.test(url) && props.getProperty('WEB_APP_URL') !== url) props.setProperty('WEB_APP_URL', url);
  } catch (e) {
    // optional
  }
}

/**
 * The private dashboard link: the clean /exec URL plus the key. The web app runs as the owner and is open
 * to anyone, so no account index or authuser is needed; whichever account the browser uses doesn't matter.
 */
function dashboardUrl_() {
  let url = PropertiesService.getScriptProperties().getProperty('WEB_APP_URL') || '';
  if (!url) {
    try {
      url = cleanAppUrl_(ScriptApp.getService().getUrl());
    } catch (e) {
      url = '';
    }
  }
  if (!/\/exec$/.test(url)) return '';
  return url + '?key=' + encodeURIComponent(dashboardKey_());
}

/** Central router for google.script.run calls from WebApp.html. Never throws; returns {success, data|error}. */
function api(action, payload) {
  payload = payload || {};
  if (String(payload.__key || '') !== dashboardKey_()) {
    return { success: false, error: 'This dashboard link is out of date. Get the current one from the leads Sheet: ⚡ menu → 🔗 Dashboard Link.' };
  }
  const routes = {
    getDashboard: () => CampaignEngine.getDashboard(),
    getLeads: () => CampaignEngine.getLeads(payload.page, payload.pageSize, payload.statusFilter, payload.countryFilter, payload.search),
    getLeadDetail: () => CampaignEngine.getLeadDetail(payload.leadId),
    scanReplies: () => CampaignEngine.scanInboxForReplies(),
    sendBatch: () => CampaignEngine.sendNextBatch(payload.batchSize, payload.countryFilter),
    sendInitialToLead: () => CampaignEngine.sendInitialToLead(payload.leadId),
    runFollowUps: () => CampaignEngine.checkAndSendFollowUps(),
    runDailySweep: () => CampaignEngine.dailyAutomatedSweepAndNotify(),
    sendBranchReply: () => CampaignEngine.sendBranchReply(payload.leadId, payload.branchType),
    updateLeadStatus: () => CampaignEngine.updateLeadStatus(payload.leadId, payload.newStatus),
    updateSetting: () => CampaignEngine.updateSetting(payload.key, payload.value),
    updateSendWindow: () => CampaignEngine.updateSendWindow(payload.start, payload.end, payload.days),
    toggleFollowups: () => withLock_(() => toggleFollowups_()),
    setDailySweep: () => withLock_(() => setDailySweep_(payload.on === true)),
    aiStatus: () => aiStatus_(),
    aiConnect: () => withLock_(() => aiConnect_(payload)),
    aiDisconnect: () => withLock_(() => aiDisconnect_()),
    aiWriteEmail: () => withLock_(() => aiWriteEmailForLead_(payload.leadId, { force: payload.force === true })),
    aiWriteEmails: () => withLock_(() => aiWriteEmails_(payload.leadIds, { force: payload.force === true })),
    aiWriteDms: () => withLock_(() => aiWriteDms_(payload.leadIds, { force: payload.force === true })),
    aiDraftReply: () => withLock_(() => aiDraftReply_(payload.leadId)),
    setPipeline: () => withLock_(() => setPipeline_(payload.leadId, payload.stage, payload.value)),
    verifyEmails: () => withLock_(() => verifyNextEmails_(payload.limit)),
    logDm: () => withLock_(() => logDm_(payload.leadId, payload.kind)),
    markDmReplied: () => withLock_(() => markDmReplied_(payload.leadId)),
    addSuppression: () => withLock_(() => addSuppression_(payload.entries, payload.reason)),
    getSettings: () => getSettingsForUi_(),
    saveSettings: () => withLock_(() => saveSettings_(payload.values)),
    updateLeadCopy: () => withLock_(() => updateLeadCopy_(payload.leadId, payload.field, payload.value)),
    saveTargeting: () => withLock_(() => saveTargeting_(payload.skipCountries, payload.skipNiches)),
    bulkAction: () => withLock_(() => bulkAction_(payload.leadIds, payload.action)),
    testSequence: () => CampaignEngine.sendTestSequence(),
    selfTest: () => withLock_(() => runSelfTest_())
  };
  if (!routes[action]) return { success: false, error: 'Unknown action: ' + action };
  try {
    return { success: true, data: routes[action]() };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
