/**
 * Shopify.gs — store orders, inventory adjustments and webhook processing for Apps Script.
 *
 * Script Properties: SHOPIFY_STORE_DOMAIN, SHOPIFY_ACCESS_TOKEN, WEBHOOK_KEY_SHOPIFY.
 *
 * Verified 2026-10-21 (shopify.dev/docs/api/admin-rest):
 *  - Header: X-Shopify-Access-Token: <token>.
 *  - REST API base: https://{store}.myshopify.com/admin/api/{version}/
 *  - Webhook topics use slashes: orders/create, orders/paid, inventory_levels/update.
 *  - Outbound inventory adjustments use inventory_levels/adjust.json with available_adjustment delta.
 */
const SHOPIFY_API_VERSION = '2026-01';

const Shopify = {
  /** Lists recent orders from Shopify. */
  getOrders: function (params) {
    const q = params || {};
    let query = '?limit=' + Math.min(Number(q.limit) || 50, 250);
    if (q.status) query += '&status=' + encodeURIComponent(q.status);
    if (q.sinceId) query += '&since_id=' + encodeURIComponent(q.sinceId);
    const res = this.request_('get', '/orders.json' + query);
    return (res && res.orders) || [];
  },

  /** Fetches a single order by Shopify order ID. */
  getOrder: function (orderId) {
    if (!orderId) throw new AppError('VALIDATION', 'Shopify orderId is required.');
    const res = this.request_('get', '/orders/' + encodeURIComponent(orderId) + '.json');
    return (res && res.order) || null;
  },

  /** Lists store products. */
  getProducts: function (limit, sinceId) {
    let query = '?limit=' + Math.min(Number(limit) || 50, 250);
    if (sinceId) query += '&since_id=' + encodeURIComponent(sinceId);
    const res = this.request_('get', '/products.json' + query);
    return (res && res.products) || [];
  },

  /**
   * Adjusts inventory level for an item at a specific location.
   * availableAdjustment can be positive (stock in) or negative (stock out).
   */
  adjustInventory: function (inventoryItemId, locationId, availableAdjustment) {
    return this.request_('post', '/inventory_levels/adjust.json', {
      inventory_item_id: Number(inventoryItemId),
      location_id: Number(locationId),
      available_adjustment: Number(availableAdjustment)
    });
  },

  request_: function (method, path, body) {
    const domain = getSecret_('SHOPIFY_STORE_DOMAIN').replace(/^https?:\/\//, '').replace(/\/$/, '');
    const url = 'https://' + domain + '/admin/api/' + SHOPIFY_API_VERSION + path;
    const opts = {
      method: method,
      headers: {
        'X-Shopify-Access-Token': getSecret_('SHOPIFY_ACCESS_TOKEN'),
        'Content-Type': 'application/json'
      }
    };
    if (body) opts.payload = JSON.stringify(body);
    return Http.json(url, opts);
  }
};

/** Webhook source for Webhook.gs (URL: …/exec?source=shopify&key=<WEBHOOK_KEY_SHOPIFY>). */
const SHOPIFY_WEBHOOK_SOURCE = {
  eventId: function (body, params) {
    return (body && (body.id || body.admin_graphql_api_id)) ? String(body.id || body.admin_graphql_api_id) : (params && params.eventId ? String(params.eventId) : null);
  },
  type: function (body, params) {
    return String((params && params.topic) || (body && body.topic) || 'event');
  }
};

const SHOPIFY_INBOX_HANDLERS = {
  'shopify:orders/create': function (payload) {
    if (!payload || !payload.id) return;
    Log.info('shopify', 'New order created: #' + (payload.order_number || payload.id), { id: payload.id });
  },
  'shopify:orders/paid': function (payload) {
    if (!payload || !payload.id) return;
    Log.info('shopify', 'Order marked paid: #' + (payload.order_number || payload.id), { id: payload.id, total: payload.total_price });
  },
  'shopify:inventory_levels/update': function (payload) {
    Log.info('shopify', 'Inventory level updated', { inventory_item_id: payload.inventory_item_id, available: payload.available });
  },
  shopify: function (payload, meta) {
    Log.info('shopify', 'Unhandled shopify event: ' + meta.type);
  }
};
