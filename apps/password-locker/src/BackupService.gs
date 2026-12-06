/**
 * Password Locker
 * BackupService.gs — Daily Database Backups to Google Drive & Email
 *
 *  - Exports every table except _Sessions as CSV files inside one ZIP archive.
 *  - Saves the archive to a private Drive folder owned by the script owner (newest 30 are kept).
 *  - Emails the archive to up to 3 recipients configured from the Profile page. The email carries the
 *    company branding (name, colour, contact details); every company value is HTML-escaped.
 *  - Saving the configuration installs or removes the daily time-driven trigger automatically.
 *  - Secrets stay AES-256 encrypted in the export. The master key and password pepper live only in
 *    Script Properties and are never exported.
 */

var BackupService = (function() {

  var TRIGGER_HANDLER = 'runScheduledBackup';
  var FOLDER_PROP = 'PASSLOCKER_BACKUP_FOLDER_ID';
  var LAST_RESULT_PROP = 'PASSLOCKER_BACKUP_LAST_RESULT';
  var LAST_SCHEDULED_PROP = 'PASSLOCKER_BACKUP_LAST_SCHEDULED_AT';
  var BACKUP_TABLES = ['_Config', '_Assets', '_Roles', '_Departments', '_Users', '_Credentials', '_CredentialAcl', '_OfficeApps', '_OfficeAppAcl', '_AuditLogs'];
  var DEFAULT_BRAND = { appName: 'Password Locker', organizationName: '', brandColor: '#0a6fa8' };
  var MAX_RECIPIENTS = 3;
  var RETENTION_COUNT = 30;
  var MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
  var MIN_HOURS_BETWEEN_SCHEDULED = 20;
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Node.js fallback for Script Properties (unit tests only)
  var memoryProps = {};

  function isAppsScript_() {
    return typeof ScriptApp !== 'undefined' && typeof DriveApp !== 'undefined' && typeof MailApp !== 'undefined';
  }

  function getProp_(key) {
    if (typeof PropertiesService !== 'undefined') return PropertiesService.getScriptProperties().getProperty(key);
    return memoryProps[key] || null;
  }

  function setProp_(key, value) {
    if (typeof PropertiesService !== 'undefined') {
      PropertiesService.getScriptProperties().setProperty(key, value);
      return;
    }
    memoryProps[key] = value;
  }

  function timeZone_() {
    try {
      if (typeof Session !== 'undefined') return Session.getScriptTimeZone();
    } catch (e) {}
    return 'Asia/Kolkata';
  }

  function escapeHtml_(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function brand_() {
    try {
      return SettingsService.getBranding();
    } catch (e) {
      return DEFAULT_BRAND;
    }
  }

  // "Acme Corp" + "Password Locker" -> "Acme Corp Password Locker"
  function productLabel_(brand) {
    return (brand.organizationName ? brand.organizationName + ' ' : '') + (brand.appName || DEFAULT_BRAND.appName);
  }

  function slug_(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').substring(0, 48) || 'passlocker';
  }

  function clampHour_(value) {
    var n = Number(value);
    if (!isFinite(n)) return 2;
    return Math.max(0, Math.min(23, Math.round(n)));
  }

  function parseRecipients_(raw) {
    var list = Array.isArray(raw) ? raw : String(raw || '').split(/[,;\s]+/);
    var seen = {};
    return list.map(function(e) { return String(e || '').trim().toLowerCase(); }).filter(function(e) {
      if (!e || seen[e]) return false;
      seen[e] = true;
      return true;
    });
  }

  function getLastResult_() {
    var raw = getProp_(LAST_RESULT_PROP);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  function isScheduleActive_() {
    if (typeof ScriptApp === 'undefined') return false;
    return ScriptApp.getProjectTriggers().some(function(t) {
      return t.getHandlerFunction() === TRIGGER_HANDLER;
    });
  }

  function removeTriggers_() {
    if (typeof ScriptApp === 'undefined') return;
    ScriptApp.getProjectTriggers().forEach(function(t) {
      if (t.getHandlerFunction() === TRIGGER_HANDLER) ScriptApp.deleteTrigger(t);
    });
  }

  function installTrigger_(hour) {
    if (typeof ScriptApp === 'undefined') return;
    removeTriggers_();
    ScriptApp.newTrigger(TRIGGER_HANDLER).timeBased().everyDays(1).atHour(hour).create();
  }

  function getStatus() {
    var config = SettingsService.getRawConfig_();
    var settings = SettingsService.getSettings();
    var folderId = getProp_(FOLDER_PROP);
    return {
      // The backup page also holds the audit-log clean-up controls.
      autoCleanLogsEnabled: settings.autoCleanLogsEnabled,
      logRetentionDays: settings.logRetentionDays,
      enabled: String(config.BACKUP_ENABLED) === 'true',
      recipients: parseRecipients_(config.BACKUP_RECIPIENTS),
      hour: clampHour_(config.BACKUP_HOUR),
      timeZone: timeZone_(),
      scheduleActive: isScheduleActive_(),
      folderUrl: folderId ? 'https://drive.google.com/drive/folders/' + folderId : '',
      lastResult: getLastResult_(),
      maxRecipients: MAX_RECIPIENTS,
      retentionCount: RETENTION_COUNT
    };
  }

  function configure(user, input) {
    AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    var p = input || {};
    var recipients = parseRecipients_(p.recipients);

    if (recipients.length > MAX_RECIPIENTS) {
      throw new Error('INVALID_INPUT: Backups can be sent to at most ' + MAX_RECIPIENTS + ' email addresses.');
    }
    recipients.forEach(function(email) {
      if (!EMAIL_PATTERN.test(email)) throw new Error('INVALID_INPUT: "' + email + '" is not a valid email address.');
    });

    var enabled = p.enabled === true || p.enabled === 'true';
    if (enabled && recipients.length === 0) {
      throw new Error('INVALID_INPUT: Add at least one email address to turn on daily backups.');
    }
    var hour = clampHour_(p.hour);

    var values = {
      BACKUP_ENABLED: String(enabled),
      BACKUP_RECIPIENTS: recipients.join(','),
      BACKUP_HOUR: hour
    };
    // The backup page sends its audit-log clean-up controls here; they were ignored until 2026-11-07.
    if (p.autoCleanLogsEnabled !== undefined) {
      values.AUTO_CLEAN_LOGS_ENABLED = String(p.autoCleanLogsEnabled === true || p.autoCleanLogsEnabled === 'true');
    }
    if (p.logRetentionDays !== undefined) {
      var days = Number(p.logRetentionDays);
      if (!isFinite(days) || days < 1 || days > 90) {
        throw new Error('INVALID_INPUT: Keep audit log entries for 1 to 90 days.');
      }
      values.LOG_RETENTION_DAYS = String(Math.round(days));
    }
    SettingsService.setValues_(values, user.email);

    if (enabled) {
      installTrigger_(hour);
    } else {
      removeTriggers_();
    }

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'BACKUP_CONFIGURED',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: 'Daily backups ' + (enabled ? 'enabled' : 'disabled') + ' at ' + hour + ':00 ' + timeZone_() +
        ' for ' + recipients.length + ' recipient(s)' +
        (values.LOG_RETENTION_DAYS ? '; audit log kept ' + values.LOG_RETENTION_DAYS + ' days' : '') +
        (values.AUTO_CLEAN_LOGS_ENABLED ? '; daily clean-up ' + (values.AUTO_CLEAN_LOGS_ENABLED === 'true' ? 'on' : 'off') : '')
    });

    return getStatus();
  }

  function toCsv_(rows) {
    return rows.map(function(row) {
      return row.map(function(cell) {
        // Keep formula-looking values inert when the CSV is opened in a spreadsheet program
        var s = Database.sanitizeCellValue_(cell);
        return '"' + s.replace(/"/g, '""') + '"';
      }).join(',');
    }).join('\r\n');
  }

  function buildArchive_(label, createdAtIso, brand) {
    var blobs = [];
    var counts = {};
    BACKUP_TABLES.forEach(function(table) {
      var rows = Database.readRaw(table);
      counts[table] = Math.max(0, rows.length - 1);
      blobs.push(Utilities.newBlob(toCsv_(rows), 'text/csv', table.replace(/^_/, '') + '.csv'));
    });

    var manifest = {
      app: brand.appName || DEFAULT_BRAND.appName,
      organization: brand.organizationName || '',
      createdAt: createdAtIso,
      timeZone: timeZone_(),
      spreadsheetId: Database.getSpreadsheetInfo().spreadsheetId,
      tables: counts,
      restoreNote: 'Credential secrets are AES-256 encrypted and password hashes are peppered. Restoring them ' +
        'requires the Script Properties PASSLOCKER_MASTER_ENCRYPTION_KEY_V1 and PASSLOCKER_AUTH_PEPPER_V1 from the original Apps Script project.'
    };
    blobs.push(Utilities.newBlob(JSON.stringify(manifest, null, 2), 'application/json', 'manifest.json'));

    return {
      zip: Utilities.zip(blobs, slug_(productLabel_(brand)) + '-backup-' + label + '.zip'),
      counts: counts
    };
  }

  // The folder is named once, when it is first created; renaming the company later does not move it.
  function getFolder_(brand) {
    var folderId = getProp_(FOLDER_PROP);
    if (folderId) {
      try {
        var existing = DriveApp.getFolderById(folderId);
        if (!existing.isTrashed()) return existing;
      } catch (e) {}
    }
    var folder = DriveApp.createFolder(productLabel_(brand) + ' Backups');
    setProp_(FOLDER_PROP, folder.getId());
    return folder;
  }

  function pruneOldBackups_(folder) {
    var files = [];
    var it = folder.getFiles();
    while (it.hasNext()) {
      var f = it.next();
      files.push({ file: f, created: f.getDateCreated().getTime() });
    }
    files.sort(function(a, b) { return b.created - a.created; });
    var removed = 0;
    files.slice(RETENTION_COUNT).forEach(function(entry) {
      entry.file.setTrashed(true);
      removed++;
    });
    return removed;
  }

  /**
   * Backup email body. Company values are typed by admins, so every one is escaped.
   */
  function emailHtml_(brand, result, label, attached) {
    var color = /^#[0-9a-f]{6}$/i.test(String(brand.brandColor || '')) ? brand.brandColor : DEFAULT_BRAND.brandColor;
    var rows = Object.keys(result.tables).map(function(t) {
      return '<tr><td style="padding:4px 12px 4px 0;color:#475569">' + escapeHtml_(t) + '</td>' +
        '<td style="padding:4px 0;text-align:right;font-weight:600">' + escapeHtml_(result.tables[t]) + '</td></tr>';
    }).join('');
    var company = [
      brand.legalName || brand.organizationName,
      brand.address,
      brand.taxId ? 'Tax ID: ' + brand.taxId : '',
      brand.website,
      brand.supportEmail
    ].filter(Boolean).map(function(line) {
      return escapeHtml_(line).replace(/\n/g, '<br>');
    }).join('<br>');

    return '<div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:560px">' +
      '<div style="height:4px;border-radius:4px;background:' + color + ';margin:0 0 16px"></div>' +
      '<h2 style="font-size:18px;margin:0 0 6px">' + escapeHtml_(productLabel_(brand)) + ' backup</h2>' +
      '<p style="font-size:13px;color:#475569;margin:0 0 16px">Daily database backup created ' + escapeHtml_(label) + ' (' + escapeHtml_(timeZone_()) + ').</p>' +
      '<table style="font-size:13px;border-collapse:collapse;margin:0 0 16px">' + rows + '</table>' +
      '<p style="font-size:13px;margin:0 0 8px">' + (attached
        ? 'The backup archive (ZIP of CSV files) is attached to this email.'
        : 'The archive is too large to attach; use the Drive copy below.') + '</p>' +
      (result.fileUrl ? '<p style="font-size:13px;margin:0 0 16px"><a style="color:' + color + '" href="' + escapeHtml_(result.fileUrl) + '">Open the copy saved in Google Drive</a></p>' : '') +
      '<p style="font-size:12px;color:#64748b;margin:0">Stored passwords remain AES-256 encrypted inside this archive and can only be ' +
      'restored with the encryption key held in the Apps Script project. Keep this email private.</p>' +
      (company ? '<p style="font-size:11px;color:#94a3b8;margin:16px 0 0;padding-top:10px;border-top:1px solid #e2e8f0">' + company + '</p>' : '') +
      '</div>';
  }

  function sendEmail_(recipients, zip, result, label, brand) {
    var attach = zip.getBytes().length <= MAX_ATTACHMENT_BYTES;
    MailApp.sendEmail({
      to: recipients.join(','),
      subject: productLabel_(brand) + ' backup ' + label,
      htmlBody: emailHtml_(brand, result, label, attach),
      name: brand.appName || DEFAULT_BRAND.appName,
      attachments: attach ? [zip] : []
    });
  }

  function runBackup(trigger, actor) {
    var config = SettingsService.getRawConfig_();
    var recipients = parseRecipients_(config.BACKUP_RECIPIENTS);
    var startedAt = new Date();
    var result = {
      startedAt: startedAt.toISOString(),
      trigger: trigger,
      status: 'SUCCESS',
      recipients: recipients,
      emailed: false,
      fileName: '',
      fileUrl: '',
      folderUrl: '',
      sizeBytes: 0,
      tables: {},
      message: ''
    };

    try {
      // Never export a readable password that an admin typed directly into the sheet
      AuthService.upgradePlaintextPasswords_();

      if (!isAppsScript_()) {
        BACKUP_TABLES.forEach(function(t) { result.tables[t] = Math.max(0, Database.readRaw(t).length - 1); });
        result.message = 'Simulated backup (local test environment).';
      } else {
        var brand = brand_();
        var label = Utilities.formatDate(startedAt, timeZone_(), 'yyyy-MM-dd HH:mm');
        var archive = buildArchive_(label.replace(/[^0-9]/g, ''), result.startedAt, brand);
        result.tables = archive.counts;

        var folder = getFolder_(brand);
        var file = folder.createFile(archive.zip);
        result.fileName = file.getName();
        result.fileUrl = file.getUrl();
        result.folderUrl = folder.getUrl();
        result.sizeBytes = file.getSize();
        pruneOldBackups_(folder);

        if (recipients.length > 0) {
          sendEmail_(recipients, archive.zip, result, label, brand);
          result.emailed = true;
        }
        result.message = 'Saved to Drive' + (result.emailed ? ' and emailed to ' + recipients.length + ' recipient(s).' : '. No email recipients configured.');
      }
    } catch (err) {
      result.status = 'FAILED';
      result.message = err && err.message ? err.message : String(err);
    }

    result.finishedAt = new Date().toISOString();
    setProp_(LAST_RESULT_PROP, JSON.stringify(result));

    AuditService.log({
      userId: actor ? actor.userId : 'SYSTEM',
      userEmail: actor ? actor.email : 'backup.scheduler',
      action: 'DATABASE_BACKUP',
      entityType: 'SYSTEM',
      entityTitle: result.fileName,
      status: result.status,
      detailsDigest: trigger + ' backup: ' + result.message
    });

    return result;
  }

  function runNow(user) {
    AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    return runBackup('MANUAL', user);
  }

  /**
   * Entry point for the daily trigger. Rate-limited so calling it outside the schedule cannot spam backups.
   */
  function runScheduled() {
    var config = SettingsService.getRawConfig_();
    if (String(config.BACKUP_ENABLED) !== 'true') {
      return { skipped: true, reason: 'Daily backups are turned off.' };
    }
    var last = Number(getProp_(LAST_SCHEDULED_PROP)) || 0;
    if (Date.now() - last < MIN_HOURS_BETWEEN_SCHEDULED * 3600 * 1000) {
      return { skipped: true, reason: 'A scheduled backup already ran in the last ' + MIN_HOURS_BETWEEN_SCHEDULED + ' hours.' };
    }
    setProp_(LAST_SCHEDULED_PROP, String(Date.now()));
    return runBackup('SCHEDULE', null);
  }

  function rotateLogs(user, retentionDaysOverride) {
    if (user) {
      AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    }
    var config = SettingsService.getRawConfig_();
    var retentionDays = Math.max(1, Math.min(90, Number(retentionDaysOverride !== undefined ? retentionDaysOverride : config.LOG_RETENTION_DAYS) || 30));

    // Step 1: Pre-rotation full database backup to Google Drive
    var backupResult = runBackup(user ? 'MANUAL_LOG_ROTATION' : 'SCHEDULED_LOG_ROTATION', user);
    if (backupResult.status === 'FAILED') {
      throw new Error('BACKUP_FAILED: Google Drive backup failed (' + backupResult.message + '). Audit logs were NOT pruned.');
    }

    // Step 2: Calculate cutoff date
    var cutoffMs = Date.now() - (retentionDays * 24 * 60 * 60 * 1000);
    var cutoffIso = new Date(cutoffMs).toISOString();

    // Step 3: Prune rows in _AuditLogs where timestamp < cutoffIso
    var removedCount = Database.removeWhere('_AuditLogs', function(row) {
      return row.timestamp && row.timestamp < cutoffIso;
    });

    // Step 4: Record the rotation event
    AuditService.log({
      userId: user ? user.userId : 'SYSTEM',
      userEmail: user ? user.email : 'backup.scheduler',
      action: 'GENERAL_ACTIVITY',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: 'Rotated and pruned ' + removedCount + ' audit log entries older than ' + retentionDays + ' days (pre-rotation backup: ' + backupResult.fileName + ').'
    });

    return {
      success: true,
      backupFileName: backupResult.fileName,
      prunedCount: removedCount,
      retentionDays: retentionDays,
      cutoffDate: cutoffIso
    };
  }

  return {
    MAX_RECIPIENTS: MAX_RECIPIENTS,
    BACKUP_TABLES: BACKUP_TABLES,
    getStatus: getStatus,
    configure: configure,
    runNow: runNow,
    runScheduled: runScheduled,
    rotateLogs: rotateLogs,
    emailHtml_: emailHtml_
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = BackupService;
}
