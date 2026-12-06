# 06 · Client ↔ server calls with success and failure handling

**Problem.** `google.script.run` calls that "hang forever", `null` results, errors that only show in the console, buttons clicked twice, responses arriving out of order.

**Recommended solution.** One promise wrapper (`gasRun`) over one server entry point (`api(action, payload)`) that always returns an envelope `{ ok, data | error }`. Busy states, stale-response guards and optimistic updates on top.

**Prerequisites.** `templates/backend/Api.gs`, `templates/frontend/UiKit.html` (contains `gasRun`).

## Server — `Api.gs` (abridged)

```javascript
function api(action, payload) { return handleRequest_(action, payload); }

function handleRequest_(action, payload) {
  const requestId = Utilities.getUuid().slice(0, 8);
  try {
    const route = getRoute_(action);
    if (!route) throw new AppError('NOT_FOUND', 'Unknown action.');
    const ctx = Auth.context();
    Auth.require(ctx, route.role);
    return { ok: true, data: toClientSafe_(route.handler(payload || {}, ctx)), requestId };
  } catch (err) {
    const known = err instanceof AppError;
    if (!known) Log.error('api', action + ' failed', err, { requestId });
    return { ok: false, requestId, error: {
      code: known ? err.code : 'INTERNAL',
      message: known ? err.message : 'Something went wrong. Reference: ' + requestId, // no internals
      details: known ? toClientSafe_(err.details) : null } };
  } finally { Log.flush(); }
}
```

`toClientSafe_` converts Dates to ISO strings: **google.script.run fails (or the success handler receives `null`) when a return value contains a Date, function or DOM node, even nested.**

## Client — inside UiKit.html

```javascript
function gasRun(action, payload) {
  return new Promise((resolve, reject) => google.script.run
    .withSuccessHandler(res => res && res.ok ? resolve(res.data) : reject(res ? res.error : { code: 'INTERNAL', message: 'Empty response' }))
    .withFailureHandler(err => reject({ code: 'NETWORK', message: err.message })) // thrown errors, timeouts, auth
    .api(action, payload || {}));
}
```

Usage patterns:

```javascript
// 1) Busy button + structured errors
saveBtn.addEventListener('click', () =>
  UI.busy(saveBtn, gasRun('records.update', { table, id, patch }), 'Saving…')
    .then(() => UI.toast('Saved', { type: 'success' }))
    .catch(err => err.code === 'VALIDATION' ? UI.showFieldErrors(form, err.details) : UI.toast(err.message, { type: 'danger' })));

// 2) Ignore stale responses (calls can complete in any order)
let seq = 0;
async function search(q) { const my = ++seq; const res = await gasRun('records.list', { table, query: { search: q } }); if (my === seq) render(res.rows); }

// 3) Optimistic update with rollback
async function toggleActive(row) {
  const before = row.active; row.active = !before; render();
  try { await gasRun('records.update', { table, id: row.id, patch: { active: row.active }, expectedUpdatedAt: row.updatedAt }); }
  catch (err) { row.active = before; render(); UI.toast('Not saved: ' + err.message, { type: 'danger' }); }
}
```

## Scopes
None extra.

## Example
`gasRun('nope')` → rejects `{ code: 'NOT_FOUND', message: 'Unknown action.' }`; a thrown `TypeError` on the server → rejects `{ code: 'INTERNAL', message: 'Something went wrong. Reference: 3f9a1c2b' }` and the stack is in `_Logs`/Executions.

## Test
- `tests/backend.test.mjs` → "api envelope …" (unknown actions, hidden internals).
- In the browser, the mockups' "Fail next call" button exercises every error path in the UI.

## Common failures
| Symptom | Cause |
|---|---|
| Success handler gets `null` | A Date (or other illegal type) in the return value |
| Nothing happens, error in console only | No `withFailureHandler` |
| `google.script.run.myFn is not a function` | Function name ends with `_` (private) or is inside a library |
| Double submissions | Button not disabled while the call runs (use `UI.busy`) |

## Performance & security
- Every top-level function without a trailing underscore is callable by anyone who can load your pages. The single `api()` entry point keeps that surface reviewable.
- Each call is a separate execution (30 simultaneous executions per user): batch where you can.

Docs: [google.script.run](https://developers.google.com/apps-script/guides/html/reference/run) · [Communication](https://developers.google.com/apps-script/guides/html/communication)
