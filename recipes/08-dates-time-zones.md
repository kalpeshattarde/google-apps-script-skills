# 08 · Dates and time zones that don't drift

**Problem.** Bookings one hour off, due dates showing the previous day, triggers firing at "random" hours, `google.script.run` returning `null` because of a Date.

**Recommended solution.** One source of truth (`appsscript.json` `timeZone`), parse inputs as wall-clock in that zone, send ISO strings to the client, format for display explicitly.

**Prerequisites.** `templates/backend/Utils.gs`, `Config.gs` (`tz_()`).

## Rules
1. Set `"timeZone": "Asia/Kolkata"` (your zone) in `appsscript.json`. New scripts default to the owner's zone; spreadsheets have their **own** time zone (File → Settings) — keep them equal. The Session reference calls mismatches "a frequent source of scripting bugs".
2. Never `new Date('2026-10-17')` on the server: that is **UTC** midnight.
3. Never return Date objects through google.script.run (it fails); return ISO strings (`toClientSafe_` does this).
4. Triggers use the script time zone unless you call `.inTimezone(tz)`.

## Code (Utils.gs — already in the kit)

```javascript
function parseDateInput_(text) {            // "2026-10-17" or "2026-10-17T09:30" from <input>
  const s = String(text || '').trim();
  const pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) ? "yyyy-MM-dd'T'HH:mm"
    : /^\d{4}-\d{2}-\d{2}$/.test(s) ? 'yyyy-MM-dd' : null;
  if (!pattern) return null;
  const d = Utilities.parseDate(s, Session.getScriptTimeZone(), pattern);
  return isNaN(d.getTime()) ? null : d;
}
function formatDate_(date, pattern, timeZone) {
  return Utilities.formatDate(date, timeZone || Session.getScriptTimeZone(), pattern || 'yyyy-MM-dd HH:mm');
}
```

DST-safe slot generation (from `AppRoutes.gs`): build each slot from text, not by adding milliseconds:

```javascript
for (let m = 9 * 60; m + 30 <= 18 * 60; m += 30) {
  const hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
  const start = parseDateInput_(date + 'T' + hh + ':' + mm);
}
```

Client display:

```javascript
new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
```
Say which zone you show ("Times shown in Asia/Kolkata").

## Example
`parseDateInput_('2026-10-17').toISOString()` → `2026-10-16T18:30:00.000Z` (midnight IST). `formatDate_(that, 'yyyy-MM-dd')` → `2026-10-17`.

## Test
`tests/backend.test.mjs` → "parseDateInput_ uses the project time zone, not UTC". Manually: create a booking at 9:00 and confirm the Calendar event shows 9:00 for a user in the same zone.

## Common failures
| Symptom | Cause |
|---|---|
| Date one day early | UTC parsing of `yyyy-MM-dd` |
| Daily trigger at 3:42 instead of 3:00 | `atHour` runs at a randomized minute within the hour (by design) |
| Times shift twice a year | Adding 3,600,000 ms across DST transitions |
| Sheet shows different time than script logs | Spreadsheet vs script time zone mismatch |

Docs: [Session.getScriptTimeZone](https://developers.google.com/apps-script/reference/base/session) · [Utilities.parseDate/formatDate](https://developers.google.com/apps-script/reference/utilities/utilities) · [ClockTriggerBuilder.inTimezone](https://developers.google.com/apps-script/reference/script/clock-trigger-builder)
