# 19 · Error handling and logging utilities

**Problem.** `Logger.log` lines vanish, errors leak stack traces to users, secrets end up in log sheets, and a log sheet with 200,000 rows slows the whole spreadsheet.

**Recommended solution.** A typed `AppError` for expected failures, an `api()` envelope that hides unexpected internals behind a reference id, and `Log.gs`: structured `console.*` output (Executions page / Cloud Logging) plus a capped, redacted `_Logs` sheet flushed once per request.

**Prerequisites.** `templates/backend/{Utils,Log,Api}.gs`. Manifest `"exceptionLogging": "STACKDRIVER"`.

## Throwing and catching

```javascript
// Expected problems: throw AppError with a stable code the UI can branch on.
if (!rec) throw new AppError('NOT_FOUND', 'Customer not found.');
if (stock < qty) throw new AppError('VALIDATION', 'Only ' + stock + ' left.', { quantity: 'Too many' });
// Codes used: VALIDATION NOT_FOUND FORBIDDEN CONFLICT CONFIG RATE_LIMIT UPSTREAM BUSY INTERNAL

// Unexpected problems: let them throw. handleRequest_ logs the stack and returns
// { ok:false, error:{ code:'INTERNAL', message:'Something went wrong… Reference: 1a2b3c4d' } }
```

## Logging

```javascript
Log.info('payments', 'Reminder batch sent', { count: 20, jobId });
Log.warn('whatsapp', 'Template fell back to email', { template: 'payment_due' });
Log.error('jobs', 'syncCalendar failed', err, { attempt: 2 });
Log.flush();   // api() and trigger entry points do this in finally{}
```
- Keys matching `token|secret|password|authorization|api_key|signature|cookie` are replaced with `[REDACTED]` (nested too).
- Each entry is also `console.log/warn/error`'d as an object (searchable in Cloud Logging).
- The sheet is capped at `APP.LOG_MAX_ROWS` (5,000), pruned only when 500 rows over the cap.
- User emails are **not** logged unless `APP.LOG_USER_EMAIL` is true (privacy).

## Trigger entry points: always flush

```javascript
function nightlySync() {
  try { /* work */ }
  catch (err) { Log.error('nightly', 'Sync failed', err); throw err; } // rethrow so Google's failure email fires
  finally { Log.flush(); }
}
```

## Where to look
| Need | Place |
|---|---|
| Quick debugging while running from the editor | Execution log (short-lived) |
| History of all runs, failures, durations | Executions page (Apps Script dashboard) |
| Full search, retention, alerts | Cloud Logging (needs a standard Cloud project) |
| In-app view for admins | `_Logs` sheet via `api('logs.recent')` (log monitor mockup) |
| Trigger failures | Email "Summary of failures for Apps Script" to the trigger owner |

## Example
A thrown `TypeError` in a route → user sees "Something went wrong on the server. Reference: 7f3a91c2"; `_Logs` has `ERROR | api | records.update failed | {"error":"…","stack":"…","requestId":"7f3a91c2"}`.

## Test
`tests/backend.test.mjs` → "api envelope …" (no leak), "Log redacts secrets and caps the sheet".

## Common failures
- Swallowing errors in triggers (no rethrow) → no failure email, silent breakage.
- Logging whole webhook payloads with personal data; log ids, not contents.
- `appendRow` per log line on hot paths: buffer and flush once (Log.gs does).

Docs: [Logging](https://developers.google.com/apps-script/guides/logging)
