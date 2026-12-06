/**
 * Http.gs — UrlFetchApp wrapper with retries that are actually safe.
 *
 * Fixes vs. the original HttpClient:
 *  - 4xx responses (except 408/429) are NOT retried. The original threw inside
 *    its own try/catch and retried 400/401/404 three times.
 *  - Retry-After is honoured (seconds form) for 429/503.
 *  - No sleep after the final attempt; total sleep is capped.
 *  - contentType is set only when there is a payload.
 *  - Errors carry status and a truncated body, never request headers (tokens).
 *
 * Quotas (2026-10-17): URL Fetch calls 20,000/day consumer, 100,000/day
 * Workspace; 50 MB response; 2 KB URL; 100 headers. Each fetch blocks the
 * execution, so budget it against the 6-minute runtime.
 */
const HTTP_RETRYABLE = [408, 429, 500, 502, 503, 504, 529]; // 529 = Anthropic "overloaded_error"

/**
 * A factory, not `class HttpError extends AppError`: a top-level `extends`
 * runs at load time and fails if this file loads before Utils.gs
 * (all .gs files share one global scope, evaluated in file order).
 */
function httpError_(status, message, body) {
  const err = new AppError(status === 429 ? 'RATE_LIMIT' : 'UPSTREAM', message, { status: status, body: body });
  err.status = status;
  return err;
}

const Http = {
  /**
   * @param {string} url
   * @param {{method?:string, headers?:Object, payload?:(Object|string), contentType?:string,
   *          maxAttempts?:number, maxSleepMs?:number, idempotent?:boolean}} options
   *   idempotent defaults to true for GET/PUT/DELETE/HEAD, false for POST/PATCH.
   *   Non-idempotent requests are retried only on 429 (request was rejected,
   *   not processed) and network errors before a response.
   * @return {{status:number, headers:Object, text:string, json:*}}
   */
  request: function (url, options) {
    const o = options || {};
    const method = String(o.method || 'get').toLowerCase();
    const idempotent = o.idempotent !== undefined ? o.idempotent : ['get', 'put', 'delete', 'head'].indexOf(method) !== -1;
    const maxAttempts = o.maxAttempts || 4;
    const maxSleepMs = o.maxSleepMs || 20000;

    const params = { method: method, headers: o.headers || {}, muteHttpExceptions: true, followRedirects: true };
    if (o.payload !== undefined && o.payload !== null) {
      const isObject = typeof o.payload === 'object' && !(o.payload.getBytes); // Blob passes through
      params.payload = isObject && (o.contentType || 'application/json') === 'application/json' ? JSON.stringify(o.payload) : o.payload;
      params.contentType = o.contentType || 'application/json';
    }

    let slept = 0;
    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let res;
      try {
        res = UrlFetchApp.fetch(url, params);
      } catch (networkErr) {
        // DNS failure, timeout, connection reset: no HTTP status available.
        lastError = httpError_(0, 'Network error calling ' + this.host_(url) + ': ' + networkErr.message, null);
        if (attempt === maxAttempts) break;
        slept += this.sleep_(attempt, null, maxSleepMs - slept);
        if (slept >= maxSleepMs) break;
        continue;
      }

      const status = res.getResponseCode();
      const text = res.getContentText();
      if (status >= 200 && status < 300) {
        return { status: status, headers: res.getAllHeaders(), text: text, json: safeJsonParse_(text, null) };
      }

      lastError = httpError_(status, 'HTTP ' + status + ' from ' + this.host_(url), text.slice(0, 1000));
      const retryable = HTTP_RETRYABLE.indexOf(status) !== -1 && (idempotent || status === 429);
      if (!retryable || attempt === maxAttempts) break;
      const headers = res.getAllHeaders();
      slept += this.sleep_(attempt, headers['Retry-After'] || headers['retry-after'], maxSleepMs - slept);
      if (slept >= maxSleepMs) break;
    }
    throw lastError;
  },

  /** request() and return parsed JSON (throws UPSTREAM if the body is not JSON). */
  json: function (url, options) {
    const res = this.request(url, options);
    if (res.json === null && res.text) throw httpError_(res.status, 'Expected JSON from ' + this.host_(url), res.text.slice(0, 300));
    return res.json;
  },

  /**
   * Parallel requests via UrlFetchApp.fetchAll. One result per request, in
   * order; failures are returned, not thrown. No retries — retry the failed
   * subset yourself if needed.
   * @param {Array<{url:string, method?:string, headers?:Object, payload?:*, id?:string}>} requests
   */
  all: function (requests) {
    const params = requests.map(r => {
      const p = { url: r.url, method: r.method || 'get', headers: r.headers || {}, muteHttpExceptions: true };
      if (r.payload !== undefined && r.payload !== null) {
        p.payload = typeof r.payload === 'object' ? JSON.stringify(r.payload) : r.payload;
        p.contentType = r.contentType || 'application/json';
      }
      return p;
    });
    return UrlFetchApp.fetchAll(params).map((res, i) => {
      const status = res.getResponseCode();
      const text = res.getContentText();
      return {
        id: requests[i].id !== undefined ? requests[i].id : i,
        ok: status >= 200 && status < 300,
        status: status,
        json: safeJsonParse_(text, null),
        text: text.length > 2000 ? text.slice(0, 2000) : text
      };
    });
  },

  /**
   * Generic cursor pagination with a time budget.
   * @param {function(string|null): {items: Array, next: (string|null)}} fetchPage
   * @param {{deadline?: number, maxPages?: number}} opts deadline = epoch ms
   * @return {{items: Array, next: (string|null), complete: boolean}}
   *   Persist `next` and resume later when complete is false.
   */
  paginate: function (fetchPage, opts) {
    const o = opts || {};
    const items = [];
    let cursor = o.cursor || null;
    for (let page = 0; page < (o.maxPages || 1000); page++) {
      if (o.deadline && Date.now() > o.deadline) return { items: items, next: cursor, complete: false };
      const res = fetchPage(cursor);
      Array.prototype.push.apply(items, res.items || []);
      cursor = res.next || null;
      if (!cursor) return { items: items, next: null, complete: true };
    }
    return { items: items, next: cursor, complete: false };
  },

  sleep_: function (attempt, retryAfter, remainingMs) {
    let ms = Math.min(16000, 1000 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 400);
    const ra = parseInt(retryAfter, 10);
    if (isFinite(ra) && ra > 0) ms = Math.max(ms, ra * 1000);
    ms = Math.max(0, Math.min(ms, remainingMs));
    if (ms > 0) Utilities.sleep(ms);
    return ms || 1;
  },

  host_: function (url) {
    const m = /^https?:\/\/([^/?#]+)/i.exec(String(url));
    return m ? m[1] : 'remote host';
  }
};
