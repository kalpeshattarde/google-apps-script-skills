# 26 · Calendar availability and booking without double-booking

**Problem.** Two clients book the same slot; bookings land an hour off after DST; private calendar event titles leak to clients; a failed sheet write leaves an orphan calendar event.

**Recommended solution.** `templates/data/AppRoutes.gs`: availability = working hours − calendar events − booked rows; booking re-checks clashes **inside the lock**, creates the calendar event, then the row, and deletes the event if the row write fails. Slots are built from wall-clock strings in the project time zone. Busy blocks are sent without titles.

**Prerequisites.** Backend + data templates; `Appointments` schema; scope `https://www.googleapis.com/auth/calendar`. Configure `BOOKING` (calendar id, hours, durations).

## Configure — `AppRoutes.gs`

```javascript
const BOOKING = {
  CALENDAR_ID: '',            // '' = default calendar of the executing account ("Execute as me" → owner)
  OPEN_HOUR: 9, CLOSE_HOUR: 18, SLOT_STEP_MINUTES: 30,
  DURATIONS: { Consultation: 45, 'Follow-up': 30, 'Group session': 60, Assessment: 60 },
  MAX_DAYS_AHEAD: 60
};
```

## Routes
```javascript
api('appointments.range', { from: isoStart, to: isoEnd })            // ≤62 days: { appointments, busy: [{ start, end }] }
api('appointments.availability', { date: '2026-10-20', service: 'Follow-up' })
  // → { duration: 30, timeZone: 'Asia/Kolkata', slots: [{ start, end, label: '2:00 PM', available: true }, …] }
api('appointments.book', { date: '2026-10-20', service: 'Follow-up', start: slot.start, customerName: 'Ravi', notes: '' })
  // → appointment (status Confirmed); CONFLICT if taken in the meantime
```

## Booking core (abridged from `bookAppointment_`)

```javascript
Validate.record(SCHEMAS.Appointments, input, { mode: 'create' });     // fail before touching the calendar
return Db.withLock_(() => {
  const clash = busyIntervals_(input.start, input.end).some(b => input.start < b.end && input.end > b.start);
  if (clash) throw new AppError('CONFLICT', 'Sorry, that slot was just taken. Please pick another time.');
  const event = cal.createEvent(service + ' — ' + name, input.start, input.end, { guests: email, sendInvites: true, description });
  try {
    const record = Db.create('Appointments', input);                   // re-entrant lock
    return Db.setFields('Appointments', record.id, { calendarEventId: event.getId(), status: 'Confirmed' });
  } catch (err) { event.deleteEvent(); throw err; }                      // no orphans
});
```

## Customers booking for themselves
`Appointments.access.ownRows = { field: 'customerEmail', role: 'customer', ops: ['read','write'] }` — the server uses the caller's email; editors may book for others.

## Many calendars (team scheduling)
Use the Advanced Calendar service `Calendar.Freebusy.query({ timeMin, timeMax, items: [{ id }, …] })` to fetch busy blocks for several calendars in one call.

## Example
Calendar has 10:00–11:00 busy → availability shows 10:00 and 10:30 as taken; booking 14:00 twice → second gets `CONFLICT`.

## Test
`tests/backend.test.mjs` → "booking: availability excludes calendar events, prevents double booking, cleans up on failure", "appointments.range … without titles". Mockup: `mockups/calendars/calendar-scheduler.html` (11:00 simulates a race).

## Common failures
| Symptom | Cause |
|---|---|
| Slots shifted by an hour | Adding milliseconds across DST; build from `yyyy-MM-ddTHH:mm` text |
| Invites from the wrong account | "Execute as me" → events created by the owner |
| `Service invoked too many times: calendar` | Events created/day: 5,000 consumer, 10,000 Workspace |

Docs: [CalendarApp](https://developers.google.com/apps-script/reference/calendar/calendar-app) · [Advanced Calendar](https://developers.google.com/apps-script/advanced/calendar)
