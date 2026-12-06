# 02 · Schema-driven CRUD (create, read, update, delete, bulk)

**Problem.** Every project re-implements the same table logic, each with its own bugs: unvalidated input, formula injection, lost formulas, races between users, row numbers that shift.

**Recommended solution.** Declare tables once in `SCHEMAS`; use `Db.gs` for every read/write and expose it through the single `api()` dispatcher. Validation, access rules, soft delete, optimistic concurrency and batching come for free.

**Prerequisites.** Copy into your project (clasp or the editor): `templates/backend/{Config,Utils,Validate,Auth,Log,Db,Api}.gs` and `templates/data/Schemas.gs`. Run `setupDatabase()` once.

## 1. Declare the table — `Schemas.gs`

```javascript
const SCHEMAS = {
  Members: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['name', 'email', 'city'],
    fields: {
      id: { type: 'id' },
      name: { type: 'string', required: true, max: 120 },
      email: { type: 'email', unique: true },
      phone: { type: 'phone' },
      plan: { type: 'enum', values: ['Monthly', 'Quarterly', 'Annual'], default: 'Monthly' },
      fee: { type: 'money', min: 0 },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true } // presence enables soft delete
    }
  }
};
```

## 2. Call it from the page — `Members.html` (inside `<script>`, after `<?!= include('UiKit'); ?>`)

```javascript
const TABLE = 'Members';
async function loadMembers(search) {
  const res = await gasRun('records.list', { table: TABLE, query: { search, sort: { field: 'name', dir: 'asc' }, page: 1, pageSize: 25 } });
  renderRows(res.rows); // build rows with UI.h(...) — never innerHTML with data
}
async function saveMember(form, existing) {
  UI.clearFieldErrors(form);
  try {
    const data = UI.formData(form);
    const saved = existing
      ? await gasRun('records.update', { table: TABLE, id: existing.id, patch: data, expectedUpdatedAt: existing.updatedAt })
      : await gasRun('records.create', { table: TABLE, record: data });
    UI.toast('Saved ' + saved.name, { type: 'success' });
  } catch (err) {
    if (err.code === 'VALIDATION') UI.showFieldErrors(form, err.details);
    else if (err.code === 'CONFLICT') UI.toast('Someone else changed this record — reloaded.', { type: 'warning' });
    else UI.toast(err.message, { type: 'danger' });
  }
}
async function archiveSelected(ids) {
  if (!(await UI.confirm({ title: 'Archive ' + ids.length + ' members?', confirmText: 'Archive', danger: true }))) return;
  const res = await gasRun('records.bulkDelete', { table: TABLE, ids });
  UI.toast('Archived ' + res.removed, { type: 'success' });
}
```

## 3. Server-side use (jobs, triggers) — no `ctx` means trusted

```javascript
function renewQuarterlyFees_() {
  return Db.updateWhere('Members', m => {
    if (m.plan !== 'Quarterly') return false;
    m.fee = 12999;
  }); // one lock, one block write per contiguous column run, formulas restored
}
```

## Routes available (Api.gs)
`records.list · records.get · records.create · records.update · records.delete · records.bulkUpdate · records.bulkDelete · records.import · records.export · records.schema · records.options`

`records.schema` (`Db.describe`) returns a table's fields — hidden ones left out, server-set ones read-only — with their rules, and what the caller may do (`canWrite`, `canDelete`, `scope` all/own). A page can build its list and form from it: `templates/frontend/RecordsPage.html` does, and `create-app` uses it as the page of an own table. It also names the table's **title field** (`title`): `schema.title`, else a `name` or `title` field, else the first visible text field, else the key.

## Links between tables (`ref`)

A field `{ type: 'ref', ref: 'Customers' }` holds the key of a Customers record (as text):

- `Validate.gs` checks its shape (a letter or digit first, then letters, digits, `_ . : @ + -`; never a formula). `Db` checks, as the server, that the record exists and isn't archived — on `create`, `update`, `bulkUpdate` and per row in `import` (`VALIDATION` with the field's message). A link to a table that isn't in `SCHEMAS` is a `CONFIG` error.
- `records.options` `{ table, search?, limit?, ids? }` → `{ title, items: [{ id, label }], more }`: records by name for a picker (sorted, `search` on the label, `limit` 50 by default, at most 200), or just the `ids` asked for (at most 200), to show links by name. Read access and row rules apply as for `records.list`; archived records are left out.
- `records.schema` passes `ref` on the field. `RecordsPage.html` shows the linked record's name in the list and picks it from a list by name, with a search box once there are more than 100.

## Auto-number fields (`autonumber`)

A field `{ type: 'autonumber', prefix: 'INV-', digits: 4 }` assigns sequential formatted identifiers (e.g. `INV-0001`, `INV-0002`):

- Assigned atomically under `Db.withLock_` by `Db.createMany`, `Db.importRows` and `SampleRows.gs`.
- Gaps from deleted rows are never reused; the high-water mark counter is tracked in Script Properties (`AUTONUMBER_<Table>_<field>`).
- Client-side read-only: ignored on create and update, but validated and searchable on `records.list`.
- Stored as plain text (`@` format in Google Sheets) so leading zeros are preserved.

## Photo and image fields (`image`)

A field `{ type: 'image' }` holds an image reference:

- Stores private `app-image:<id>` (from `Images.gs`) or an external `https://` URL.
- `RecordsPage.html` renders thumbnails in list and card views via `UI.image`, and provides a file picker powered by `UI.prepareImage` client-side downscaling and `images.upload`.
- Adding an `image` field to an own table automatically pulls the `Images.gs` module, `Images` table, Drive permissions, and `IMAGES_FOLDER_ID` into the app plan.

## Scopes
Spreadsheets (+ `userinfo.email` for roles). See `templates/backend/appsscript.json`.

## Example
`api('records.create', { table: 'Members', record: { name: 'Asha', email: 'ASHA@example.com', phone: '98765 43210', role: 'admin' } })`
→ `{ ok: true, data: { id: '…uuid…', name: 'Asha', email: 'asha@example.com', phone: '919876543210', plan: 'Monthly', fee: null, createdAt: '2026-…Z', … } }`
(`role` is dropped: unknown fields are never written.)

## Test
- `node --test tests/backend.test.mjs` (create/update/bulk/unique/row-level tests on fakes).
- In Apps Script: run `setupDatabase()`, then from the browser console of the deployed page: `gasRun('records.list', { table: 'Members' }).then(console.log)`.

## Common failures
| Error code | Meaning | Fix |
|---|---|---|
| `CONFIG` "Column x is missing" | Sheet headers don't match SCHEMAS | Run `setupDatabase()` (adds missing columns, never deletes) |
| `FORBIDDEN` | Role below `access.*` | Add the user to `_Users` with a role |
| `BUSY` | Lock not acquired within 20 s | Retry; look for long-running code holding the script lock |
| `CONFLICT` | `expectedUpdatedAt` stale | Reload the record and re-apply |

## Performance & security
- One table read per call; writes touch only changed cells.
- Access rules are enforced in `Db.access_`, not the UI. Row-level rules: recipe 24.
- Never call `LockService` directly inside `Db.withLock_` — its `releaseLock()` would end the outer critical section.
