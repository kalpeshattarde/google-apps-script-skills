---
name: gas-workspace-addons
description: Build Google Workspace add-ons in Apps Script - a Card Service UI that appears inside Gmail, Calendar, Drive, Docs, Sheets, Slides (and Editor add-ons), driven by homepage and contextual triggers declared in the appsscript.json addOns manifest. Use when the app must live inside a Google host app's side panel rather than as a standalone web app or sidebar.
---

# Google Workspace add-ons

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. **This is a different front end from the rest of the kit.** The kit's pages are HtmlService (web app / bound sidebar, `UiKit.html`); an add-on's UI is built with **Card Service** (no HTML, no `UiKit.html`). The server side still benefits from the kit — put your logic in modules/routes and call them from the add-on's trigger functions. Docs: `addonsOverview`, `addonTypes`, `cardService`, `gmailAddonManifest`, `scopes`, `manifest`.

## 1. Is an add-on the right shape?
| Want | Build | Skill |
|---|---|---|
| A side panel inside Gmail/Calendar/Drive/Docs/Sheets/Slides, installable from Marketplace | **Workspace add-on** (this skill) | — |
| A sidebar/dialog inside one spreadsheet/doc you own | Bound script + HtmlService | `gas-html-service` |
| A standalone branded app on its own URL | Web app | `gas-app-blueprints`, `gas-html-service` |
| A chatbot in Google Chat | Chat app | `gas-chat-apps` |

A **Workspace add-on** shows one add-on across the host apps you declare; an **Editor add-on** is the older per-editor type. Google's guidance is to build new work as Workspace add-ons and upgrade old Gmail/Editor add-ons to them (`gmailAddonManifest`).

**The add-ons platform now also carries three other surfaces** (checked 2026-10-21; templates for all three since 2026-10-22 — see `research/google-ecosystem-review.md`):
| Surface | What it is | Where it is declared |
|---|---|---|
| **Chat app** | A bot in Google Chat, built as an add-on that extends Chat | `addOns.chat` → `gas-chat-apps` (`chatAddOns`); **template:** `templates/integrations/ChatAddOn.gs` |
| **Link previews (smart chips)** | A card when someone pastes your app's link in Docs, Sheets or Slides (Slides shows a linked title, not a chip) | `linkPreviewTriggers` under `addOns.docs/sheets/slides`, scope `workspace.linkpreview` (`linkPreviews`, `linkPreviewManifest`); **template:** `templates/integrations/LinkPreviews.gs` + `templates/link-previews/manifest-fragment.json` |
| **Workspace Studio steps and starters** | Your functions as steps (and event starters) in users' no-code flows | `addOns.studio.flows.workflowElements` (Google's pages disagree: the quickstart shows `addOns.flows`); **templates:** steps `templates/integrations/StudioSteps.gs` + `templates/studio/manifest-fragment.json`, recipe 34; starter `templates/integrations/StudioStarters.gs` + `templates/studio/starter-manifest-fragment.json`, recipe 37 (`workspaceStudio`, `studioBuildStarter`) |

**Workspace Studio steps (template, recipe 34).** "Add a record" and "Find a record" over the app's `Db`, on tables in `STUDIO_TABLES`. `onConfigFunction` returns a card whose widget `name`s match the input ids; `onExecuteFunction` must return every declared output (`AddOnsResponseService.newReturnOutputVariablesAction().addVariableData`) and reports problems with `newReturnElementErrorAction()` (actionable = "Fix it" link; retryable = up to 5 retries). Whose account a step runs as is not documented, so the steps act as `Session.getActiveUser()` with that person's app role — never an elevated account. Test with Deploy → Test deployments → Install; the admin setting "Allow unpublished (test) custom steps" must be on.

**Workspace Studio starter (template, recipe 37).** "Record added" starts a person's flow for each new record in a table of `STUDIO_STARTER_TABLES`. Checked 2026-10-23 (`studioBuildStarter`, `installable`, `addonTriggers`):
- A starter is a `workflowTrigger` with `onManageFunction`: `triggerCreation` `{ triggerId, notifyUri, inputs }` when the flow is turned on, `triggerDeletion` `{ triggerId }` when it is turned off (handle repeats). Fire = `POST notifyUri` with a Bearer token (scope `workspace.studio.trigger`), body `{ name, outputs, log, requestId }`; 404 = stop for good, 429 = back off (100 per minute per user). It needs a **standard** Cloud project with the Workspace Studio API enabled. Studio has no test runs for starters.
- Apps Script polls from a time-driven trigger with `ScriptApp.getOAuthToken()`. **An add-on's time-driven trigger runs at most once an hour**, so records arrive up to about an hour late; say so before you promise "instant". A web app executing as "Me" drops the scope, so you can't fire for other people from a page.
- The template keeps each person's subscriptions in their User Properties and gives them one hourly trigger, so it reads with their app role (row rules, hidden fields) and sends with their token. It sends only to `https://workspacestudio.googleapis.com/v1/triggers/<id>:fire`, because `onManageFunction` is public and an event can be forged. Its cursor looks back 10 minutes, because `Db` stamps `createdAt` before the lock.
- **`urlFetchWhitelist`** (documented, manifest page): once present, *every* fetch must match a prefix; it is required for deployments. Add the app's other services before you add it.

**Link previews (template).** A link `<web app /exec URL>?page=Customers&id=<record id>` pasted in Docs, Sheets or Slides becomes a chip whose card shows the fields listed for that page in `LINK_PREVIEW_PAGES`. Checked 2026-10-22 (`linkPreviews`, `linkPreviewManifest`, `addOnEvents`, `linkPreviewSample`):
- The trigger function gets `event.docs.matchedUrl.url` (`event.sheets` / `event.slides` in those apps) and returns a `Card`; the header title becomes the chip title. `labelText` is required on every trigger, even for Slides (Slides shows a linked title with a hover card, not a chip). Cards are cached per user for 5 minutes.
- Google's guide sample and its `3p-resources` sample return a `Card`; the `LinkPreview` reference (`cardLinkPreview`) says to return a `LinkPreview`. The template follows the two working samples.
- Each lookup is `api('records.get')` as the active user, so only rows the person may read are previewed. Others get a notice with no data; links to other pages get nothing.
- Unverified: whether an add-on may claim `script.google.com` links, and the identity the function runs as. Try both with a test deployment before relying on them.

## 2. Manifest (`appsscript.json` → `addOns`)
```json
{
  "addOns": {
    "common": {
      "name": "My Add-on",
      "logoUrl": "https://.../logo.png",
      "homepageTrigger": { "runFunction": "onHomepage" }
    },
    "gmail":    { "contextualTriggers": [{ "unconditional": {}, "onTriggerFunction": "onGmailMessage" }] },
    "drive":    { "homepageTrigger": { "runFunction": "onDriveHome" } },
    "docs":     { "homepageTrigger": { "runFunction": "onDocsHome" } },
    "sheets":   { "homepageTrigger": { "runFunction": "onSheetsHome" } },
    "calendar": { "homepageTrigger": { "runFunction": "onCalHome" } }
  },
  "oauthScopes": ["https://www.googleapis.com/auth/gmail.addons.current.message.readonly", "..."]
}
```
- **Homepage trigger**: runs when the panel opens with no context; return the default card(s).
- **Contextual trigger**: runs for the open item (a message, an event, a file). Gmail contextual triggers currently support only `unconditional` criteria (fire for every opened message).
- Each host section has its own fields; check the host's manifest reference. Scopes are **explicit** here — add only what the cards use (`scopes`).

## 3. A trigger function returns cards
```js
function onHomepage(e) {
  const card = CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('My Add-on'))
    .addSection(CardService.newCardSection().addWidget(
      CardService.newTextParagraph().setText('Hello')))
    .build();
  return [card];               // return a Card or array of Cards
}
```
- Build UI only with `CardService` widgets (`cardService`): headers, sections, `TextInput`, `SelectionInput`, `TextButton`, `DecoratedText`, images.
- Buttons fire **actions** (`CardService.newAction().setFunctionName('onSave')`); the handler returns an `ActionResponse` / `Navigation` to update or push cards. No `google.script.run`, no client JS.
- Event object `e` carries host context (e.g. the open Gmail message id) and form inputs — never trust it blind; validate like any input (`gas-auth-security`).

## 4. Reuse the kit's backend
Add-on trigger functions are just Apps Script functions, so they can call the kit's modules directly:
```js
function onSave(e) {
  const res = api('users.save', readForm_(e)); // same roles, validation and locks as the web app
  if (!res.ok) return CardService.newActionResponseBuilder().setNotification(CardService.newNotification().setText(res.error.message)).build();
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText('Saved')).build();
}
```
Keep validation, locks and `SCHEMAS` on the server exactly as for a web app. **Set `SPREADSHEET_ID`** (Script Property or `APP.SPREADSHEET_ID`; kit convention): an add-on runs next to the user's own file, so `getActiveSpreadsheet()` is not the app's data. It may be the user's sheet or nothing (unverified). `LinkPreviews.gs` refuses to run without the setting. Branding (`gas-app-branding`) applies to names/logo you set in the manifest and card headers, not the kit's CSS tokens.

## 5. Limits and testing (verify on a real account — `gas-performance-quotas`)
- Several Google accounts signed in at once ("multi-login") is not supported for Apps Script, add-ons or web apps (documented): test with one account, or in a private window; tell users the same (`gas-web-app-access`). Add-on code that reads app data checks `appSpreadsheetId_()` first — the active file may be the user's own.
- Each trigger runs under the host's add-on execution limits and the standard quotas (`quotas`); keep card builders fast and do heavy work in jobs (`gas-automation-engine`).
- Test with **Deploy → Test deployments → Install**; the add-on appears in the host's side panel for your account. Publishing (Marketplace listing, app review, OAuth verification) is documented step by step in [publishing.md](publishing.md). Private versus public is **permanent**. Updates are a **new version on the same deployment**, never a new deployment. The kit does not automate it.
- **Unverified here (needs a real account and host):** exact per-host trigger timing and card-size limits; whether private add-ons need OAuth verification, and whether code-only updates are reviewed again ([publishing.md](publishing.md)). Build against the host manifest reference and test live.

## 6. Checklist
- [ ] Right shape chosen (table 1) — an add-on, not a web app/sidebar.
- [ ] `addOns.common` + each host section in `appsscript.json`; only the scopes the cards use.
- [ ] UI is Card Service only; actions validate their event input on the server.
- [ ] Backend logic shared with the kit's modules/routes, not duplicated.
- [ ] Tested via Test deployments in the real host app; limits noted as unverified until then.
