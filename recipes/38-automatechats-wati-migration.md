# 38 · Automate Chats WhatsApp integration & WATI migration

**Problem.** Legacy WhatsApp integrations on WATI or raw HTTP struggle with header-based authentication, non-standard template variable serialization, stranded messages in a "Sending" state after script timeouts, and migrating existing numbers/templates without breaking operational spreadsheets.

**Recommended solution.** `templates/integrations/AutomateChats.gs`: Native Google Apps Script client for Automate Chats (`https://api.automatechats.com`) with `X-API-Key` authentication, dynamic approved template discovery, variable payload skeletons, template message sending, free-text session messaging within the 24-hour service window, auto-trigger broadcast campaigns, and automated delivery tracking with stranded-message settling.

**Prerequisites.**
- Script Property: `AUTOMATE_CHATS_API_KEY` (secret key from More > Webhook & API > APIs, typically `ak_live_...`).
- Optional Script Property: `AUTOMATE_CHATS_COUNTRY_CODE` (default `'91'`).
- Pre-approved WhatsApp templates in the Automate Chats dashboard.

## 1. Setup & Connection

```javascript
// Verify connection and channel access
const test = AutomateChats.testConnection(); // -> { ok: true, status: 'connected' }

// List all approved templates
const templates = AutomateChats.listApprovedTemplates();

// Fetch payload skeleton showing exact variable mapping
const skeleton = AutomateChats.getPayloadSkeleton('11111111-2222-3333-4444-555555555555');
```

## 2. Send Approved Template Message

```javascript
// Positional array mapping to {{1}}, {{2}}...
const res = AutomateChats.sendTemplate('9876543210', 'payment_reminder', ['Asha', '₹1,499']);
// -> { ok: true, messageId: 'msg_001', whatsappMessageId: 'wamid.HBgM...' }
```

## 3. Auto-Trigger Broadcast Campaign

```javascript
const camp = AutomateChats.createCampaign({
  name: 'Festival Greetings 2026',
  templateId: '11111111-2222-3333-4444-555555555555',
  phoneNumbers: ['9876543210', '9876543211'],
  variableMapping: { body: { '1': 'Special Discount' } }
});
// -> { ok: true, campaignId: 'camp_777' }
```

## 4. WATI to Automate Chats Migration Guide

| Feature | Legacy WATI | Automate Chats |
|---|---|---|
| Header | `Authorization: Bearer <TOKEN>` | `X-API-Key: ak_live_<SECRET>` |
| Template Send | `POST /api/v1/sendTemplateMessage` | `POST /api/templates/external/message/send` |
| Session Send | `POST /api/v1/sendSessionMessage/{phone}` | `POST /api/chat/message/text` |
| Delivery Status | `GET /api/v1/getMessages/{phone}` | `GET /api/chat/message/detail?messageId={id}` |

## 5. Settling Stranded "Sending" Messages

When background runs finish or network timeouts occur, rows can stay marked as `"Sending"`. The settling routine checks provider message history before marking rows as `DELIVERED` or `FAILED`, ensuring duplicate messages are never sent:

```javascript
const detail = AutomateChats.getMessageDetail(pendingMessageId);
if (detail && detail.status === 'DELIVERED') {
  row.status = 'DELIVERED';
  row.deliveredAt = detail.deliveredAt;
}
```

## Quotas & Limits
- UrlFetchApp daily limits: 20,000 calls/day (consumer) / 100,000 calls/day (Workspace).
- Automate Chats rate limits: exponential backoff retries on HTTP 429 and 5xx handled automatically.

