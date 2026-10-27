---
name: gas-booking-calendar-templates
description: Self-service appointment booking and calendar synchronization templates for Google Apps Script: conflict-free slot availability calculation via CalendarApp, buffer windows, Google Meet generation, confirmation emails, and automated reminder triggers.
---

# Appointment Booking & Calendar Synchronization Templates

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Concurrency: [recipes/09-locks-concurrency.md](../../recipes/09-locks-concurrency.md). Email delivery: [recipes/16-email-whatsapp-messaging.md](../../recipes/16-email-whatsapp-messaging.md). Sharable templates: `skills/gas-sharable-app-templates/SKILL.md`.

Use this skill when building self-service appointment scheduling web apps, client intake tools, and calendar reservation templates in Google Apps Script that check live availability, prevent double bookings, and sync with Google Calendar.

Reference engine: `templates/sharable-app-templates/core/CalendarBookingEngine.gs`.

---

## 1. Booking Architecture & Workflow

```mermaid
flowchart TD
    Client["Client Selects Date"] --> Fetch["google.script.run.getSlots(date)"]
    Fetch --> CalScan["CalendarApp.getEvents(startOfDay, endOfDay)"]
    CalScan --> FreeSlots["Calculate Non-Overlapping Slots<br/>(+ Buffer Minutes)"]
    FreeSlots --> ClientView["Render Open Time Chips"]
    
    ClientView --> Select["Client Selects Slot & Submits"]
    Select --> Lock["LockService.getScriptLock()"]
    Lock --> CheckClash{"Slot Still Free?"}
    
    CheckClash -- "No" --> Reject["Prompt: Slot Taken, Pick Another"]
    CheckClash -- "Yes" --> CreateEvent["cal.createEvent(Meet Link, Guest)"]
    CreateEvent --> LogSheet["Append Row to Appointments Tab"]
    LogSheet --> EmailConfirm["Send Confirmation + .ics File"]
    EmailConfirm --> ReleaseLock["Release Lock"]
```

---

## 2. Calculating Available Time Slots

Never calculate available slots purely against spreadsheet records; always check the host's actual Google Calendar to catch personal conflicts, doctor visits, and company holidays.

Use `CalendarBookingEngine.getAvailableSlots(calendarId, dateStr, options)`:

```javascript
function getOpenSlotsForDate(dateStr) {
  var calendarId = PropertiesService.getScriptProperties().getProperty('BOOKING_CALENDAR_ID');
  
  return CalendarBookingEngine.getAvailableSlots(calendarId, dateStr, {
    startHour: 10,        // 10:00 AM
    endHour: 18,          // 6:00 PM
    slotMinutes: 45,      // 45-minute sessions
    bufferMinutes: 15,    // 15-minute buffer between meetings
    timeZone: 'Asia/Kolkata'
  });
}
```

---

## 3. Concurrency Protection & Double-Booking Prevention

When multiple clients view the same booking page at the same time, two people may click "14:00" simultaneously. Concurrency locking prevents double bookings:

```javascript
function bookAppointment(bookingPayload) {
  var calendarId = PropertiesService.getScriptProperties().getProperty('BOOKING_CALENDAR_ID');

  var result = CalendarBookingEngine.createBooking(calendarId, {
    name: bookingPayload.fullName,
    email: bookingPayload.email,
    phone: bookingPayload.phone,
    startIso: bookingPayload.startIso,
    endIso: bookingPayload.endIso,
    notes: bookingPayload.notes
  }, {
    eventTitle: 'Consultation: ' + bookingPayload.fullName,
    sheetName: 'Appointments',
    sendInvites: true
  });

  if (!result.success) {
    throw new Error(result.error);
  }

  // Send branded confirmation email
  sendConfirmationEmail_(bookingPayload, result);

  return result;
}
```

---

## 4. Automated Reminders & Cancellation Links

### Cancellation Tokens

Generate an unguessable UUID token (`Utilities.getUuid()`) stored in Column I of the `Appointments` tab. Embed the cancellation link in confirmation emails:

```text
https://script.google.com/macros/s/<ID>/exec?action=cancel_booking&token=<TOKEN>
```

When clicked, verify the token against Column I, delete the Google Calendar event (`cal.getEventById(eventId).deleteEvent()`), update status to `CANCELLED`, and free the slot.

### 24-Hour & 1-Hour Reminder Triggers

Schedule an hourly time-driven trigger to send reminders to attendees:

```javascript
function sendUpcomingReminders() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Appointments');
  var data = sheet.getDataRange().getValues();
  var now = Date.now();
  var ONE_DAY_MS = 24 * 3600 * 1000;

  for (var i = 1; i < data.length; i++) {
    var status = data[i][9]; // Column J: Status
    var eventDate = new Date(data[i][1] + 'T' + data[i][2]).getTime();
    var diff = eventDate - now;

    // Send 24h reminder if within 23-25 hours
    if (status === 'CONFIRMED' && diff > 23 * 3600 * 1000 && diff < 25 * 3600 * 1000) {
      sendEmailReminder_(data[i]);
    }
  }
}
```

