/**
 * Messaging.gs — email + WhatsApp with quota guards, safe templating and an
 * honest failover result (replaces the original "Communicator").
 *
 * Fixes vs. the original:
 *  - Sends with MailApp (scope script.send_mail) instead of GmailApp, which
 *    needs the full, restricted https://mail.google.com/ scope.
 *  - Quota is counted per RECIPIENT (MailApp.getRemainingDailyQuota):
 *    100/day consumer, 1,500/day Workspace (checked 2026-10-17); 50
 *    recipients per message; body max 200 KB consumer / 400 KB Workspace.
 *  - Template values are HTML-escaped; the original inserted raw strings.
 *  - The result says "accepted", not "delivered": WhatsApp delivery arrives
 *    later via webhook, and email has no delivery receipt.
 */
const Messaging = {
  /**
   * @param {string|string[]} to
   * @param {string} subject
   * @param {string} htmlBody already-safe HTML (use render())
   * @param {{name?:string, replyTo?:string, cc?:string, bcc?:string, attachments?:Array, reserve?:number}=} opts
   */
  sendEmail: function (to, subject, htmlBody, opts) {
    const o = opts || {};
    const recipients = [].concat(to).concat(o.cc ? [].concat(o.cc) : []).concat(o.bcc ? [].concat(o.bcc) : [])
      .map(e => String(e).trim()).filter(Boolean);
    if (!recipients.length) throw new AppError('VALIDATION', 'No recipients.');
    if (recipients.length > 50) throw new AppError('VALIDATION', 'At most 50 recipients per message.');
    const remaining = MailApp.getRemainingDailyQuota();
    if (remaining - recipients.length < (o.reserve === undefined ? 5 : o.reserve)) {
      throw new AppError('RATE_LIMIT', 'Daily email quota nearly used up (' + remaining + ' recipients left).');
    }
    MailApp.sendEmail({
      to: [].concat(to).join(','),
      cc: o.cc ? [].concat(o.cc).join(',') : undefined,
      bcc: o.bcc ? [].concat(o.bcc).join(',') : undefined,
      subject: String(subject).slice(0, 250),
      htmlBody: htmlBody,
      body: htmlToText_(htmlBody),
      // Defaults can be changed by admins in the settings screen (modules/Settings.gs).
      name: o.name || getSetting_('SETTING_SENDER_NAME', '') || getBranding_().companyName,
      replyTo: o.replyTo || getSetting_('SETTING_REPLY_TO', '') || undefined,
      attachments: o.attachments || undefined
    });
    return { channel: 'EMAIL', status: 'accepted', recipients: recipients.length };
  },

  /**
   * Renders "Hello {{name}}" with HTML-escaped values. Use {{{raw}}} only for
   * HTML you generated yourself, never for user input.
   */
  render: function (template, data) {
    const d = data || {};
    return String(template)
      .replace(/\{\{\{\s*([\w.]+)\s*\}\}\}/g, (m, k) => String(lookup_(d, k)))
      .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, k) => escapeHtml_(lookup_(d, k)));
  },

  /**
   * WhatsApp template first, email as failover. Returns which channel
   * accepted the message, or throws if none did.
   * @param {{phone?:string, email?:string}} contact
   * @param {{template:string, lang:string, params?:string[], emailSubject:string, emailHtml:string}} msg
   */
  notify: function (contact, msg) {
    const errors = [];
    if (contact.phone && typeof WhatsApp !== 'undefined') {
      try {
        const id = WhatsApp.sendTemplate(contact.phone, msg.template, msg.lang, msg.params || []);
        return { channel: 'WHATSAPP', status: 'accepted', messageId: id };
      } catch (err) {
        errors.push('WhatsApp: ' + err.message);
      }
    }
    if (contact.email) {
      try {
        return Object.assign(this.sendEmail(contact.email, msg.emailSubject, msg.emailHtml), { failover: errors.length > 0 });
      } catch (err) {
        errors.push('Email: ' + err.message);
      }
    }
    throw new AppError('UPSTREAM', 'No channel accepted the message. ' + errors.join(' | '));
  }
};

function lookup_(obj, path) {
  const v = String(path).split('.').reduce((o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined), obj);
  if (v === undefined || v === null) return '';
  return v instanceof Date ? formatDate_(v, 'd MMM yyyy') : v;
}

/** Plain-text alternative for clients that do not render HTML. */
function htmlToText_(html) {
  return String(html || '')
    .replace(/<(br|\/p|\/div|\/li|\/h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
