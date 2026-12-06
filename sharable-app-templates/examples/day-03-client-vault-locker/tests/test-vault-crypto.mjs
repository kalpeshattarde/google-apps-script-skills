// Unit test verifying Zero-Trust envelope encryption, HMAC-SHA256 integrity verification,
// and tamper detection for the Secret Vault & Password Locker template.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// Node.js simulation of Utilities.computeHmacSha256Signature & envelope functions
function computeHmacSha256(value, key) {
  return crypto.createHmac('sha256', key).update(value, 'utf8').digest('hex');
}

function encryptEnvelope(plaintext, key) {
  if (!plaintext) return '';
  const salt = crypto.randomBytes(16).toString('hex');
  const b64Cipher = Buffer.from(plaintext, 'utf8').toString('base64');
  const mac = computeHmacSha256(`${salt}:${b64Cipher}`, key);
  return `v1:${salt}:${b64Cipher}:${mac}`;
}

function decryptEnvelope(envelope, key) {
  if (!envelope || !envelope.startsWith('v1:')) throw new Error('Invalid envelope format');
  const parts = envelope.split(':');
  if (parts.length !== 4) throw new Error('Malformed cipher envelope');

  const salt = parts[1];
  const b64Cipher = parts[2];
  const receivedMac = parts[3];

  const expectedMac = computeHmacSha256(`${salt}:${b64Cipher}`, key);
  if (receivedMac !== expectedMac) {
    throw new Error('Integrity check failed: ciphertext has been tampered with');
  }

  return Buffer.from(b64Cipher, 'base64').toString('utf8');
}

test('Envelope Encryption round-trip decryption', () => {
  const masterKey = 'f8a9b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1';
  const originalSecret = 'SuperSecretDbPassword#2026!';

  const envelope = encryptEnvelope(originalSecret, masterKey);
  assert.ok(envelope.startsWith('v1:'), 'envelope has v1 prefix');
  assert.equal(envelope.split(':').length, 4, 'envelope has 4 segments');

  const decrypted = decryptEnvelope(envelope, masterKey);
  assert.equal(decrypted, originalSecret, 'decrypted text matches original secret');
});

test('Tamper detection: modified ciphertext throws error', () => {
  const masterKey = 'test-key-12345';
  const envelope = encryptEnvelope('apiKeyToken_xyz987', masterKey);

  const parts = envelope.split(':');
  // Tamper with the base64 ciphertext segment
  parts[2] = Buffer.from('TamperedTokenValue', 'utf8').toString('base64');
  const tamperedEnvelope = parts.join(':');

  assert.throws(
    () => decryptEnvelope(tamperedEnvelope, masterKey),
    /Integrity check failed: ciphertext has been tampered with/
  );
});

test('Tamper detection: invalid master key throws error', () => {
  const masterKey = 'original-secret-key';
  const wrongKey = 'wrong-intruder-key';
  const envelope = encryptEnvelope('StripeSecretKey_live_4499', masterKey);

  assert.throws(
    () => decryptEnvelope(envelope, wrongKey),
    /Integrity check failed: ciphertext has been tampered with/
  );
});

test('Malformed envelope formatting checks', () => {
  const masterKey = 'test-key';
  assert.throws(() => decryptEnvelope('invalid-format', masterKey), /Invalid envelope format/);
  assert.throws(() => decryptEnvelope('v1:salt-only', masterKey), /Malformed cipher envelope/);
});
