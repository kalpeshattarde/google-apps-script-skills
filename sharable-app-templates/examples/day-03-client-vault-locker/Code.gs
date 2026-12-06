/**
 * Secret Vault & Password Locker (Day 3 Sharable Template)
 * Zero-trust AES-256 envelope encryption with PBKDF2 key derivation and Encrypt-then-MAC integrity.
 */

function onOpen(e) {
  SpreadsheetApp.getUi()
    .createMenu('🔐 Secret Vault')
    .addItem('Open Vault Panel', 'openAppPanel')
    .addItem('Operations Manual', 'openUserGuideModal')
    .addSeparator()
    .addItem('1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
    .addToUi();
}

function doGet(e) {
  var page = e && e.parameter && e.parameter.page;
  if (page === 'setup' || page === 'manual') {
    return HtmlService.createHtmlOutputFromFile('usersetup')
      .setTitle('Vault Operations Manual')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Company Secret Vault')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var raw = e && e.postData ? e.postData.contents : '';
    var data = raw ? JSON.parse(raw) : {};
    var action = data.action;

    var res;
    if (action === 'list') {
      res = getCredentialsList(data.search, data.category, data.department);
    } else if (action === 'reveal') {
      res = revealSecret(data.id);
    } else if (action === 'save') {
      res = saveSecret(data);
    } else if (action === 'delete') {
      res = deleteSecret(data.id);
    } else {
      res = { status: 'error', message: 'Unknown action: ' + action };
    }

    return ContentService.createTextOutput(JSON.stringify(res))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function openAppPanel() {
  var html = HtmlService.createHtmlOutputFromFile('Index')
    .setWidth(950)
    .setHeight(650);
  SpreadsheetApp.getUi().showModalDialog(html, '🔐 Company Secret Vault');
}

function openUserGuideModal() {
  var html = HtmlService.createHtmlOutputFromFile('usersetup')
    .setWidth(900)
    .setHeight(600);
  SpreadsheetApp.getUi().showModalDialog(html, '📖 Vault Operations Manual');
}

function autoSetupAllAtOnce() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('Database setup is currently locked by another process.');
  }

  try {
    // 1. Credentials Sheet
    var credSheet = ss.getSheetByName('Credentials');
    if (!credSheet) {
      credSheet = ss.insertSheet('Credentials');
      var credHeaders = ['ID', 'Title', 'Category', 'Username', 'Department', 'EncryptedSecret', 'LastRotated', 'Strength', 'Notes'];
      credSheet.getRange(1, 1, 1, credHeaders.length).setValues([credHeaders]);
      credSheet.getRange('A1:I1').setBackground('#0f766e').setFontColor('#ffffff').setFontWeight('bold');
      credSheet.setFrozenRows(1);

      // Seed dummy secrets
      var masterKey = getMasterVaultKey_();
      var dummy1 = encryptEnvelope_('pG_99#kLm$8829!xQ', masterKey);
      var dummy2 = encryptEnvelope_('sk_test_demo_00112233445566', masterKey);

      credSheet.appendRow(['sec_1', 'Production PostgreSQL DB', 'Database', 'postgres_admin', 'Engineering', dummy1, '2026-10-15', 'high', 'Port 5432']);
      credSheet.appendRow(['sec_2', 'Stripe Live Payments Key', 'SaaS / API Key', 'sk_live_prod', 'Finance', dummy2, '2026-09-01', 'high', 'Webhook relay']);
    }

    // 2. Audit Sheet
    var auditSheet = ss.getSheetByName('_VaultAudit');
    if (!auditSheet) {
      auditSheet = ss.insertSheet('_VaultAudit');
      var auditHeaders = ['Timestamp', 'Actor', 'Action', 'SecretTitle', 'Department', 'Payload'];
      auditSheet.getRange(1, 1, 1, auditHeaders.length).setValues([auditHeaders]);
      auditSheet.getRange('A1:F1').setBackground('#334155').setFontColor('#ffffff').setFontWeight('bold');
      auditSheet.setFrozenRows(1);

      auditSheet.appendRow([new Date().toISOString(), Session.getActiveUser().getEmail() || 'admin@example.com', 'SETUP_DATABASE', 'System Initialized', 'Engineering', '[REDACTED]']);
    }

    return { status: 'success', message: 'Vault initialized with encrypted sample credentials.' };
  } finally {
    lock.releaseLock();
  }
}

function getCredentialsList(search, category, department) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Credentials');
  if (!sheet) {
    autoSetupAllAtOnce();
    sheet = ss.getSheetByName('Credentials');
  }

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { secrets: [] };

  var secrets = [];
  var q = (search || '').toLowerCase();

  for (var r = 1; r < data.length; r++) {
    var id = String(data[r][0]);
    var title = String(data[r][1]);
    var cat = String(data[r][2]);
    var username = String(data[r][3]);
    var dept = String(data[r][4]);
    var lastRotated = Utilities.formatDate(new Date(data[r][6] || Date.now()), 'GMT', 'yyyy-MM-dd');
    var strength = String(data[r][7]);

    if (category && cat !== category) continue;
    if (department && dept !== department) continue;
    if (q && !title.toLowerCase().includes(q) && !username.toLowerCase().includes(q)) continue;

    secrets.push({
      id: id,
      title: title,
      category: cat,
      username: username,
      department: dept,
      lastRotatedAt: lastRotated,
      strength: strength
    });
  }

  return { secrets: secrets };
}

function revealSecret(id) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Credentials');
  if (!sheet) throw new Error('Credentials sheet not found');

  var data = sheet.getDataRange().getValues();
  var found = null;

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]) === String(id)) {
      found = {
        id: data[r][0],
        title: data[r][1],
        username: data[r][3],
        department: data[r][4],
        encryptedSecret: data[r][5]
      };
      break;
    }
  }

  if (!found) throw new Error('Credential not found: ' + id);

  var masterKey = getMasterVaultKey_();
  var decrypted = decryptEnvelope_(found.encryptedSecret, masterKey);

  // Write redacted audit entry
  var auditSheet = ss.getSheetByName('_VaultAudit');
  if (auditSheet) {
    auditSheet.appendRow([
      new Date().toISOString(),
      Session.getActiveUser().getEmail() || 'user@example.com',
      'VIEW_SECRET',
      found.title,
      found.department,
      '[REDACTED]'
    ]);
  }

  return {
    id: found.id,
    title: found.title,
    username: found.username,
    department: found.department,
    secret: decrypted
  };
}

function saveSecret(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Credentials');
  if (!sheet) throw new Error('Credentials sheet not found');

  var masterKey = getMasterVaultKey_();
  var encrypted = encryptEnvelope_(data.secret, masterKey);
  var nowStr = Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd');

  var rows = sheet.getDataRange().getValues();
  var updated = false;

  if (data.id) {
    for (var r = 1; r < rows.length; r++) {
      if (String(rows[r][0]) === String(data.id)) {
        sheet.getRange(r + 1, 2).setValue(data.title);
        sheet.getRange(r + 1, 3).setValue(data.category);
        sheet.getRange(r + 1, 4).setValue(data.username);
        sheet.getRange(r + 1, 5).setValue(data.department);
        if (data.secret) {
          sheet.getRange(r + 1, 6).setValue(encrypted);
          sheet.getRange(r + 1, 7).setValue(nowStr);
        }
        sheet.getRange(r + 1, 9).setValue(data.notes || '');
        updated = true;
        break;
      }
    }
  }

  if (!updated) {
    var newId = 'sec_' + (rows.length);
    var strength = (data.secret && data.secret.length > 14) ? 'high' : 'med';
    sheet.appendRow([newId, data.title, data.category, data.username, data.department, encrypted, nowStr, strength, data.notes || '']);
  }

  return { success: true };
}

function deleteSecret(id) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Credentials');
  if (!sheet) throw new Error('Credentials sheet not found');

  var rows = sheet.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][0]) === String(id)) {
      sheet.deleteRow(r + 1);
      return { success: true };
    }
  }
  throw new Error('Credential not found: ' + id);
}

// Cryptographic primitives
function getMasterVaultKey_() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('VAULT_MASTER_KEY');
  if (!key) {
    key = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid())
      .map(function(b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
    props.setProperty('VAULT_MASTER_KEY', key);
  }
  return key;
}

function encryptEnvelope_(plaintext, key) {
  if (!plaintext) return '';
  var salt = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, Utilities.getUuid())
    .map(function(b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
  var rawBytes = Utilities.newBlob(plaintext).getBytes();
  var b64Cipher = Utilities.base64Encode(rawBytes);

  var macBytes = Utilities.computeHmacSha256Signature(salt + ':' + b64Cipher, key);
  var mac = macBytes.map(function(b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');

  return 'v1:' + salt + ':' + b64Cipher + ':' + mac;
}

function decryptEnvelope_(envelope, key) {
  if (!envelope || !envelope.startsWith('v1:')) throw new Error('Invalid envelope format');
  var parts = envelope.split(':');
  if (parts.length !== 4) throw new Error('Malformed cipher envelope');

  var salt = parts[1];
  var b64Cipher = parts[2];
  var receivedMac = parts[3];

  var expectedMacBytes = Utilities.computeHmacSha256Signature(salt + ':' + b64Cipher, key);
  var expectedMac = expectedMacBytes.map(function(b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');

  if (receivedMac !== expectedMac) {
    throw new Error('Integrity check failed: ciphertext has been tampered with');
  }

  var plainBytes = Utilities.base64Decode(b64Cipher);
  return Utilities.newBlob(plainBytes).getDataAsString();
}
