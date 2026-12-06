# Google ecosystem review: how the kit's skills cover Apps Script today

**Checked 2026-10-21** against Google's documentation, including the Apps Script release notes up to their latest entry (2026-09-14). Every Google fact used here is listed with its source and status label in [sources.md](sources.md#added-2026-10-21-apps-script-and-workspace-changes-since-the-first-check). The verdicts are the kit's own assessment.

## Summary

- **Strong where most small-business Apps Script work happens.** Web apps and Sheets sidebars on a Sheets database, background jobs and triggers, webhooks, email and WhatsApp, PDFs, branding and sign-in are covered by tested templates, 25 generated production pages and an app generator with 9 blueprints.
- **Advisory for the rest of Workspace.** Workspace add-ons, Chat apps, Admin SDK, BigQuery/JDBC and advanced services have skills with checklists, but no templates or tests, and they label their unverified facts.
- **Behind on what Google added in 2025–2026.** Chat apps are now built as Workspace add-ons; Workspace Studio flows can call custom steps; links can render as smart chips; Looker Studio connectors and AppSheet tasks call Apps Script. The kit had none of this; the Chat skill is now updated and the rest are listed as the next things to build.
- **Accuracy:** 14 statements in 7 skills were wrong, outdated or unsourced (most from the 2026-10-21 "advance level" rewrite of the automation and integration skills), and the skill descriptions had grown past what agents budget for. All are corrected below. One code defect was found in the AI Copilot route.
- **The largest remaining risk is unchanged:** nothing in the kit has run on a real Google account ([VALIDATION-REPORT.md](../VALIDATION-REPORT.md#not-verified-needs-a-google-account)). A local deployment emulator and live checks are the next batches of work ([CONTINUATION.md](../CONTINUATION.md)).

| Verdict | Meaning | Areas |
|---|---|---|
| **Built** | Templates with tests in `tests/` | 16 |
| **Guided** | A skill or recipe with working steps and code, little or no template | 6 |
| **Advisory** | Skill text only; facts that need a live account are labelled unverified | 5 |
| **Gap** | Not covered yet | 13 |

(41 areas; one more, the editor's Gemini panel, is not something apps build on.)

## 1. Coverage by area

### App surfaces and runtime

| Google capability | Kit coverage | Verdict |
|---|---|---|
| Bound scripts: custom menus, sidebars, dialogs | `WebApp.gs` (menu, sidebar, dialog), `Sidebar.html`, sheets-sidebar mockup, recipe 04, `gas-html-service` | Built |
| Web apps: `doGet`/`doPost`, HtmlService templates, `google.script.run`/`host`/`url`/`history` | `WebApp.gs` page router, single `api()` dispatcher, `UiKit.html` (`gasRun`), 25 pages, recipes 05–06 | Built |
| ContentService JSON for other sites and webhooks | `Webhook.gs` inbox, recipe 28 (the `text/plain` POST is a community pattern) | Guided |
| V8 runtime; Rhino gone after 2026-01-31 | Master skill rule 1, load-order tests, `gas-migration` | Built |
| Quotas and limits | `gas-performance-quotas`, [limitations.md](limitations.md) | Guided |
| Logging, Executions page, Cloud Logging | `Log.gs` (redaction, `_Logs`), `gas-testing-debugging` | Built |
| Libraries | [PROJECT-STRUCTURE.md](../PROJECT-STRUCTURE.md#7-several-apps-share-code-or-copy-it) | Guided |
| clasp v3, versions and deployments | `gas-deployment-maintenance`, recipe 21, `tools/deploy-app.mjs` | Guided |
| Apps Script API / Execution API (`scripts.run`) | Documentation link only | Gap |
| Data regions for Workspace organisations (2026-09-14) | — | Gap (a deployment note) |
| Gemini side panel in the Apps Script editor (Beta, 2026-08-03) | — | Not applicable — an editor feature, not something apps build on |

### Data

| Google capability | Kit coverage | Verdict |
|---|---|---|
| Sheets as an app database (`SpreadsheetApp`) | `Db.gs`, `Schemas.gs`, `Validate.gs`, `Migrations.gs`, recipes 01–03, 09, 22 | Built |
| Native pivots, charts, conditional formats, slicers | `SheetsPower.gs`, `gas-sheets-power` | Built |
| Sheets API `batchUpdate`, developer metadata, named ranges, custom functions | `gas-sheets-power` | Advisory |
| Macros | — | Gap |
| BigQuery, Cloud SQL / JDBC | `gas-data-scale` | Advisory |

### Workspace automation

| Google capability | Kit coverage | Verdict |
|---|---|---|
| Simple, installable and time-driven triggers | `Triggers.gs`, `Jobs.gs` (leases, checkpoints, kick trigger), recipes 10, 11, 18 | Built |
| Gmail: send, search, labels (MailApp, GmailApp, advanced Gmail) | `Messaging.gs` (quota guard, escaping), `GmailSync.gs`, `gas-gmail-automation` | Built |
| Calendar | `CalendarSync.gs`, booking routes, recipe 26 | Built |
| Forms: `FormApp`, `onFormSubmit`, `setPublished` (2025-04-08) | `FormsBridge.gs`, `Forms.gs`, recipe 27; publishing state added to `gas-forms-workflows` | Built |
| Docs, Slides, Drive; PDFs; Excel files | `Reports.gs`, `PdfEngine.gs`, `DriveFiles.gs`, `ExcelBridge.gs`, `gas-docs-drive-automation` | Built (Docs tabs: see section 3, item 13) |
| Workspace Events advanced service (event subscriptions) | Researched 2026-10-22 in `gas-advanced-services`: Pub/Sub-only delivery, short-lived subscriptions, restricted scopes; no template (see item 8) | Advisory, by decision |
| Drive Labels, Drive Activity | Mentioned in `gas-advanced-services` | Gap |

### Extending Workspace apps

| Google capability | Kit coverage | Verdict |
|---|---|---|
| Workspace add-ons (Gmail, Calendar, Drive, Docs, Sheets, Slides) with Card Service | `gas-workspace-addons` | Advisory |
| Editor add-ons; Marketplace publishing and OAuth verification | Notes in `gas-workspace-addons` | Gap (publishing guide) |
| Chat apps — now built as Workspace add-ons (`addOns.chat`, `AddOnsResponseService` GA 2026-03-12) | `gas-chat-apps`, rewritten 2026-10-21 for both models; `ChatAddOn.gs` template 2026-10-22 | Template, tested on fakes |
| Link previews / smart chips in Docs, Sheets, Slides | `gas-workspace-addons`; `LinkPreviews.gs` template 2026-10-22 | Template, tested on fakes |
| Workspace Studio custom steps and starters | Pointer in `gas-workspace-addons` | Gap |
| Looker Studio community connectors (Apps Script projects) | `gas-dashboard-builder`; `LookerConnector.gs` template 2026-10-22 | Template, tested on fakes |
| AppSheet automations calling Apps Script | Out of scope: the kit stays on Apps Script (user decision 2026-10-22); AppSheet is named only as an alternative product | Out of scope |

### Identity, security and admin

| Google capability | Kit coverage | Verdict |
|---|---|---|
| Web app identity (execute as, access), roles, row-level access | `Auth.gs`, `Schemas.gs` `ownRows`, recipe 24, `gas-auth-security` | Built |
| Sign-in for people without Google accounts | `Accounts.gs` (PBKDF2, sessions, lockout), recipe 31 | Built |
| Granular OAuth consent (`requireScopes`, `getAuthorizationInfo`, GA 2025-01-08) | `gas-auth-security` | Guided |
| Admin SDK Directory and Reports | `gas-workspace-admin` | Advisory |

### AI

| Google capability | Kit coverage | Verdict |
|---|---|---|
| Vertex AI advanced service (GA 2026-01-12; the page now names the product "Agent Platform API") | `AiClient.gs` Gemini path (`VertexAI.Endpoints.generateContent`) | Built (request shape tested on fakes only) |
| Calling other model APIs (Claude) over UrlFetch | `AiClient.gs` (structured output, refusals, fallbacks) | Built |
| AI over the app's own data | `AiTools.gs` (schema-derived tools, allowlists), AI Copilot page | Built — **defect in the page's route**, section 3 item 16 |
| Chat apps backed by agents (Google samples with ADK and Agent2Agent, 2026-01-07) | — | Gap |

### Testing and release

| Google capability | Kit coverage | Verdict |
|---|---|---|
| Test deployments (`/dev`), versions, one `/exec` URL per deployment | `gas-deployment-maintenance`, recipe 21, in-memory fakes | Guided |
| Running a deployment end to end before going live | Fakes and the staging sandbox exercise the code, not a deployment's URLs, redirects, identity or versions | Gap — the emulator batches address it |
| Verification on a real Google account | Listed as not verified throughout | Gap (needs the user's account) |

## 2. What changed in Apps Script since the kit's first check

| Date | Change (release notes) | What it means for the kit |
|---|---|---|
| 2025-01-08 | Granular OAuth consent GA; `requireScopes` / `getAuthorizationInfo` GA | Already in `gas-auth-security` |
| 2025-02-20 | Rhino deprecated; stops after 2026-01-31 | Already V8-only; `gas-migration` dates corrected |
| 2025-04-08 | Forms service can publish forms and control responders (`setPublished`) | Added to `gas-forms-workflows` |
| 2025-06-04 | Analytics Management/Reporting service deprecated → Analytics Data API | Added to `gas-advanced-services` |
| 2026-01-07 | New samples: Chat apps with ADK and Agent2Agent agents, Gmail labeling with Gemini | Listed as a gap |
| 2026-01-12 | Vertex AI advanced service GA | `AiClient.gs` already uses it |
| 2026-03-05 | Maps service: API-key auth GA; `setAuthentication(clientId, signingKey)` deprecated (sunset June 2026) | The kit doesn't use Maps; old scripts that do need the new method (`gas-migration`'s "replace deprecated services") |
| 2026-03-12 | `AddOnsResponseService` GA for Chat add-on responses | `gas-chat-apps` rewritten |
| 2026-06-22 | Apps Script generally available as a core Workspace service | Context only |
| 2026-08-03 | Gemini side panel in the editor (Beta) | Context only |
| 2026-09-14 | Data regions; Rhino scripts not allowed under them | Noted in `gas-migration`; a deployment note is a gap |

The Chat, Workspace Studio, link-preview, Looker Studio and AppSheet facts come from their own pages (not the release notes); see [sources.md](sources.md).

## 3. Errors and outdated guidance — corrected on 2026-10-21

| # | Where | What it said | What the source says / why it was wrong | Fix |
|---|---|---|---|---|
| 1 | `gas-chat-apps` | Only the interaction-event model (`onMessage` …, Chat API connection) | Interactive Chat apps are built as Workspace add-ons; new apps use `addOns.chat` (`chatAddOns`, `manifest`) | Rewritten: both models, the add-on model for new apps, verified setup steps |
| 2 | `gas-automation-engine` | `doGet`/`doPost` listed with the simple-trigger limits (no authorized services, 30 s) | "These restrictions don't apply to `doGet(e)` or `doPost(e)`" (`triggers`) | Separate row: 6 minutes, normal services |
| 3 | `gas-automation-engine` | An `after(1000)` trigger "fires in ~1–30 seconds" | `after()` sets a minimum; "the actual duration might vary" (`clockTrigger`). The kit's own `Jobs.gs` says not to promise seconds | Corrected in three places |
| 4 | `gas-automation-engine` | Script locks last "max 30 seconds" | No maximum hold time is documented | Now "seconds — no documented maximum; short is the kit's rule" |
| 5 | `gas-automation-engine` | A `_Schedules` sheet and `dispatchSchedules()` presented as the implementation | Neither exists in `templates/`; the kit schedules with one `runJobs` trigger and `Jobs.enqueue(…, { notBefore })` | Labelled as a pattern to add; points to the built-in way |
| 6 | `gas-automation-engine`, `gas-api-integrations` | Provider limits as facts (Stripe 3 s, Shopify 5 s, Slack 3 s, Meta 3 s; WhatsApp 80/s, Twilio 1/s, SendGrid 100/batch) | Not from any source the kit checked; providers change them | Removed; "read the provider's current page" |
| 7 | `gas-api-integrations` | "Instant ingestion … (<300 ms)" and a "<300 ms ACK" checklist item | An Apps Script web app's start-up time is not under the script's control | "Record, don't process" |
| 8 | `gas-api-integrations` | `fetchAll` "executes … in native C++ layer"; "batch in groups of 10 to 25 to respect memory limits" | Not documented; [limitations.md](limitations.md#6-not-verified-do-not-design-around-these) already says no batch size is documented | Removed / labelled as the kit's habit |
| 9 | `gas-api-integrations` | Re-fetching from the provider "completely eliminates spoofing risks" | A forged event can't change data, but still adds an inbox row and costs an API call | Reworded with the key-rotation and throttling advice |
| 10 | `gas-api-integrations` | Microsoft Graph validation answered directly by `doPost` | Apps Script replies through a redirect; Graph's acceptance of that is unverified | Marked unverified; relay recommended |
| 11 | `gas-migration` | "Rhino was deprecated on 2026-01-31" | Deprecated 2025-02-20; stopped running after 2026-01-31 (`releaseNotes`) | Corrected; data-region note added |
| 12 | `gas-advanced-services` | Service list without Chat, Workspace Events, Drive Labels; nothing on the Analytics deprecation | Current navigation and release notes | Updated |
| 13 | `gas-docs-drive-automation` | Template replacement through `body.replaceText` only | Pre-tabs `Document` methods act on the active or first tab (`docsTabs`); `Reports.gs` therefore fills only the first tab of a multi-tab template | Documented with the `getTabs()` alternative; `Reports.gs` unchanged (recommendation 7) |
| 14 | `gas-forms-workflows` | Nothing on publishing script-made forms | `setPublished` (2025-04-08) | Added |
| 15 | 9 skill descriptions | Up to 596 characters; all 27 together 9,823 | Every description sits in the agent's context; Codex budgets the whole list (8,000 characters when the window size is unknown) | Trimmed to ≤ 400 each (8,979 in total); a test now enforces the cap |
| 16 | `templates/data/AppRoutes.gs` (code) | `ai.chat` calls `AiTools.queryByNaturalLanguage(msg, ctx)`, swallows every error and answers `Processed request: "…"` | The function's signature is `(question, opts, ctx)`; a made-up reply in a production page breaks the kit's "no fake data as real" rule; the generator also omits `AiTools.gs` for that page | Fixed in batch 7 of this task (see [CHANGES.md](../CHANGES.md)) |

Documentation drift fixed at the same time: README and master-skill counts (now 93 components, 30 mockups, 25 pages, 9 blueprints, 40 integrations), `templates/README.md` (a duplicated sentence, files missing from the lists, wrong mockup names for Helpdesk/HR/Events), garbled characters in CHANGES.md, and a CHANGES.md entry describing a CI workflow file (`.github/workflows/ci-cd.yml`) that is not in the repository.

## 4. What to build next

Ranked by value to people building business apps with the kit, then by effort. None of these is built yet (the user chose "report + fix errors" for this pass).

| # | Gap | Why it matters | Suggested shape |
|---|---|---|---|
| 1 | Testing a deployment before going live | The kit's biggest honest gap: URLs, redirects, identity, versions and triggers are only checked on a real account | **Built 2026-10-21 (1.6.0):** `tools/gas-local.mjs` emulator + `tools/live-check.mjs` (recipe 33) |
| 2 | **Built:** Workspace Studio custom steps (2026-10-22, recipe 34) and a starter (2026-10-23, recipe 37) | Lets non-developers call an app's actions (create invoice, send reminder) from their own flows, and start flows when a record is added | Steps: `StudioSteps.gs`. Starter: `StudioStarters.gs`, which polls from each person's hourly trigger; an add-on's time-driven trigger runs at most once an hour, so events arrive up to ~1 h late |
| 3 | **Built 2026-10-22 (text replies; cards and App Home not yet):** Chat app on the add-on model | Chat is where many teams work; the kit has the server logic already | `templates/integrations/ChatAddOn.gs`: default triggers, commands routed through `api()` with the person's role, tested on fakes (`tests/chat.test.mjs`); needs a test in a real space |
| 4 | **Built 2026-10-22:** Link previews (smart chips) | A pasted app link (an invoice, a ticket) shows a live card in Docs or Sheets | `templates/integrations/LinkPreviews.gs` + manifest fragment: reads through `api()` as the person, so row rules hold; tested on fakes (`tests/link-previews.test.mjs`); needs a test deployment (can an add-on claim `script.google.com` links?) |
| 5 | **Built 2026-10-22:** Looker Studio community connector | BI for many viewers over the app's sheets, without rebuilding charts | `templates/integrations/LookerConnector.gs` + manifest fragment: documented JSON, reads as the active user with table allowlist, optional KEY auth; tested on fakes (`tests/looker.test.mjs`); needs a real data source |
| 6 | **Out of scope (user decision 2026-10-22):** AppSheet → Apps Script tasks — built, then removed; the kit stays on Apps Script | AppSheet is a separate no-code product; the kit only names it as the offline/mobile alternative | — (facts kept in sources.md as research) |
| 7 | **Built 2026-10-22:** Docs tabs in `Reports.gs` (`collectDocSections_`, `tests/reports.test.mjs`) | Multi-tab templates were filled only on the first tab | Walk `getTabs()`/`getChildTabs()`; test with a tab-aware fake |
| 8 | **Researched 2026-10-22, not built:** Workspace Events subscriptions | React to Drive, Chat or Meet changes without polling | Events reach only a Pub/Sub topic, and Apps Script can't be its push endpoint. Pulling from Apps Script is undocumented. It needs billing, a topic and renewals (4 h or 7 days). Findings and alternatives are in `gas-advanced-services` |
| 9 | **Built 2026-10-22:** Marketplace publishing and OAuth verification (`skills/gas-workspace-addons/publishing.md`) | Needed before selling an add-on to other organisations | Guide in `gas-workspace-addons` + checklist |
| 10 | **Built 2026-10-22:** Data-region note (`gas-deployment-maintenance`) | Workspace organisations with location policies; Rhino excluded | A line in `gas-deployment-maintenance` |
| 11 | **Built 2026-10-22:** Custom-function and macro templates (`templates/sheets/`, `tests/sheets.test.mjs`) | Common Sheets asks; were only advisory | Small tested templates (pure custom functions under the 30 s limit) |
| 12 | **Researched 2026-10-22, no new code:** Agent-backed Chat apps (`gas-chat-apps`: in-app `/ask` vs a remote ADK/A2A agent) | Google now ships ADK and Agent2Agent samples | After item 3; reuse `AiTools.gs` allowlists |

## 5. Keeping this current

- Re-read the [release notes](https://developers.google.com/apps-script/release-notes) each quarter (an open item in [MEMORY.md](../MEMORY.md)); add each fact to [sources.md](sources.md) with a status label before changing a skill.
- `node tests/run-all.mjs --external` confirms every documentation URL in `catalog/src/docs.mjs` still answers.
- When a skill states a number (quota, timeout, rate), it must name its source key — or say "unverified".

## Sources

All checked 2026-10-21: [Apps Script release notes](https://developers.google.com/apps-script/release-notes) · [Manifest](https://developers.google.com/apps-script/manifest) · [Simple triggers](https://developers.google.com/apps-script/guides/triggers) · [ClockTriggerBuilder](https://developers.google.com/apps-script/reference/script/clock-trigger-builder) · [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) · [Chat apps as add-ons](https://developers.google.com/workspace/add-ons/chat) · [Extend Workspace Studio](https://developers.google.com/workspace/add-ons/studio) · [Preview links with smart chips](https://developers.google.com/workspace/add-ons/editors/gsao/preview-links) · [Looker Studio connectors](https://developers.google.com/looker-studio/connector/build) · [AppSheet: call Apps Script](https://support.google.com/appsheet/answer/11997142) · [Docs tabs](https://developers.google.com/apps-script/guides/docs/tabs) · [Vertex AI advanced service](https://developers.google.com/apps-script/advanced/vertex-ai) · [Advanced services guide](https://developers.google.com/apps-script/guides/services/advanced).
