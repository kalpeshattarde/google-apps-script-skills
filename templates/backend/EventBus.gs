/**
 * EventBus.gs — Decoupled in-app event bus for Google Apps Script.
 *
 * Allows modules and business workflows to emit domain events (e.g. 'ticket.created',
 * 'payment.received', 'leave.approved') without hard-coding integration dependencies.
 *
 * Listeners can be:
 *  1. In-memory listeners registered via EventBus.on('event', handler).
 *  2. Declarative registry APP_EVENT_LISTENERS = { 'event': [handler1, ...] }.
 *  3. Automatic forwarding to outbound webhooks via WebhooksOut (if present).
 *
 * Rules:
 *  - No top-level cross-file lookups (uses typeof guards at call time).
 *  - Event handlers run safely; an error in one listener is logged and does not abort others.
 */

const EventBus = {
  listeners_: {},

  /**
   * Registers a listener function for a given event name or '*' for all events.
   *
   * @param {string} eventName event name e.g. 'ticket.created' or '*'
   * @param {Function} handler callback receiving (payload, eventName, ctx)
   */
  on: function (eventName, handler) {
    if (typeof handler !== 'function') throw new AppError('VALIDATION', 'Handler must be a function.');
    if (!this.listeners_[eventName]) this.listeners_[eventName] = [];
    this.listeners_[eventName].push(handler);
  },

  /**
   * Publishes an event to all registered listeners and outbound webhooks.
   *
   * @param {string} eventName name of the event (e.g. 'ticket.created')
   * @param {Object} payload event data
   * @param {{email?: string, role?: string}} ctx execution context
   * @return {{delivered: number, errors: Array<string>}}
   */
  emit: function (eventName, payload, ctx) {
    const p = payload || {};
    const c = ctx || { email: 'system@local', role: 'admin' };
    const name = String(eventName || '').trim();
    if (!name) return { delivered: 0, errors: ['Missing event name'] };

    Log.info('event', 'Emitting event "' + name + '"', { email: c.email });

    const errors = [];
    let delivered = 0;

    // 1. In-memory listeners (exact match and wildcards)
    const exact = this.listeners_[name] || [];
    const wild = this.listeners_['*'] || [];
    const allHandlers = exact.concat(wild);

    allHandlers.forEach(fn => {
      try {
        fn(p, name, c);
        delivered++;
      } catch (err) {
        const msg = err.message || String(err);
        Log.error('event', 'Listener for "' + name + '" threw error: ' + msg);
        errors.push(msg);
      }
    });

    // 2. Global registry APP_EVENT_LISTENERS declared in any file
    if (typeof APP_EVENT_LISTENERS !== 'undefined' && APP_EVENT_LISTENERS) {
      const regHandlers = (APP_EVENT_LISTENERS[name] || []).concat(APP_EVENT_LISTENERS['*'] || []);
      regHandlers.forEach(fn => {
        try {
          if (typeof fn === 'function') {
            fn(p, name, c);
            delivered++;
          }
        } catch (err) {
          const msg = err.message || String(err);
          Log.error('event', 'APP_EVENT_LISTENERS for "' + name + '" failed: ' + msg);
          errors.push(msg);
        }
      });
    }

    // 3. Outbound webhook dispatch if WebhooksOut is installed
    if (typeof WebhooksOut !== 'undefined' && typeof WebhooksOut.dispatch === 'function') {
      try {
        const whResult = WebhooksOut.dispatch(name, p, c);
        delivered += (whResult && whResult.dispatched) || 0;
      } catch (err) {
        const msg = err.message || String(err);
        Log.error('event', 'WebhooksOut for "' + name + '" failed: ' + msg);
        errors.push(msg);
      }
    }

    return { delivered: delivered, errors: errors };
  }
};

