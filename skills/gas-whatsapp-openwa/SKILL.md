---
name: gas-whatsapp-openwa
description: WhatsApp through a self-hosted OpenWA gateway with Apps Script as the panel and business logic - when to choose it over the Cloud API, the server you run, scoped keys, ban-risk rules the app enforces, polling instead of webhooks, OpenWA.gs and the WhatsApp page, troubleshooting by session state. Use when someone names OpenWA or wants WhatsApp without Meta templates.
---

# WhatsApp with a self-hosted OpenWA gateway

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/integrations/OpenWA.gs` (client, poll, webhook option), `templates/modules/WaPanel.gs` (routes, safe-sending rules), table `WaMessages` in `templates/data/Schemas.gs`, page mockup `mockups/business/whatsapp-panel.html`. Walk-through: `recipes/40-whatsapp-openwa-panel.md`. Tests: `tests/openwa.test.mjs`. Docs keys: `openwa`, `openwaApi`, `openwaRisk`, `whatsappCloud`. Facts with dates and status labels: `research/sources.md` ("OpenWA"). Related skills: `gas-api-integrations` (HTTP and webhook patterns), `gas-whatsapp-automatechats` (a commercial WhatsApp provider), `gas-tiered-reminders`, `gas-frontend-quality`, `gas-security-review`.

Facts below were read from OpenWA **v0.25.0** (commit 0fb74b2, 2026-10-25). OpenWA changes often: re-read its API specification before you rely on a detail. The kit's code has been tested on a fake server that follows that specification, **not against a running OpenWA server** — say so when you hand it over, and use the check in recipe 40 ("Test").

## 1. Decide first

| The person needs… | Use | Why |
|---|---|---|
| Messages to customers who never wrote, campaigns, reminders at scale, anything regulated (health, finance, EU/EEA end users) | The official **WhatsApp Cloud API** (`templates/integrations/WhatsApp.gs`, recipe 16) | Approved templates; no ban risk from unofficial clients. OpenWA's own README says to treat it as "not approved" for these |
| A provider that hosts it for them | `gas-whatsapp-automatechats` | No server to run |
| Replies to people who write to them, on their own number, from the app; internal tools; prototypes | **OpenWA + this kit** | Free and self-hosted; Apps Script reads, replies and keeps the record |
| WhatsApp running inside Apps Script itself | Not possible | No browser, no lasting connections, 6-minute runs. A gateway on a server must hold the session |

If they still want OpenWA for cold or bulk messaging, say plainly that it gets numbers banned (§4) and point to the Cloud API.

## 2. What runs where

| Piece | Runs on | Does |
|---|---|---|
| OpenWA (Docker) | A server the person controls, behind https | Keeps the WhatsApp Web session online (linked by QR code), stores messages, offers a REST API with `X-API-Key` |
| `OpenWA.gs` | Apps Script | `status()`, `sendText()`, `sendMedia()`, `checkNumber()`, `poll()` (incoming, then delivery statuses and messages typed on the phone); triggers `openwaPoll` (every 5 minutes) and `pruneWaMessages` (daily) |
| `WaPanel.gs` | Apps Script | Routes `wa.status`, `wa.chats`, `wa.messages`, `wa.seen`, `wa.send`, `wa.check`, `wa.refresh` — editor role — and the safe-sending rules |
| Page `WhatsApp` | The web app | Connection card, chats with unread counts, replies, number check before a new chat |
| `_WaMessages` sheet | The app's spreadsheet | Every message once (key: WhatsApp message id); personal data |

## 3. Set up — procedure

1. **Server** (the person runs it; you can't do it from Apps Script): OpenWA with Docker per its README; https in front (reverse proxy + certificate) — `OpenWA.gs` refuses `http://` because the key travels with every request. The first boot prints an admin key once: dashboard use only.
2. **Number:** a **dedicated** number they can afford to lose. Link it in the dashboard (QR code). Warm a fresh number up for several days (normal chats with saved contacts) before the app sends anything.
3. **Key:** an **operator** key limited to that session (`allowedSessions`), and to chats (`allowedChats`) if the app should see only some. Never the admin key.
4. **Server pacing:** `SEND_PACING_ENABLED=true` (off by default).
5. **App:** `create-app` with `WhatsApp` in `--pages` (or the app maker), or copy `OpenWA.gs`, `WaPanel.gs`, the `WaMessages` schema and the `typeof WaPanelModule` line of `kitModules_()` into an existing project.
6. **Script Properties:** `OPENWA_BASE_URL` (no `/api`), `OPENWA_API_KEY`, `OPENWA_SESSION_ID`; optional `OPENWA_NEW_CHATS_PER_DAY` (5), `OPENWA_SENDS_PER_MINUTE` (6), `OPENWA_KEEP_DAYS` (90). Put the key in Script Properties only — never in code, a prompt, the sheet or a log.
7. `setupDatabase()`, then install the triggers from the account that should own them (Automations page or `Triggers.installAll()`).
8. Open the **WhatsApp** page: "Connected", the linked number, "Last checked …" after the first poll. Then the end-to-end check in recipe 40 ("Test").

## 4. Ban risk — what the app enforces and what only people can do

OpenWA's README: "There is always a non-zero risk of account restriction or ban." Treat every rule below as required.

| Rule (OpenWA README, "Safe-sending guidelines") | Enforced by the kit | What people must do |
|---|---|---|
| No cold messages to people who never wrote | `wa.send` refuses a chat with no incoming message unless `confirmNew: true` (the page asks); at most `OPENWA_NEW_CHATS_PER_DAY` such chats a day (0 = never) | Message only people who gave their number for this; ask new customers to write first |
| Pace sends | At most `OPENWA_SENDS_PER_MINUTE` sends a minute from the app; OpenWA's own pacing if turned on | No bulk sends through OpenWA |
| Never send twice by accident | Every send carries an `Idempotency-Key`; the page uses one key per message, code uses one per business event | Use a key derived from the event (`order-<id>-ready`), not a random one, in your own code |
| Dedicated number, warm-up, opted-in people | — | Their decision; write it into the handover |
| A fallback for anything important | — | Email (`Messaging.gs`) or SMS for logins, payments, deadlines |
| Hosting IP | — | Datacenter IPs are flagged more (OpenWA README); their call |

`OpenWA.sendText()` from your own code is the plain client: the new-chat rules live in `WaPanel.gs`. When code sends to customers, it must be people who expect that message (recipe 40's order example).

## 5. Incoming messages — poll, not webhook

| | Poll (default) | Webhook (option) |
|---|---|---|
| How | `openwaPoll` every 5 minutes; **Check for new messages** runs a short one (`wa.refresh`, max 3 pages) | OpenWA posts `message.received` to `/exec?source=openwa&key=<WEBHOOK_KEY_OPENWA>` |
| Works with Apps Script? | Yes | Only partly: OpenWA never follows redirects and a web app answers POSTs with one, so OpenWA counts each delivery as failed and retries it; `doPost` can't read the `X-OpenWA-Signature` header. Unverified on a real server |
| Delay | Up to 5 minutes | Seconds |
| Duplicates | Keyed by WhatsApp message id | Keyed by `idempotencyKey` and message id; the poll and the webhook never store a message twice |

How the poll reads (why not `since`): OpenWA's list is ordered by **arrival in the gateway**, and `after` pages through that order; its `since` filter uses the **message's own time**, so a message that arrives late with an old time (phone offline) would be skipped. The poll walks the arrival order and stops 10 minutes below the newest arrival of the last finished walk; a walk cut by the 3-minute budget resumes from its cursor; a cursor OpenWA no longer knows restarts the walk from the top. The first run reads the last 24 hours. Delete the Script Property `OPENWA_POLL` to start again.

Outgoing: after each finished walk the poll re-reads the outgoing messages of the last 48 hours (5 pages; the page's button 1). OpenWA stores messages typed on the linked phone as outgoing and moves a message's status forward as receipts arrive; the kit does the same — sent → delivered → read, `failed` only from sent, never back — and stores phone-typed messages with an empty `sentBy` ("from the phone"). They count toward `OPENWA_NEW_CHATS_PER_DAY`: the ban risk is the number's, whoever typed.

## 6. Errors — what each one means

| Kit error | OpenWA answer | Tell the person |
|---|---|---|
| `CONFIG` "refused the API key" | 401 | Key wrong, revoked or expired: new operator key |
| `CONFIG` "may not do this" | 403 | Key's session/chat scope or the server's IP allow-list. Apps Script calls come from Google's addresses: don't rely on an IP allow-list (unverified) |
| `NOT_FOUND` | 404 | `OPENWA_SESSION_ID` wrong |
| `BUSY` "not connected" | 409, or 400 "not started" | Session not **ready** (see §7); a few seconds while WhatsApp Web reloads |
| `UPSTREAM` "may have been sent" | 409 `IDEMPOTENCY_OUTCOME_UNKNOWN` | Look at the chat before sending again — never resend blindly |
| `CONFLICT` | 422 `IDEMPOTENCY_KEY_REUSED` | Same key, different text: one key per message |
| `RATE_LIMIT` | 429 `SEND_PACING_LIMITED` (`retryAfterSeconds`), or the app's own caps | Wait; send less |
| `UPSTREAM` "did not answer" / "Could not reach" | 503, network error | Try again; check the server. A number check that WhatsApp didn't answer is an error, never a "no" |

The API key never appears in errors (`Http.gs` keeps request headers out; tested).

## 7. Troubleshooting by session state (the page's card)

| State | Card | Do |
|---|---|---|
| `ready` | Connected | — |
| `qr_ready` | Scan the QR code in OpenWA | Scan with the dedicated phone. If the phone asks for a **passkey** or "continue on your other device" and never links, neither engine can finish that (OpenWA README); don't log out a session that works |
| `initializing`, `authenticating`, `created` | Connecting / Not started | Wait; start the session in the dashboard |
| `disconnected` | Disconnected | Phone offline or logged out; check the phone, then the dashboard |
| `action_required` | Needs attention in OpenWA | Often an onboarding screen in WhatsApp Web; see OpenWA's troubleshooting FAQ |
| `failed` | Failed | Read `lastError` on the card; restart in the dashboard |
| restriction set | Restricted by WhatsApp | WhatsApp limited the account; OpenWA can't lift it — the owner appeals to WhatsApp |
| — | Server not reachable | Open `OPENWA_BASE_URL` + `/api/health`; certificate; firewall |

## 8. Privacy and data

- `_WaMessages` holds numbers, names and message text. It is `internal` (no `records.*` access), but anyone who can open the spreadsheet can read it: share it with as few people as possible.
- Old messages are deleted daily after `OPENWA_KEEP_DAYS`. A chat whose messages were all deleted counts as new again (it needs the confirmation).
- Don't log message text or numbers (`Log` lines in the kit carry ids and counts only).
- Messages typed on the linked phone are stored too (last 48 hours at each poll).
- Media is not downloaded (`inlineMedia=false`): a photo shows as its caption or `[image]`. Downloading it would put files into Drive — a separate decision with its own scope.

## 9. Change or extend — checklist

- [ ] New route: add it to `WaPanelModule.routes` with role `editor` or higher; the mockup's mock route uses the same name and payload (`tests/modules.test.mjs` checks every `gasRun` action has a route).
- [ ] Any new send path goes through `OpenWA.sendText`/`sendMedia` with a meaningful `idempotencyKey`, and through the new-chat rules if people can start chats with it.
- [ ] No HTTP call inside `Db.withLock_` (the per-minute slot is reserved under the lock, the send happens after).
- [ ] Tests in `tests/openwa.test.mjs` on the fake server; break each new rule on purpose and see a test fail.
- [ ] Page changes: rebuild (`node tools/build-catalog.mjs`), `node tools/page-check.mjs --project <app> --as owner,editor,viewer`, screenshots at 1366 px light and 390 px dark (`gas-frontend-quality`).
- [ ] New OpenWA facts: `research/sources.md` with the version you read and a status label.
