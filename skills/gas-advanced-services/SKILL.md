---
name: gas-advanced-services
description: Use Apps Script advanced Google services - wrappers for Google REST APIs (Sheets, Docs, Slides, Drive, Calendar, Gmail, Chat, Admin SDK, BigQuery, People, Workspace Events, Vertex AI and more) enabled per project in the manifest. Use when SpreadsheetApp, DriveApp and other built-in services lack a method you need.
---

# Advanced Google services

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. An advanced service lets a script call a Google REST API with autocomplete and OAuth handled by Apps Script, with less setup than a raw `UrlFetchApp` client. Docs: `advancedServices`, `scopes`, `manifest`, `quotas`. For non-Google APIs use `gas-api-integrations`.

## 1. Built-in service → advanced service → raw REST
| Layer | When | Cost |
|---|---|---|
| Built-in (`SpreadsheetApp`, `DriveApp`, `CalendarApp`, `GmailApp`, `DocumentApp`, `SlidesApp`) | Covers the task; simplest, no enabling | — |
| **Advanced service** (`Sheets`, `Drive`, `Docs`, `Slides`, `Calendar`, `Gmail`, `AdminDirectory`, `AdminReports`, `BigQuery`, `People`, `Tasks`, `YouTube`, Vertex AI, Chat, Workspace Events, Drive Labels, Drive Activity, Analytics Data/Admin, Classroom, Cloud Identity Groups, …) | Built-in lacks a method; you want `batchUpdate`, specific fields, or admin/reporting APIs | Enable per project; **may expose a subset** of the full API (`advancedServices`) |
| Raw `UrlFetchApp` to the REST API | You need a feature the advanced service doesn't expose (full access) | You manage the token/scope and requests (`gas-api-integrations`) |

Try the built-in service first; drop to the advanced service for scale or missing methods; only go raw when the advanced service is a subset that misses what you need.

**Changes to know (release notes, checked 2026-10-21 — `releaseNotes`):**
- The Google Analytics Management/Reporting advanced service is deprecated (2025-06-04); use the **Analytics Data** service (`analyticsData`).
- The **Vertex AI** service is generally available (2026-01-12). Its page now calls the product "Agent Platform API"; it needs a Cloud project with billing (`vertexAi`). The kit's `AiClient.gs` calls `VertexAI.Endpoints.generateContent` for Gemini.
- New in the service list since the kit's first check: **Chat** (post messages, manage spaces — `chatAdvanced`), **Workspace Events** (subscriptions to Workspace resource events — `workspaceEvents`; checked 2026-10-22, see below), **Drive Labels** (`driveLabels`; its quotas are unverified here).

**Workspace Events: what it takes, and why the kit ships no template** (checked 2026-10-22: `workspaceEvents`, `workspaceEventsOverview`, `workspaceEventsCreate`, `workspaceEventsAuth`, `workspaceEventsLifecycle`, `workspaceEventsUpdate`, `workspaceEventsLimits`):

| Topic | What Google documents |
|---|---|
| What you can watch | Chat spaces (messages, memberships, reactions, space) and Chat users (memberships, read states); Drive files and shared drives (files, comments, replies, approvals, access proposals). Drive is in Developer Preview. Meet meeting spaces and users (conferences, participant sessions, recordings, transcripts, smart notes). One target resource per subscription |
| Delivery | **Only to a Google Cloud Pub/Sub topic**, as CloudEvents (`ce-type` such as `google.workspace.chat.message.v1.created`; base64 `data`). "You can't set an Apps Script project as a push delivery endpoint in Pub/Sub." |
| Setup | A Cloud project with billing (not the default Apps Script project); enable the Workspace Events API and Pub/Sub. Create the topic in that project and grant **Pub/Sub Publisher** to the product's service account: `chat-api-push@system.gserviceaccount.com`, `drive-api-event-push@…` or `meet-api-event-push@…` |
| Lifetime | With resource data in the event: up to 4 hours (24 with domain-wide delegation). Without it: up to 7 days. Reminder events come 12 h and 1 h before expiry. An **expired subscription is deleted** and must be created again. Google: renew on a schedule (`patch` with `ttl: 0`), don't rely on reminders alone |
| Scopes | Per event type, for example `chat.messages(.readonly)`, `drive`/`drive.file`/`drive.metadata(.readonly)`, `meetings.space.readonly`. Several are **restricted** (`chat.messages.readonly`, `drive`, `drive.readonly`, `drive.metadata`), so a public app needs verification and a security assessment (`skills/gas-workspace-addons/publishing.md`). Chat apps can subscribe with app authentication after one-time admin approval |
| Apps Script service | `WorkspaceEvents.Subscriptions.create / list / get / patch / reactivate / remove`, `WorkspaceEvents.Operations.get` |
| Quotas | Writes (create, patch, delete, reactivate) and reads (get, list): 600 a minute per project and 100 a minute per user; 429 → back off |

**Decision (kit):** the consumer would have to pull Pub/Sub from Apps Script, and Google doesn't document that (unverified). Add to that billing, a topic, renewals every few hours or days, and restricted scopes, and it isn't a template the kit can test honestly. If you need it:
- Consume Pub/Sub outside Apps Script (Cloud Run), and let it call the app (`AgentApi.gs` or a webhook into `_Inbox`).
- Or use what Apps Script receives directly:
  - a Chat app for messages addressed to it (`ChatAddOn.gs`, `gas-chat-apps`);
  - installable triggers for spreadsheet edits, form submits and Calendar changes (`installable`);
  - a time-driven check for Drive.

## 2. Enable one (two edits + Cloud)
1. **Editor:** project → **Services** → Add a service → pick it → Add. This writes the manifest for you.
2. **Manifest** (`appsscript.json`) it produces — a `dependencies.enabledAdvancedServices` entry:
```json
{ "dependencies": { "enabledAdvancedServices": [
  { "userSymbol": "Drive", "serviceId": "drive", "version": "v3" }
] } }
```
3. **Cloud project:** a *default* Cloud project enables the underlying API automatically; a *standard* Cloud project needs the API enabled in the Google Cloud console.

The `userSymbol` is what you call in code (e.g. `Drive.Files.list(...)`). Pin the `version`.

## 3. Shape of the calls
Advanced services mirror the REST API's resources, methods and parameters:
```js
Sheets.Spreadsheets.Values.get(spreadsheetId, 'A1:D');
Sheets.Spreadsheets.batchUpdate({ requests: [ /* one array, not a loop */ ] }, spreadsheetId);
Drive.Files.list({ q: "'<folderId>' in parents", fields: 'files(id,name)', pageSize: 100 });
```
- Prefer one `batchUpdate` over a loop of single edits (far fewer calls; stays under 6 min).
- Pass `fields` to fetch only what you use; page with `pageToken`/`pageSize`.
- Per-service skills: Sheets → `gas-sheets-power`; Docs/Slides/Drive → `gas-docs-drive-automation`; Gmail → `gas-gmail-automation`; Admin SDK → `gas-workspace-admin`; BigQuery/JDBC → `gas-data-scale`; Vertex AI → `gas-api-integrations` (`AiClient.gs`).

## 4. Scopes, quotas, safety
- Each advanced service **adds OAuth scopes**; keep `oauthScopes` least-privilege and documented (`scopes`). Enabling a service can prompt re-consent.
- Calls still run under Apps Script execution and daily quotas (`quotas`); a big sync must page and run as a checkpointed job (`gas-automation-engine`).
- Admin and Vertex/billed APIs are high-impact — never behind a public or agent route; validate inputs; dry-run large writes.

## 5. Checklist
- [ ] Built-in service genuinely insufficient before enabling an advanced service.
- [ ] `enabledAdvancedServices` entry with a pinned `version`; API enabled in the Cloud project.
- [ ] `fields` + paging on list calls; `batchUpdate` instead of loops.
- [ ] Added scopes reviewed and least-privilege; documented in the manifest header.
- [ ] Large jobs checkpointed; admin/billed services kept off public routes.
