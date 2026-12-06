/**
 * Stripe.gs — payments, checkout sessions and refunds for Apps Script.
 *
 * Script Properties: STRIPE_SECRET_KEY, WEBHOOK_KEY_STRIPE.
 *
 * Verified 2026-10-21 (stripe.com/docs/api):
 *  - Amounts are in currency subunits: $10.00 → 1000 cents.
 *  - Stripe API endpoints accept application/x-www-form-urlencoded bodies.
 *  - Outbound idempotency is supported via the Idempotency-Key header.
 *  - Webhook signatures arrive in Stripe-Signature header. Apps Script doPost
 *    cannot read headers, so webhooks use a secret key in the URL and all
 *    money-moving events are re-verified via GET /payment_intents/{id} before
 *    marking rows Paid.
 */
const STRIPE_API = 'https://api.stripe.com/v1';

const Stripe = {
  /** Creates a Payment Intent. Returns the Stripe payment_intent object. */
  createPaymentIntent: function (amount, currency, metadata, idempotencyKey) {
    const subunits = this.toSubunits_(amount);
    const body = {
      amount: String(subunits),
      currency: (currency || 'USD').toLowerCase()
    };
    if (metadata && typeof metadata === 'object') {
      Object.keys(metadata).forEach(k => { body['metadata[' + k + ']'] = String(metadata[k]); });
    }
    return Http.json(STRIPE_API + '/payment_intents', {
      method: 'post',
      headers: this.authHeaders_(idempotencyKey),
      contentType: 'application/x-www-form-urlencoded',
      payload: this.encodeForm_(body),
      idempotent: !!idempotencyKey
    });
  },

  /** Creates a Checkout Session for hosted payment page. */
  createCheckoutSession: function (p) {
    const body = {
      'payment_method_types[0]': 'card',
      mode: 'payment',
      success_url: p.successUrl,
      cancel_url: p.cancelUrl
    };
    if (p.customerEmail) body.customer_email = p.customerEmail;
    if (p.clientReferenceId) body.client_reference_id = String(p.clientReferenceId);
    if (p.lineItems && Array.isArray(p.lineItems)) {
      p.lineItems.forEach((item, idx) => {
        body['line_items[' + idx + '][price_data][currency]'] = (item.currency || 'USD').toLowerCase();
        body['line_items[' + idx + '][price_data][unit_amount]'] = String(this.toSubunits_(item.amount));
        body['line_items[' + idx + '][price_data][product_data][name]'] = String(item.name || 'Item');
        body['line_items[' + idx + '][quantity]'] = String(item.quantity || 1);
      });
    }
    if (p.metadata && typeof p.metadata === 'object') {
      Object.keys(p.metadata).forEach(k => { body['metadata[' + k + ']'] = String(p.metadata[k]); });
    }
    return Http.json(STRIPE_API + '/checkout/sessions', {
      method: 'post',
      headers: this.authHeaders_(p.idempotencyKey),
      contentType: 'application/x-www-form-urlencoded',
      payload: this.encodeForm_(body),
      idempotent: !!p.idempotencyKey
    });
  },

  /** GET /payment_intents/{id} — re-verification source of truth. */
  fetchPaymentIntent: function (paymentIntentId) {
    if (!/^pi_[A-Za-z0-9]+$/.test(String(paymentIntentId))) throw new AppError('VALIDATION', 'Invalid payment intent id.');
    return Http.json(STRIPE_API + '/payment_intents/' + encodeURIComponent(paymentIntentId), {
      headers: this.authHeaders_()
    });
  },

  /** Creates a refund for a payment intent or charge. */
  createRefund: function (paymentIntentId, amount, reason, idempotencyKey) {
    const body = { payment_intent: paymentIntentId };
    if (amount) body.amount = String(this.toSubunits_(amount));
    if (reason) body.reason = reason;
    return Http.json(STRIPE_API + '/refunds', {
      method: 'post',
      headers: this.authHeaders_(idempotencyKey),
      contentType: 'application/x-www-form-urlencoded',
      payload: this.encodeForm_(body),
      idempotent: !!idempotencyKey
    });
  },

  /**
   * Settles a Payments row only after verifying captured status and exact amount from the Stripe API.
   * @return {{updated: boolean, reason: string}}
   */
  settlePayment_: function (paymentsRowId, paymentIntentId) {
    const row = Db.get('Payments', paymentsRowId);
    if (!row) return { updated: false, reason: 'payment row not found' };
    if (row.status === 'Paid') return { updated: false, reason: 'already paid' };
    const pi = this.fetchPaymentIntent(paymentIntentId);
    if (pi.status !== 'succeeded') return { updated: false, reason: 'status ' + pi.status };
    const expectedSubunits = this.toSubunits_(row.amount);
    if (Number(pi.amount_received || pi.amount) !== expectedSubunits) {
      Log.warn('stripe', 'Amount mismatch — not marking paid', { row: paymentsRowId, paymentIntentId: paymentIntentId });
      return { updated: false, reason: 'amount mismatch' };
    }
    Db.setFields('Payments', paymentsRowId, {
      status: 'Paid',
      paidAt: new Date(Number(pi.created) * 1000),
      method: 'stripe',
      reference: paymentIntentId
    });
    return { updated: true, reason: 'succeeded' };
  },

  toSubunits_: function (amount) {
    const n = Number(amount);
    if (!isFinite(n) || n <= 0) throw new AppError('VALIDATION', 'Amount must be a positive number.');
    return Math.round(n * 100);
  },

  encodeForm_: function (obj) {
    return Object.keys(obj)
      .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]))
      .join('&');
  },

  authHeaders_: function (idempotencyKey) {
    const h = { Authorization: 'Bearer ' + getSecret_('STRIPE_SECRET_KEY') };
    if (idempotencyKey) h['Idempotency-Key'] = String(idempotencyKey);
    return h;
  }
};

/** Webhook source for Webhook.gs (URL: …/exec?source=stripe&key=<WEBHOOK_KEY_STRIPE>). */
const STRIPE_WEBHOOK_SOURCE = {
  eventId: function (body) {
    return (body && body.id) ? String(body.id) : null;
  },
  type: function (body) {
    return String((body && body.type) || 'unknown');
  }
};

const STRIPE_INBOX_HANDLERS = {
  'stripe:payment_intent.succeeded': function (payload) {
    const pi = payload.data && payload.data.object;
    if (!pi || !pi.id) throw new Error('Unexpected payment_intent.succeeded payload');
    const rowId = pi.metadata && (pi.metadata.paymentRowId || pi.metadata.rowId);
    if (!rowId) return; // not created by this app
    const res = Stripe.settlePayment_(rowId, pi.id);
    Log.info('stripe', 'payment_intent.succeeded → ' + res.reason, { rowId: rowId, id: pi.id });
  },
  'stripe:checkout.session.completed': function (payload) {
    const session = payload.data && payload.data.object;
    if (!session) throw new Error('Unexpected checkout.session.completed payload');
    const rowId = session.client_reference_id || (session.metadata && session.metadata.rowId);
    if (!rowId || !session.payment_intent) return;
    const res = Stripe.settlePayment_(rowId, session.payment_intent);
    Log.info('stripe', 'checkout.session.completed → ' + res.reason, { rowId: rowId });
  },
  stripe: function (payload, meta) {
    Log.info('stripe', 'Unhandled stripe event ' + meta.type);
  }
};
