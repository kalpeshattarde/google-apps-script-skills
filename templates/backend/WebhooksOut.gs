/**
 * WebhooksOut.gs — Outbound webhook dispatcher with HMAC signatures and retry resilience.
 *
 * Emits signed HTTP POST webhooks to registered third-party URLs (Zapier, Make, n8n,
 * custom client backends) when domain events fire on the EventBus.
 *
 * Features:
 *  - HMAC-SHA256 signature in X-Signature-256 header for payload authenticity.
 *  - Delivery tracking: logs delivery timestamp, failure counters, and last error.
 *  - Automatic circuit breaker: deactivates endpoint after 10 consecutive failures.
 *  - Standard envelope: { id, event, timestamp, data }.
 */

const WEBHOOK_SUBSCRIPTIONS_TABLE = 'WebhookSubscriptions';

const WebhooksOut = {
  /**
   * Dispatches an event to all matching active webhook subscriptions.
   *
   * @param {string} eventName name of the event e.g. 'ticket.created'
   * @param {Object} data event payload
   * @param {{email?: string, role?: string}} ctx
   * @return {{dispatched: number, failed: number}}
   */
  dispatch: function (eventName, data, ctx) {
    if (typeof SCHEMAS === 'undefined' || !SCHEMAS[WEBHOOK_SUBSCRIPTIONS_TABLE]) {
      return { dispatched: 0, failed: 0 };
    }

    const subsResult = Db.query(WEBHOOK_SUBSCRIPTIONS_TABLE, {
      filters: { active: true },
      pageSize: 100
    }, ctx);

    const subscriptions = subsResult.rows || [];
    let dispatched = 0;
    let failed = 0;

    subscriptions.forEach(sub => {
      if (!this.matchesEvent_(sub.events, eventName)) return;

      const deliveryId = 'del_' + Math.random().toString(36).substring(2, 10);
      const payload = {
        id: deliveryId,
        event: eventName,
        timestamp: (new Date()).toISOString(),
        data: data || {}
      };

      const bodyStr = JSON.stringify(payload);
      const signatureBytes = Utilities.computeHmacSha256Signature(bodyStr, sub.secret);
      const signatureHex = signatureBytes.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');

      try {
        const res = Http.request(sub.url, {
          method: 'post',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'GoogleAppsScript-WebhooksOut/1.0',
            'X-App-Event': eventName,
            'X-App-Delivery': deliveryId,
            'X-App-Signature-256': 'sha256=' + signatureHex
          },
          payload: bodyStr,
          timeoutMs: 10000,
          idempotent: false,
          maxAttempts: 2
        });

        if (res.status >= 200 && res.status < 300) {
          Db.setFields(WEBHOOK_SUBSCRIPTIONS_TABLE, sub.id, {
            lastDeliveredAt: (new Date()).toISOString(),
            failureCount: 0,
            lastError: ''
          });
          dispatched++;
        } else {
          this.recordFailure_(sub, 'HTTP ' + res.status + ': ' + (res.text || '').slice(0, 200));
          failed++;
        }
      } catch (err) {
        this.recordFailure_(sub, err.message || String(err));
        failed++;
      }
    });

    return { dispatched: dispatched, failed: failed };
  },

  /**
   * Checks if an event pattern matches an event name (supports wildcard '*').
   * @private
   */
  matchesEvent_: function (pattern, eventName) {
    if (!pattern || pattern === '*') return true;
    const parts = String(pattern).split(',').map(s => s.trim());
    return parts.some(p => {
      if (p === '*' || p === eventName) return true;
      if (p.endsWith('.*')) {
        const prefix = p.slice(0, -2);
        return eventName.startsWith(prefix + '.');
      }
      return false;
    });
  },

  /**
   * Records failure on a subscription and trips breaker if over threshold.
   * @private
   */
  recordFailure_: function (sub, errorMsg) {
    const nextCount = Number(sub.failureCount || 0) + 1;
    const patch = {
      failureCount: nextCount,
      lastError: String(errorMsg).slice(0, 500)
    };
    if (nextCount >= 10) {
      patch.active = false;
      Log.warn('webhooks', 'Deactivated webhook subscription ' + sub.name + ' after 10 consecutive failures.');
    }
    Db.setFields(WEBHOOK_SUBSCRIPTIONS_TABLE, sub.id, patch);
  },

  // ------------------------------------------------------------ Admin Management Routes

  subscribe: function (p, ctx) {
    const name = Validate.value({ type: 'string', required: true, max: 100 }, p.name);
    const url = Validate.value({ type: 'string', required: true, max: 500 }, p.url);
    if (name.error || url.error || !p.secret) {
      throw new AppError('VALIDATION', 'Name, valid URL, and secret are required.', {
        name: name.error,
        url: url.error
      });
    }

    return Db.withLock_(() => {
      return Db.create(WEBHOOK_SUBSCRIPTIONS_TABLE, {
        name: name.value,
        url: url.value,
        secret: String(p.secret).trim(),
        events: p.events ? String(p.events) : '*',
        active: true,
        failureCount: 0,
        lastError: ''
      }, ctx);
    });
  },

  list: function (p, ctx) {
    return Db.query(WEBHOOK_SUBSCRIPTIONS_TABLE, { pageSize: 100 }, ctx);
  },

  unsubscribe: function (p, ctx) {
    if (!p.id) throw new AppError('VALIDATION', 'Subscription ID is required.');
    return Db.withLock_(() => {
      return Db.delete(WEBHOOK_SUBSCRIPTIONS_TABLE, p.id, ctx);
    });
  },

  testPing: function (p, ctx) {
    if (!p.id) throw new AppError('VALIDATION', 'Subscription ID is required.');
    const sub = Db.get(WEBHOOK_SUBSCRIPTIONS_TABLE, p.id, ctx);
    if (!sub) throw new AppError('NOT_FOUND', 'Subscription not found.');

    const res = this.dispatch('ping.test', { message: 'Test webhook delivery from Google Apps Script' }, ctx);
    return { success: res.dispatched > 0, result: res };
  }
};

