/**
 * ==============================================================================
 * PASSWORD LOCKER — STANDALONE EMERGENCY RECOVERY TOOLKIT
 * ==============================================================================
 *
 * PURPOSE:
 * 1. DECRYPT VAULT CREDENTIALS (_Credentials):
 *    Vault secrets (company logins, APIs, etc.) are encrypted with AES-256-CBC.
 *    Use 'manualDecryptSingleCredential()' to decrypt any envelope back into plaintext.
 *
 * 2. VERIFY / TEST STAFF SIGN-IN PASSWORDS (_Users):
 *    Staff sign-in passwords (Manali, Chirag, etc.) are one-way PBKDF2 hashes.
 *    Hashes CANNOT be decrypted by design (they are mathematical fingerprints).
 *    Use 'manualVerifyStaffPassword()' to test whether a suspected password matches the hash.
 *    To reset a forgotten password, use the Google Sheet menu: "Pass-Locker -> Set a person's password".
 *
 * NOTE:
 * - This file is NOT included in the production web app.
 * - Do NOT commit production keys to git.
 * ==============================================================================
 */

// 1. YOUR PRODUCTION MASTER KEY & PEPPER (From Project Settings -> Script Properties)
var MASTER_KEY_HEX = 'YOUR_MASTER_ENCRYPTION_KEY_HEX'; // PASSLOCKER_MASTER_ENCRYPTION_KEY_V1
var AUTH_PEPPER_HEX = 'YOUR_AUTH_PEPPER_HEX';          // PASSLOCKER_AUTH_PEPPER_V1

// 2. SAMPLE VAULT CREDENTIAL FROM BACKUP CSV OR SHEET (_Credentials)
var SAMPLE_VAULT_CREDENTIAL = {
  credId: 'CRED-MDO01',
  encryptedSecret: '{"v":1,"kv":"wv-v1","iv":"...","ct":"...","mac":"..."}'
};

// 3. SAMPLE STAFF SIGN-IN RECORD FROM BACKUP CSV OR SHEET (_Users)
var SAMPLE_STAFF_USER = {
  email: 'ea@example.com',
  passwordHash: 'pbkdf2:sha256:1000:823a92...:aa1bf7...'
};

// ==============================================================================
// 1. VAULT CREDENTIAL DECRYPTION (Reversible AES-256-CBC)
// ==============================================================================

function manualDecryptSingleCredential() {
  if (MASTER_KEY_HEX === 'YOUR_MASTER_ENCRYPTION_KEY_HEX' || !MASTER_KEY_HEX) {
    throw new Error('Please set your 64-character hexadecimal MASTER_KEY_HEX before running.');
  }

  var cleartext = decryptSecretEnvelope_(SAMPLE_VAULT_CREDENTIAL.encryptedSecret, SAMPLE_VAULT_CREDENTIAL.credId, MASTER_KEY_HEX);
  if (typeof Logger !== 'undefined') {
    Logger.log('========================================================');
    Logger.log('VAULT CREDENTIAL ID: ' + SAMPLE_VAULT_CREDENTIAL.credId);
    Logger.log('CLEARTEXT PASSWORD : ' + cleartext);
    Logger.log('========================================================');
  } else {
    console.log('CLEARTEXT PASSWORD :', cleartext);
  }
  return cleartext;
}

// ==============================================================================
// 2. STAFF PASSWORD VERIFICATION (One-Way PBKDF2 Hash Test)
// ==============================================================================

/**
 * Tests if candidatePassword matches the stored PBKDF2 hash.
 * NOTE: Hashes cannot be decrypted; you can only verify candidate passwords.
 */
function manualVerifyStaffPassword(candidatePassword, storedHash, optPepper) {
  var pepper = optPepper || AUTH_PEPPER_HEX;
  if (!pepper || pepper === 'YOUR_AUTH_PEPPER_HEX') {
    throw new Error('Please set your AUTH_PEPPER_HEX (from Script Properties WV_AUTH_PEPPER_V1).');
  }

  var hashStr = storedHash || SAMPLE_STAFF_USER.passwordHash;
  var candidate = candidatePassword || 'alex@12';

  var parts = String(hashStr || '').trim().split(':');
  if (parts.length !== 5 || parts[0] !== 'pbkdf2' || parts[1] !== 'sha256') {
    throw new Error('Invalid PBKDF2 hash format. Expected "pbkdf2:sha256:<iters>:<salt>:<hash>"');
  }

  var iters = parseInt(parts[2], 10);
  var saltHex = parts[3];
  var expectedHashHex = parts[4];

  var saltBytes = hexToBytes_(saltHex);
  var pwPeppered = computeHmacSha256_(stringToUtf8Bytes_(candidate), stringToUtf8Bytes_(pepper));

  // PBKDF2-HMAC-SHA256 derivation
  var sAnd1 = saltBytes.concat([0x00, 0x00, 0x00, 0x01]);
  var u = computeHmacSha256_(sAnd1, pwPeppered);
  var t = u.slice(0);

  for (var i = 1; i < iters; i++) {
    u = computeHmacSha256_(u, pwPeppered);
    for (var j = 0; j < t.length; j++) {
      t[j] ^= u[j];
    }
  }

  var computedHashHex = bytesToHex_(t);
  var matches = safeEqual_(computedHashHex, expectedHashHex);

  if (typeof Logger !== 'undefined') {
    Logger.log('========================================================');
    Logger.log('STAFF USER      : ' + SAMPLE_STAFF_USER.email);
    Logger.log('TEST PASSWORD   : "' + candidate + '"');
    Logger.log('MATCHES HASH?   : ' + (matches ? 'YES (Valid password)' : 'NO (Incorrect password)'));
    Logger.log('========================================================');
  } else {
    console.log('MATCHES HASH?:', matches);
  }
  return matches;
}

// ==============================================================================
// CRYPTOGRAPHIC ENGINE (AES-256-CBC with PKCS#7 & HMAC-SHA256 EtM)
// ==============================================================================

function decryptSecretEnvelope_(envelopeStr, credentialId, masterKeyHex) {
  var env;
  try {
    env = typeof envelopeStr === 'string' ? JSON.parse(envelopeStr) : envelopeStr;
  } catch (e) {
    throw new Error('Corrupted secret payload: invalid envelope JSON format');
  }

  if (!env || env.v !== 1 || !env.iv || !env.ct || !env.mac) {
    throw new Error('Corrupted secret payload: missing envelope headers (iv, ct, or mac)');
  }

  var kv = env.kv || 'pl-v1';
  var aad = String(credentialId || 'DEFAULT_AAD');
  var masterKeyBytes = hexToBytes_(masterKeyHex);

  // Derive subkeys (HKDF-style)
  var encKeyInfo = stringToUtf8Bytes_('PASSLOCKER_AES256_ENC_KEY_V1');
  var macKeyInfo = stringToUtf8Bytes_('PASSLOCKER_HMAC_MAC_KEY_V1');
  var encKey = computeHmacSha256_(encKeyInfo, masterKeyBytes);
  var macKey = computeHmacSha256_(macKeyInfo, masterKeyBytes);

  // Constant-time HMAC authentication
  var macInput = stringToUtf8Bytes_('v1:' + kv + ':' + env.iv + ':' + env.ct + ':' + aad);
  var expectedMacBytes = computeHmacSha256_(macInput, macKey);
  var expectedMacB64 = bytesToBase64_(expectedMacBytes);

  if (!safeEqual_(env.mac, expectedMacB64)) {
    throw new Error('SECURITY_ALERT: Tampered ciphertext, wrong Credential ID, or incorrect Master Key.');
  }

  // AES-256-CBC Decryption
  var ctBytes = base64ToBytes_(env.ct);
  var ivBytes = base64ToBytes_(env.iv);
  var ptBytes = decryptCbc256_(ctBytes, encKey, ivBytes);

  return utf8BytesToString_(ptBytes);
}

// --- AES-256 State & Helpers ---
var S_BOX = [
  0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
  0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
  0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
  0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
  0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
  0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
  0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
  0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
  0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
  0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
  0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
  0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
  0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
  0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
  0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
  0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16
];

var INV_S_BOX = new Array(256);
for (var i = 0; i < 256; i++) INV_S_BOX[S_BOX[i]] = i;

var RCON = [0x00, 0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

function keyExpansion256_(key) {
  var w = new Array(60);
  for (var i = 0; i < 8; i++) w[i] = [key[4 * i], key[4 * i + 1], key[4 * i + 2], key[4 * i + 3]];
  for (var i = 8; i < 60; i++) {
    var temp = [w[i - 1][0], w[i - 1][1], w[i - 1][2], w[i - 1][3]];
    if (i % 8 === 0) {
      var t = temp[0]; temp[0] = temp[1]; temp[1] = temp[2]; temp[2] = temp[3]; temp[3] = t;
      temp[0] = S_BOX[temp[0]] ^ RCON[i / 8];
      temp[1] = S_BOX[temp[1]]; temp[2] = S_BOX[temp[2]]; temp[3] = S_BOX[temp[3]];
    } else if (i % 8 === 4) {
      temp[0] = S_BOX[temp[0]]; temp[1] = S_BOX[temp[1]]; temp[2] = S_BOX[temp[2]]; temp[3] = S_BOX[temp[3]];
    }
    w[i] = [w[i - 8][0] ^ temp[0], w[i - 8][1] ^ temp[1], w[i - 8][2] ^ temp[2], w[i - 8][3] ^ temp[3]];
  }
  return w;
}

function gmul_(a, b) {
  var p = 0;
  for (var counter = 0; counter < 8; counter++) {
    if ((b & 1) !== 0) p ^= a;
    var hi = (a & 0x80) !== 0; a = (a << 1) & 0xff;
    if (hi) a ^= 0x1b;
    b >>= 1;
  }
  return p;
}

function decryptBlock_(state, w) {
  for (var c = 0; c < 4; c++) {
    state[0][c] ^= w[56 + c][0]; state[1][c] ^= w[56 + c][1]; state[2][c] ^= w[56 + c][2]; state[3][c] ^= w[56 + c][3];
  }
  for (var round = 13; round > 0; round--) {
    var t1 = state[1][3]; state[1][3] = state[1][2]; state[1][2] = state[1][1]; state[1][1] = state[1][0]; state[1][0] = t1;
    var t2a = state[2][0], t2b = state[2][1]; state[2][0] = state[2][2]; state[2][1] = state[2][3]; state[2][2] = t2a; state[2][3] = t2b;
    var t3 = state[3][0]; state[3][0] = state[3][1]; state[3][1] = state[3][2]; state[3][2] = state[3][3]; state[3][3] = t3;
    for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) state[r][c] = INV_S_BOX[state[r][c]];
    for (var c = 0; c < 4; c++) {
      state[0][c] ^= w[round * 4 + c][0]; state[1][c] ^= w[round * 4 + c][1]; state[2][c] ^= w[round * 4 + c][2]; state[3][c] ^= w[round * 4 + c][3];
    }
    for (var c = 0; c < 4; c++) {
      var s0 = state[0][c], s1 = state[1][c], s2 = state[2][c], s3 = state[3][c];
      state[0][c] = gmul_(s0, 0x0e) ^ gmul_(s1, 0x0b) ^ gmul_(s2, 0x0d) ^ gmul_(s3, 0x09);
      state[1][c] = gmul_(s0, 0x09) ^ gmul_(s1, 0x0e) ^ gmul_(s2, 0x0b) ^ gmul_(s3, 0x0d);
      state[2][c] = gmul_(s0, 0x0d) ^ gmul_(s1, 0x09) ^ gmul_(s2, 0x0e) ^ gmul_(s3, 0x0b);
      state[3][c] = gmul_(s0, 0x0b) ^ gmul_(s1, 0x0d) ^ gmul_(s2, 0x09) ^ gmul_(s3, 0x0e);
    }
  }
  var t1 = state[1][3]; state[1][3] = state[1][2]; state[1][2] = state[1][1]; state[1][1] = state[1][0]; state[1][0] = t1;
  var t2a = state[2][0], t2b = state[2][1]; state[2][0] = state[2][2]; state[2][1] = state[2][3]; state[2][2] = t2a; state[2][3] = t2b;
  var t3 = state[3][0]; state[3][0] = state[3][1]; state[3][1] = state[3][2]; state[3][2] = state[3][3]; state[3][3] = t3;
  for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) state[r][c] = INV_S_BOX[state[r][c]];
  for (var c = 0; c < 4; c++) {
    state[0][c] ^= w[c][0]; state[1][c] ^= w[c][1]; state[2][c] ^= w[c][2]; state[3][c] ^= w[c][3];
  }
}

function decryptCbc256_(ciphertextBytes, keyBytes, ivBytes) {
  var w = keyExpansion256_(keyBytes);
  var plaintext = new Array(ciphertextBytes.length);
  var prevBlock = ivBytes.slice(0, 16);

  for (var b = 0; b < ciphertextBytes.length; b += 16) {
    var currentCipherBlock = ciphertextBytes.slice(b, b + 16);
    var state = [
      [currentCipherBlock[0], currentCipherBlock[4], currentCipherBlock[8],  currentCipherBlock[12]],
      [currentCipherBlock[1], currentCipherBlock[5], currentCipherBlock[9],  currentCipherBlock[13]],
      [currentCipherBlock[2], currentCipherBlock[6], currentCipherBlock[10], currentCipherBlock[14]],
      [currentCipherBlock[3], currentCipherBlock[7], currentCipherBlock[11], currentCipherBlock[15]]
    ];
    decryptBlock_(state, w);
    for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) plaintext[b + (c * 4 + r)] = state[r][c] ^ prevBlock[c * 4 + r];
    prevBlock = currentCipherBlock;
  }

  var padLength = plaintext[plaintext.length - 1];
  if (padLength < 1 || padLength > 16) throw new Error('Invalid PKCS#7 padding');
  for (var i = plaintext.length - padLength; i < plaintext.length; i++) {
    if (plaintext[i] !== padLength) throw new Error('Corrupted PKCS#7 padding');
  }
  return plaintext.slice(0, plaintext.length - padLength);
}

function computeHmacSha256_(messageBytes, keyBytes) {
  if (typeof Utilities !== 'undefined' && Utilities.computeHmacSha256Signature) {
    var signed = Utilities.computeHmacSha256Signature(messageBytes, keyBytes);
    var out = [];
    for (var i = 0; i < signed.length; i++) out.push(signed[i] & 0xff);
    return out;
  }
  if (typeof require !== 'undefined') {
    var nodeCrypto = require('crypto');
    var hmac = nodeCrypto.createHmac('sha256', Buffer.from(keyBytes));
    hmac.update(Buffer.from(messageBytes));
    return Array.from(hmac.digest());
  }
  throw new Error('No cryptographic runtime available');
}

function safeEqual_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  var mismatch = 0;
  for (var i = 0; i < a.length; i++) mismatch |= (a.charCodeAt(i) ^ b.charCodeAt(i));
  return mismatch === 0;
}

var B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function bytesToBase64_(bytes) {
  if (typeof Utilities !== 'undefined' && Utilities.base64Encode) return Utilities.base64Encode(bytes);
  var out = '', i = 0;
  while (i < bytes.length) {
    var b1 = bytes[i++], b2 = i < bytes.length ? bytes[i++] : -1, b3 = i < bytes.length ? bytes[i++] : -1;
    var enc1 = b1 >> 2, enc2 = ((b1 & 3) << 4) | (b2 >= 0 ? b2 >> 4 : 0);
    var enc3 = b2 >= 0 ? ((b2 & 15) << 2) | (b3 >= 0 ? b3 >> 6 : 0) : 64, enc4 = b3 >= 0 ? b3 & 63 : 64;
    out += B64_CHARS.charAt(enc1) + B64_CHARS.charAt(enc2) + (enc3 === 64 ? '=' : B64_CHARS.charAt(enc3)) + (enc4 === 64 ? '=' : B64_CHARS.charAt(enc4));
  }
  return out;
}

function base64ToBytes_(b64) {
  if (typeof Utilities !== 'undefined' && Utilities.base64Decode) {
    return Utilities.base64Decode(b64).map(function(b) { return b & 0xff; });
  }
  var clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  var bytes = [], i = 0;
  while (i < clean.length) {
    var enc1 = B64_CHARS.indexOf(clean.charAt(i++)), enc2 = B64_CHARS.indexOf(clean.charAt(i++)),
        enc3 = B64_CHARS.indexOf(clean.charAt(i++)), enc4 = B64_CHARS.indexOf(clean.charAt(i++));
    bytes.push((enc1 << 2) | (enc2 >> 4));
    if (enc3 >= 0 && clean.charAt(i - 2) !== '=') bytes.push(((enc2 & 15) << 4) | (enc3 >> 2));
    if (enc4 >= 0 && clean.charAt(i - 1) !== '=') bytes.push(((enc3 & 3) << 6) | enc4);
  }
  return bytes;
}

function hexToBytes_(hex) {
  var bytes = [];
  for (var c = 0; c < hex.length; c += 2) bytes.push(parseInt(hex.substr(c, 2), 16));
  return bytes;
}

function bytesToHex_(bytes) {
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var h = (bytes[i] & 0xff).toString(16);
    if (h.length === 1) hex += '0';
    hex += h;
  }
  return hex;
}

function stringToUtf8Bytes_(str) {
  if (typeof Utilities !== 'undefined' && Utilities.newBlob) return Utilities.newBlob(str).getBytes().map(function(b) { return b < 0 ? b + 256 : b; });
  return Array.from(Buffer.from(str, 'utf8'));
}

function utf8BytesToString_(bytes) {
  if (typeof Utilities !== 'undefined' && Utilities.newBlob) return Utilities.newBlob(bytes).getDataAsString();
  return Buffer.from(bytes).toString('utf8');
}
