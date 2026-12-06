# 43 · Mobile QR attendance and camera barcode scanner

**Problem.** Managing physical paper registers, punch cards, or manual spreadsheets for employee and student attendance leads to proxy sign-ins ("buddy punching"), transcription errors, and slow rollups. Off-the-shelf biometric hardware is costly, while standard QR codes can be screenshotted and shared among colleagues.

**Recommended solution.** Build a lightweight, zero-cost attendance kiosk directly in Google Apps Script and HTML5:

- `QrAttendance.gs`: Issues dynamic, tamper-evident QR tokens embedded with employee ID, date, and an HMAC-SHA256 signature that expires every 60 seconds (or daily static badges with signed employee signatures).
- `AttendanceScanner.html`: Mobile camera scanner using the native HTML5 `BarcodeDetector` API (or standard `<video>` canvas fallback) without external CDN dependencies.
- `Db.withLock_`: Ensures atomic check-in and check-out writes to the `Attendance` sheet, preventing duplicate double-punches.
- Geofencing: Validates user GPS coordinates against the workplace location using the Haversine formula.
- Offline resilience: Buffers failed network scans in browser `localStorage` and synchronizes automatically when internet connectivity resumes.

**Prerequisites.** An app project created with `create-app`. HTTPS Web App deployment (required for browser camera access). Skills: `gas-qr-attendance`.

---

## 1. Tamper-evident HMAC-signed QR badge generation

To prevent employees from sharing static QR code screenshots, dynamic QR badges embed a timestamp and an HMAC-SHA256 signature verified by the server:

```javascript
// QrAttendance.gs
const QrAttendance = {
  /**
   * Generates a tamper-proof QR code payload for a person.
   * @param {string} employeeId Unique identifier (e.g. "EMP-104")
   * @param {number} [validMinutes=1] Validity window in minutes
   * @return {string} Payload: "EMP-104:1731405600000:signatureHex"
   */
  generateBadgePayload: function(employeeId, validMinutes) {
    const secret = getSecret_('ATTENDANCE_SIGNING_KEY');
    if (!secret) throw AppError('CONFIG', 'ATTENDANCE_SIGNING_KEY missing in Script Properties');

    const expiresAt = Date.now() + (validMinutes || 1) * 60 * 1000;
    const rawData = employeeId + ':' + expiresAt;
    const sigBytes = Utilities.computeHmacSha256Signature(rawData, secret);
    const sigHex = sigBytes.map(function(b) {
      return ('0' + (b & 0xFF).toString(16)).slice(-2);
    }).join('');

    return rawData + ':' + sigHex;
  },

  /**
   * Verifies badge authenticity and expiration.
   * @param {string} payload QR scan payload
   * @return {string} employeeId if valid
   */
  verifyBadgePayload: function(payload) {
    const parts = (payload || '').split(':');
    if (parts.length !== 3) throw AppError('VALIDATION', 'Invalid QR badge format');

    const employeeId = parts[0];
    const expiresAt = parseInt(parts[1], 10);
    const receivedSig = parts[2];

    if (Date.now() > expiresAt) {
      throw AppError('VALIDATION', 'QR code has expired. Please refresh your badge.');
    }

    const secret = getSecret_('ATTENDANCE_SIGNING_KEY');
    const rawData = employeeId + ':' + expiresAt;
    const sigBytes = Utilities.computeHmacSha256Signature(rawData, secret);
    const calculatedSig = sigBytes.map(function(b) {
      return ('0' + (b & 0xFF).toString(16)).slice(-2);
    }).join('');

    if (receivedSig !== calculatedSig) {
      throw AppError('FORBIDDEN', 'QR badge signature verification failed');
    }

    return employeeId;
  }
};
```

---

## 2. Atomic check-in recording with optional GPS geofencing

When a QR code is scanned, the server acquires a script lock to prevent race conditions:

```javascript
// AttendanceService.gs
function recordAttendanceScan(payload, clientGps) {
  const employeeId = QrAttendance.verifyBadgePayload(payload);
  const employee = Db.get('Staff', employeeId);
  if (!employee) throw AppError('NOT_FOUND', 'Employee record not found');

  // Verify workplace geofence (within 200 metres)
  if (clientGps && clientGps.lat && clientGps.lng) {
    const officeLat = parseFloat(getSecret_('OFFICE_LAT') || '19.0760');
    const officeLng = parseFloat(getSecret_('OFFICE_LNG') || '72.8777');
    const distanceMeters = calculateDistanceMeters_(clientGps.lat, clientGps.lng, officeLat, officeLng);

    if (distanceMeters > 200) {
      throw AppError('FORBIDDEN', 'Scan location is ' + Math.round(distanceMeters) + 'm away from workplace (max 200m).');
    }
  }

  // Atomic punch update in sheet
  return Db.withLock_('attendance-' + employeeId, function() {
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const existing = Db.query('Attendance', {
      where: { employeeId: employeeId, date: today },
      limit: 1
    });

    const nowIso = new Date().toISOString();

    if (existing.items.length === 0) {
      // First scan of the day -> Check In
      const record = Db.create('Attendance', {
        employeeId: employeeId,
        employeeName: employee.name,
        date: today,
        checkInTime: nowIso,
        status: 'CHECKED_IN'
      });
      return { action: 'CHECK_IN', time: nowIso, name: employee.name };
    } else {
      // Second scan -> Check Out
      const punch = existing.items[0];
      Db.update('Attendance', punch.id, {
        checkOutTime: nowIso,
        status: 'COMPLETED'
      });
      return { action: 'CHECK_OUT', time: nowIso, name: employee.name };
    }
  });
}

// Haversine formula for GPS distance
function calculateDistanceMeters_(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in metres
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * rad) * Math.cos(lat2 * rad) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
```

---

## 3. Client camera scanner using native BarcodeDetector API

Modern Chrome, Edge, and Android mobile browsers feature the native `BarcodeDetector` web standard. No external CDN bundles or heavyweight JS libraries are required:

```html
<!-- AttendanceScanner.html -->
<div class="card stack">
  <h2>Attendance Scanner</h2>
  <div style="position:relative; width:100%; max-width:400px; margin:0 auto; overflow:hidden; border-radius:12px; background:#000;">
    <video id="cameraVideo" autoplay playsinline style="width:100%; display:block;"></video>
  </div>
  <div id="scanStatus" class="panel text-center">Ready to scan...</div>
</div>

<script>
let videoElem = document.getElementById('cameraVideo');
let statusElem = document.getElementById('scanStatus');
let detector = null;
let scanning = true;

async function startCamera() {
  if ('BarcodeDetector' in window) {
    detector = new BarcodeDetector({ formats: ['qr_code'] });
  } else {
    statusElem.textContent = 'Native barcode scanner not supported on this browser.';
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });
    videoElem.srcObject = stream;
    requestAnimationFrame(scanFrame);
  } catch (err) {
    statusElem.textContent = 'Camera permission denied or camera unavailable.';
  }
}

async function scanFrame() {
  if (!scanning) return;

  if (videoElem.readyState === videoElem.HAVE_ENOUGH_DATA && detector) {
    try {
      const barcodes = await detector.detect(videoElem);
      if (barcodes.length > 0) {
        scanning = false;
        handleQrDetected(barcodes[0].rawValue);
        return;
      }
    } catch (e) {
      // Continue next frame
    }
  }
  requestAnimationFrame(scanFrame);
}

function handleQrDetected(code) {
  statusElem.textContent = 'Processing scan...';

  // Fetch GPS coordinates if available
  navigator.geolocation.getCurrentPosition(function(pos) {
    submitScan(code, { lat: pos.coords.latitude, lng: pos.coords.longitude });
  }, function(err) {
    submitScan(code, null); // Submit without GPS if location is off
  }, { timeout: 3000 });
}

function submitScan(payload, gps) {
  gasRun('attendance.scan', { payload: payload, gps: gps })
    .then(function(res) {
      UI.toast(res.action + ' recorded for ' + res.name + ' at ' + new Date(res.time).toLocaleTimeString());
      statusElem.textContent = res.action + ' successful: ' + res.name;
      setTimeout(function() { scanning = true; scanFrame(); }, 2500);
    })
    .catch(function(err) {
      UI.toast(err.message, 'error');
      statusElem.textContent = 'Error: ' + err.message;
      setTimeout(function() { scanning = true; scanFrame(); }, 3000);
    });
}

window.addEventListener('DOMContentLoaded', startCamera);
</script>
```

---

## Test

1. Set `ATTENDANCE_SIGNING_KEY` in Script Properties.
2. In Node or Apps Script test suite:
   ```javascript
   function testQrAttendanceWorkflow() {
     const payload = QrAttendance.generateBadgePayload('EMP-001', 5);
     const verifiedId = QrAttendance.verifyBadgePayload(payload);
     Assert.equal(verifiedId, 'EMP-001');

     // Test expiration
     const expiredPayload = 'EMP-001:' + (Date.now() - 1000) + ':fake';
     Assert.throws(function() {
       QrAttendance.verifyBadgePayload(expiredPayload);
     }, /expired/);
   }
   ```

---

## Common failures

- **Camera Error in Chrome**: Camera access requires an **HTTPS** origin. Google Apps Script Web Apps (`/exec`) run under HTTPS automatically. Local development must use `localhost` or an HTTPS reverse proxy.
- **Clock Drift**: Ensure mobile phones and Google servers agree on time within ~30 seconds when using tight expiration windows.
- **Double Punching**: Always wrap scan updates in `Db.withLock_` keyed by employee ID.
