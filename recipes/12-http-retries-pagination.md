# 12 · External APIs: retries, rate limits, pagination

**Problem.** 429/503 errors kill jobs; naive retry loops retry 400/401/404 forever or double-charge on POST retries; paginated syncs run past 6 minutes.

**Recommended solution.** `templates/backend/Http.gs`: retry only 408/429/5xx/529 (and network errors) with exponential back-off + jitter and `Retry-After`; never retry non-idempotent POSTs except on 429; cap total sleep; paginate with a deadline and a resumable cursor.

**Prerequisites.** Scope `https://www.googleapis.com/auth/script.external_request`. API keys in Script Properties.

## Single request

```javascript
const data = Http.json('https://api.example.com/v1/customers?limit=100', {
  headers: { Authorization: 'Bearer ' + getSecret_('EXAMPLE_TOKEN') }
}); // GET: retried on 408/429/5xx; 4xx throws immediately (code 'UPSTREAM', details.status)
```

```javascript
// POST that creates something: NOT retried on 5xx (could duplicate), retried on 429 only
Http.json('https://api.example.com/v1/orders', { method: 'post', payload: { amount: 50000 }, headers: auth });
// Safe-to-retry POST (e.g. an LLM call or an endpoint with idempotency keys):
Http.json(url, { method: 'post', payload, headers: Object.assign({ 'Idempotency-Key': rowId }, auth), idempotent: true });
```

## Paginated sync with a deadline (resume next run)

```javascript
function syncContacts() {
  const props = PropertiesService.getScriptProperties();
  const deadline = Date.now() + 4 * 60 * 1000;
  const res = Http.paginate(cursor => {
    const page = Http.json('https://api.example.com/v1/contacts?limit=100' + (cursor ? '&after=' + encodeURIComponent(cursor) : ''), { headers: auth });
    return { items: page.results, next: page.paging && page.paging.next ? page.paging.next.after : null };
  }, { deadline: deadline, cursor: props.getProperty('CONTACTS_CURSOR') });
  upsertContacts_(res.items);                                   // batched writes (Db.importRows or updateWhere)
  if (res.complete) props.deleteProperty('CONTACTS_CURSOR'); else props.setProperty('CONTACTS_CURSOR', res.next);
}
```

## Parallel calls

```javascript
const results = Http.all(ids.map(id => ({ id, url: base + '/items/' + id, headers: auth })));
const failed = results.filter(r => !r.ok);   // fetchAll returns per-request results; retry the subset if needed
```
No documented maximum batch size for `fetchAll` — keep batches modest (tens).

## Example
API returns 503 twice with `Retry-After: 3`, then 200 → 3 calls, ~6 s of sleep, data returned. API returns 404 → 1 call, throws `{ code: 'UPSTREAM', details: { status: 404, body: '…' } }`.

## Test
`tests/backend.test.mjs` → "Http does not retry 4xx, retries 503…", "Http.paginate stops at the deadline…".

## Common failures
- Retrying 401/403 instead of fixing credentials.
- Logging full request headers (tokens) — Http.gs never puts headers in errors; Log redacts keys named like token/secret/authorization.
- `contentType: 'application/json'` on GET with no body (harmless but noisy) — Http.gs only sets it with a payload.

## Limits
URL Fetch: 20,000/day consumer, 100,000/day Workspace; 50 MB response; 2 KB URL; 100 headers (8 KB). Each fetch blocks the execution (6-minute budget).

Docs: [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app) · [Quotas](https://developers.google.com/apps-script/guides/services/quotas)
