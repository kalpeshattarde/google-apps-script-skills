/**
 * Setup.gs — Initialisation (safe to re-run), the opt-in daily digest schedule and the live self-test.
 * Works from the Sheets menu and from the Apps Script editor's Run button.
 *
 * Nothing here installs a timer by itself. Every send, scan and AI call runs when you click; the only
 * time-driven trigger is the once-a-day digest, and only after you schedule it from the menu or dashboard.
 */

function setupDatabase() {
  const s = setupDatabase_();
  notify_('Setup Complete',
    'Master Leads: ' + s.total + ' leads, ' + s.ready + ' ready to email.\n' +
    (s.added.length ? 'Added columns: ' + s.added.join(', ') + '\n' : '') +
    'CampaignSends and Settings sheets are ready.\n\n' +
    'TEST_MODE is ' + (isTestMode_() ? 'ON (safe: emails only go to you).' : 'OFF (live).') + '\n' +
    'Next: run "Setup & Self-Test".');
}

const LEADS_SPREADSHEET_TITLE = 'AKcelerateHQ Outreach OS — Leads';

/**
 * The bound spreadsheet, the one recorded in SPREADSHEET_ID, or (for a standalone project on first setup)
 * a brand-new spreadsheet created in the owner's Drive.
 */
function resolveOrCreateSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch (e) {
    ss = null;
  }
  if (!ss && props.getProperty('SPREADSHEET_ID')) {
    try {
      ss = SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID'));
    } catch (e) {
      ss = null; // deleted or no longer accessible: create a fresh one
    }
  }
  if (!ss) {
    // Only a standalone install (with SeedData.gs) creates its own sheet. A sheet-bound project reached
    // through the web app can't see its sheet until the sheet has been opened once (onOpen pins the ID).
    if (typeof seedData_ !== 'function') {
      throw new Error('NOT_SET_UP: open your leads Google Sheet once (it registers itself with the dashboard), then reload this page.');
    }
    ss = SpreadsheetApp.create(LEADS_SPREADSHEET_TITLE);
  }
  props.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

/** Fills an empty Master Leads sheet from SeedData.gs (written by make_seed.js). Returns rows imported. */
function importSeedLeads_(sheet) {
  if (typeof seedData_ !== 'function') return 0;
  const seed = seedData_();
  const gz = Utilities.newBlob(Utilities.base64Decode(seed.data), 'application/x-gzip');
  const rows = JSON.parse(Utilities.ungzip(gz).getDataAsString('UTF-8'));
  const width = rows[0].length;
  if (sheet.getMaxColumns() < width) sheet.insertColumnsAfter(sheet.getMaxColumns(), width - sheet.getMaxColumns());
  if (sheet.getMaxRows() < rows.length) sheet.insertRowsAfter(sheet.getMaxRows(), rows.length - sheet.getMaxRows());
  // Plain text, so phone/WhatsApp numbers and IDs aren't turned into numbers or dates.
  sheet.getRange(1, 1, rows.length, width).setNumberFormat('@');
  for (let start = 0; start < rows.length; start += 1000) {
    const chunk = rows.slice(start, start + 1000);
    sheet.getRange(start + 1, 1, chunk.length, width).setValues(chunk);
  }
  SpreadsheetApp.flush();
  return rows.length - 1;
}

/** Creates/upgrades the sheets and fills derived columns. Returns a summary; never shows UI. */
function setupDatabase_() {
  const ss = resolveOrCreateSpreadsheet_();
  SS_CACHE_ = ss;
  SETTINGS_CACHE_ = null;

  // 1. Master Leads (falls back to renaming the first tab of a freshly imported or created file)
  let leads = ss.getSheetByName(SHEETS.LEADS);
  if (!leads) {
    leads = ss.getSheets()[0];
    leads.setName(SHEETS.LEADS);
  }
  let imported = 0;
  if (leads.getLastRow() < 2) {
    imported = importSeedLeads_(leads);
    if (!imported) throw new Error('Master Leads is empty and no SeedData.gs is in the project. Run make_seed.js and push again.');
  }

  const table = new LeadTable_();
  if (table.colIndex('id') === -1) throw new Error('Master Leads needs a "Lead ID" column.');
  if (table.colIndex('rawEmail') === -1 && table.colIndex('sendTo') === -1) {
    throw new Error('Master Leads needs an "Email (Standardized)", "Email" or "Send To Email" column.');
  }
  const added = table.ensureColumns(TRACKING_HEADERS);

  // 2. Fill Send To Email (one clean address per lead) and WhatsApp Number where blank.
  const n = table.size;
  if (n > 0) {
    const sendTo = table.column('sendTo');
    const rawEmail = table.column('rawEmail');
    const wa = table.column('whatsapp');
    const phones = table.column('phone');
    const countries = table.column('country');
    const sendToOut = sendTo.map((v, i) => [String(v || '').trim() || pickPrimaryEmail_(rawEmail[i])]);
    const waOut = wa.map((v, i) => [String(v || '').trim() || normalizeWhatsAppNumber_(phones[i], String(countries[i] || '').trim())]);
    leads.getRange(2, table.colIndex('sendTo') + 1, n, 1).setValues(sendToOut);
    leads.getRange(2, table.colIndex('whatsapp') + 1, n, 1).setNumberFormat('@').setValues(waOut);
    ['lastContact', 'responseDate', 'branchSent', 'stageAt'].forEach(key => {
      leads.getRange(2, table.colIndex(key) + 1, n, 1).setNumberFormat('yyyy-mm-dd hh:mm');
    });
  }
  leads.setFrozenRows(1);
  leads.getRange(1, 1, 1, table.lastCol).setFontWeight('bold');

  // 3. CampaignSends log
  let logs = ss.getSheetByName(SHEETS.LOGS);
  if (!logs) {
    logs = ss.insertSheet(SHEETS.LOGS);
    logs.appendRow(LOG_HEADERS);
  } else if (logs.getLastColumn() < LOG_HEADERS.length) {
    logs.getRange(1, 1, 1, LOG_HEADERS.length).setValues([LOG_HEADERS]);
  }
  styleHeader_(logs, LOG_HEADERS.length);
  logs.getRange('I:I').setNumberFormat('yyyy-mm-dd hh:mm:ss');

  // 4. Settings: add any keys that are missing, never overwrite edited values
  let settings = ss.getSheetByName(SHEETS.SETTINGS);
  if (!settings) {
    settings = ss.insertSheet(SHEETS.SETTINGS);
    settings.appendRow(['Setting Key', 'Value', 'Description']);
  }
  const existing = settings.getLastRow() > 1
    ? settings.getRange(2, 1, settings.getLastRow() - 1, 1).getValues().map(r => String(r[0]).trim())
    : [];
  const consumer = isConsumerAccount_(Session.getEffectiveUser().getEmail());
  const missing = SETTING_DEFAULTS.filter(d => existing.indexOf(d[0]) === -1).map(d => {
    if (d[0] === 'DIGEST_NOTIFY_EMAIL') return [d[0], Session.getEffectiveUser().getEmail(), d[2]];
    if (consumer && CONSUMER_SETTING_OVERRIDES[d[0]]) return [d[0], CONSUMER_SETTING_OVERRIDES[d[0]], d[2] + ' (free Gmail default)'];
    return d;
  });
  if (missing.length) {
    settings.getRange(settings.getLastRow() + 1, 1, missing.length, 3).setNumberFormat('@').setValues(missing);
  }
  migrateSendWindow_(settings);
  retireSettings_(settings);
  styleHeader_(settings, 3);
  settings.setColumnWidth(1, 220);
  settings.setColumnWidth(2, 320);
  settings.setColumnWidth(3, 620);
  SETTINGS_CACHE_ = null;

  SpreadsheetApp.flush();
  const removedTimers = removeLegacyAutoSendTriggers_();
  const fresh = new LeadTable_();
  let ready = 0;
  for (let i = 0; i < fresh.size; i++) if (fresh.status(i) === STATUS.READY) ready++;
  return { total: fresh.size, ready: ready, added: added, imported: imported, removedTimers: removedTimers, spreadsheetUrl: ss.getUrl() };
}

/** Marks settings older versions used (e.g. AUTO_SEND_ENABLED) as unused, so the sheet doesn't suggest they still do something. */
function retireSettings_(sheet) {
  const n = sheet.getLastRow() - 1;
  if (n < 1) return;
  const rows = sheet.getRange(2, 1, n, 3).getValues();
  rows.forEach((r, k) => {
    const note = RETIRED_SETTINGS[String(r[0]).trim()];
    if (note && String(r[2]) !== note) sheet.getRange(k + 2, 2, 1, 2).setValues([['', note]]);
  });
}

function styleHeader_(sheet, width) {
  sheet.getRange(1, 1, 1, width).setFontWeight('bold').setBackground('#1f2937').setFontColor('#ffffff');
  sheet.setFrozenRows(1);
}

/**
 * Schedules (or re-schedules at the current DIGEST_HOUR) the once-a-day sweep + digest. Only ever called
 * because you asked for it: the menu item, the dashboard switch, or a new digest hour while it's scheduled.
 * Also removes any leftover 10-minute auto-send trigger.
 */
function scheduleDailySweep_() {
  uninstallTriggers_(DAILY_SWEEP_HANDLER);
  removeLegacyAutoSendTriggers_();
  const hour = Math.min(23, Math.max(0, Math.floor(settingNum_('DIGEST_HOUR'))));
  ScriptApp.newTrigger(DAILY_SWEEP_HANDLER)
    .timeBased()
    .everyDays(1)
    .atHour(hour)
    .inTimezone(tz_())
    .create();
  return hour;
}

function unscheduleDailySweep_() {
  return uninstallTriggers_(DAILY_SWEEP_HANDLER);
}

/** Deletes the old 10-minute auto-send trigger(s) that earlier versions installed. Returns how many. */
function removeLegacyAutoSendTriggers_() {
  try {
    return uninstallTriggers_(LEGACY_AUTO_SEND_HANDLER);
  } catch (e) {
    return 0; // no permission to list triggers in this context; autoSendTick() removes itself when it fires
  }
}

/** Dashboard switch: schedule or stop the daily digest. */
function setDailySweep_(on) {
  if (on) scheduleDailySweep_();
  else unscheduleDailySweep_();
  return { scheduled: triggerInstalled_(DAILY_SWEEP_HANDLER), hour: settingNum_('DIGEST_HOUR') };
}

function installDailyTrigger() {
  const hour = scheduleDailySweep_();
  notify_('Daily Digest Scheduled',
    'Once a day around ' + hour + ':00 (' + tz_() + '): scan replies, send due follow-ups and email you the digest.\n\n' +
    'That is the only scheduled run (1 per day). Nothing else runs on a timer. Remove it any time with "🛑 Remove All Scheduled Runs".');
}

function uninstallTriggers() {
  const removed = uninstallTriggers_();
  notify_('Scheduled Runs Removed', removed + ' scheduled trigger(s) removed. Nothing runs automatically: use the dashboard to send, scan and write DMs.');
}

function uninstallTriggers_(handlerName) {
  let removed = 0;
  ScriptApp.getProjectTriggers().forEach(t => {
    if (!handlerName || t.getHandlerFunction() === handlerName) {
      ScriptApp.deleteTrigger(t);
      removed++;
    }
  });
  return removed;
}

/**
 * One-time move from the old send window (9-19 in the script's time zone) to the lead's local time.
 * Untouched old defaults become 10-15; edited hours are kept. Descriptions are updated either way,
 * because the hours now mean each lead's local time.
 */
function migrateSendWindow_(sheet) {
  const n = sheet.getLastRow() - 1;
  if (n < 1) return;
  const rows = sheet.getRange(2, 1, n, 3).getValues();
  const rowOf = key => rows.findIndex(r => String(r[0]).trim() === key);
  const s = rowOf('SEND_WINDOW_START');
  const e = rowOf('SEND_WINDOW_END');
  if (s === -1 || e === -1 || !/script time zone/i.test(String(rows[s][2]))) return; // new sheet, or already moved
  if (String(rows[s][1]).trim() === '9' && String(rows[e][1]).trim() === '19') {
    sheet.getRange(s + 2, 2).setNumberFormat('@').setValue('10:00 AM');
    sheet.getRange(e + 2, 2).setNumberFormat('@').setValue('3:00 PM');
  }
  ['SEND_WINDOW_START', 'SEND_WINDOW_END', 'SEND_DAYS'].forEach(key => {
    const i = rowOf(key);
    const def = SETTING_DEFAULTS.filter(d => d[0] === key)[0];
    if (i !== -1 && def) sheet.getRange(i + 2, 3).setValue(def[2]);
  });
}

/**
 * Live end-to-end check inside the real Google environment: setup, account type, quotas, Gmail API,
 * a threaded test sequence to yourself, reply scan, dashboard data and triggers.
 * Results go to the "SelfTest" sheet. Never emails a lead.
 */
function runSelfTest_() {
  const rows = [];
  const check = (name, fn) => {
    const started = Date.now();
    try {
      rows.push([name, 'PASS', String(fn() || ''), (Date.now() - started) + ' ms']);
    } catch (e) {
      rows.push([name, 'FAIL', e.message, (Date.now() - started) + ' ms']);
    }
  };
  const warn = (name, detail) => rows.push([name, 'WARN', detail, '']);

  let setup = null;
  check('Sheets set up', () => {
    setup = setupDatabase_();
    return (setup.imported ? 'Imported ' + setup.imported + ' leads into a new sheet. ' : '') +
      setup.total + ' leads, ' + setup.ready + ' ready · ' + setup.spreadsheetUrl;
  });
  if (!setup) {
    // Nothing else can run without the sheet; report what we have.
    return finishSelfTest_(rows, '');
  }

  const me = myAddress_();
  const hm = hmConfig_();
  check('Sending account', () => {
    if (!me) throw new Error('Could not read the account email.');
    return hm ? hm.address + ' (Hostinger mailbox) · script runs as ' + me : me;
  });
  if (!hm && isConsumerAccount_(me)) {
    warn('Account type', me + ' is a free Gmail account, so the daily limit defaults to ' + settingNum_('DAILY_SEND_LIMIT') +
      '. Move the project to your Workspace account later for up to 1,500/day.');
  }
  check('Apps Script mail quota left today', () => MailApp.getRemainingDailyQuota());
  if (hm) {
    check('Hostinger mailbox (Mail API)', () => {
      const quotas = (hmCall_('get', '/quota').data || {}).quotas || [];
      const msgs = quotas.filter(q => q.resourceName === 'MESSAGE')[0];
      return hm.address + ' · Inbox "' + hm.inbox + '", Sent "' + hm.sent + '"' + (msgs ? ' · ' + msgs.usage + ' messages stored' : '');
    });
    warn('Where replies are read', 'Replies to ' + hm.address + ' are picked up from its Hostinger inbox and from ' + me +
      '. If ' + hm.address + ' receives on Google Workspace, forward its incoming mail to ' + me + ' or replies will be missed.');
  } else {
    check('Gmail API (advanced service)', () => {
      const profile = Gmail.Users.getProfile('me');
      return profile.emailAddress + ' · ' + profile.messagesTotal + ' messages in mailbox';
    });
  }
  check('Settings', () => {
    const w = warmupInfo_();
    return 'TEST_MODE=' + isTestMode_() + ', allowance today=' + w.allowance + ' (limit ' + w.limit + ', warm-up day ' + w.day + ')';
  });

  let seq = null;
  check('Threaded test sequence (Email 1 + Bump to you)', () => {
    seq = sendTestSequence_();
    if (!seq.threaded) throw new Error('Bump landed in a different thread' + (seq.threadUrl ? ': ' + seq.threadUrl : ''));
    return 'Lead ' + seq.leadId + ' (' + seq.company + ') from ' + seq.from + ' → ' + seq.to + (seq.threadUrl ? ' · ' + seq.threadUrl : '');
  });
  check('Thread headers', () => {
    if (!seq) throw new Error('Skipped: test sequence failed.');
    const info = getThreadInfo_(seq.threadId, seq.to);
    if (!info || info.messages.length < 2) throw new Error('Expected 2 messages in the thread, found ' + (info ? info.messages.length : 0));
    const first = info.messages[0];
    const bump = info.messages[info.messages.length - 1];
    if (!first.messageIdHeader) throw new Error('Email 1 has no Message-ID header');
    if (bump.references.indexOf(first.messageIdHeader) === -1) throw new Error('Bump References header does not point at Email 1');
    return info.messages.length + ' messages; Bump references Email 1 ' + first.messageIdHeader;
  });
  check('Reply scan', () => {
    const r = scanInboxForReplies_();
    return r.threadsScanned + ' recent threads checked, ' + r.watchedLeads + ' contacted leads watched, ' + r.repliesFound.length + ' new replies';
  });
  check('Dashboard data', () => {
    const d = buildDashboard_({});
    return d.overview.total + ' leads · ' + d.overview.ready + ' ready · countries: ' + d.countries.join(', ');
  });
  check('Lead table page', () => {
    const page = listLeads_(1, 25, 'READY', 'ALL', '');
    if (page.leads.length === 0) throw new Error('No READY leads returned');
    return page.total + ' READY leads; first: ' + page.leads[0].company + ' <' + page.leads[0].email + '>';
  });
  check('Scheduled runs', () => {
    // Read-only: the self-test never schedules anything.
    const handlers = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction());
    if (handlers.indexOf(LEGACY_AUTO_SEND_HANDLER) !== -1) throw new Error('An old 10-minute auto-send trigger is still installed. Run "🛑 Remove All Scheduled Runs".');
    return (setup.removedTimers ? 'Removed ' + setup.removedTimers + ' old 10-minute auto-send trigger(s). ' : '') +
      (handlers.indexOf(DAILY_SWEEP_HANDLER) !== -1
        ? 'Only the daily digest is scheduled (around ' + settingNum_('DIGEST_HOUR') + ':00, 1 run/day).'
        : 'Nothing is scheduled: every send, scan and AI call runs only when you click.');
  });
  check('Send window', () => {
    const w = sendWindow_();
    const where = w.zones.map(z => z.label + ' ' + z.localTime + (z.open ? ' (open)' : '')).join(', ') || 'no leads waiting';
    return 'Window ' + windowText_() + ' in each lead\'s local time, ' + w.days + '. Now: ' + where;
  });
  check('AI DM writer', () => {
    const ai = aiStatus_();
    return ai.connected
      ? ai.providerLabel + ' · ' + ai.model + ' · ' + ai.callsToday + ' of ' + ai.dailyLimit + ' calls used today (only runs when you click)'
      : 'Not connected (optional). Connect a model on the dashboard to write personalised Cold DMs.';
  });
  if (!sendWindowMinutes_().valid) {
    warn('Send window', 'SEND_WINDOW_START "' + settingStr_('SEND_WINDOW_START') + '" / SEND_WINDOW_END "' + settingStr_('SEND_WINDOW_END') +
      '" in Settings aren\'t valid times with the start before the end, so 10:00 AM-3:00 PM is used. Fix them in Settings or on the dashboard.');
  }

  return finishSelfTest_(rows, me, setup.spreadsheetUrl);
}

/** Writes results to the SelfTest sheet (when the spreadsheet exists) and returns the summary. */
function finishSelfTest_(rows, me, spreadsheetUrl) {
  const stamp = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm:ss');
  if (spreadsheetUrl) {
    const ss = getSpreadsheet_();
    let sheet = ss.getSheetByName('SelfTest');
    if (!sheet) sheet = ss.insertSheet('SelfTest');
    sheet.clear();
    const out = [['Check', 'Result', 'Detail', 'Time']].concat(rows).concat([['Run at', stamp, me, '']]);
    sheet.getRange(1, 1, out.length, 4).setValues(out);
    styleHeader_(sheet, 4);
    sheet.setColumnWidth(1, 300);
    sheet.setColumnWidth(3, 700);
  }
  return {
    passed: rows.filter(r => r[1] === 'PASS').length,
    failed: rows.filter(r => r[1] === 'FAIL').length,
    warnings: rows.filter(r => r[1] === 'WARN').length,
    rows: rows,
    runAt: stamp,
    spreadsheetUrl: spreadsheetUrl || ''
  };
}

function runSelfTest() {
  const res = withLock_(() => runSelfTest_());
  notify_(res.failed ? 'Self-Test: ' + res.failed + ' problem(s)' : 'Self-Test Passed',
    res.rows.map(r => (r[1] === 'PASS' ? '✅ ' : r[1] === 'WARN' ? '⚠️ ' : '❌ ') + r[0] + ': ' + r[2]).join('\n') +
    '\n\nFull results are in the SelfTest sheet. Check your inbox for the threaded test email.');
  return res;
}
