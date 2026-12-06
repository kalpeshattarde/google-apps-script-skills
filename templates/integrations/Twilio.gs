/**
 * Twilio.gs — SMS notifications, phone normalization and delivery status callbacks.
 *
 * Script Properties: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, WEBHOOK_KEY_TWILIO.
 *
 * Verified 2026-10-21 (twilio.com/docs/messaging/api):
 *  - Basic Auth: AccountSid + ':' + AuthToken.
 *  - Endpoint: https://api.twilio.com/2010-04-01/Accounts/{AccountSid}/Messages.json
 *  - Request contentType: application/x-www-form-urlencoded (To, From, Body).
 *  - E.164 phone formatting required (+1234567890).
 */
const Twilio = {
  /** Sends an SMS message to a phone number. */
  sendSms: function (toPhone, bodyText, fromNumber) {
    if (!toPhone) throw new AppError('VALIDATION', 'Recipient phone number is required.');
    const cleaned = normalizePhone_(toPhone);
    if (!cleaned) throw new AppError('VALIDATION', 'Invalid phone number format.');
    const to = '+' + cleaned;
    const from = fromNumber || getSecret_('TWILIO_FROM_NUMBER');
    const sid = getSecret_('TWILIO_ACCOUNT_SID');
    const url = 'https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(sid) + '/Messages.json';

    const payload = {
      To: to,
      From: from,
      Body: String(bodyText || '').slice(0, 1600)
    };

    return Http.json(url, {
      method: 'post',
      headers: this.authHeaders_(),
      contentType: 'application/x-www-form-urlencoded',
      payload: this.encodeForm_(payload),
      idempotent: false // SMS sends are not idempotent unless provider key is used
    });
  },

  /** GET /Messages/{MessageSid}.json — inspect message delivery status. */
  fetchMessage: function (messageSid) {
    if (!/^SM[A-Za-z0-9]+$/.test(String(messageSid))) throw new AppError('VALIDATION', 'Invalid Twilio message SID.');
    const sid = getSecret_('TWILIO_ACCOUNT_SID');
    const url = 'https://api.twilio.com/2010-04-01/Accounts/' + encodeURIComponent(sid) + '/Messages/' + encodeURIComponent(messageSid) + '.json';
    return Http.json(url, { headers: this.authHeaders_() });
  },

  authHeaders_: function () {
    const sid = getSecret_('TWILIO_ACCOUNT_SID');
    const token = getSecret_('TWILIO_AUTH_TOKEN');
    return { Authorization: 'Basic ' + Utilities.base64Encode(sid + ':' + token) };
  },

  encodeForm_: function (obj) {
    return Object.keys(obj)
      .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]))
      .join('&');
  }
};

/** Webhook source for Webhook.gs (URL: …/exec?source=twilio&key=<WEBHOOK_KEY_TWILIO>). */
const TWILIO_WEBHOOK_SOURCE = {
  eventId: function (body, params) {
    const b = body || params || {};
    return (b.MessageSid || b.SmsSid) ? String(b.MessageSid || b.SmsSid) : null;
  },
  type: function (body, params) {
    const b = body || params || {};
    return (b.MessageStatus || b.SmsStatus) ? String(b.MessageStatus || b.SmsStatus) : 'sms';
  }
};

const TWILIO_INBOX_HANDLERS = {
  'twilio:delivered': function (payload) {
    Log.info('twilio', 'SMS delivered successfully', { sid: payload.MessageSid });
  },
  'twilio:failed': function (payload) {
    Log.warn('twilio', 'SMS delivery failed', { sid: payload.MessageSid, errorCode: payload.ErrorCode });
  },
  'twilio:undelivered': function (payload) {
    Log.warn('twilio', 'SMS undelivered', { sid: payload.MessageSid, errorCode: payload.ErrorCode });
  },
  twilio: function (payload, meta) {
    Log.info('twilio', 'Twilio callback event ' + meta.type);
  }
};
