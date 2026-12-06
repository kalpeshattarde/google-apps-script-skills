# 46 · Appointment booking, slot calculation, and double-booking prevention

**Problem.** Service businesses, medical clinics, legal consultants, and private tutors waste hours managing appointment back-and-forth across email and WhatsApp. Manual slot assignment results in double-booking collisions when two clients request the same time slot simultaneously. Furthermore, back-to-back scheduling without turnaround buffers causes specialist fatigue and schedule cascading delays.

**Recommended solution.** Implement a self-service, concurrency-safe appointment booking architecture inside Google Apps Script:

- `BookingService.gs`: Calculates real-time slot availability from staff working hours, consultation duration, and post-appointment turnaround buffers.
- `Double-Booking Lock Guard`: Critical reservation section wrapped in `LockService.getScriptLock(10000)` with in-lock re-verification of slot availability.
- `CalendarApp Two-Way Sync`: Automatically creates Google Calendar invites with client details upon confirmation, and purges calendar events upon cancellation.
- `Self-Service Cancellation`: A 32-character hex cancellation code from `Utilities.getUuid()` (a random UUID; never `Math.random`, which is predictable), shown to the client once, lets them cancel their own booking.
- `Who may call what`: clients get services, staff names, free slots, booking and cancelling with their code; listing all bookings is staff-only and every data function is private (ends with `_`), so no browser can call it directly.

**Prerequisites.** An app project created with `create-app --blueprint services` or standalone sheet. Required scopes: `spreadsheets`, `calendar`, `script.send_mail`.

---

## 1. Schema Design for Scheduling Systems

Add the following entities to `Schemas.gs` or the bound sheet:

```javascript
const SCHEDULING_TABLES = {
  Services: {
    name: 'Services',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'name', type: 'string', required: true },
      { name: 'durationMinutes', type: 'number', required: true },
      { name: 'bufferMinutes', type: 'number', default: 15 },
      { name: 'pricePaise', type: 'number', default: 0 },
      { name: 'description', type: 'string' },
      { name: 'color', type: 'string', default: '#2563eb' },
      { name: 'active', type: 'boolean', default: true }
    ]
  },
  Staff: {
    name: 'Staff',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'name', type: 'string', required: true },
      { name: 'email', type: 'email', required: true },
      { name: 'role', type: 'string' },
      { name: 'workStart', type: 'string', default: '09:00' },
      { name: 'workEnd', type: 'string', default: '17:00' },
      { name: 'active', type: 'boolean', default: true }
    ]
  },
  Bookings: {
    name: 'Bookings',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'serviceId', type: 'ref', table: 'Services', required: true },
      { name: 'staffId', type: 'ref', table: 'Staff', required: true },
      { name: 'clientName', type: 'string', required: true },
      { name: 'clientEmail', type: 'email', required: true },
      { name: 'clientPhone', type: 'string' },
      { name: 'date', type: 'date', required: true },
      { name: 'startTime', type: 'string', required: true },
      { name: 'endTime', type: 'string', required: true },
      { name: 'status', type: 'string', default: 'confirmed' }, // confirmed, cancelled, completed
      { name: 'notes', type: 'string' },
      { name: 'cancellationToken', type: 'string', required: true },
      { name: 'calendarEventId', type: 'string' },
      { name: 'createdAt', type: 'datetime', required: true }
    ]
  }
};
```

---

## 2. Slot Generation & Buffer Math

The slot generator advances through the staff working window in chunks of `duration + bufferMinutes`, testing against busy ranges:

```javascript
function computeAvailableSlots(workStart, workEnd, duration, buffer, busyRanges) {
  const startMin = timeToMinutes(workStart);
  const endMin = timeToMinutes(workEnd);
  const slots = [];
  let cursor = startMin;

  while (cursor + duration <= endMin) {
    const slotEnd = cursor + duration;
    const slotWindowEnd = slotEnd + buffer;

    // Check collision with existing appointments + their buffer
    const conflict = busyRanges.some(b => {
      const bStart = timeToMinutes(b.start);
      const bEnd = timeToMinutes(b.end) + buffer;
      return Math.max(cursor, bStart) < Math.min(slotWindowEnd, bEnd);
    });

    if (!conflict) {
      slots.push({
        start: minutesToTime(cursor),
        end: minutesToTime(slotEnd),
        display: formatTime(cursor) + ' - ' + formatTime(slotEnd)
      });
    }

    cursor += duration + buffer;
  }

  return slots;
}
```

---

## 3. Concurrency Protection with LockService

To prevent race conditions where two clients confirm the same slot at the exact same moment:

```javascript
function reserveSlotAtomic(payload) {
  const lock = LockService.getScriptLock();
  let slot, booking;
  try {
    // 1. Acquire exclusive lock for up to 10 seconds
    lock.waitLock(10000);

    // 2. Recompute the free slots INSIDE the lock; the requested start must be one of them
    //    (this also refuses times outside working hours, in the past or off the slot grid).
    slot = getAvailableSlots_(payload.serviceId, payload.staffId, payload.date)
      .filter(s => s.start === payload.startTime)[0];
    if (!slot) return { status: 'error', message: 'This time is no longer available.' };

    // 3. Commit the row (client text through sanitize_: a leading = + - @ would become a formula)
    booking = { id: BookingService.generateBookingId(payload.date), cancellationToken: BookingService.generateCancellationToken() /* … */ };
    sheet.appendRow([booking.id, /* …, */ payload.date, slot.start, slot.end, 'confirmed', sanitize_(payload.notes), booking.cancellationToken, '', new Date().toISOString()]);
  } finally {
    // 4. Always release the lock in finally
    lock.releaseLock();
  }

  // 5. Calendar AFTER the lock: a slow call never blocks other clients, and a failed row never
  //    leaves an orphan event. Times are wall-clock in the script time zone.
  const tz = Session.getScriptTimeZone();
  const start = Utilities.parseDate(payload.date + 'T' + slot.start, tz, "yyyy-MM-dd'T'HH:mm");
  const end = Utilities.parseDate(payload.date + 'T' + slot.end, tz, "yyyy-MM-dd'T'HH:mm");
  // createEvent(…) → write event.getId() into the row; on failure keep the booking, return calendarSynced: false
  return { status: 'success', booking: booking };
}
```

The complete version is `sharable-app-templates/examples/day-07-appointment-booking/Code.gs` (`bookAppointment_`, `addCalendarEvent_`, `cancelAppointment_`).

**Text, dates and times in the sheet.** Sheets usually turns typed text such as `2026-11-20` or `10:00` into date values (common behaviour; not stated in the Apps Script reference, so the code handles both). Set the date, time and phone columns to plain text (`setNumberFormat('@')`) at setup, and read any `Date` cell back with `Utilities.formatDate(…, spreadsheetTimeZone, 'yyyy-MM-dd' / 'HH:mm')` before comparing — otherwise the overlap check compares a date object's text with "2026-11-20" and never finds a collision.

---

## 4. Production Checklist

1. **Calendar Quotas:** Apps Script's quota page lists 5,000 Calendar events created per day for consumer accounts and 10,000 for Workspace (the same figures as recipe 26 and the kit catalog). Catch CalendarApp errors so the sheet reservation succeeds even when Calendar refuses.
2. **Time Zones:** Build event times with `Utilities.parseDate(date + 'T' + time, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm")`, never `new Date('…')`; read date and time cells that Sheets converted with the spreadsheet's time zone. Keep the script and spreadsheet time zones equal (recipe 08).
3. **Double-Booking Guard:** Never commit a booking without `LockService.getScriptLock(10000)`. Do not make external HTTP requests while holding the lock.
