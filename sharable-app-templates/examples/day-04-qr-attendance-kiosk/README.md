# QR Attendance & Mobile Check-In Kiosk — Day 4 Template
**AKcelerateHQ — 30 Apps in 30 Days**

> Category: Human Resources, Campus Operations & Field Attendance  
> License: MIT  
> Runtime: Google Apps Script (V8) + Google Sheets + HTML5 / CSS3 / JavaScript  

---

<!-- >>> TEMPLATE-COPY -->
## Get your own copy

**[📋 Make a copy of QR Attendance & Mobile Check-In Kiosk](https://docs.google.com/spreadsheets/d/YOUR_TEMPLATE_SHEET_ID_HERE/copy)** — a Google Sheet with the app's Apps Script inside, completely free.

Google copies the Sheet together with its Apps Script into your own Google Drive:

1. Open the copy link while signed in to the Google account that should own the app, and click **Make a copy**.
2. In your copy, open the **📱 Attendance Kiosk** menu (wait 5 seconds or reload if not visible yet) → **1-Click Master Auto-Setup**. Allow access when Google asks. *"Google hasn't verified this app"* is expected for your own copy: click **Advanced → Go to … (unsafe)**.
3. Open the kiosk directly inside your sheet via **📱 Menu → Open Kiosk Scanner**, or deploy as a Web App via **Extensions → Apps Script → Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Only myself* or *Anyone within your domain*).

Your copy has its own Sheet, script, and settings. Nothing is shared with the author or other users.
<!-- <<< TEMPLATE-COPY -->

---

## 1. Directory Structure

```text
day-04-qr-attendance-kiosk/
├── Code.gs             # Backend: auto-setup, HMAC badge verification, atomic punch logging
├── Index.html          # Mobile kiosk UI (viewfinder, personal badge countdown, punch log)
├── usersetup.html      # In-app operations manual, anti-proxy architecture & setup walkthrough
├── appsscript.json     # Apps Script manifest with least-privilege OAuth scopes
├── .clasp.json.example # Clasp deployment configuration
├── .claspignore        # Clasp upload filter
├── tests/              # Automated unit tests for HMAC signature verification and geofence math
│   └── test-attendance-qr.mjs
└── README.md           # Documentation, schema reference & security architecture
```

---

## 2. Google Sheets Schema

When **1-Click Master Auto-Setup** executes, it creates and formats these tabs:

### `Attendees`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `ID` | Unique personnel/student ID | `EMP-101` |
| B | `Name` | Full legal or display name | `Alice Smith` |
| C | `Email` | Account or company email | `alice@example.com` |
| D | `Department` | Department or class batch | `Engineering` |
| E | `Role` | Title or designation | `Lead Engineer` |
| F | `Status` | Operational status (`Active`, `On Leave`) | `Active` |
| G | `CreatedAt` | Registration date (YYYY-MM-DD) | `2026-10-01` |

### `Attendance`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `PunchID` | Sequential identifier | `PUNCH-20261027-01` |
| B | `Date` | Punch date (YYYY-MM-DD) | `2026-10-27` |
| C | `AttendeeID` | Foreign key matching `Attendees.ID` | `EMP-101` |
| D | `Name` | Cached attendee name | `Alice Smith` |
| E | `Department` | Cached department | `Engineering` |
| F | `PunchIn` | First arrival time | `09:02 AM` |
| G | `PunchOut` | Final departure time | `06:15 PM` |
| H | `Status` | Punctuality (`On-Time`, `Late`) | `On-Time` |
| I | `GeofenceDist` | GPS distance from campus center | `18m` |

### `_ScanLogs`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `Timestamp` | ISO 8601 audit timestamp | `2026-10-27T03:32:00.000Z` |
| B | `AttendeeID` | Scanned badge ID | `EMP-101` |
| C | `Status` | `ACCEPTED` or `REJECTED` | `ACCEPTED` |
| D | `Message` | Audit message or error reason | `Punched in as On-Time` |
| E | `ClientCoords` | Client geofence tag | `campus_perimeter` |

---

## 3. Anti-Proxy & Security Architecture

1. **Cryptographic HMAC-SHA256 Signatures**:
   - Each badge token is structured as `v1:{attendeeId}:{email}:{expiresAt}:{signature}`.
   - The signature is calculated over `{attendeeId}:{email}:{expiresAt}` using `BADGE_HMAC_SECRET` in Script Properties.
   - Badges cannot be fabricated or modified without the private secret key.
2. **60-Second Dynamic Refresh**:
   - Badges refresh their payload every 60 seconds. Screenshots shared via messaging apps expire in minutes.
3. **LockService Concurrency Protection**:
   - Scans acquire a script lock (`LockService.getScriptLock().tryLock(10000)`) to serialize punch operations.
4. **Offline Queue Buffer**:
   - Field scanners without active internet store punches in `localStorage` and flush upon network reconnection.
