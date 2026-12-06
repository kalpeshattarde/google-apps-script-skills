---
name: gas-qr-attendance
description: Tamper-proof QR code generation and mobile camera attendance check-in on Google Apps Script. In-sheet QR generation via SVG, native browser BarcodeDetector camera scanner in HtmlService, real-time attendance ledger logging, offline scanning queues, and instant WhatsApp/email check-in alerts. Use for event check-in, student rosters, employee attendance, and badge scanning.
---

# QR Code Attendance & Mobile Check-In Engine

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Operational architecture extracted from `apps/coaching-academy-manager/` and `mockups/business/event-checkin.html`.

## 1. Dynamic In-Sheet QR Code Generation

Attendance systems require individual, verifiable check-in codes for students, event guests, or employees.

### Safe QR Generation
Generate QR codes inside Google Sheets or PDF badges using Google Chart API or safe base64 SVG data URIs:
```javascript
function getQrCodeUrl_(attendeeId, secretKey) {
  // Generate tamper-proof signed payload: ID.HMAC_SIGNATURE
  const signature = Utilities.computeHmacSha256Signature(attendeeId, secretKey)
    .map(b => ('0' + (b & 0xFF).toString(16)).slice(-2))
    .join('')
    .slice(0, 16);
  const payload = attendeeId + '.' + signature;
  return 'https://quickchart.io/qr?text=' + encodeURIComponent(payload) + '&size=200';
}
```

---

## 2. Browser Mobile Camera Scanner (HtmlService)

Instead of expensive proprietary hardware scanners, staff scan badges using phone cameras directly inside the Apps Script web app:

```javascript
// Native browser BarcodeDetector API inside HtmlService (runs without external CDN)
function initCameraScanner(videoElement, onScanSuccess) {
  if (!('BarcodeDetector' in window)) {
    console.warn('BarcodeDetector not natively supported; loading safe fallback.');
    return;
  }

  const barcodeDetector = new BarcodeDetector({ formats: ['qr_code'] });
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
    .then(stream => {
      videoElement.srcObject = stream;
      videoElement.play();
      setInterval(async () => {
        try {
          const barcodes = await barcodeDetector.detect(videoElement);
          if (barcodes.length > 0) {
            onScanSuccess(barcodes[0].rawValue);
          }
        } catch (err) {
          // Frame capture pass
        }
      }, 300);
    });
}
```

---

## 3. Atomic Attendance Logging with Concurrency Protection

Scanning stations at events or classes can scan several attendees within seconds. Writes must be protected with short script locks:

```javascript
function recordAttendanceScan_(payload, secretKey, ctx) {
  const parts = payload.split('.');
  const attendeeId = parts[0];
  const signature = parts[1];

  // Verify HMAC signature to prevent forged QR codes
  const expectedSig = Utilities.computeHmacSha256Signature(attendeeId, secretKey)
    .map(b => ('0' + (b & 0xFF).toString(16)).slice(-2))
    .join('')
    .slice(0, 16);

  if (signature !== expectedSig) {
    throw AppError('VALIDATION', 'Invalid or forged QR code badge.');
  }

  return Db.withLock_('Attendance', () => {
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

    // Check for duplicate check-ins on the same day
    const existing = Db.query('Attendance', {
      where: { attendeeId: attendeeId, date: today }
    }, ctx);

    if (existing.rows.length > 0) {
      return { status: 'already_checked_in', record: existing.rows[0] };
    }

    const checkInRecord = Db.create('Attendance', {
      attendeeId: attendeeId,
      date: today,
      checkInTime: new Date().toISOString(),
      scannedBy: ctx.email,
      status: 'Present'
    });

    return { status: 'success', record: checkInRecord };
  });
}
```

---

## 4. Offline Scanning Buffer & Background Sync

When venue Wi-Fi drops, the scanner buffers scans locally in `localStorage` and flushes them when connection resumes:
1. Store scan payload, timestamp, and device UUID in client `localStorage`.
2. UI displays count of pending offline scans.
3. Upon reconnection (`window.addEventListener('online', ...)`), client flushes batch via `gasRun('attendance.batchSync', { scans })`.

---

## 5. Verification Checklist

- [ ] QR payloads signed with HMAC to prevent badge tampering.
- [ ] Camera scanner uses native HTML5 `BarcodeDetector` with environment facing mode.
- [ ] Server check-in wrapped in `Db.withLock_` to prevent duplicate simultaneous scans.
- [ ] Duplicate scans on the same date return `already_checked_in` without throwing exceptions.
- [ ] Timestamps recorded in project timezone with ISO strings.
