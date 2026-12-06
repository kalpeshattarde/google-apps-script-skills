/**
 * AutomateChats.gs — Automate Chats WhatsApp Business API integration & WATI migration client.
 * API Reference: https://docs.automatebusiness.com/automate-chats/
 *
 * Script Properties: AUTOMATE_CHATS_API_KEY (secret API key with ak_live_... or ak_test_...),
 *   optional AUTOMATE_CHATS_COUNTRY_CODE (default '91' for India).
 *
 * Core capabilities:
 *  - Authentication via X-API-Key header.
 *  - Approved template discovery: GET /api/templates/approved (with auto-pagination).
 *  - Template payload skeleton: GET /api/templates/{templateId}/payload-skeleton.
 *  - Template message sending: POST /api/templates/external/message/send (positional params or variableMapping).
 *  - Session text messaging: POST /api/chat/message/text (within 24-hr customer service window).
 *  - Message details & delivery status tracking: GET /api/chat/message/detail.
 *  - Auto-trigger broadcast campaigns: POST /api/campaigns/auto-trigger.
 *  - Delivery status settling: resolves messages stuck in "Sending" state against provider history.
 */

const AUTOMATE_CHATS_BASE_URL_ = 'https://api.automatechats.com';
const AUTOMATE_CHATS_DEFAULT_CC_ = '91';

const AutomateChats = {
  /**
   * Resolves and cleans an API key, defaulting to the AUTOMATE_CHATS_API_KEY Script Property.
   * @param {string=} customKey
   * @return {string}
   */
  resolveApiKey: function (customKey) {
    let raw = customKey || getSecret_('AUTOMATE_CHATS_API_KEY');
    if (!raw) {
      throw new AppError('CONFIG', 'Automate Chats API key not configured. Set AUTOMATE_CHATS_API_KEY in Script Properties or pass it in arguments.');
    }
    let text = String(raw).trim();
    const match = text.match(/ak_(?:live|test)_[a-zA-Z0-9]+/i);
    if (match) {
      text = match[0];
    } else {
      text = text.replace(/^["']|["']$/g, '').replace(/\s+/g, '');
    }
    if (text.length < 15) {
      throw new AppError('VALIDATION', 'The Automate Chats API Key appears invalid or too short. Copy the full secret key from More > Webhook & API > APIs.');
    }
    return text;
  },

  /**
   * Splits phone digits into country code and recipient national phone number.
   * e.g. "919876543210" -> { countryCode: "+91", recipientPhoneNumber: "9876543210", fullPhone: "919876543210" }
   * @param {string} phoneRaw
   * @param {string=} defaultCountryCode e.g. "+91" or "91"
   * @return {{countryCode: string, recipientPhoneNumber: string, fullPhone: string}}
   */
  parsePhone: function (phoneRaw, defaultCountryCode) {
    let cleaned = String(phoneRaw || '').replace(/[^0-9]/g, '');
    let defaultCC = String(defaultCountryCode || getSetting_('AUTOMATE_CHATS_COUNTRY_CODE', AUTOMATE_CHATS_DEFAULT_CC_)).replace(/[^0-9]/g, '') || '91';

    let cc = defaultCC;
    let national = cleaned;

    if (cleaned.length === 12 && cleaned.startsWith(defaultCC)) {
      cc = defaultCC;
      national = cleaned.slice(defaultCC.length);
    } else if (cleaned.length === 10) {
      cc = defaultCC;
      national = cleaned;
    } else if (cleaned.length > 10 && cleaned.startsWith(defaultCC)) {
      cc = defaultCC;
      national = cleaned.slice(defaultCC.length);
    }

    if (!national) {
      throw new AppError('VALIDATION', 'Invalid phone number format for Automate Chats.', { phone: phoneRaw });
    }

    const formattedCC = cc.startsWith('+') ? cc : '+' + cc;
    return {
      countryCode: formattedCC,
      recipientPhoneNumber: national,
      fullPhone: formattedCC.replace('+', '') + national
    };
  },

  /**
   * Tests connection to Automate Chats by verifying authentication.
   * @param {string=} apiKey
   * @return {{ok: true}}
   */
  testConnection: function (apiKey) {
    const key = this.resolveApiKey(apiKey);
    const res = this.request_('GET', '/api/templates/approved', undefined, { page: 1, limit: 1 }, key);
    return { ok: true, status: res.status || 'connected' };
  },

  /**
   * Lists approved templates for the account, with automatic pagination.
   * @param {string=} apiKey
   * @param {string=} searchTemplateName
   * @return {Array<Object>}
   */
  listApprovedTemplates: function (apiKey, searchTemplateName) {
    const key = this.resolveApiKey(apiKey);
    const all = [];
    const limit = 50;
    let page = 1;
    const maxPages = 20;

    while (page <= maxPages) {
      const queryParams = { page: page, limit: limit, status: 'APPROVED' };
      if (searchTemplateName) queryParams.search = searchTemplateName;

      const res = this.request_('GET', '/api/templates/approved', undefined, queryParams, key);
      const rawData = res && res.data;
      const items = Array.isArray(rawData) ? rawData : (rawData && Array.isArray(rawData.templates) ? rawData.templates : []);
      if (!items.length) break;

      items.forEach(function (t) { all.push(t); });
      if (items.length < limit) break;
      page++;
    }

    if (searchTemplateName) {
      const match = all.find(function (t) {
        return t.name === searchTemplateName || t.elementName === searchTemplateName || t.id === searchTemplateName;
      });
      return match ? [match] : [];
    }
    return all;
  },

  /**
   * Fetches the payload skeleton for a specific template UUID.
   * @param {string} templateId UUID of template
   * @param {string=} apiKey
   * @return {Object|null}
   */
  getPayloadSkeleton: function (templateId, apiKey) {
    if (!templateId) throw new AppError('VALIDATION', 'Template ID is required.');
    const key = this.resolveApiKey(apiKey);
    const res = this.request_('GET', '/api/templates/' + encodeURIComponent(templateId) + '/payload-skeleton', undefined, undefined, key);
    return res && res.data ? res.data : null;
  },

  /**
   * Sends an approved template message.
   * @param {string} phoneRaw Recipient phone number
   * @param {string} templateId Template UUID or template name
   * @param {Array<string>|Object} variables Array of body values ["John", "100"] OR variableMapping object
   * @param {{countryCode?: string, apiKey?: string}=} options
   * @return {{ok: boolean, messageId: string, whatsappMessageId: string}}
   */
  sendTemplate: function (phoneRaw, templateId, variables, options) {
    const opts = options || {};
    const key = this.resolveApiKey(opts.apiKey);
    const phone = this.parsePhone(phoneRaw, opts.countryCode);

    let resolvedId = String(templateId || '');
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedId);
    if (!isUuid && resolvedId) {
      const list = this.listApprovedTemplates(key, resolvedId);
      if (list && list[0] && list[0].id) {
        resolvedId = list[0].id;
      }
    }

    const payload = {
      templateId: resolvedId,
      recipientPhoneNumber: phone.recipientPhoneNumber,
      countryCode: phone.countryCode
    };

    if (Array.isArray(variables)) {
      payload.variables = variables.map(function (v) {
        if (v && typeof v === 'object' && v.value !== undefined) return String(v.value);
        return String(v !== null && v !== undefined ? v : '');
      });
    } else if (variables && typeof variables === 'object') {
      payload.variableMapping = variables;
    }

    const res = this.request_('POST', '/api/templates/external/message/send', payload, undefined, key, true);
    const data = (res && res.data) || {};
    return {
      ok: true,
      messageId: String(data.messageId || data.id || ''),
      whatsappMessageId: String(data.whatsappMessageId || data.wa_message_id || '')
    };
  },

  /**
   * Sends a 24-hour customer service window free-text message.
   * @param {string} phoneRaw
   * @param {string} text
   * @param {{countryCode?: string, apiKey?: string}=} options
   * @return {{ok: boolean, messageId: string}}
   */
  sendText: function (phoneRaw, text, options) {
    const opts = options || {};
    const key = this.resolveApiKey(opts.apiKey);
    const phone = this.parsePhone(phoneRaw, opts.countryCode);

    const payload = {
      recipientPhoneNumber: phone.recipientPhoneNumber,
      countryCode: phone.countryCode,
      text: String(text || '').slice(0, 4096)
    };

    const res = this.request_('POST', '/api/chat/message/text', payload, undefined, key, true);
    const data = (res && res.data) || {};
    return {
      ok: true,
      messageId: String(data.messageId || data.id || '')
    };
  },

  /**
   * Queries delivery status and timestamps of a message.
   * @param {string} messageId
   * @param {string=} apiKey
   * @return {{status: string, deliveredAt: string|null, readAt: string|null}|null}
   */
  getMessageDetail: function (messageId, apiKey) {
    if (!messageId) return null;
    const key = this.resolveApiKey(apiKey);
    const res = this.request_('GET', '/api/chat/message/detail', undefined, { messageId: messageId }, key);
    if (!res || !res.data) return null;

    const m = res.data.message || res.data;
    return {
      status: String(m.status || '').toUpperCase(),
      deliveredAt: m.delivered_at || m.deliveredAt || null,
      readAt: m.read_at || m.readAt || null
    };
  },

  /**
   * Creates an Auto-Trigger Broadcast Campaign.
   * @param {{name: string, templateId: string, phoneNumbers: string[], variableMapping?: Object, apiKey?: string}} config
   * @return {{ok: boolean, campaignId: string}}
   */
  createCampaign: function (config) {
    if (!config || !config.templateId) throw new AppError('VALIDATION', 'Template ID is required for campaign.');
    const key = this.resolveApiKey(config.apiKey);
    const phones = (config.phoneNumbers || []).map(p => this.parsePhone(p).fullPhone);

    const payload = {
      name: config.name || ('Campaign ' + new Date().toISOString().slice(0, 16)),
      template_id: config.templateId,
      contact_selection_type: 'quick_contacts',
      send_type: 'IMMEDIATE',
      quick_contacts: phones,
      variable_mapping: config.variableMapping || { body: {} }
    };

    const res = this.request_('POST', '/api/campaigns/auto-trigger', payload, undefined, key, true);
    const c = (res && res.data && (res.data.campaign || res.data)) || {};
    return {
      ok: true,
      campaignId: String(c.id || '')
    };
  },

  /**
   * Low-level HTTP requester with authentication and error mapping.
   * @private
   */
  request_: function (method, path, body, queryParams, apiKey, noRetry) {
    let url = AUTOMATE_CHATS_BASE_URL_ + path;
    if (queryParams) {
      const q = Object.keys(queryParams)
        .filter(k => queryParams[k] !== undefined && queryParams[k] !== null && queryParams[k] !== '')
        .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(queryParams[k]))
        .join('&');
      if (q) url += (url.indexOf('?') >= 0 ? '&' : '?') + q;
    }

    const headers = {
      'X-API-Key': apiKey,
      'Accept': 'application/json'
    };

    try {
      if (typeof Http !== 'undefined' && Http.json) {
        return Http.json(url, {
          method: method.toLowerCase(),
          headers: headers,
          payload: body,
          idempotent: !noRetry
        });
      }

      // Standalone fallback using UrlFetchApp directly
      const options = {
        method: method,
        muteHttpExceptions: true,
        headers: headers
      };
      if (body !== undefined) {
        options.contentType = 'application/json';
        options.payload = JSON.stringify(body);
      }
      const resp = UrlFetchApp.fetch(url, options);
      const code = resp.getResponseCode();
      const text = resp.getContentText();
      let json = null;
      try { json = text ? JSON.parse(text) : null; } catch (_) {}

      if (code === 401) {
        throw new AppError('UPSTREAM', 'Automate Chats rejected the API Key (401). Verify your secret key in More > Webhook & API > APIs.', { code: 401, text: text });
      }
      if (code === 403) {
        throw new AppError('UPSTREAM', 'Automate Chats access denied (403). Ensure your API key has WhatsApp/Chats channel permissions.', { code: 403, text: text });
      }
      if (code >= 400) {
        const msg = (json && (json.message || (json.error && json.error.message))) || text.slice(0, 200) || ('HTTP ' + code);
        throw new AppError('UPSTREAM', 'Automate Chats error: ' + msg, { code: code, response: json });
      }
      return json;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError('UPSTREAM', 'Failed to communicate with Automate Chats: ' + (err.message || 'network error'), { cause: String(err) });
    }
  }
};

