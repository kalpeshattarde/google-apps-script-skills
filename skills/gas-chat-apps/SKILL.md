---
name: gas-chat-apps
description: Build a Google Chat app (bot) in Apps Script - the current Workspace add-on model (addOns.chat, AddOnsResponseService) or the older interaction-event model - to answer messages and commands, post cards and run in spaces and DMs. Use when the app is a chatbot or assistant inside Google Chat, not a side panel or a standalone web app.
---

# Google Chat apps

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. A Chat app is its **own front end** — not HtmlService; it exchanges events with Google Chat and replies with text or **card** messages. Reuse the kit's server logic (validation, `SCHEMAS`, modules) behind the handlers. Docs: `chatAddOns`, `chatAdkAgent`, `chatA2aAgent`, `chatAddOnQuickstart`, `chatConfigure`, `chatInteractions`, `chatCards`, `chatAppHome`, `addOnEvents`, `addOnManifests`, `addOnsResponse`, `chatAppsScript`, `chatAdvanced`, `manifest`, `scopes`, `quotas`, `releaseNotes`. Template: `templates/integrations/ChatAddOn.gs`. Side panel instead? → `gas-workspace-addons`.

## 1. Is it a Chat app — and which model?
| Want | Build |
|---|---|
| A bot users @mention or DM; commands; posts updates into a space | **Chat app** (this skill) |
| A side panel inside Gmail/Docs/etc. | `gas-workspace-addons` |
| A standalone app on a URL | `gas-app-blueprints` |

Google now documents interactive Chat apps as **Google Workspace add-ons that extend Chat** (`chatAddOns`, checked 2026-10-21). Two models exist:

| | **Add-on model — use for new apps** | **Interaction-event model (older, still documented)** |
|---|---|---|
| Manifest | `addOns.chat` — "For new Chat apps, use the `addOns.chat` field instead" (`manifest`) | top-level `chat` field (an existing app keeps it as an empty object) |
| Events your functions get | Workspace add-on event objects | Chat API interaction events (`onMessage`, `onAddToSpace`, `onRemoveFromSpace`, `onCardClick`) |
| Replies | `AddOnsResponseService` (generally available since 2026-03-12, `releaseNotes`) | `{ text }` or a cards message object |
| Start from | Apps Script template `chat` | Apps Script template `hangoutsChat`, and clear "Build this Chat app as a Google Workspace add-on" in the Chat API configuration |
| Same project can also extend | Gmail, Calendar, Drive, Docs, Sheets, Slides (one add-on, one deployment id) | Chat only |

Existing interaction-event apps keep working; Google publishes a guide to convert them to the add-on model (`chatAddOns`). Not supported for add-on Chat apps: custom authorization cards (return the basic one) and add-on homepages in the Chat sidebar (use the App Home tab).

## 2. Setup (Cloud + Apps Script), per the Apps Script quickstart
1. A Google Cloud project (billing may be required) with the **Google Chat API enabled**; OAuth consent screen with audience **Internal** for a domain-only test.
2. Create the Apps Script project from the template (`chat` for the add-on model, `hangoutsChat` for the older model); **Deploy → Test deployments** → copy the **head deployment id**.
3. Chat API **Configuration** page: name, avatar, description; functionality (spaces and group conversations); Connection settings → **Apps Script project** and paste the deployment id; visibility → specific people and groups in your domain.
4. Test: in Google Chat, **New chat**, type the app's name, open a direct message and send a message. Not listed? Check the visibility setting.

Re-deploy a new version for each code change (`gas-deployment-maintenance`); change the deployment id in the Chat configuration only if it changes. For an add-on, use the same deployment id the rest of the add-on uses.

## 3. Handlers
- **Add-on model** (checked 2026-10-22; start from `templates/integrations/ChatAddOn.gs`):
  - Trigger functions — defaults `onMessage`, `onAddedToSpace`, `onRemovedFromSpace`, `onAppCommand` (slash commands, quick commands, message actions), `onAppHome` (Home tab); renamable under Connection settings → Triggers (`chatConfigure`).
  - Event (`addOnEvents`): `event.chat.user`, `event.chat.space`, and one payload — `messagePayload.message`, `addedToSpacePayload`, `removedFromSpacePayload`, `buttonClickedPayload` (button parameters in `event.commonEventObject.parameters`, form values in `.formInputs`), or `appCommandPayload.appCommandMetadata.appCommandId` / `.appCommandType` (`SLASH_COMMAND`, `QUICK_COMMAND`) with `.message` for slash commands.
  - Reply (`chatInteractions`, `chatCards`, `chatAppHome`): `{ hostAppDataAction: { chatDataAction: { createMessageAction: { message: { text, cardsV2 } } } } }` for messages, or `{ action: { navigations: [{ pushCard: card }] } }` for `onAppHome` — plain JSON works, or build it with `AddOnsResponseService` (`addOnsResponse`) / `CardService`. Reply within 30 seconds, in the same space.
  - Manifest (`addOnManifests`): `addOns.chat` is required, `oauthScopes` only if the app uses OAuth; `addOns.common` is ignored in Chat.
  - Not on the event pages — don't build on them without a real test: the sender's email, `message.text`/`argumentText` values. The template doesn't trust the event for identity; it runs every command as the active user through `api()`.
- **Interaction-event model:** the documented handler names (`chatAppsScript`):
```js
function onMessage(event) {            // user DMs the app or @mentions it in a space
  const name = event.user && event.user.displayName || 'there';
  return { text: 'Hi ' + name + '. Try /help.' };
}
function onAddToSpace(event)    { return { text: 'Thanks for adding me.' }; }
function onRemoveFromSpace(event) { /* clean up; no response needed */ }
function onCardClick(event)     { /* handle a card button action, return a message */ }
```
- **Commands** (slash commands, quick commands, message actions) are configured in the Chat API configuration and arrive on the event; branch on the command id.
- The event is **untrusted input** — validate the user, arguments and form values before acting; keep roles on the server (`gas-auth-security`). Don't echo secrets into a space.

## 4. Reuse the kit backend
Handlers are ordinary functions. `ChatAddOn.gs` routes each command id in `CHAT_COMMANDS` to an existing route through `api(action, payload)`, so the person's role, row rules and validation apply exactly as on the app's pages; a refusal becomes a plain "no access" reply, never data. Add a command: create it on the Chat API Configuration page, add `'<id>': { help, run }` to `CHAT_COMMANDS`, call a route, test on fakes like `tests/chat.test.mjs`.

**Buttons and dialogs** (checked 2026-10-22: `chatDialogs`, `chatCollectInfo`, `chatContactFormSample`):
- `/add` answers with a button that opens a dialog with the `CHAT_ADD_FIELDS`; Save calls `records.create`.
- Every `/find` result has a **Change status** button: a dropdown of the schema's status values, saved with `records.update`.
- The documented shapes, from Google's Apps Script contact-form sample:
  - A button runs the function named in `onClick.action.function`; `interaction: "OPEN_DIALOG"` opens a dialog.
  - Open a dialog with `{ action: { navigations: [{ pushCard: card }] } }`.
  - Typed values arrive as `commonEventObject.formInputs[name].stringInputs.value[0]`, button parameters as `commonEventObject.parameters`.
  - On failure, close it with `endNavigation: { action: "CLOSE_DIALOG" }` and a `notification`. On success, post a message.
- Dialogs open only in answer to a click or command, and only the person who opened one sees it.
- **Every function a button names is public.** So it reads and writes through `api()` as the active user, never with a fixed role. The "can write" check before opening a dialog only spares people a form they couldn't save; the server checks again.
- Chat may retry a failed request, so give the add table a unique field (Customers has `email`). A repeat is then a CONFLICT, not a duplicate.
- Unverified: whether posting the success message also closes the dialog; the sample relies on it. Long work must not block the reply: acknowledge, then do the work in a **job** (`gas-automation-engine`) and post back to the space later through the Chat API (advanced Chat service, `chatAdvanced`) if needed.
- Cards posted later (release notes 2026-10-23, `workspaceReleaseNotes`): creating card messages **on behalf of a signed-in user** is now generally available, and the app can update those cards afterwards with `spaces.messages.replaceCards` (`chatReplaceCards`: app authentication, `chat.bot` scope, only cards the app created). The `spaces.messages` reference (`chatMessages`) still said Developer Preview on 2026-10-24, so check it before relying on user-authenticated cards. The kit's template doesn't use either.

**AI agents behind a Chat app** (checked 2026-10-22: `chatAdkAgent`, `chatA2aAgent`, `chatAgentSamples`). Two ways:

| | **Agent inside Apps Script** (the kit) | **Remote agent** (Google's ADK and Agent2Agent samples) |
|---|---|---|
| Where the agent runs | The app itself: `/ask` in `ChatAddOn.gs` → `ai.chat` → `AiTools.gs` (allowlisted, read-only tools) → `AiClient.gs` | A Python agent built with the Agent Development Kit on **Vertex AI Agent Engine**. Apps Script is only the Chat front end, calling it with `UrlFetchApp`: ADK → `…/v1/<engine>:streamQuery?alt=sse`; A2A → `…/v1beta1/<engine>/a2a/v1/message:send`, then polls `…/tasks/<id>` |
| Whose rights it uses | The person's app role and row rules, through `api()` | A **service account** (role Vertex AI User). The samples sign in with an exported key in Script Properties and the OAuth2 library. Google warns that exporting a key "is not recommended in production". The ADK sample passes the Chat user id only as a session id |
| Reply | Synchronous, within Chat's 30 seconds | `onMessage` returns nothing; answers are posted later with the Chat API (`Chat.Spaces.Messages.create`, `chat.bot` scope) |
| Needs | An AI provider key or Vertex AI (`AiClient.gs`) | Business or Enterprise Workspace, a Cloud project with billing, the Chat, Vertex AI and Cloud Resource Manager APIs, an Internal consent screen. Agent2Agent is in **Preview** |

Choose the in-app agent when the answers come from the app's own data. People then see only what their role allows, and the kit tests it.

Choose a remote agent only for work that belongs outside Apps Script: long multi-step reasoning, Python libraries, other systems. Then:
- If it needs the app's data, give it `AgentApi.gs` with a narrow `AGENT_ROLE` and `AGENT_TABLES`, never the spreadsheet itself.
- Prefer keyless service-account authentication to an exported key.
- Cap any polling loop well under the 6-minute execution limit; the A2A sample's loop has no cap.
- Tell people the agent doesn't act with their own access.

The kit ships no remote-agent client: the agent itself is Python, outside this kit's Apps Script scope.

## 5. Limits (verify live — `gas-performance-quotas`)
- Text formatting (since 2026-10-16, `workspaceReleaseNotes`): a Chat app can default to Markdown or Chat's own syntax (Cloud console → Chat API → Configuration); `markupSyntax` on a message overrides it (`chatMessages`). The same `*`, `_` or `` ` `` renders differently under each, so set it when the text has formatting. `ChatAddOn.gs` sends plain text. Unverified: whether add-on replies honour `markupSyntax`.
- Each event runs under the 6-minute execution limit and standard quotas (`quotas`); reply fast, defer heavy work.
- **Unverified here (needs a real Chat deployment):** message and card size limits (the template caps replies at 3,000 characters, a kit choice), inbound event rate, whose authorization add-on handlers run with (if each user's, each user also needs access to the app's spreadsheet), the scopes an asynchronous post-back needs, dialog specifics. Build against the quickstart template and test in a real space.

## 6. Checklist
- [ ] Model chosen: add-on (`addOns.chat`, `AddOnsResponseService`) for new apps; older apps keep or convert.
- [ ] Chat API enabled; consent screen set; Apps Script connection with the head deployment id.
- [ ] Event validated; roles enforced server-side; no secrets posted into spaces; links constrained.
- [ ] Heavy work deferred to a job, not done inside the event handler.
- [ ] Tested in a real space or DM in your domain.
