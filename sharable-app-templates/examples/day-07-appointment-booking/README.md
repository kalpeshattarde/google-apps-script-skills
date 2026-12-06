# Appointment Booking & Slot Scheduling Hub — Day 7 Template
**AKcelerateHQ — 30 Apps in 30 Days**

> Category: Professional Services, Health & Wellness, Consultations, Scheduling  
> License: MIT  
> Runtime: Google Apps Script (V8) + Google Sheets + Google Calendar + HTML5 / CSS3 / JavaScript  

---

<!-- >>> TEMPLATE-COPY -->
## Get your own copy

**[📋 Make a copy of Appointment Booking & Slot Scheduling Hub](https://docs.google.com/spreadsheets/d/YOUR_TEMPLATE_SHEET_ID_HERE/copy)** — a Google Sheet with the app's Apps Script inside, completely free.

Google copies the Sheet together with its Apps Script into your own Google Drive:

1. Open the copy link while signed in to the Google account that should own the app, and click **Make a copy**.
2. In your copy, open the **📅 Appointment Hub** menu (wait 5 seconds or reload if not visible yet) → **1-Click Master Auto-Setup**. Allow access when Google asks. *"Google hasn't verified this app"* is expected for your own copy: click **Advanced → Go to … (unsafe)**.
3. Open the booking portal directly inside your sheet via **📅 Menu → Open Booking Portal**, or deploy as a Web App via **Extensions → Apps Script → Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Anyone*).

Your copy has its own Sheet, script, and settings. Nothing is shared with the author or other users.

> **Who can do what (checked on the server).** Clients — anyone with the web app link — see services, staff names and free slots, book a free slot, and cancel **their** booking with its booking number and the cancellation code shown once after booking. Staff — the owner on the web app, or an editor of the sheet in the in-sheet portal — can also list all bookings and run the setup. No function that returns other people's bookings can be called from a browser. Nothing is emailed: tell clients to keep the code (or add your own confirmation email).
<!-- <<< TEMPLATE-COPY -->

---

## 1. Directory Structure

```text
day-07-appointment-booking/
├── Code.gs             # Backend: auto-setup, slot calculation, LockService guard, CalendarApp sync
├── BookingService.gs   # Pure slot generation engine, buffer calculation, and interval overlap logic
├── Index.html          # Responsive client-facing multi-step booking wizard (zero innerHTML)
├── usersetup.html      # Operations manual & setup guide (concurrency architecture & slot math)
├── appsscript.json     # Apps Script manifest with least-privilege OAuth scopes
├── .clasp.json.example # Clasp deployment configuration
├── .claspignore        # Clasp upload filter
├── tests/              # Automated unit tests for slot math and intervals
│   └── test-booking-math.mjs
└── README.md           # Documentation, schema reference & business logic guide
```

---

## 2. Google Sheets Schema

When **1-Click Master Auto-Setup** executes, it creates and formats these 4 tabs:

### `Services`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Unique service identifier | `SRV-01` |
| B | `name` | Service title | `Strategy & Architecture Consultation` |
| C | `durationMinutes` | Duration in minutes | `45` |
| D | `bufferMinutes` | Buffer time after session | `15` |
| E | `pricePaise` | Price in integer currency subunits | `500000` |
| F | `description` | Public service overview | `Comprehensive system review and architecture roadmap.` |
| G | `color` | Brand badge hex code | `#2563eb` |
| H | `active` | Availability flag (`TRUE`/`FALSE`) | `TRUE` |

### `Staff`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Staff member identifier | `STF-01` |
| B | `name` | Specialist full name | `Dr. Sarah Chen` |
| C | `email` | Specialist email (staff only; never sent to clients) | `sarah.chen@example.com` |
| D | `role` | Professional title | `Principal Architect` |
| E | `workStart` | Shift start time (24h) | `09:00` |
| F | `workEnd` | Shift end time (24h) | `17:00` |
| G | `active` | Active scheduling flag (`TRUE`/`FALSE`) | `TRUE` |

### `Bookings`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `id` | Unique booking tracking ID | `BK-20261114-A8F2` |
| B | `serviceId` | Foreign key to `Services.id` | `SRV-01` |
| C | `staffId` | Foreign key to `Staff.id` | `STF-01` |
| D | `clientName` | Client full name | `Jane Doe` |
| E | `clientEmail` | Client email address | `jane.doe@example.com` |
| F | `clientPhone` | Contact phone number | `+15551234567` |
| G | `date` | Appointment date (`YYYY-MM-DD`) | `2026-11-14` |
| H | `startTime` | Slot start time (`HH:MM`) | `10:00` |
| I | `endTime` | Slot end time (`HH:MM`) | `10:45` |
| J | `status` | Booking state (`confirmed`, `cancelled`) | `confirmed` |
| K | `notes` | Client session notes | `Initial architectural overview` |
| L | `cancellationToken` | 32-character hex cancellation code from `Utilities.getUuid()` (whoever holds it can cancel) | `f6b09e227a0a4eb4af3b56734334574c` |
| M | `calendarEventId` | Google Calendar event ID | `_60r30c1g60o30c1g60o30c1g60` |
| N | `createdAt` | ISO timestamp of booking | `2026-11-13T17:30:00.000Z` |

### `Settings`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `key` | Configuration key | `COMPANY_NAME` |
| B | `value` | Setting value | `Apex Technical Advisors` |
| C | `description` | Explanation of configuration | `Business title on booking portal` |

---

## 3. Concurrency Protection & Double-Booking Prevention

Race conditions occur when two clients simultaneously attempt to book the same time slot:
1. `LockService.getScriptLock().waitLock(10000)` acquires an exclusive write lock.
2. Inside the lock, `BookingService.intervalsOverlap()` re-verifies that no existing booking occupies the selected interval (accounting for duration and buffer).
3. The requested start must be one of the free slots the server computes **inside the lock** (so a crafted call cannot book outside working hours, in the past or over another booking); the row is then written and the lock released in a `finally` block.
4. After the lock, a Calendar event is added to the owner's default calendar (when `CALENDAR_SYNC` is `TRUE`; no guests, no email) and its id written to the row. If Calendar fails, the booking stays and the reply says `calendarSynced: false`; a failed row write never leaves an orphan event.
5. Dates and times are wall-clock values in the script time zone. The date and time columns are plain text (set at setup), and cells that Sheets already turned into dates are read back by type, so the overlap check always compares like with like.
