/**
 * CryptoService unit checks: AES-256-CBC + HMAC-SHA256 envelopes, tamper and substitution
 * detection, PBKDF2 password hashing, the password generator and base64 helpers.
 */
const { test } = require('node:test');
const assert = require('assert');
const CryptoService = require('../src/CryptoService.gs');

test('encryption and decryption round trip', () => {
  const secret = 'PassLocker#2026!Secr3t$Key';
  const encrypted = CryptoService.encryptSecret(secret, 'CRED-001');
  assert.strictEqual(CryptoService.decryptSecret(encrypted, 'CRED-001'), secret);
  const env = JSON.parse(encrypted);
  assert.strictEqual(env.v, 1);
  assert.strictEqual(env.kv, 'pl-v1');
});

test('multi-byte UTF-8 and large payloads survive the round trip', () => {
  [
    'SimplePass',
    'Special characters: !@#$%^&*()_+-=[]{}|;:",.<>?/~`',
    'Unicode & Multilingual: नमस्ते Password Locker 🌿 🔐 🛡️ 日本語',
    'A'.repeat(1024),
    'Empty or single char: X',
    'Quotes and escapes: "Hello" \'World\' \\n \\t \\r'
  ].forEach((tc, idx) => {
    const enc = CryptoService.encryptSecret(tc, 'CRED-UTF8-' + idx);
    assert.strictEqual(CryptoService.decryptSecret(enc, 'CRED-UTF8-' + idx), tc, `case ${idx}`);
  });
});

test('a tampered ciphertext is rejected before decryption', () => {
  const env = JSON.parse(CryptoService.encryptSecret('TopSecretManagerCredential', 'CRED-TAMPER-1'));
  env.ct = env.ct.substring(0, 5) + (env.ct[5] === 'A' ? 'B' : 'A') + env.ct.substring(6);
  assert.throws(() => CryptoService.decryptSecret(JSON.stringify(env), 'CRED-TAMPER-1'), /Tampered|MAC mismatch/);
});

test('a ciphertext cannot be moved to another credential (AAD binding)', () => {
  const encCredA = CryptoService.encryptSecret('FinanceRestrictedAccess', 'CRED-FINANCE-001');
  assert.throws(() => CryptoService.decryptSecret(encCredA, 'CRED-SUPPORT-999'), /Tampered|MAC mismatch/);
});

test('PBKDF2 hashing verifies the right password only', () => {
  const password = 'SuperSecureUserPassphrase2026!';
  const hash = CryptoService.hashPassword(password, null, 1000); // 1000 iterations keeps the unit test fast
  assert(CryptoService.isPasswordHash(hash));
  assert.strictEqual(CryptoService.verifyPassword(password, hash), true);
  assert.strictEqual(CryptoService.verifyPassword('WrongPassword123', hash), false);
});

test('the password generator honours the requested length', () => {
  assert.strictEqual(CryptoService.generateStrongPassword(24, { includeSymbols: true }).length, 24);
});

test('base64 helpers round-trip arbitrary bytes', () => {
  for (let len = 0; len < 40; len++) {
    const bytes = Array.from({ length: len }, (_, i) => (i * 37 + len) & 0xff);
    const b64 = CryptoService.bytesToBase64(bytes);
    assert.strictEqual(b64, Buffer.from(bytes).toString('base64'), `encode length ${len}`);
    assert.deepStrictEqual(CryptoService.base64ToBytes(b64), bytes, `decode length ${len}`);
  }
});
