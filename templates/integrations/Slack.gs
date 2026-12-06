/**
 * Slack.gs — Block Kit messaging, approval cards and interactive actions for Apps Script.
 *
 * Script Properties: SLACK_BOT_TOKEN, WEBHOOK_KEY_SLACK.
 *
 * Verified 2026-10-21 (api.slack.com):
 *  - Authentication: Authorization: Bearer xoxb-...
 *  - Endpoint: https://slack.com/api/chat.postMessage
 *  - Handshake: type "url_verification" receives challenge and must echo { challenge }.
 *  - Interactive button clicks send application/x-www-form-urlencoded with "payload" JSON.
 */
const SLACK_API = 'https://slack.com/api';

const Slack = {
  /** Posts a markdown or Block Kit message to a channel. */
  postMessage: function (channel, text, blocks) {
    if (!channel) throw new AppError('VALIDATION', 'Slack channel is required.');
    const body = {
      channel: channel,
      text: text || ''
    };
    if (blocks && Array.isArray(blocks)) body.blocks = blocks;
    const res = Http.json(SLACK_API + '/chat.postMessage', {
      method: 'post',
      headers: {
        Authorization: 'Bearer ' + getSecret_('SLACK_BOT_TOKEN'),
        'Content-Type': 'application/json;charset=utf-8'
      },
      payload: body
    });
    if (!res.ok) throw new AppError('UPSTREAM', 'Slack API error: ' + (res.error || 'unknown'));
    return res;
  },

  /** Sends an interactive approval card with Approve and Reject buttons. */
  postApprovalCard: function (p) {
    const fields = (p.fields || []).map(f => ({
      type: 'mrkdwn',
      text: '*' + f.label + ':*\n' + f.value
    }));
    const blocks = [
      {
        type: 'header',
        text: { type: 'plain_text', text: p.title || 'Approval Request', emoji: true }
      },
      {
        type: 'section',
        fields: fields
      },
      {
        type: 'actions',
        block_id: 'approval_actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: 'Approve', emoji: true },
            style: 'primary',
            value: JSON.stringify({ action: 'approve', rowId: p.rowId, table: p.table })
          },
          {
            type: 'button',
            text: { type: 'plain_text', text: 'Reject', emoji: true },
            style: 'danger',
            value: JSON.stringify({ action: 'reject', rowId: p.rowId, table: p.table })
          }
        ]
      }
    ];
    return this.postMessage(p.channel, p.title || 'Approval Request', blocks);
  }
};

/** Webhook source for Webhook.gs (URL: …/exec?source=slack&key=<WEBHOOK_KEY_SLACK>). */
const SLACK_WEBHOOK_SOURCE = {
  eventId: function (body) {
    if (body && body.event_id) return String(body.event_id);
    if (body && body.trigger_id) return String(body.trigger_id);
    return null;
  },
  type: function (body) {
    if (body && body.event && body.event.type) return String(body.event.type);
    if (body && body.type) return String(body.type);
    return 'event';
  }
};

const SLACK_INBOX_HANDLERS = {
  'slack:url_verification': function (payload) {
    // Challenge handled in fast-path
    Log.info('slack', 'url_verification challenge handled');
  },
  'slack:block_actions': function (payload) {
    const actions = payload.actions || [];
    actions.forEach(act => {
      const val = safeJsonParse_(act.value, null);
      if (val && val.table && val.rowId) {
        const status = val.action === 'approve' ? 'Approved' : 'Rejected';
        Db.setFields(val.table, val.rowId, { status: status, decidedAt: new Date() });
        Log.info('slack', 'Interactive button decided ' + val.table + ' #' + val.rowId + ' → ' + status);
      }
    });
  },
  slack: function (payload, meta) {
    Log.info('slack', 'Slack event received: ' + meta.type);
  }
};
