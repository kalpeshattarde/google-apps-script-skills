# MEMORY — AKcelerateHQ Gym & Studio Membership Manager

## Durable Engineering Lessons

1. **Date Types in Google Apps Script `Db`**:
   - Fields defined with `{ type: 'date' }` in `SCHEMAS` are parsed by `Validate.field` into JavaScript `Date` instances.
   - When written and read back via `Db.all()`, `toClientSafe_` serializes `Date` instances as UTC ISO strings (`'2026-11-12T18:30:00.000Z'`).
   - Taking `.slice(0, 10)` on an ISO string gives the UTC calendar date, which differs from the local date in timezones ahead of UTC (e.g. `Asia/Kolkata` is UTC+05:30).
   - **Solution**: Always use a helper like `toDayString_(val)` that parses the value with `Utilities.formatDate(d, tz_(), 'yyyy-MM-dd')` to ensure local timezone alignment.

2. **Template Literal Escapes in Code Generation**:
   - When generating code with template literals that contains `.join('\n')`, the `\n` is evaluated by the outer template string and turns into a literal newline, resulting in broken syntax in the generated file.
   - **Solution**: Use `String.fromCharCode(10)` or carefully double-escape `\\\\n` when generating code from scripts.

3. **Calendar Date Inputs in `Index.html`**:
   - `npm run validate` enforces that `Index.html` must not use `new Date().toISOString().substring(0, 10)` for default calendar inputs because `toISOString()` returns the UTC day.
   - **Solution**: Use a client-side `localDate()` helper that formats `d.getFullYear()`, `d.getMonth() + 1`, and `d.getDate()`.
