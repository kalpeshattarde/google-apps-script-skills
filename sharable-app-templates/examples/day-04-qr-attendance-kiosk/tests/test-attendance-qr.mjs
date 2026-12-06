// Unit test verifying HMAC-SHA256 badge signatures, expiration checks,
// and Haversine geofence calculation for the QR Attendance Kiosk template.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

function computeHmacSha256(payload, secretKey) {
  return crypto.createHmac('sha256', secretKey).update(payload, 'utf8').digest('hex');
}

function generateBadge(attendeeId, email, secretKey, ttlSeconds = 300) {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${attendeeId}:${email}:${expiresAt}`;
  const sig = computeHmacSha256(payload, secretKey);
  return `v1:${payload}:${sig}`;
}

function verifyBadge(token, secretKey) {
  if (!token || !token.startsWith('v1:')) return { valid: false, reason: 'Invalid format' };
  const parts = token.split(':');
  if (parts.length !== 5) return { valid: false, reason: 'Malformed envelope' };

  const attendeeId = parts[1];
  const email = parts[2];
  const expiresAt = Number(parts[3]) || 0;
  const receivedSig = parts[4];

  const payload = `${attendeeId}:${email}:${expiresAt}`;
  const expectedSig = computeHmacSha256(payload, secretKey);
  if (receivedSig !== expectedSig) {
    return { valid: false, reason: 'Cryptographic signature mismatch' };
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (nowSeconds > expiresAt) {
    return { valid: false, reason: 'Badge token has expired' };
  }

  return { valid: true, attendeeId, email };
}

// Haversine formula distance in meters
function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

test('Valid HMAC QR badge verification succeeds', () => {
  const secretKey = 'super-secret-hmac-key';
  const badge = generateBadge('EMP-101', 'alice@example.com', secretKey, 300);

  const res = verifyBadge(badge, secretKey);
  assert.equal(res.valid, true);
  assert.equal(res.attendeeId, 'EMP-101');
  assert.equal(res.email, 'alice@example.com');
});

test('Tampered attendee ID fails verification', () => {
  const secretKey = 'super-secret-hmac-key';
  const badge = generateBadge('EMP-101', 'alice@example.com', secretKey, 300);

  const parts = badge.split(':');
  parts[1] = 'EMP-999'; // Forged ID
  const tampered = parts.join(':');

  const res = verifyBadge(tampered, secretKey);
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'Cryptographic signature mismatch');
});

test('Expired badge token fails verification', () => {
  const secretKey = 'super-secret-hmac-key';
  // Expired 10 seconds ago
  const badge = generateBadge('EMP-101', 'alice@example.com', secretKey, -10);

  const res = verifyBadge(badge, secretKey);
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'Badge token has expired');
});

test('Haversine geofence calculation accurately measures meters', () => {
  // Office location (Mumbai BKC)
  const officeLat = 19.0657;
  const officeLon = 72.8687;

  // Nearby entrance (approx 45 meters away)
  const nearbyLat = 19.0661;
  const nearbyLon = 72.8687;

  // Far location (approx 15 km away)
  const farLat = 19.2000;
  const farLon = 72.8687;

  const nearDist = haversineDistanceMeters(officeLat, officeLon, nearbyLat, nearbyLon);
  assert.ok(nearDist < 100, `nearby distance should be < 100m (was ${nearDist}m)`);

  const farDist = haversineDistanceMeters(officeLat, officeLon, farLat, farLon);
  assert.ok(farDist > 10000, `far distance should be > 10km (was ${farDist}m)`);
});
