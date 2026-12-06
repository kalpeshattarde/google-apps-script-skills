# MEMORY — AKcelerateHQ Clinic & Patient Appointment Manager

## Durable Engineering Lessons

1. **Google Apps Script Bridge Function Names**:
   - `shared/kit/core/Api.gs` exposes `function api(action, params)` as the main dispatcher callable from the client.
   - Invoking non-existent function names like `apiDispatcher` causes `Script function not found: apiDispatcher` at runtime in the Apps Script container and in the local preview mock.
   - Always call `google.script.run...api(action, params)`.

2. **Dynamic Preview Connectivity Notice in `localindex.test.mjs`**:
   - `localindex.test.mjs` checks `!document.getElementById('gas-not-connected')` to verify that the local preview is running in connected mode.
   - If an element with `id="gas-not-connected"` exists statically in the HTML (even with `display: none;`), `document.getElementById` returns truthy and fails the test.
   - The disconnected warning element must be dynamically created and prepended to the DOM only when the mock connection check fails.

3. **Schema Field Names vs Request Payload Normalization**:
   - In `SCHEMAS.Patients` and `SCHEMAS.Doctors`, the name field is defined as `fullName`.
   - Client forms or test harnesses may submit `name` or `fullName`.
   - Domain handlers must normalize inputs: `fullName: String(r.fullName || r.name || '').trim()`.
   - On updates (`r.id`), always fetch the existing record first (`Db.get('Patients', r.id)`) and merge to ensure partial updates do not overwrite existing generated codes or non-dirty fields.

4. **Sequential Daily Token Counters per Doctor**:
   - Clinic appointment queues require tokens (`Token #1`, `Token #2`) that reset daily per doctor.
   - Token allocation queries existing appointments for that doctor on the specified date: `const count = Db.all('Appointments').filter(a => a.doctorId === doctorId && toDayString_(a.appointmentDate) === dateStr).length;`.
   - Token string is saved directly as `tokenNumber: 'Token #' + (count + 1)`.

5. **Date Types in Google Apps Script `Db`**:
   - Date fields are parsed into JavaScript `Date` instances.
   - Always format dates using `toDayString_(val)` with `Utilities.formatDate(d, tz_(), 'yyyy-MM-dd')` to ensure local timezone alignment.
   - Client-side code uses `localDate()` to set `<input type="date">` values avoiding UTC day shifts.
