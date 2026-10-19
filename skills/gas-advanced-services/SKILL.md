---
name: gas-advanced-services
description: Use Apps Script advanced Google services - the built-in wrappers for Google REST APIs (Sheets, Docs, Slides, Drive, Calendar, Gmail, Admin SDK, BigQuery, People, Vertex AI and more) enabled per project via enabledAdvancedServices in the manifest. Use when the built-in app services (SpreadsheetApp, DriveApp…) lack a method you need and you want API features without a raw UrlFetch client.
---

# Advanced Google services

Kit root: `${CLAUDE_SKILL_DIR}/../..`. An advanced service lets a script call a Google REST API with autocomplete and OAuth handled by Apps Script, with less setup than a raw `UrlFetchApp` client. Docs: `advancedServices`, `scopes`, `manifest`, `quotas`. For non-Google APIs use `gas-api-integrations`.

## 1. Built-in service → advanced service → raw REST
| Layer | When | Cost |
|---|---|---|
| Built-in (`SpreadsheetApp`, `DriveApp`, `CalendarApp`, `GmailApp`, `DocumentApp`, `SlidesApp`) | Covers the task; simplest, no enabling | — |
| **Advanced service** (`Sheets`, `Drive`, `Docs`, `Slides`, `Calendar`, `Gmail`, `AdminDirectory`, `AdminReports`, `BigQuery`, `People`, `Vertex AI`, `Tasks`, `YouTube`, …) | Built-in lacks a method; you want `batchUpdate`, specific fields, or admin/reporting APIs | Enable per project; **may expose a subset** of the full API (`advancedServices`) |
| Raw `UrlFetchApp` to the REST API | You need a feature the advanced service doesn't expose (full access) | You manage the token/scope and requests (`gas-api-integrations`) |

Try the built-in service first; drop to the advanced service for scale or missing methods; only go raw when the advanced service is a subset that misses what you need.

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
