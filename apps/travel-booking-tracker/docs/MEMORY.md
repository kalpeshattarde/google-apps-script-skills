# Architecture & System Memory: travel-booking-tracker

## Core Conventions
- **App ID**: `travel-booking-tracker`
- **Product Name**: `AKcelerateHQ Travel Enquiry & Booking Tracker`
- **Menu Label**: `Travel Bookings`
- **Primary Color**: `#0284c7` (Mediterranean Sky Blue)
- **App Prefix**: `TRP-ENQ` (Enquiries), `QT` (Quotations), `BKG` (Bookings)

## Technical Learnings & Patterns
1. **HTML5 Form Constraint Validation**: Form fields defined with `type: 'select'` and `required: true` will block the `onsubmit` event via native HTML validation if the options do not include the selected value or if the value is empty. All options in select dropdowns must match backend schema enum values.
2. **CDP Viewport Resizing**: Use `await p.viewport(width, height, isMobile)` on the CDP page object rather than executing custom window resize scripts.
3. **Array Equality across VM Realms**: In Node.js `node:vm` testing with `loadGs`, arrays returned from sandbox contexts are not instances of host `Array`. Use `.length` or individual element assertions rather than `assert.deepEqual([], [])`.
4. **Digest Trigger Lease**: `travelDailyDigest_` uses `PropertiesService` daily string key `LEASE_TRAVEL_DIGEST` and 5-second `LockService.getScriptLock()` to prevent concurrent trigger executions.
