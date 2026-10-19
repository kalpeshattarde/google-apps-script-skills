---
name: gas-chat-apps
description: Build a Google Chat app (bot) in Apps Script - respond to messages and slash commands, post cards, and run in spaces/DMs - wired through the Google Chat API connection with an Apps Script deployment id. Use when the app is a chatbot or interactive assistant inside Google Chat, as opposed to a side panel (add-on) or standalone web app.
---

# Google Chat apps

Kit root: `${CLAUDE_SKILL_DIR}/../..`. A Chat app is its **own front end** — not HtmlService and not Card Service panels; it exchanges event JSON with Google Chat and replies with text or **card** messages. Reuse the kit's server logic (validation, `SCHEMAS`, modules) behind the handlers. Docs: `chatAppsScript`, `cardService` (card builders), `scopes`, `quotas`. Side panel instead? → `gas-workspace-addons`.

## 1. Is it a Chat app?
| Want | Build |
|---|---|
| A bot users @mention or DM; slash commands; posts updates into a space | **Chat app** (this skill) |
| A side panel inside Gmail/Docs/etc. | `gas-workspace-addons` |
| A standalone app on a URL | `gas-app-blueprints` |

## 2. Setup (Cloud + Apps Script)
1. A Google Cloud project with the **Google Chat API enabled** and the OAuth consent screen configured (Internal audience for a domain-only test).
2. Apps Script project for the app logic; **Deploy → Test deployments** and copy the **head deployment id**.
3. In the Cloud console Chat API **Configuration**: set Connection settings to **Apps Script** and paste the deployment id; set name, avatar, description; choose where it can be used (spaces/DMs) and limit visibility to your domain for testing.

Re-deploy a new version for each code change (same as any Apps Script deployment, `gas-deployment-maintenance`); update the deployment id in the Chat config only if it changes.

## 3. Handler functions
The Apps Script project implements event handlers that Chat calls and that return a message (text or cards):
```js
function onMessage(event) {            // user DMs the app or @mentions it in a space
  const name = event.user && event.user.displayName || 'there';
  return { text: 'Hi ' + name + '. Try /help.' };
}
function onAddToSpace(event)    { return { text: 'Thanks for adding me.' }; }
function onRemoveFromSpace(event) { /* clean up; no response needed */ }
function onCardClick(event)     { /* handle a card button action, return a message */ }
```
- `onMessage`, `onAddToSpace`, `onRemoveFromSpace`, `onCardClick` are the handler names Google's Apps Script Chat docs use (`chatAppsScript`). Return either `{ text }` or a cards response built with Card Service widgets.
- **Slash commands** are configured in the Chat API config and arrive on the event; branch on the command id in `onMessage`.
- The `event` is **untrusted input** — validate `event.user`, arguments and any form values before acting; keep roles on the server (`gas-auth-security`). Don't echo secrets into a space.

## 4. Reuse the kit backend
Handlers are ordinary functions, so call your modules/routes directly (e.g. look up a customer, enqueue a job) and format the result as a text or card reply. Long work must not block the reply: acknowledge, then do the work in a **job** (`gas-automation-engine`) and post back to the space later via the Chat API if needed.

## 5. Limits (verify live — `gas-performance-quotas`)
- Each event runs under the 6-minute execution limit and standard quotas (`quotas`); reply fast, defer heavy work.
- **Unverified here (needs a real Chat deployment):** message/card size limits, inbound event rate, async "post back to the space" behaviour and its scopes, slash-command and dialog specifics. Build against the Chat quickstart and test in a real space.

## 6. Checklist
- [ ] Chat API enabled; consent screen set; Apps Script connection with the head deployment id.
- [ ] Handlers return `{text}` or cards; `event` validated; roles enforced server-side.
- [ ] No secrets posted into spaces; links constrained.
- [ ] Heavy work deferred to a job, not done inside the event handler.
- [ ] Tested in a real space/DM in your domain.
