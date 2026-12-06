/**
 * Razorpay.gs — orders, payment links and payment verification for Apps Script.
 *
 * Script Properties: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, WEBHOOK_KEY_RAZORPAY.
 *
 * Verified 2026-10-17 (razorpay.com docs + razorpay-node SDK source):
 *  - Amounts are in the currency subunit: ₹500 → 50000 paise.
 *  - Checkout signature = HMAC-SHA256 hex of  order_id + "|" + razorpay_payment_id
 *    with key_secret, where order_id is the one YOUR server created.
 *  - Payment link callback signature = HMAC-SHA256 hex of
 *    payment_link_id|payment_link_reference_id|payment_link_status|payment_id.
 *  - Webhook signatures arrive in the X-Razorpay-Signature HEADER, which Apps
 *    Script cannot read. So webhooks here are authenticated with a URL key
 *    and every money-moving event is RE-VERIFIED by fetching the payment from
 *    the Razorpay API before anything is marked Paid.
 */
const RAZORPAY_API = 'https://api.razorpay.com/v1';

const Razorpay = {
  /** Creates an order for Standard Checkout. Returns the order object. */
  createOrder: function (amountRupees, currency, receipt, notes) {
    return Http.json(RAZORPAY_API + '/orders', {
      method: 'post', headers: this.auth_(),
      payload: { amount: this.toSubunits_(amountRupees), currency: currency || 'INR', receipt: String(receipt || '').slice(0, 40), notes: notes || {} }
    });
  },

  /**
   * Creates a payment link. referenceId should be your Payments row id so the
   * callback/webhook can find the row. Returns { id, short_url, status, … }.
   */
  createPaymentLink: function (p) {
    return Http.json(RAZORPAY_API + '/payment_links', {
      method: 'post', headers: this.auth_(),
      payload: {
        amount: this.toSubunits_(p.amount),
        currency: p.currency || 'INR',
        description: String(p.description || '').slice(0, 2048),
        reference_id: String(p.referenceId).slice(0, 40),
        customer: { name: p.customerName || '', email: p.customerEmail || '', contact: p.customerPhone ? '+' + normalizePhone_(p.customerPhone) : '' },
        notify: { sms: !!p.notifySms, email: !!p.notifyEmail },
        reminder_enable: true,
        callback_url: p.callbackUrl || undefined,
        callback_method: p.callbackUrl ? 'get' : undefined,
        notes: p.notes || {}
      }
    });
  },

  /** GET /payments/{id} — the source of truth for a payment's status and amount. */
  fetchPayment: function (paymentId) {
    if (!/^pay_[A-Za-z0-9]+$/.test(String(paymentId))) throw new AppError('VALIDATION', 'Invalid payment id.');
    return Http.json(RAZORPAY_API + '/payments/' + encodeURIComponent(paymentId), { headers: this.auth_() });
  },

  /** Verifies the signature Checkout returns to the browser. */
  verifyCheckoutSignature: function (serverOrderId, paymentId, signature) {
    const expected = bytesToHex_(Utilities.computeHmacSha256Signature(serverOrderId + '|' + paymentId, getSecret_('RAZORPAY_KEY_SECRET')));
    return safeEqual_(expected, signature);
  },

  /** Verifies the query parameters Razorpay appends to a payment link callback_url. */
  verifyPaymentLinkCallback: function (params) {
    const payload = [params.razorpay_payment_link_id, params.razorpay_payment_link_reference_id,
      params.razorpay_payment_link_status, params.razorpay_payment_id].join('|');
    const expected = bytesToHex_(Utilities.computeHmacSha256Signature(payload, getSecret_('RAZORPAY_KEY_SECRET')));
    return safeEqual_(expected, params.razorpay_signature);
  },

  /**
   * Marks a Payments row Paid only after the API confirms the payment is
   * captured and the amount matches. Idempotent: already-Paid rows are left alone.
   * @return {{updated: boolean, reason: string}}
   */
  settlePayment_: function (paymentsRowId, paymentId) {
    const row = Db.get('Payments', paymentsRowId);
    if (!row) return { updated: false, reason: 'payment row not found' };
    if (row.status === 'Paid') return { updated: false, reason: 'already paid' };
    const pay = this.fetchPayment(paymentId);
    if (pay.status !== 'captured') return { updated: false, reason: 'status ' + pay.status };
    if (Number(pay.amount) !== this.toSubunits_(row.amount) || String(pay.currency) !== String(row.currency || 'INR')) {
      Log.warn('razorpay', 'Amount mismatch — not marking paid', { row: paymentsRowId, paymentId: paymentId });
      return { updated: false, reason: 'amount mismatch' };
    }
    Db.setFields('Payments', paymentsRowId, { status: 'Paid', paidAt: new Date(Number(pay.created_at) * 1000), method: String(pay.method || ''), reference: paymentId });
    return { updated: true, reason: 'captured' };
  },

  toSubunits_: function (amount) {
    const n = Number(amount);
    if (!isFinite(n) || n <= 0) throw new AppError('VALIDATION', 'Amount must be a positive number.');
    return Math.round(n * 100);
  },

  auth_: function () {
    return { Authorization: 'Basic ' + Utilities.base64Encode(getSecret_('RAZORPAY_KEY_ID') + ':' + getSecret_('RAZORPAY_KEY_SECRET')) };
  }
};

/** Webhook source for Webhook.gs (URL: …/exec?source=razorpay&key=<WEBHOOK_KEY_RAZORPAY>). */
const RAZORPAY_WEBHOOK_SOURCE = {
  eventId: function (body) {
    const p = body && body.payload || {};
    const entityId = (p.payment && p.payment.entity && p.payment.entity.id) ||
      (p.payment_link && p.payment_link.entity && p.payment_link.entity.id) ||
      (p.order && p.order.entity && p.order.entity.id) || '';
    return entityId ? String(body.event) + ':' + entityId : null;
  },
  type: function (body) { return String((body && body.event) || 'unknown'); }
};

const RAZORPAY_INBOX_HANDLERS = {
  // Payment link paid: reference_id is our Payments row id.
  'razorpay:payment_link.paid': function (payload) {
    const link = payload.payload && payload.payload.payment_link && payload.payload.payment_link.entity;
    const pay = payload.payload && payload.payload.payment && payload.payload.payment.entity;
    if (!link || !pay) throw new Error('Unexpected payment_link.paid payload');
    const result = Razorpay.settlePayment_(link.reference_id, pay.id);
    Log.info('razorpay', 'payment_link.paid → ' + result.reason, { reference: link.reference_id });
  },
  // Checkout payments: put the Payments row id in order notes.paymentRowId when creating the order.
  'razorpay:payment.captured': function (payload) {
    const pay = payload.payload && payload.payload.payment && payload.payload.payment.entity;
    const rowId = pay && pay.notes && pay.notes.paymentRowId;
    if (!rowId) return; // payment not created by this app (or a payment link: handled above)
    const result = Razorpay.settlePayment_(rowId, pay.id);
    Log.info('razorpay', 'payment.captured → ' + result.reason, { rowId: rowId });
  },
  razorpay: function (payload, meta) {
    Log.info('razorpay', 'Unhandled event ' + meta.type);
  }
};
