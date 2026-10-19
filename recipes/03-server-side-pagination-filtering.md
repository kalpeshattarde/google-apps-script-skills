# 03 · Server-side search, filters, sorting and pagination

**Problem.** Loading a 10,000-row sheet into the browser is slow and leaks rows a user should not see. Client-side filters also drift from what the server would allow.

**Recommended solution.** Send a query object; the server reads once, filters, sorts and returns one page plus totals. `Db.query` implements the grammar below.

**Prerequisites.** Recipe 02 setup.

## Query grammar (Db.matches_)

```javascript
{
  search: 'pune',                                 // case-insensitive substring over schema.searchable
  filters: {
    status: 'Active',                             // equals
    plan: ['Monthly', 'Quarterly'],               // any of
    amount: { gte: 5000, lt: 20000 },             // range: eq ne gt gte lt lte
    dueDate: { gte: '2026-10-01', lte: '2026-10-31' }, // yyyy-MM-dd parsed in the project time zone
    city: { contains: 'bengal' }
  },
  sort: { field: 'dueDate', dir: 'asc' },         // empties always last
  page: 1, pageSize: 25                            // pageSize clamped to 1..500
}
```

## Client — `Search.html`

```javascript
let seq = 0; // google.script.run calls can complete out of order
const state = { search: '', filters: {}, sort: { field: 'createdAt', dir: 'desc' }, page: 1, pageSize: 25 };

async function load() {
  const my = ++seq;
  table.classList.add('is-refreshing');
  try {
    const res = await gasRun('records.list', { table: 'Orders', query: state });
    if (my !== seq) return;            // a newer request superseded this one
    renderRows(res.rows);
    pager.textContent = `${(res.page - 1) * res.pageSize + 1}–${Math.min(res.total, res.page * res.pageSize)} of ${res.total}`;
    prev.disabled = res.page <= 1; next.disabled = res.page >= res.pages;
  } catch (err) {
    if (my === seq) UI.toast(err.message, { type: 'danger' });
  } finally {
    table.classList.remove('is-refreshing');
  }
}
searchInput.addEventListener('input', UI.debounce(e => { state.search = e.target.value; state.page = 1; load(); }, 300));
```

## Server — already in `Db.gs`; custom view example in `AppRoutes.gs`

```javascript
APP_ROUTES['orders.overdueHighValue'] = {
  role: 'viewer',
  handler: (p, ctx) => Db.query('Orders', {
    filters: { status: ['Overdue'], amount: { gte: 7999 } },
    sort: { field: 'amount', dir: 'desc' }, page: p.page, pageSize: 50
  }, ctx)
};
```
(Add it inside the `APP_ROUTES` object literal; don't assign at top level from another file.)

## Example
`api('records.list', { table: 'Orders', query: { filters: { status: 'Due' }, page: 2, pageSize: 20 } })`
→ `{ ok: true, data: { rows: [20 items], total: 238, page: 2, pageSize: 20, pages: 12 } }`

## Test
- `tests/backend.test.mjs` → "query searches, filters, sorts and paginates on the server".
- Try an unknown filter field: expect `VALIDATION` ("Unknown filter field").

## Common failures
- **Results flicker/jump:** missing the `seq` guard.
- **Date filter misses a day:** sending `new Date().toISOString()` (UTC) instead of `yyyy-MM-dd`.
- **Hidden fields leak:** mark them `hidden: true` in the schema; Db never returns or filters on them.

## Performance & security
- Each call is a full table scan — fine up to tens of thousands of rows. Above that: pre-aggregate, archive, or move to a database (see the `large-data` mapping).
- Filtering happens after access rules, so row-level security (ownRows) holds for every query.

Docs: [Range.getValues](https://developers.google.com/apps-script/reference/spreadsheet/range) · [google.script.run](https://developers.google.com/apps-script/guides/html/reference/run)
