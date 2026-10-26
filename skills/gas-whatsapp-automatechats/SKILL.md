---
name: gas-whatsapp-automatechats
description: WhatsApp messaging via Automate Chats API (X-API-Key) and WATI migration: approved template discovery, variable payload skeletons, template and session text sends, broadcast campaigns, delivery tracking, and settling stranded sending rows.
---

# Automate Chats WhatsApp Integration & WATI Migration

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Tested integration: [AutomateChats.gs](../../templates/integrations/AutomateChats.gs). Quotas and platform limits: [research/limitations.md](../../research/limitations.md).

For WhatsApp on your own number through a gateway you host (OpenWA, unofficial), use the gas-whatsapp-openwa skill instead.

Use this skill when you need to send WhatsApp template messages, run broadcast campaigns, migrate from WATI to Automate Chats (`https://api.automatechats.com`), track message delivery status, or settle stranded messages in Google Sheets.

---

## 1. WATI vs Automate Chats Architecture

When migrating from legacy WATI implementations to Automate Chats, map the request headers and endpoints:

| Dimension | Legacy WATI | Automate Chats |
|---|---|---|
| **Base URL** | `https://live-mt-server.wati.io` or regional | `https://api.automatechats.com` |
| **Authentication** | `Authorization: Bearer <TOKEN>` | `X-API-Key: ak_live_<SECRET>` |
| **List Templates** | `GET /api/v1/getMessageTemplates` | `GET /api/templates/approved?page=1&limit=50` |
| **Template Skeleton** | None (manual schema guessing) | `GET /api/templates/{id}/payload-skeleton` |
| **Send Template** | `POST /api/v1/sendTemplateMessage` | `POST /api/templates/external/message/send` |
| **Session Text** | `POST /api/v1/sendSessionMessage/{phone}` | `POST /api/chat/message/text` |
| **Delivery Status** | Webhook or `GET /api/v1/getMessages/{phone}` | `GET /api/chat/message/detail?messageId={id}` |
| **Broadcasts** | Custom loop with per-message delays | `POST /api/campaigns/auto-trigger` |

---

## 2. API Key Configuration & Storage

Automate Chats authenticates requests using secret keys generated under **More > Webhook & API > APIs**.

1. Store the key in Script Properties as `AUTOMATE_CHATS_API_KEY`:
   - Prefix is typically `ak_live_` (production) or `ak_test_` (sandbox).
   - Never commit or hardcode keys in `.gs` files.
2. In `Config.gs`:
   ```javascript
   // Project Settings -> Script properties -> AUTOMATE_CHATS_API_KEY
   const apiKey = AutomateChats.resolveApiKey();
   ```
3. Default country code: set `AUTOMATE_CHATS_COUNTRY_CODE` (e.g. `'91'` for India) in Script Properties.

---

## 3. Template Discovery & Payload Skeletons

Automate Chats templates require exact parameter alignment. Fetching approved templates dynamically avoids mismatches:

```javascript
// List all approved templates
const templates = AutomateChats.listApprovedTemplates();

// Fetch payload skeleton showing exact variable mappings
const skeleton = AutomateChats.getPayloadSkeleton('11111111-2222-3333-4444-555555555555');
// Returns: { templateId, variableMapping: { body: { "1": "Name", "2": "Amount" } } }
```

---

## 4. Message Dispatch

### Template Messages
Use approved templates for business-initiated notifications outside the 24-hour service window:

```javascript
// Positional array for {{1}}, {{2}}
const res1 = AutomateChats.sendTemplate('9876543210', 'payment_reminder', ['Asha', '₹1,499']);

// Or explicit variable mapping object
const res2 = AutomateChats.sendTemplate('9876543210', '11111111-2222-3333-4444-555555555555', {
  body: { '1': 'Asha', '2': '₹1,499' }
});

// Returns: { ok: true, messageId: 'msg_001', whatsappMessageId: 'wamid.HBgM...' }
```

### Free-Text Session Messages
Valid only within 24 hours of customer inbound interaction:

```javascript
const res = AutomateChats.sendText('9876543210', 'Thank you for contacting us! How can we assist you today?');
```

---

## 5. Broadcast Campaigns (Auto-Trigger)

For sending to multiple recipients at once without looping individual HTTP calls:

```javascript
const campaign = AutomateChats.createCampaign({
  name: 'Festival Announcement 2026',
  templateId: '11111111-2222-3333-4444-555555555555',
  phoneNumbers: ['9876543210', '9876543211'],
  variableMapping: { body: { '1': 'Special Offer' } }
});
// Returns: { ok: true, campaignId: 'camp_777' }
```

---

## 6. Delivery Tracking & Settling Stranded Messages

When sending in batches, network dropouts or timeouts can leave rows in a `"Sending"` state:

1. **Follow-Up Query**: `AutomateChats.getMessageDetail(messageId)` returns `{ status: 'DELIVERED', deliveredAt, readAt }`.
2. **Auto-Settling Routine**:
   - Scan rows with status `"Sending"` older than 5 minutes.
   - Look up message detail from Automate Chats API.
   - If found: update row to `DELIVERED`, `READ`, or `FAILED`.
   - If not found in history: mark `FAILED` with a warning so duplicate messages are never sent automatically.

---

## 7. Troubleshooting Matrix

| Error / Code | Root Cause | Remediation |
|---|---|---|
| `401 Unauthorized` | Invalid or truncated API key | Re-copy key from More > Webhook & API > APIs (`ak_live_...`). Ensure key has Chats permissions, not Calling. |
| `403 Forbidden` | Key lacks WhatsApp channel scope | Grant active WhatsApp channel permissions in Automate Chats dashboard. |
| `429 Rate Limit` | Exceeded API rate budget | Implement exponential backoff (handled automatically in `AutomateChats.gs`). |
| Template Rejected | Positional variable count mismatch | Inspect payload skeleton via `AutomateChats.getPayloadSkeleton` to verify required parameters. |
| Session Expired | Sent free-text outside 24h window | Switch to an approved template message (`sendTemplate`). |
