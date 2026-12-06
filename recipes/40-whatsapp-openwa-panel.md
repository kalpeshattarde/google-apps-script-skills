# 40 · WhatsApp through your own OpenWA gateway, with an Apps Script panel

**Problem.** A small team wants to read and answer WhatsApp from their Apps Script app, on their own number, without Meta's template approval. Apps Script cannot be the WhatsApp client: it has no browser, keeps no connection open and stops every run after 6 minutes. The tools that do keep a WhatsApp Web session online run on a server — and they are unofficial, so the number can be banned.

**Recommended solution.** Run [OpenWA](https://github.com/rmyndharis/OpenWA) (MIT, Docker) on a server you control. Apps Script is the control panel and the business logic:

- `templates/integrations/OpenWA.gs` talks to OpenWA's REST API: session state, text and file sends (each with an `Idempotency-Key`), number checks, and a 5-minute trigger (`openwaPoll`) that reads incoming messages into the sheet `_WaMessages` (table `WaMessages`).
- `templates/modules/WaPanel.gs` + the page `WhatsApp` (mockup `mockups/business/whatsapp-panel.html`): chats, unread counts, replies, a number check before a new chat, and the safe-sending rules on the server.

**Prerequisites.** A server with Docker and an https address (OpenWA's default port is 2785; put it behind a reverse proxy with a certificate). A **dedicated** phone number you can afford to lose. The app project from `create-app`. Skill: `gas-whatsapp-openwa`. Facts and dates: `research/sources.md` ("OpenWA"). Not tried against a running OpenWA server yet: the code is tested on a fake that follows OpenWA's API specification.

Before you start, read OpenWA's own warning: it connects through reverse-engineered WhatsApp Web clients, "there is always a non-zero risk of account restriction or ban", and for regulated or large-scale use the project says to use the official Cloud API instead (`templates/integrations/WhatsApp.gs`, recipe 16).

## 1. The server (you run it)

1. Start OpenWA with Docker as its README shows. The first boot prints an **admin** API key once and stores it in the container — keep it for the dashboard only.
2. Serve it on **https** (reverse proxy + certificate). `OpenWA.gs` refuses `http://`: the key travels with every request.
3. In the dashboard, create a session and link the dedicated number (scan the QR code with that phone). Wait for **ready**.
4. Create an **operator** key limited to that session (`allowedSessions`); limit it to chats as well if the app should only see some of them (`allowedChats`).
5. Turn on send pacing on the server (`SEND_PACING_ENABLED=true`, off by default). The app has its own caps too (section 4).

## 2. The app

```text
node tools/create-app.mjs --blueprint starter --name "Shop Desk" --out ../shop-desk --pages WhatsApp,Customers,Users,Settings,Logs --home WhatsApp
```

Any blueprint works: add `WhatsApp` to `--pages`, or pick the page in the app maker. create-app copies `OpenWA.gs`, `WaPanel.gs` and the `WaMessages` table. Then, on Google:

| Script Property | Value |
|---|---|
| `OPENWA_BASE_URL` | `https://wa.example.com` (no `/api`) |
| `OPENWA_API_KEY` | the operator key from step 1.4 |
| `OPENWA_SESSION_ID` | the session's id from the dashboard |
| `OPENWA_NEW_CHATS_PER_DAY` | optional, default 5 (0 = the app never starts a chat) |
| `OPENWA_SENDS_PER_MINUTE` | optional, default 6 |
| `OPENWA_KEEP_DAYS` | optional, default 90 (older messages are deleted daily) |

Run `setupDatabase()`, then install the triggers (Automations page, or `Triggers.installAll()` from the editor, as the account that should own them). Open the **WhatsApp** page: the card should say **Connected**.

## 3. Incoming messages

`openwaPoll` runs every 5 minutes; **Check for new messages** on the page runs a short one. It reads OpenWA's message list **in arrival order** (newest first, 100 per page) and stops 10 minutes below where the last finished walk began, so a message that reaches the gateway late with an old timestamp is still found. A walk cut short by the time budget continues next run. The first run reads the last 24 hours. Every row is keyed by the WhatsApp message id, so a message is stored once.

Webhooks are not used by default: OpenWA does not follow redirects and a web app answers every POST with one, so OpenWA would count each delivery as failed and retry it; and its signature header can't be read in `doPost`. The option is in `OpenWA.gs` (`?source=openwa&key=…`) with de-duplication, if you test it on your deployment.

After each finished walk the poll also re-reads the **outgoing** messages of the last 48 hours (up to 500; 100 from the page's button). A reply's status moves forward as WhatsApp's receipts arrive — sent → delivered → read, or not delivered — and never back. Messages typed on the linked phone are stored too, marked "from the phone", so a thread shows the whole conversation; a new chat started from the phone counts toward the daily new-chat limit, because the ban risk belongs to the number.

## 4. Sending

From the page, replies go out at once. A number that never wrote to you needs a confirmation, and only `OPENWA_NEW_CHATS_PER_DAY` such chats can be started a day: messages people did not ask for are the main reason numbers get banned.

From your own server code, give each business event its own key, so running it twice sends once:

```javascript
// Tell a customer their order is ready: once, even if this runs twice.
function notifyOrderReady_(order) {
  if (!order.phone) return null;
  try {
    // Same key within 24 hours = OpenWA replays its first answer instead of sending again.
    return OpenWA.sendText(order.phone, 'Hello ' + order.name + ', order ' + order.number + ' is ready for pickup.', {
      idempotencyKey: 'order-' + order.id + '-ready'
    });
  } catch (err) {
    // IDEMPOTENCY_OUTCOME_UNKNOWN: it may have gone out, so never resend blindly.
    Log.warn('orders', 'WhatsApp not confirmed: ' + err.message, { order: order.id, code: err.details && err.details.code });
    return null; // fall back to email here if the customer has one
  }
}
```

`OpenWA.sendText` is the plain client: the page's new-chat rules live in `WaPanel.gs`. Use it from code only for people who gave you their number for this purpose. `OpenWA.sendMedia('document', to, { blob, caption })` sends a file (a PDF from `PdfEngine.gs`, for example).

## Test

- `node --test tests/openwa.test.mjs` — the client, the poll, the webhook option and the panel routes on a fake OpenWA server (including the example above, taken from this file).
- `node tools/page-check.mjs --project ../shop-desk --as owner,editor,viewer` — the page in the local emulator.
- On Google, before relying on it: send to your own second phone, reply from it, press **Check for new messages**, and confirm the reply appears once. Recipe 35 lists other checks for your account.

## Common failures

| What you see | Cause | Fix |
|---|---|---|
| Card: "not set up yet" | Script Properties missing | Add the three properties (section 2) |
| Card: "Server not reachable" | Server down, wrong URL, or `http://` | Open `OPENWA_BASE_URL` + `/api/health` in a browser; use https |
| "OpenWA refused the API key" | Wrong, revoked or expired key | Make a new operator key; update `OPENWA_API_KEY` |
| "The OpenWA key may not do this" | The key's session or chat scope, or the server's IP allow-list | Scope the key to `OPENWA_SESSION_ID`; Apps Script's outgoing addresses are Google's, so don't rely on an IP allow-list (unverified) |
| Card: "Scan the QR code in OpenWA" | Session waiting for a link | Scan in the dashboard. Some accounts ask for a passkey and never link — OpenWA cannot finish that step |
| Card: "Disconnected" / "Needs attention" | Phone offline, WhatsApp Web reloaded, an onboarding screen | Check the phone and the dashboard; sends wait until **Connected** |
| "The message may have been sent" | OpenWA could not prove the outcome | Look at the chat on the phone before sending again |
| "reached its sending limit" | OpenWA's send pacing | Wait (`retryAfterSeconds`); send less |
| A new customer never gets the first message | WhatsApp drops some first messages to new contacts although the API says sent | Ask them to message you first |
| New messages appear late | Triggers not installed, or another run holds the poll | Install the triggers; "Already checking in the background" means a run is busy |
| A reply stays "sent" or "delivered" | Not delivered or not opened yet; receipts are followed for 48 hours only | Check on the phone; older messages keep their last status |
| A reply shows "not delivered" | WhatsApp reported the send as failed | Check the number; for a first message to a new contact see the row above about first messages |

**Limits.** Media is not downloaded: a photo shows as its caption or `[image]`. Replies show sent, delivered, read or not delivered for 48 hours after they go out. Group chats show as "Group" plus the end of their id (no group name). A chat shows its last 200 messages; the sheet keeps `OPENWA_KEEP_DAYS` of history. Each poll reads up to 100 messages per request within a 3-minute budget.

**Security & privacy.** The key is in Script Properties and never in logs or errors. Every panel route needs the editor role. `_WaMessages` holds phone numbers, names and message text: it is an internal table (not reachable through `records.*`), but anyone who can open the spreadsheet can read it — share it with as few people as possible. OpenWA itself says it is not for health, finance or EU/EEA end users under compliance rules.
