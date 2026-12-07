# Sources and verified facts

Verification date for everything below: **2026-10-17**. Apps Script quotas, Graph API versions and third-party APIs change; re-check the linked page before relying on a number for anything critical.

The single list of documentation URLs used by the catalog lives in `catalog/src/docs.mjs`. The tables at the end of this file are generated from it, so a moved URL is fixed in one place.

## How to read the status labels

| Label | Meaning |
|---|---|
| **Documented** | Stated on an official page linked here. |
| **Kit convention** | A design choice of this kit (names like `api('records.list')`, `_Inbox`, `APP_JOB_HANDLERS`). Not a Google API. |
| **Community pattern** | Widely used and works in tests people have published, but not described in official docs. Test it on your own deployment. |
| **Unverified** | Plausible, not confirmed. The kit avoids depending on it and says so where it appears. |

## Facts the kit depends on

Day 6 source review (2026-11-12): the Google references below were read directly. The CBIC Rule 46 portal and consolidated PDF timed out; the official indexed Rule 46 excerpt and historical invoice guidance were available. Current applicability to a particular business remains unverified; no tax rate or compliance guarantee is encoded.

| Fact | Status | Source |
|---|---|---|
| Day 6: `Spreadsheet.getOwner()` returns the owner or null for shared-drive documents. The starter refuses ownerless files | Documented / Kit convention (refusal) | [Spreadsheet owner](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet#getOwner()) |
| Day 6: active-user email may be blank in contexts without the user's authorization; it is not interchangeable with the effective/deploying user | Documented | [Session](https://developers.google.com/apps-script/reference/base/session) |
| Day 6: `HtmlOutput.getAs(contentType)` converts content to a blob; PDF conversion is subject to conversion quotas. The starter returns bytes without Drive sharing | Documented / Kit convention (download only) | [HtmlOutput](https://developers.google.com/apps-script/reference/html/html-output#getAs(String)) |
| Day 6: IGST nature-of-supply provisions consider supplier location and place of supply, with exceptions. GSTIN prefix comparison alone is not a general classification algorithm | Documented principle; applicability to a particular supply unverified | [IGST Act sections 7–8](https://cbic-gst.gov.in/hindi/IGST-bill-e.html) |
| Day 6: official invoice guidance lists supplier/recipient particulars, issue date, numbering, item/tax details, place of supply and signature. Rule 46's official indexed excerpt specifies a 16-character maximum; live portal fetch unavailable during review | Documented (guidance/indexed excerpt); complete current compliance unverified | [CBIC invoice guidance](https://cbic-gst.gov.in/gst-invoice-rules.html), [Rule 46](https://taxinformation.cbic.gov.in/content-page/explore-rules/1000136/1000001) |
| Day 6: 14-character April–March series, integer paise, per-line half-up rounding and residual split allocation, 20 items/5,000 ledger rows/2 MB PDF | Kit convention, not statutory rules or Google quotas | [Tested starter](../sharable-app-templates/examples/day-06-gst-invoicing-quote-to-cash/README.md) |
| Script runtime limit is 6 minutes per execution; custom functions and simple triggers 30 seconds | Documented | [Quotas](https://developers.google.com/apps-script/guides/services/quotas) |
| 30 simultaneous executions per user; 1,000 per script | Documented | [Quotas](https://developers.google.com/apps-script/guides/services/quotas) |
| 20 triggers per user per script; total trigger runtime 90 min/day (consumer), 6 h/day (Workspace) | Documented | [Quotas](https://developers.google.com/apps-script/guides/services/quotas) |
| MailApp recipients 100/day (consumer), 1,500/day (Workspace) | Documented | [Quotas](https://developers.google.com/apps-script/guides/services/quotas) |
| URL Fetch calls 20,000/day (consumer), 100,000/day (Workspace); 50 MB response; 2 KB URL | Documented | [Quotas](https://developers.google.com/apps-script/guides/services/quotas) |
| Properties: 9 KB per value, 500 KB per store | Documented | [Quotas](https://developers.google.com/apps-script/guides/services/quotas) |
| Cache: key ≤ 250 characters, value ≤ 100 KB, expiry ≤ 21,600 s (default 600 s); entries can be evicted early | Documented | [Cache](https://developers.google.com/apps-script/reference/cache/cache) |
| Rhino runtime stopped running scripts after 2026-01-31; V8 only | Documented | [V8 runtime](https://developers.google.com/apps-script/guides/v8-runtime), [Release notes](https://developers.google.com/apps-script/release-notes) |
| All script files share one global scope and run top to bottom in file order | Documented | [V8 runtime](https://developers.google.com/apps-script/guides/v8-runtime) |
| `google.script.run` rejects `Date`, functions and DOM elements (other than a single form) as parameters and return values | Documented | [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication) |
| Functions whose names end in `_` cannot be called from the client | Documented | [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication) |
| HTML Service serves pages in the IFRAME sandbox only; links need `target="_top"` or `_blank` | Documented | [HTML Service restrictions](https://developers.google.com/apps-script/guides/html/restrictions) |
| IFRAME sandbox keywords: `allow-same-origin`, `allow-forms`, `allow-scripts`, `allow-popups`, `allow-downloads`, `allow-modals`, `allow-popups-to-escape-sandbox`, `allow-top-navigation-by-user-activation` (stand-alone script projects only); `allow-top-navigation` is not set — "add a link or a button for the user" (read 2026-10-23) | Documented | [HTML Service restrictions](https://developers.google.com/apps-script/guides/html/restrictions) |
| With `<base target="_top">`, in-page links (`href="#id"`, `href="#"`) also target the top window, so they leave the app; give them `target="_self"` or use buttons. Don't `location.reload()` the page frame — re-render or retry the call. The restrictions page says nothing about fragments, reloads or the clipboard | Kit convention (HTML `<base>` behaviour; not checked on a live deployment) | [HTML Service restrictions](https://developers.google.com/apps-script/guides/html/restrictions) |
| Pointer targets at least 24 × 24 CSS px, or spaced so a 24 px circle around each doesn't overlap another (SC 2.5.8, Level AA; read 2026-10-23) | Documented | [WCAG: Target size (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) |
| Meta tags inside HTML files are ignored; use `HtmlOutput.addMetaTag` | Documented | [HTML Service best practices](https://developers.google.com/apps-script/guides/html/best-practices) |
| `<?= ?>` escapes output; `<?!= ?>` prints raw | Documented | [HTML templates](https://developers.google.com/apps-script/guides/html/templates) |
| `setWidth` applies to dialogs; sidebar width is fixed by Google | Documented | [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs) |
| Web app code changes reach `/exec` only through a new version of the deployment | Documented | [Web apps](https://developers.google.com/apps-script/guides/web) |
| `doPost(e)` exposes parameters and body, not request headers; scripts cannot set HTTP status codes | Documented | [Web apps](https://developers.google.com/apps-script/guides/web), [Content Service](https://developers.google.com/apps-script/guides/content) |
| ContentService responses are delivered through a redirect to `script.googleusercontent.com` | Documented | [Content Service](https://developers.google.com/apps-script/guides/content) |
| Query parameters `c` and `sid` are reserved in web app URLs | Documented | [Web apps](https://developers.google.com/apps-script/guides/web) |
| Installable triggers run as the user who created them; `ScriptApp.getProjectTriggers()` returns only the current user's triggers | Documented | [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable), [ScriptApp](https://developers.google.com/apps-script/reference/script/script-app) |
| `everyMinutes(n)` accepts 1, 5, 10, 15 or 30; `after(ms)` is a minimum delay | Documented | [ClockTriggerBuilder](https://developers.google.com/apps-script/reference/script/clock-trigger-builder) |
| Simple triggers cannot use services that need authorization | Documented | [Simple triggers](https://developers.google.com/apps-script/guides/triggers) |
| Source analyzer classification (checked 2026-11-12): `onOpen`, `onEdit`, `onInstall`, `onSelectionChange` are reserved simple-trigger names. `onChange` and `onFormSubmit` declarations alone do not establish an installed trigger. Web endpoints `doGet`/`doPost` are shown as API entry points by the kit | Documented (reserved names); Kit convention (graph layers) | [Simple triggers](https://developers.google.com/apps-script/guides/triggers) (`DOC.triggers`, already in docs.mjs) |
| Script-made changes do not fire `onEdit` | Documented | [Simple triggers](https://developers.google.com/apps-script/guides/triggers) |
| `Session.getActiveUser().getEmail()` can be blank depending on deployment and account relationship | Documented | [Session](https://developers.google.com/apps-script/reference/base/session) |
| Granular OAuth consent: users may grant only some scopes; `ScriptApp.requireScopes` / `getAuthorizationInfo` | Documented | [Authorization scopes](https://developers.google.com/apps-script/concepts/scopes) |
| Web app `access`: `MYSELF`, `DOMAIN`, `ANYONE` ("any logged-in user"), `ANYONE_ANONYMOUS` ("any user, even if not logged in"); `executeAs`: `USER_ACCESSING`, `USER_DEPLOYING` (checked 2026-10-19) | Documented | [Manifest: web app](https://developers.google.com/apps-script/manifest/web-app-api-executable) |
| `HtmlOutput.setFaviconUrl` adds the favicon link (favicon and meta tags written inside HTML files are ignored); the URL's extension must name the image type (checked 2026-10-19) | Documented | [HtmlOutput](https://developers.google.com/apps-script/reference/html/html-output) |
| `DriveApp.createFile` needs the `drive` scope (`drive.file` is not listed); `getFileById` needs `drive` or `drive.readonly` (checked 2026-10-19) | Documented | [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) |
| `Utilities.computeHmacSha256Signature` has `(Byte[], Byte[])` and `(String, String)` overloads; `getUuid` is "equivalent to using the java.util.UUID.randomUUID() method" (checked 2026-10-19) | Documented | [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) |
| Whether `Utilities.getUuid` is cryptographically random | Unverified | Not stated in the reference; Accounts.gs uses it for salts and tokens and says so |
| Speed of `computeHmacSha256Signature` in a loop on Google's servers (PBKDF2 cost) | Unverified | Measure with `measurePasswordHashing()` in `templates/modules/Accounts.gs` |
| Persistence and per-script isolation of sessionStorage/localStorage inside the HtmlService iframe | Unverified | Not documented; Accounts.gs keeps sessions short (12 h / 14 days) |
| Password storage: prefer Argon2id, then scrypt, then bcrypt; PBKDF2-HMAC-SHA256 at 600,000 iterations; a pepper is defence in depth, stored apart from the hashes (checked 2026-10-19) | Documented (OWASP) | [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) |
| Passwords used as a single factor: at least 15 characters; compare against a blocklist of common/compromised passwords; no other composition rules; rate-limit failed attempts (SP 800-63B-4, sec. 3.1.1.2, checked 2026-10-19) | Documented (NIST) | [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) |
| Text per Sheets cell: the REPT help names a 32,000-character cell limit; the Drive help says cells over 50,000 characters are removed when Excel files are converted. The kit stores logo chunks of 20,000 characters | Documented (two pages, different numbers) | [REPT](https://support.google.com/docs/answer/3094134), [Drive file limits](https://support.google.com/drive/answer/37603) |
| Vertex AI advanced service is generally available | Documented | [Vertex AI advanced service](https://developers.google.com/apps-script/advanced/vertex-ai) |
| `ContactsApp` is deprecated; use the People API advanced service | Documented | [ContactsApp](https://developers.google.com/apps-script/reference/contacts/contacts-app), [People API](https://developers.google.com/apps-script/advanced/people) |
| clasp v3 renamed commands and requires a current Node.js | Documented | [google/clasp](https://github.com/google/clasp) |
| Spreadsheet cell limit: the Apps Script Sheets guide says performance suffers approaching 10 million cells; the Drive help page lists the current hard limit | Documented (two pages, different emphasis) | [Extending Google Sheets](https://developers.google.com/apps-script/guides/sheets), [Drive file limits](https://support.google.com/drive/answer/37603) |
| Google Charts must be loaded from Google's servers, not self-hosted | Documented | [Google Charts FAQ](https://developers.google.com/chart/interactive/faq) |
| WhatsApp Cloud API: HTTP 200 on send means accepted, not delivered; delivery comes later as a status webhook | Documented | [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api) |
| Graph API versions are retired on a published schedule | Documented | [Graph API versions](https://developers.facebook.com/docs/graph-api/changelog/versions) |
| Razorpay amounts are in the smallest currency unit (paise) | Documented | [Razorpay payment links API](https://razorpay.com/docs/payments/payment-links/apis/) |
| Razorpay checkout success is verified with an HMAC-SHA256 of the order id and payment id joined by a pipe character | Documented | [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/build-integration/) |
| Claude Code loads skills from `SKILL.md` folders; plugins namespace skills as `/plugin:skill` | Documented | [Claude Code skills](https://code.claude.com/docs/en/skills), [Create a plugin](https://code.claude.com/docs/en/plugins/create) |
| Workspace Studio steps: add-on `workflowElements` with `workflowAction.inputs/outputs` (`id`, `description`, `cardinality` SINGLE, `dataType.basicType` STRING/INTEGER/FLOAT/TIMESTAMP/BOOLEAN/EMAIL_ADDRESS…), `onConfigFunction` returns a card, `onExecuteFunction` reads `event.workflow.actionInvocation.inputs[id].stringValues` and must return all outputs (`AddOnsResponseService.newReturnOutputVariablesAction().addVariableData`); errors via `newReturnElementErrorAction()` (ACTIONABLE → "Fix it"; RETRYABLE → up to 5 retries); test via Deploy → Test deployments → Install (checked 2026-10-22) | Documented | [Build a step](https://developers.google.com/workspace/add-ons/studio/build-a-step), [Output variables](https://developers.google.com/workspace/add-ons/studio/output-variables), [Handle errors](https://developers.google.com/workspace/add-ons/studio/handle-errors), [AddOnsResponseService](https://developers.google.com/apps-script/reference/add-ons-response-service) |
| Testing unpublished Studio steps needs the admin setting "Allow unpublished (test) custom steps" | Documented (codelab) | [Codelab](https://codelabs.developers.google.com/workspace-studio-custom-extensions) |
| Studio manifest path: `addOns.studio.flows` (build-a-step guide, codelab) vs `addOns.flows` (calculator quickstart) — Google's pages disagree (2026-10-22) | Unverified | The kit uses `addOns.studio.flows`; confirm on a real account |
| Whose account a Studio step runs as; a per-step time limit; which editions include Studio | Unverified | Not stated on the Studio pages; `StudioSteps.gs` acts as `Session.getActiveUser()` with the app role |
| Studio starters: a `workflowTrigger` element in `addOns.studio.flows.workflowElements` with `inputs`, `outputs`, `onConfigFunction`, `onManageFunction`. `onManageFunction` gets `event.workflow.triggerCreation` (`triggerId`, `notifyUri` — may be omitted, then `https://workspacestudio.googleapis.com/v1/triggers/{triggerId}:fire` — and `inputs`) when the flow is published or enabled, and `triggerDeletion` (`triggerId`) when the starter is removed or the flow disabled or deleted; deletion must succeed when repeated; a re-enabled flow gets a new triggerId and the old one never returns (page updated 2026-10-13, checked 2026-10-23) | Documented | [Build a starter](https://developers.google.com/workspace/add-ons/studio/build-a-starter) |
| Firing a starter: `POST …/v1/triggers/{triggerId}:fire` with `Authorization: Bearer <token>`, body `name` (`triggers/{triggerId}`), optional `outputs` (map of VariableData, e.g. `{ "id": { "stringValues": [...] } }`), optional `log` (`textFormatElements`), optional `requestId` (UUID v4 recommended, ≤ 36 ASCII characters, lets the API ignore duplicates); success returns `{}`. 404 after the flow is disabled (stop sending); 429 over quota (truncated exponential back-off); 403 `SERVICE_DISABLED` = API not enabled, default Cloud project, or token without the scope. Scope `https://www.googleapis.com/auth/workspace.studio.trigger`; the Google Workspace Studio API enabled in a **standard** Cloud project. Quotas: 1,000 requests per minute per project, 100 per minute per user. One event per record (best practice). Studio has no test runs for starters (checked 2026-10-23) | Documented | [Build a starter](https://developers.google.com/workspace/add-ons/studio/build-a-starter) |
| Tokens for starters: the token in an add-on event object lasts 1 hour; Apps Script add-ons "that use scheduled (time-driven) triggers to poll for events" can use `ScriptApp.getOAuthToken()` (Apps Script refreshes it); a web app executing as "Me" (`USER_DEPLOYING`) drops `workspace.studio.trigger` from that token (checked 2026-10-23) | Documented | [Build a starter](https://developers.google.com/workspace/add-ons/studio/build-a-starter), [ScriptApp](https://developers.google.com/apps-script/reference/script/script-app) |
| An add-on can use a time-driven trigger once per hour at most; Workspace add-ons can use Apps Script installable triggers besides manifest triggers; "each add-on can only have one trigger of each type, per user, per document"; `getProjectTriggers()` returns the triggers of the current project **and current user** (checked 2026-10-23) | Documented | [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable), [Workspace add-on triggers](https://developers.google.com/workspace/add-ons/concepts/workspace-triggers), [ScriptApp](https://developers.google.com/apps-script/reference/script/script-app) |
| `urlFetchWhitelist` in the manifest: if present, every fetched URL must match one of its HTTPS prefixes; optional for test deployments, required for deployments (checked 2026-10-23) | Documented | [Manifest](https://developers.google.com/apps-script/manifest) |
| Whether `onManageFunction` may create a time-driven trigger, whose identity it runs with, and what Studio shows when it throws | Unverified | Not stated; `StudioStarters.gs` creates the poll trigger there and fails closed (no subscription) when it can't identify the person; recipe 37 says how to check |
| Chat add-on trigger functions: defaults `onMessage`, `onAddedToSpace`, `onRemovedFromSpace`, `onAppCommand` (slash commands, quick commands, message actions) and `onAppHome`, renamable under Connection settings → Triggers (page updated 2026-10-16) | Documented | [Configure the Chat API](https://developers.google.com/workspace/chat/configure-chat-api) |
| Chat add-on event: `chat.user`, `chat.space`, `chat.eventTime` and one payload (`messagePayload.message`, `addedToSpacePayload`, `removedFromSpacePayload`, `buttonClickedPayload`, `widgetUpdatedPayload`, `appCommandPayload` with `appCommandMetadata.appCommandId`/`appCommandType` SLASH_COMMAND or QUICK_COMMAND and, for slash commands, `message`) (page updated 2026-10-09) | Documented | [Add-on event objects](https://developers.google.com/workspace/add-ons/concepts/event-objects) |
| Chat add-on reply: `{ hostAppDataAction: { chatDataAction: { createMessageAction: { message } } } }` with a Chat API Message; plain JSON or `AddOnsResponseService`; within 30 seconds; applies to the space of the interaction (page updated 2026-10-21) | Documented | [Receive and respond to interactions](https://developers.google.com/workspace/chat/receive-respond-interactions) |
| Chat add-on manifest: `addOns.chat` required, `oauthScopes` if the app uses OAuth; `addOns.common` is ignored in Chat (name, logo, description, triggers are set in the Chat API) (page updated 2026-10-09) | Documented | [Add-on manifests](https://developers.google.com/workspace/add-ons/concepts/workspace-manifests) |
| Link previews: `linkPreviewTriggers` under `addOns.docs`/`sheets`/`slides` with `runFunction`, `patterns` (`hostPattern`, `*` for subdomains; optional `pathPrefix`, empty = whole domain), `labelText` (required, also for Slides), optional `localizedLabelText`, `logoUrl`; scope `workspace.linkpreview`; the function gets `event.docs.matchedUrl.url` and returns a `Card` whose header title is the chip title; cards cached per user for 5 minutes (guide page updated 2026-10-09; manifest reference 2026-09-03) | Documented | [Preview links](https://developers.google.com/workspace/add-ons/editors/gsao/preview-links), [Editor add-on manifest](https://developers.google.com/apps-script/manifest/editor-addons) |
| Link previews: the guide's sample and Google's `3p-resources` sample return a `Card` from `newCardBuilder().build()`; the `LinkPreview` reference says "You must build and return a `LinkPreview` object" (2026-10-22) | Documented (pages disagree) | [3p-resources sample](https://github.com/googleworkspace/add-ons-samples/tree/main/apps-script/3p-resources), [LinkPreview](https://developers.google.com/apps-script/reference/card-service/link-preview); `LinkPreviews.gs` follows the samples |
| Link previews: whether an add-on may claim `script.google.com` links, whether query strings take part in matching, limits on patterns, the identity the function runs as, `getActiveSpreadsheet()` inside a Sheets link preview | Unverified | Not stated on the pages; `LinkPreviews.gs` checks `page`/`id` itself and requires `SPREADSHEET_ID` |
| Looker Studio connector callbacks: `getAuthType`, `getConfig`, `getSchema`, `getData`; the reference shows each response as builder code and as plain JSON ("Legacy" tab, not marked deprecated): `{ type, helpUrl? }`, `{ configParams: [{ type, name, displayName, helpText, options: [{ label, value }] }] }`, `{ schema: [Field] }`, `{ schema, rows: [{ values }], filtersApplied }`; getData's schema lists the requested fields in the requested order; at most 1 million rows (reference updated 2026-04-30) | Documented | [Connector reference](https://developers.google.com/looker-studio/connector/reference) |
| Looker Studio fields: `name` (letters, digits, underscores), `dataType` only `STRING`/`NUMBER`/`BOOLEAN`; `semantics.conceptType` DIMENSION/METRIC; `semantics.semanticType` such as TEXT, NUMBER, BOOLEAN, YEAR_MONTH_DAY (`"20170317"`), YEAR_MONTH_DAY_SECOND (`"20170314031545"`), CURRENCY_* (numbers); one semanticType disables automatic detection, so set it on every field (semantics page updated 2026-06-10) | Documented | [Semantics](https://developers.google.com/looker-studio/connector/semantics) |
| Looker Studio KEY auth: `setCredentials(request)` reads `request.key`, the sample keeps it in `PropertiesService.getUserProperties()` as `dscc.key` and answers `{ errorCode: 'NONE' }` or `'INVALID_CREDENTIALS'`; `isAuthValid`, `resetAuth`; don't take credentials from getConfig fields. Errors for people: `newUserError().setText().setDebugText().throwException()` (debug text for admins). Data credentials: owner's → the data source owner is the effective user; viewer's (`forceViewersCredentials`, default false) → each viewer; identity via `Session.getEffectiveUser()` (pages updated 2026-04-30) | Documented | [Auth](https://developers.google.com/looker-studio/connector/auth), [Errors](https://developers.google.com/looker-studio/connector/error-handling), [Viewer's credentials](https://developers.google.com/looker-studio/connector/force-viewers-credentials) |
| Looker Studio manifest `dataStudio`: required `name` (≤ 28 characters), `company`, `companyUrl`, `logoUrl` (40 × 40 px), `addOnUrl` (examples spell it `addonUrl`), `supportUrl`, `description`; content should be considered public (page updated 2026-05-13) | Documented | [Manifest](https://developers.google.com/looker-studio/connector/manifest) |
| Looker Studio: whether `Session.getActiveUser()` names the effective user inside a connector; how to send a missing value in `rows[].values` (null is not mentioned) | Unverified | `LookerConnector.gs` reads with `Auth.context()` (fails closed when empty; `getEffectiveUser` would be the developer in a web app that runs as the developer) and sends `''` |
| Custom functions: return within 30 seconds (else `#ERROR!` "Exceeded maximum execution time"); never ask for authorization, so only Cache, HTML, JDBC, Language, Lock, Maps, Properties (owner's user properties), Spreadsheet read-only (no `set*`, no `openById`/`openByUrl`), URL Fetch, Utilities, XML; a range argument is a 2-D array and a returned 2-D array overflows into empty cells (error if they aren't empty); dates arrive as `Date`, percentages as decimals; `NOW()`/`RAND()` not allowed as arguments ("Loading…" forever); each use is a separate server call; the name can't end with `_` or match a built-in; `@customfunction` → autocomplete (page updated 2026-09-03) | Documented | [Custom functions](https://developers.google.com/apps-script/guides/sheets/functions) |
| Macros: `sheets.macros: [{ menuName, functionName, defaultShortcut? }]`, shortcut `Ctrl+Alt+Shift+Number`, unique, at most ten with shortcuts per sheet; functions take no arguments and return nothing; bound Sheets scripts only (ignored in standalone scripts, web apps, add-ons, libraries); the guide says Extensions > Macros, the manifest page Tools > Macros (pages updated 2026-09-03) | Documented | [Macros](https://developers.google.com/apps-script/guides/sheets/macros), [Manifest](https://developers.google.com/apps-script/manifest/sheets) |
| Data regions (GA 2026-09-14): project files, code, manifest, trigger metadata, Properties/Cache storage in region; executions and container-bound automations processed in region; Enterprise Plus, Frontline Plus (storage + processing), Education Standard/Plus (storage only); Rhino scripts not supported under strict data-region policies | Documented | [Release notes](https://developers.google.com/apps-script/release-notes), [Data regions](https://support.google.com/a/answer/14310028) |
| Custom functions: whose identity they run as; what a thrown error shows besides the timeout case; whether a referenced cell holding `=TODAY()` keeps the result current | Unverified | Not stated; `CustomFunctions.gs` takes the "as of" date from a cell and returns blanks/`INVALID` instead of throwing per value |
| Marketplace publishing: a standard Cloud project (not the default; not shared with another published app); enable the Marketplace **SDK** (not the API); App Configuration: visibility Public/Private (**permanent**), installation settings, integrations, Workspace add-on **deployment ID** (Editor add-ons: script ID + version), OAuth scopes matching the consent screen and manifest, developer information; private apps are published at once without review, public ones after app review ("typically takes several days") (pages updated 2026-09-03 to 2026-10-09) | Documented | [How to publish](https://developers.google.com/workspace/marketplace/how-to-publish), [SDK configuration](https://developers.google.com/workspace/marketplace/enable-configure-sdk), [Publish an add-on](https://developers.google.com/workspace/add-ons/how-tos/publish-add-on-overview) |
| Store listing: name ≤ 50 characters, same as the consent screen, without "Google"; short description 200, detailed < 16,000 characters; icons 32×32 and 128×128 (square, colour, transparent), banner 220×140, 1–10 screenshots (1280×800 recommended); terms, privacy and support links required; review rejects an Internal user type or Testing status on the consent screen, missing OAuth verification, wrong links | Documented | [Store listing](https://developers.google.com/workspace/marketplace/create-listing), [App review](https://developers.google.com/workspace/marketplace/about-app-review) |
| OAuth verification: required for sensitive or restricted scopes; not for Apps Script projects whose owner and users are in the same Workspace domain, or internal-only apps; unverified apps show the unverified-app screen and are capped at 100 users while in testing/unverified; brand verification (Search Console domain, privacy link on the homepage); demo video and scope justification; restricted scopes need an annual security assessment; responses usually within 24–72 hours | Documented | [Client verification](https://developers.google.com/apps-script/guides/client-verification), [OAuth verification](https://support.google.com/cloud/answer/13463073), [Not needed](https://support.google.com/cloud/answer/13464323), [Requirements](https://support.google.com/cloud/answer/13464321) |
| Apps Script: changing to a standard Cloud project can't be undone and needs re-authorisation; updating a published add-on: Manage deployments → Edit → New version ("Don't select New deployment"); new scopes need the SDK, the consent screen and a new verification request | Documented | [Cloud projects](https://developers.google.com/apps-script/guides/cloud-platform-projects), [Update a published add-on](https://developers.google.com/workspace/add-ons/how-tos/update-published-add-on) |
| Marketplace: whether a private add-on needs OAuth verification ("add-ons … must be verified prior to publishing" is not split by visibility); whether code-only updates to a public add-on are reviewed again; the restricted-scope list and assessment details | Unverified | Not stated on the pages read |
| Workspace Events: subscriptions to Chat spaces/users, Drive files (Developer Preview), Meet spaces/users; delivered only to a Cloud Pub/Sub topic as CloudEvents; "You can't set an Apps Script project as a push delivery endpoint in Pub/Sub"; needs a Cloud project with billing, the Events and Pub/Sub APIs, a topic in that project and Pub/Sub Publisher for `chat-api-push@`, `drive-api-event-push@` or `meet-api-event-push@system.gserviceaccount.com` (pages updated 2026-09-03 / 2026-10-16) | Documented | [Overview](https://developers.google.com/workspace/events), [Create a subscription](https://developers.google.com/workspace/events/guides/create-subscription) |
| Workspace Events lifetime: with resource data up to 4 hours (24 with domain-wide delegation), without up to 7 days; expiration reminders 12 h and 1 h before; expired subscriptions are deleted (create again); renew with `patch` `ttl: 0` on a schedule; quotas 600/min per project and 100/min per user for reads and for writes; scopes per event type, several restricted | Documented | [Lifecycle](https://developers.google.com/workspace/events/guides/events-lifecycle), [Update](https://developers.google.com/workspace/events/guides/update-subscription), [Limits](https://developers.google.com/workspace/events/guides/limits), [Auth](https://developers.google.com/workspace/events/guides/auth) |
| Workspace Events: pulling Pub/Sub from Apps Script (UrlFetchApp + `ScriptApp.getOAuthToken()`), subscription count limits | Unverified | Not stated on the pages read; the kit ships no Workspace Events template (`gas-advanced-services`) |
| Agent-backed Chat apps (samples announced 2026-01-07): the Chat app is an Apps Script add-on; the agent is Python (ADK) on Vertex AI Agent Engine; Apps Script calls `…/v1/<engine>:streamQuery?alt=sse` (ADK) or `…/v1beta1/<engine>/a2a/v1/message:send` and polls tasks (A2A) with `UrlFetchApp`, authenticated as a service account (Vertex AI User) from an exported key via the OAuth2 library — "not recommended in production"; replies posted asynchronously with the Chat API; needs Business/Enterprise Workspace, billing, Chat + Vertex AI + Cloud Resource Manager APIs; A2A "is in Preview" (pages updated 2026-10-09) | Documented | [ADK agent](https://developers.google.com/workspace/add-ons/chat/quickstart-adk-agent), [A2A agent](https://developers.google.com/workspace/add-ons/chat/quickstart-a2a-agent), [Samples](https://github.com/googleworkspace/add-ons-samples/tree/main/apps-script/chat) |
| Agent-backed Chat apps: whether the remote agent can act with the Chat user's own identity; keyless service-account auth from Apps Script for Agent Engine | Unverified | Not stated; the samples pass the user id only as a session id and use an exported key |
| Chat add-on buttons and dialogs (Apps Script contact-form sample): `onClick.action.function` names the Apps Script function, `interaction: "OPEN_DIALOG"` opens a dialog; open with `{ action: { navigations: [{ pushCard }] } }`; values in `commonEventObject.formInputs[name].stringInputs.value[0]` (dates `dateInput.msSinceEpoch`), button `parameters` in `commonEventObject.parameters`; failure: `endNavigation: { action: "CLOSE_DIALOG" }` + `notification`; success: `createMessageAction`; dialogs open only in answer to a user interaction and are visible only to that user; respond within 30 seconds; Chat may retry delivery (pages updated 2026-10-09 / 2026-10-21) | Documented | [Dialogs](https://developers.google.com/workspace/add-ons/chat/dialogs), [Collect information](https://developers.google.com/workspace/add-ons/chat/collect-information), [Contact-form sample](https://github.com/googleworkspace/add-ons-samples/tree/main/apps-script/chat/contact-form-app) |
| Chat dialogs: whether a success `createMessageAction` also closes the dialog; the add-on shape for a command that opens a dialog directly; inline field errors in an add-on dialog | Unverified | Not stated; `ChatAddOn.gs` opens dialogs from buttons and closes with a notification on errors, as the sample does |
| Chat add-on: the sender's email in the event, `message.text`/`argumentText` values, whose authorization the handlers run with, message size limit | Unverified | Not stated on the event pages; `ChatAddOn.gs` uses the active user through `api()` and caps replies at 3,000 characters (kit choice) |
| External sites can call a web app with a `text/plain` POST (no CORS preflight) and read the JSON after the redirect | Community pattern | No official page; see `recipes/28-external-frontend-cors.md` |
| `UrlFetchApp.fetchAll` has a fixed maximum batch size | Unverified | Not stated in the reference; the kit does not assume a number |
| `google.script.run` maximum payload size | Unverified | Not documented; the kit caps uploads at 5 MB and recommends Google Picker for larger files |
| Camera and geolocation work inside the HTML Service iframe | Unverified | Depends on browser permission policy; the kit marks it unsupported and offers `<input type="file" capture>` |

### Added 2026-10-21: Apps Script and Workspace changes since the first check

Used by [google-ecosystem-review.md](google-ecosystem-review.md) and the skill corrections made that day.

| Fact | Status | Source |
|---|---|---|
| Release notes, 2025-01-08 → 2026-09-14 (re-checked 2026-10-22 and 2026-10-24: no newer entries): granular OAuth consent GA and `ScriptApp.requireScopes`/`getAuthorizationInfo` GA (2025-01-08); Rhino deprecated (2025-02-20) and stopped after 2026-01-31; Forms `setPublished` (2025-04-08); Analytics Management/Reporting advanced service deprecated for the Analytics Data API (2025-06-04); Vertex AI advanced service GA (2026-01-12); Maps service API-key auth GA and `setAuthentication(clientId, signingKey)` deprecated (2026-03-05); `AddOnsResponseService` GA for Chat add-on responses (2026-03-12); Apps Script GA as a core Workspace service (2026-06-22); Gemini side panel in the editor, Beta (2026-08-03); data regions supported, Rhino not allowed under them (2026-09-14) | Documented | [Release notes](https://developers.google.com/apps-script/release-notes) |
| Interactive Chat apps are built as Google Workspace add-ons that extend Chat; add-on Chat apps receive add-on event objects, non-add-on apps receive Chat API interaction events; a conversion guide exists; custom authorization cards and sidebar homepages are not supported in Chat (page updated 2026-10-09) | Documented | [Chat apps as add-ons](https://developers.google.com/workspace/add-ons/chat) |
| Manifest: "For new Chat apps, use the `addOns.chat` field instead"; an existing app's top-level `chat` field should be an empty object (page updated 2026-09-03) | Documented | [Manifest](https://developers.google.com/apps-script/manifest) |
| Workspace Studio flows can be extended with custom steps and custom starters built on the add-ons platform; the quickstart builds a step with Apps Script | Documented | [Extend Workspace Studio](https://developers.google.com/workspace/add-ons/studio) |
| Link previews (smart chips) in Docs, Sheets and Slides: `linkPreviewTriggers` under `addOns.docs/sheets/slides`, scope `workspace.linkpreview`; Slides shows linked titles, not third-party smart chips (page updated 2026-10-09) | Documented | [Preview links with smart chips](https://developers.google.com/workspace/add-ons/editors/gsao/preview-links) |
| Looker Studio community connectors are Apps Script projects with `getAuthType`, `getConfig`, `getSchema`, `getData` and a `dataStudio` manifest section (page updated 2026-04-30) | Documented | [Build a community connector](https://developers.google.com/looker-studio/connector/build) |
| AppSheet automations can call functions of a standalone Apps Script project; they always run the head deployment, as the app owner; AppSheet Core plan or higher | Documented | [AppSheet: call Apps Script](https://support.google.com/appsheet/answer/11997142) |
| Docs tabs: `Document.getTabs()`, `Tab.getChildTabs()`, `Tab.asDocumentTab().getBody()`; older `Document` methods act on the active tab (bound scripts) or the first tab (page updated 2026-09-03) | Documented | [Work with tabs](https://developers.google.com/apps-script/guides/docs/tabs) |
| Advanced services include Chat, Workspace Events, Drive Labels, Drive Activity, Analytics Data and Admin, Tasks, Classroom, Cloud Identity Groups, People, YouTube, BigQuery and Vertex AI (the Vertex AI page calls the product "Agent Platform API"; it needs a billed Cloud project) | Documented | [Vertex AI advanced service](https://developers.google.com/apps-script/advanced/vertex-ai) (navigation), [Advanced services guide](https://developers.google.com/apps-script/guides/services/advanced) |

### Added 2026-10-24: Workspace developer release notes, 2026-10-01 → 2026-10-23

Checked 2026-10-24. The Apps Script release notes had nothing after 2026-09-14.

| Fact | Status | Source |
|---|---|---|
| Chat API, GA (2026-10-23): Chat apps can create messages with cards on behalf of users who authenticated, and update those cards later with `replaceCards`, without user interaction. The `spaces.messages` reference still called user-authenticated card messages Developer Preview on 2026-10-24 | Documented (release notes); the reference lags | [Workspace release notes](https://developers.google.com/workspace/release-notes), [spaces.messages](https://developers.google.com/workspace/chat/api/reference/rest/v1/spaces.messages) |
| `spaces.messages.replaceCards`: `POST …/v1/{name=spaces/*/messages/*}:replaceCards`, app authentication with the `chat.bot` scope; an app can replace cards only on a human-created message whose cards it created | Documented | [replaceCards](https://developers.google.com/workspace/chat/api/reference/rest/v1/spaces.messages/replaceCards) |
| Chat API, GA (2026-10-16, rollout started that day): an app-level default markup syntax (Markdown or the original Chat syntax) on the Chat API Configuration page in the Cloud console; `markupSyntax` on a `Message` (`MARKUP_SYNTAX_CHAT`, `MARKUP_SYNTAX_MARKDOWN`) overrides it per request; citations need `MARKDOWN` | Documented | [Workspace release notes](https://developers.google.com/workspace/release-notes), [spaces.messages](https://developers.google.com/workspace/chat/api/reference/rest/v1/spaces.messages) |
| Whether `markupSyntax` applies to a Chat add-on's reply message (`createMessageAction`) | Unverified | — |
| Announcement (2026-10-12): OAuth clients calling Google's Workspace MCP servers (Chat, Gmail, Calendar, Docs, Drive, Sheets, Slides; Developer Preview) must have "Use this client for an AI-powered agent" selected in Google Auth Platform; from 2026-11-11 the servers reject other clients, and a client not marked by 2026-11-12 can't be marked later (create a new agentic client). Apps that only call the REST APIs are unaffected | Documented | [Workspace release notes](https://developers.google.com/workspace/release-notes) |
| Docs, Sheets and Slides MCP servers read and manage comments; `writeControl` on updates; Slides adds `read_slide_page` and thumbnails (2026-10-01, Developer Preview) | Documented | [Workspace release notes](https://developers.google.com/workspace/release-notes) |

### Added 2026-10-26: pages without errors (UI.errors, page-check)

Used by `UI.errors` (`mockups/shared/ui.js`), the route `client.error`, `tools/page-check.mjs` and the `gas-frontend-quality` skill. Checked 2026-10-26.

| Fact | Status | Source |
|---|---|---|
| A cross-origin script loaded without CORS gets "limited" error logging through `window.onerror` | Documented | [MDN: crossorigin](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/crossorigin) |
| Chrome reports such errors as the message "Script error." with no file, line or error object | Kit observation (Chrome, 2026-10-26) | `UI.errors` skips them |
| The window `error` event is "only generated for script errors thrown synchronously, such as during initial loading or within event handlers"; failed picture loads fire `error` on the element | Documented (MDN, page partly ambiguous) | [MDN: Window error event](https://developer.mozilla.org/en-US/docs/Web/API/Window/error_event) |
| An uncaught error in `doGet` reaches the browser as Google's error page with HTTP 200 | Community pattern (the emulator does the same) | `tools/lib/gas-local.mjs`; page-check reports it as `render` (no boot data) |
| page-check: 344 page loads across the 10 blueprints and 152 for an app with every page plus own tables were clean after the fixes of 2026-10-26 (AI Copilot label, customer landing page, sample pictures, UPLOAD_FOLDER_ID message) — **as page-check could see then**: it read exceptions and console errors only, so the ResizeObserver loop below (a "Something went wrong" message on every page with a chart) went unseen. page-check now also reads what the page reports itself | Kit observation (emulator + headless Chrome, not Google) | `tools/page-check.mjs` |
| When resize observations are deferred to the next paint, the browser fires an `error` event on `Window` with the message "ResizeObserver loop completed with undelivered notifications."; the layout settles unless it keeps firing (people may see it jump); fix an intentional loop by doing the resize work in `requestAnimationFrame` | Documented | [MDN: ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver) ("Observation Errors") |
| Chrome logs no exception or console error for it (the DevTools protocol reports nothing), so only a window `error` listener sees it; the kit's charts drew inside the observer's callback and set it off on every chart page | Kit observation (headless Chrome 155, 2026-10-26) | `mockups/shared/charts.js` now draws in the next frame; `UI.errors` reports it as kind `resize` without a message on screen |

### Added 2026-10-26: clasp 3 and OWASP Top 10:2025

Used by the `gas-clasp` and `gas-security-review` skills. Checked 2026-10-26.

| Fact | Status | Source |
|---|---|---|
| clasp 3.4.1 (2026-08-28) needs Node.js 22 or later; install `npm install -g @google/clasp`; enable the Apps Script API at script.google.com/home/usersettings; "not an officially supported Google product"; Apache-2.0 | Documented | [google/clasp README](https://github.com/google/clasp) |
| 3.x command names (`create-script`, `clone-script`, `create-deployment`, `update-deployment`, `create-version`, `list-deployments`, `show-file-status`, `tail-logs`, `run-function`, `start-mcp-server`…) keep the 2.x names as aliases (`create`, `clone`, `deploy`, `redeploy`, `version`, `deployments`, `status`, `logs`, `run`, `mcp`…); `update-deployment <id>` takes `-V/--versionNumber` and `-d/--description` | Kit observation (clasp 3.4.1 `--help` and source, 2026-10-26) | [google/clasp](https://github.com/google/clasp) |
| Renamed without an alias: `open --web` → `open-web-app`, `open --addon` → `open-container`, `open --creds` → `open-credentials-setup`, `logs --open` → `open-logs`, `apis enable/disable` → `enable-api`/`disable-api`, `deploy -i <id>` → `update-deployment <id>`; `settings` and `logs --setup` are gone; TypeScript is no longer transpiled | Documented | [google/clasp README](https://github.com/google/clasp) ("Migrating from 2.x to 3.x") |
| `clasp push` "always replaces the whole content of the online project with the files being pushed"; files starting with `.`, without an accepted extension, or matched by `.claspignore` (multimatch patterns, relative to `rootDir`) are skipped; `filePushOrder` in `.clasp.json` pushes listed files first | Documented | [google/clasp README](https://github.com/google/clasp) |
| `clasp create-script` refuses a folder that already has `.clasp.json`, then pulls the new project's files (`appsscript.json`, `Code.gs`) into `rootDir`, overwriting files of the same name — so run it in an empty folder and copy the `scriptId` into a project that already has its own manifest | Kit observation (clasp 3.4.1 `src/commands/create-script.ts`, `src/core/files.ts`; not run against Google) | [google/clasp](https://github.com/google/clasp) |
| `clasp login` stores credentials in `.clasprc.json` in the home folder; `--user <name>` keeps several accounts; a custom OAuth client (Desktop app) with `--creds` is recommended where organizations restrict third-party apps; `--adc` (service accounts) is marked experimental / not working | Documented | [google/clasp README](https://github.com/google/clasp) |
| `clasp tail-logs` prints Cloud Logging entries from `console.log` (not `Logger.log`) and needs the script's Cloud project (`setup-logs`); `clasp run-function` needs the script deployed as an API executable and your own credentials | Documented | [google/clasp README](https://github.com/google/clasp), [run.md](https://github.com/google/clasp/blob/master/docs/run.md) |
| MCP mode (`clasp mcp`, experimental) offers push, pull, create, clone and list projects — no deployments; clasp can be added to Claude Code as a plugin or an MCP server | Documented (README) and Kit observation (`src/mcp/server.ts`) | [google/clasp](https://github.com/google/clasp) |
| Google's clasp guide (last updated 2026-09-03) still shows the 2.x names (`clasp create`, `clasp deploy`, `clasp redeploy <id> <version> <description>`) and names Node.js 20 (and 4.7.4 elsewhere on the page) | Documented (outdated; differs from the README) | [clasp guide](https://developers.google.com/apps-script/guides/clasp) |
| OWASP Top 10:2025: A01 Broken Access Control (SSRF, CWE-918, now listed here), A02 Security Misconfiguration, A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Security Logging and Alerting Failures, A10 Mishandling of Exceptional Conditions; CC BY 3.0 | Documented | [OWASP Top 10:2025](https://top10.owasp.org/2025/) |
| The OWASP AI Security Prompts repo (commit 99b1fed, 2025-09-23) has three prompts based on OWASP Top 10:2021, no licence file, and README links to folders that are not in the repo; the kit's `gas-security-review` is original work that credits it | Kit observation | [OWASP AI Security Prompts](https://github.com/Alexanderdunlop/OWASP-AI-Security-Prompts) |

### Added 2026-10-26: old spreadsheet data (sheet intake and legacy migration)

Used by `templates/data/LegacyMigration.gs`, `tools/sheet-intake.mjs`, recipe 39 and the `gas-sheet-to-app` and `gas-data-migration` skills. Checked 2026-10-26.

| Fact | Status | Source |
|---|---|---|
| `Range.getValues()`: "The values may be of type `Number`, `Boolean`, `Date`, or `String`, depending on the value of the cell"; empty cells are empty strings | Documented | [Range](https://developers.google.com/apps-script/reference/spreadsheet/range) |
| `Range.getDisplayValues()`: strings; "takes into account date, time and currency formatting, including formats applied automatically by the spreadsheet's locale setting"; empty cells are empty strings | Documented | [Range](https://developers.google.com/apps-script/reference/spreadsheet/range) |
| `SpreadsheetApp.openById(id)` opens a spreadsheet by id; "A spreadsheet ID can be extracted from its URL" (`…/spreadsheets/d/<id>/edit…`) | Documented | [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) |
| `Sheet.deleteRows(rowPosition, howMany)` "Deletes a number of rows starting at the given row position" | Documented | [Sheet](https://developers.google.com/apps-script/reference/spreadsheet/sheet) |
| Sheets imports .xlsx and .csv with File → Import (new spreadsheet, insert sheets, replace or append; a separator choice for text files); the file must not be password-protected | Documented | [Import data sets](https://support.google.com/docs/answer/40608) |
| File → Make a copy ("Type a name and choose where to save it"); File → Download, then choose a file type | Documented | [Create, view, or download a file](https://support.google.com/docs/answer/49114) |
| The migration's raw-row cell is capped at 30,000 characters (the REPT help names 32,000; see the cell-limit row above) | Kit convention | `LEGACY_CONFIG.CELL_MAX` |
| `Utilities.parseDate` follows Java's `SimpleDateFormat`; the kit parses old dates itself (`LegacyMigration.dateParts_`) so impossible dates such as 31/02 are refused and the same code runs on the fakes | Kit convention | [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) |
| Whether rows are production or dummy data: signals only (real mail domains, placeholder numbers, row count); the data's owner decides | Kit convention | `tools/lib/sheet-intake.mjs` |

### Added 2026-10-26: OpenWA (a self-hosted WhatsApp gateway) behind an Apps Script panel

Used by `templates/integrations/OpenWA.gs`, the WhatsApp panel and the `gas-whatsapp-openwa` skill. Read on 2026-10-26 from the repository at v0.25.0 (commit 0fb74b2, 2026-10-25): README, `openapi.json`, `docs/06-api-specification.md`, `.env.example` and source. "Documented" here means documented by the OpenWA project, not by Google or Meta. OpenWA changes often: re-read its API specification before relying on a detail.

| Fact | Status | Source |
|---|---|---|
| OpenWA is a self-hosted NestJS gateway (Docker; dashboard and API on one port, default 2785; API under `/api`, Swagger at `/api/docs`); MIT licence; the first boot generates an admin API key, prints it once and stores it in the container | Documented | [OpenWA](https://github.com/rmyndharis/OpenWA) |
| It is unofficial: it connects through reverse-engineered clients (whatsapp-web.js, Baileys), not Meta's Cloud API; "There is always a non-zero risk of account restriction or ban"; whatsapp-web.js has the lower ban risk and needs about 300–500 MB per session, Baileys the higher risk and about 30–80 MB; not affiliated with Meta or WhatsApp | Documented | [OpenWA](https://github.com/rmyndharis/OpenWA) (README) |
| Safe sending: a dedicated number you can afford to lose; warm up a fresh number for several days; no cold messages to people who never wrote to you; opted-in recipients; a fallback (SMS, e-mail or the official Cloud API) for anything auth- or revenue-critical; send pacing (`SEND_PACING_ENABLED`) is **off by default** and there is no per-minute cap ("A few messages per minute per session is sustainable") | Documented | [OpenWA](https://github.com/rmyndharis/OpenWA) (README), [risk management](https://github.com/rmyndharis/OpenWA/blob/main/docs/16-risk-management.md) |
| For regulated or large-scale commercial use (health, finance, EU/EEA end users) the project says to "treat OpenWA as **not approved**" and use the official WhatsApp Cloud API | Documented | [OpenWA](https://github.com/rmyndharis/OpenWA) (README), [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api) |
| A first message to a brand-new contact sometimes never arrives although the API answers success; a restricted account cannot be unrestricted by OpenWA; some accounts cannot link a new device (a passkey step; the session stays at `qr_ready`) | Documented | [OpenWA](https://github.com/rmyndharis/OpenWA) (README, "Known platform behaviour") |
| Every API call sends the key in the `X-API-Key` header; operator and viewer keys can be limited to sessions (`allowedSessions`) and to chats (`allowedChats`); a request outside the key's scope answers `403` | Documented | [OpenWA](https://github.com/rmyndharis/OpenWA) (README), `openapi.json` |
| `GET /api/sessions/{id}` returns `status` — `created`, `initializing`, `qr_ready`, `authenticating`, `ready`, `disconnected`, `action_required` or `failed` — with `phone`, `pushName`, `lastError` and `restriction` | Documented | [API specification](https://github.com/rmyndharis/OpenWA/blob/main/docs/06-api-specification.md), `openapi.json` |
| `POST /api/sessions/{id}/messages/send-text` with `{ chatId, text }` (chat ids `<phone>@c.us`, groups `<id>@g.us`) answers `201 { messageId, timestamp }` (seconds); 201 means handed to the session and "does not confirm delivery". `send-image` and `send-document` take `chatId` plus `url` or `base64` + `mimetype`, and optional `filename` and `caption` | Documented | `openapi.json` |
| `GET /api/sessions/{id}/contacts/check/{number}` answers `{ number, exists, whatsappId }`; when WhatsApp does not answer it returns `503`, never `exists: false` | Documented | `openapi.json` |
| `Idempotency-Key` header on sends (1–255 visible ASCII characters, unique per session): within 24 hours a retry with the same key and body replays the first answer (`Idempotent-Replayed: true`); `409 IDEMPOTENCY_KEY_IN_PROGRESS` while the first runs; `409 IDEMPOTENCY_OUTCOME_UNKNOWN` after a failure that may have sent; `422 IDEMPOTENCY_KEY_REUSED` for a different body; a refusal before the engine call frees the key | Documented | `openapi.json` |
| Error bodies are `{ statusCode, message, error?, code? }` (`message` may be a list); `400` session never started, `401` key missing or revoked, `403` role or scope, `409` session not `ready` (also for a few seconds while WhatsApp Web reloads: retry shortly), `429` with `code: SEND_PACING_LIMITED` and `retryAfterSeconds`, `503` a Baileys lookup not answered (nothing sent) | Documented | `openapi.json` |
| `GET /api/sessions/{id}/messages` takes `direction`, `chatId`, `since` (inclusive, epoch **milliseconds**, message time, not arrival time), `until`, `limit` (default 50), `after` (keyset: the id of the last message of the previous page; must belong to the same selection) and `inlineMedia=false`; newest first; answers `{ messages, total }`; messages without a known time are left out of time selections (`unknownTimestampTotal`) | Documented | `openapi.json` |
| Without `orderBy=timestamp` the list is ordered by `createdAt` (when the gateway stored the row), newest first, and `after` seeks on that order; `limit` is clamped to 1–100. So a message that reaches the gateway late with an old message time sorts as new, but a `since` filter would skip it — the kit's poll walks the arrival order instead | Kit observation (`src/modules/message/message.service.ts`) | [OpenWA](https://github.com/rmyndharis/OpenWA) |
| Messages typed on the linked phone are stored as `outgoing` (from `fromMe`), and a delivery receipt only moves a stored message's status forward (delivered, read or failed; "an out-of-order/late ack cannot downgrade a higher status") | Kit observation (`src/modules/session/message-projector.service.ts`, `handleMessageAck`) | [OpenWA](https://github.com/rmyndharis/OpenWA) |
| The id in a send answer (`messageId`), a webhook message's `id` and a listed row's `waMessageId` are the same WhatsApp message id; a listed row's `id` is the gateway's own row id (the keyset cursor) | Kit observation (`message-send.service.ts`, `message-history-projector.ts`) | [OpenWA](https://github.com/rmyndharis/OpenWA) |
| Webhook deliveries are JSON `{ event, timestamp, sessionId, idempotencyKey, deliveryId, data }`; with a secret set, the signature travels only in the `X-OpenWA-Signature: sha256=<hex>` header (HMAC-SHA256); failed deliveries are retried | Documented | [API specification](https://github.com/rmyndharis/OpenWA/blob/main/docs/06-api-specification.md) |
| Webhook requests never follow redirects while SSRF protection is on (the default): a 3xx counts as a failed delivery. With protection off they still fail on a 3xx unless `WEBHOOK_SSRF_REDIRECTS=true` | Documented (`.env.example`) and Kit observation (`src/common/security/ssrf-guard.ts`) | [OpenWA](https://github.com/rmyndharis/OpenWA) |
| So a webhook pointed at a web app's `/exec` gets the redirect of the Content Service row above, and `doPost` cannot read the signature header: OpenWA would count each delivery as failed and retry it. The kit reads incoming messages by **polling** from a time-driven trigger, and offers the webhook only as an option with a secret in the URL and de-duplication by `idempotencyKey` | Kit convention; what OpenWA does with an `/exec` URL is **Unverified** (not tried against a running OpenWA server) | this table, rows on `doPost` and Content Service above |

### Added 2026-10-23: pictures and image URLs

Used by `templates/modules/Images.gs`, `UI.image` / `UI.prepareImage` (UiKit), recipe 36 and the `gas-image-urls` skill. Checked 2026-10-22.

| Fact | Status | Source |
|---|---|---|
| `ContentService.MimeType` has CSV, ICAL, JAVASCRIPT, JSON, TEXT and VCARD — no image type, so a web app cannot answer with image bytes | Documented | [MimeType](https://developers.google.com/apps-script/reference/content/mime-type) |
| `File.setSharing(accessType, permissionType)` sets which class of users can access the file (scope `drive`); `getSharingAccess()` reads it back; `getBlob()` returns the content; `getDownloadUrl()` works only for people who may open the file | Documented | [File](https://developers.google.com/apps-script/reference/drive/file) |
| `Access.ANYONE_WITH_LINK`: anyone who has the link can access, no sign-in; domain administrators can turn it (and `ANYONE`) off, and then `setSharing` throws | Documented | [Access](https://developers.google.com/apps-script/reference/drive/access) |
| `Permission.NONE` can be passed to `setSharing` only together with `Access.ANYONE`; OWNER, ORGANIZER and FILE_ORGANIZER can't be passed | Documented | [Permission](https://developers.google.com/apps-script/reference/drive/permission) |
| Drive API `thumbnailLink` is "a short-lived link … typically lasts on the order of hours" and needs a credentialed request unless the file is shared publicly; `webContentLink` is a download link | Documented | [files resource](https://developers.google.com/workspace/drive/api/reference/rest/v3/files) |
| The HTML Service restrictions page requires HTTPS for active content (scripts, stylesheets, XHR) and says nothing about images or data: URIs | Documented (absence) | [Restrictions](https://developers.google.com/apps-script/guides/html/restrictions) |
| `canvas.toBlob(callback, type, quality)`: PNG is the default and the fallback for unsupported types; quality 0–1 for lossy formats | Documented | [MDN toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) |
| `https://drive.google.com/thumbnail?id=<id>&sz=w<px>` shows a link-shared Drive picture in an `<img>` | Community pattern, unverified | Not in Google's documentation; check on your account (recipe 35) |
| `setSharing(Access.PRIVATE, Permission.VIEW)` removes link access again | Unverified | Not documented as a pair; `Images.gs` reads `getSharingAccess()` back and fails if it is not `PRIVATE` |
| data: image URIs display in HtmlService pages | Kit observation (local browsers only) | The uploaded logo (recipe 30) is served this way; not checked on a deployment |

### Added 2026-10-21: AI agents and Agent Skills

Used by [AGENT-SETUP.md](../AGENT-SETUP.md) and `tools/lib/agent-targets.mjs`.

| Fact | Status | Source |
|---|---|---|
| A skill is a folder with `SKILL.md`; frontmatter `name` (≤ 64 chars, lowercase letters, digits and single hyphens, must match the folder) and `description` (≤ 1024 chars) are required; `license`, `compatibility`, `metadata`, `allowed-tools` are optional; keep `SKILL.md` under 500 lines; reference files by relative path | Documented | [Agent Skills specification](https://agentskills.io/specification) |
| Claude Code loads `~/.claude/skills/`, `.claude/skills/` (start folder up to the repo root) and plugin `skills/`; follows symlinks; follows the Agent Skills standard; outside Claude Code only the six standard fields are allowed; `${CLAUDE_SKILL_DIR}` is a Claude Code substitution | Documented | [Claude Code skills](https://code.claude.com/docs/en/skills) |
| A Claude Code marketplace is `.claude-plugin/marketplace.json` with `name`, `owner` and `plugins[{ name, source }]`; a relative `source` is written from the repo root; the entry name should equal the plugin's `name` | Documented | [Plugin marketplaces](https://code.claude.com/docs/en/plugin-marketplaces) |
| Codex scans `.agents/skills` from the current folder up to the repo root, `~/.agents/skills` and `/etc/codex/skills`; follows symlinked skill folders; `$skill` or `/skills`; the skills list is budgeted at 2 % of the context window (8,000 characters if unknown) | Documented | [Codex: Agent Skills](https://developers.openai.com/codex/skills) |
| Codex: skills that share a `name` are not merged ("both can appear"); with many skills it "shortens skill descriptions first" to fit the list budget (checked 2026-10-21; the codexSkills URL now redirects to learn.chatgpt.com/docs/build-skills) | Documented | [Codex: Agent Skills](https://developers.openai.com/codex/skills) |
| Codex also discovers skills in sub-folders of a skill folder (`.agents/skills/google-apps-script/skills/gas-*`), so installing `gas-*` next to the master listed each twice and descriptions were cut to ~300 characters | Kit observation | `codex debug prompt-input`, Codex CLI 0.162.0-alpha, 2026-10-21 (`tools/lib/agent-targets.mjs` `nested`) |
| Codex reads `AGENTS.md` (global `~/.codex`, then project root down to the current folder), 32 KiB by default | Documented | [Codex: AGENTS.md](https://developers.openai.com/codex/guides/agents-md) |
| Antigravity: workspace skills in `<project-root>/.agents/skills/`, global skills in `~/.gemini/config/skills/` (all Antigravity products); only `description` is mandatory | Documented (codelab) | [Antigravity skills codelab](https://codelabs.developers.google.com/getting-started-with-antigravity-skills) |
| Gemini CLI: workspace `.gemini/skills/` or `.agents/skills/`, user `~/.gemini/skills/` or `~/.agents/skills/` (the alias wins); `/skills list`, `/skills reload`; `GEMINI.md` is the default context file and supports `@file.md` imports; the docs say Gemini CLI was replaced by Antigravity CLI on 2026-06-18 | Documented | [Gemini CLI skills](https://geminicli.com/docs/cli/skills/), [GEMINI.md](https://geminicli.com/docs/cli/gemini-md) |
| Cursor: `.agents/skills/`, `.cursor/skills/`, `~/.agents/skills/`, `~/.cursor/skills/`, and also the Claude and Codex folders; `name` must match the folder | Documented | [Cursor skills](https://cursor.com/docs/skills) |
| GitHub Copilot: project `.github/skills`, `.claude/skills` or `.agents/skills`; personal `~/.copilot/skills` or `~/.agents/skills`; support varies by surface | Documented | [Copilot agent skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills) |
| Claude Code loaded this repository's `AGENTS.md` as project instructions (observed in a session on 2026-10-21) | Kit observation | Not stated on the skills page; `CLAUDE.md` is Claude Code's documented file |

### Added 2026-10-25: one web app for many people; access errors; several Google accounts

Used by [skills/gas-web-app-access](../skills/gas-web-app-access/SKILL.md), `templates/backend/Config.gs` (app ids), `tools/lib/live-check.mjs` and the emulator's error pages.

| Fact | Status | Source |
|---|---|---|
| "Multi-login, or being logged into multiple Google Accounts at once, isn't supported for Apps Script, add-ons, or web apps." Workarounds Google gives: sign out of every account except the one with the web app or add-on, or use a private (incognito) window (checked 2026-10-25) | Documented | [Troubleshooting](https://developers.google.com/apps-script/guides/support/troubleshooting) |
| The test URL ends in `/dev` and "can only be accessed by users who have edit access to the script"; share the `/exec` URL of a versioned deployment | Documented | [Web apps](https://developers.google.com/apps-script/guides/web), [Deployments](https://developers.google.com/apps-script/concepts/deployments) |
| `ScriptApp.getService().getUrl()` returns the web app's URL if it has been deployed, else `null`; "If you are running the development mode web app, this returns the development mode url" — so a link captured during a `/dev` run only opens for editors | Documented | [Service](https://developers.google.com/apps-script/reference/script/service) |
| `ScriptApp.getScriptId()` "Gets the script project's unique ID" | Documented | [ScriptApp](https://developers.google.com/apps-script/reference/script/script-app) |
| Script properties: "All users of a script, add-on, or web app" can access them; "Properties are never shared between scripts" | Documented | [Properties Service](https://developers.google.com/apps-script/guides/properties) |
| Whether a copied project (or a copied spreadsheet with its bound script) carries the Script Properties is not stated; `Config.gs` handles both cases (a stored `APP_SCRIPT_ID` from another project is ignored) | Unverified | Not stated on the Properties page (2026-10-25) |
| `getActiveUser()`: the email is not available where a script runs without that user's authorization, e.g. a web app that runs as the developer — except when the developer runs it or the user is in the same Workspace domain. `getEffectiveUser()`: the developer for "execute as me"; the trigger's creator for installable triggers | Documented | [Session](https://developers.google.com/apps-script/reference/base/session) |
| Web access values: `MYSELF` "Only the deploying user", `DOMAIN` "Only users in the same domain as the deployer", `ANYONE` "Any logged-in user", `ANYONE_ANONYMOUS` "Any user, even if not logged in". The page does not say what `DOMAIN` means for a personal (@gmail.com) owner | Documented (the last part Unverified) | [Manifest: web app](https://developers.google.com/apps-script/manifest/web-app-api-executable) |
| "Web apps deployed in one domain cease to function if their ownership changes" to a shared drive or an account in another domain | Documented | [Web apps](https://developers.google.com/apps-script/guides/web) |
| Users outside the owner's domain see an unverified-app screen when they authorize a script with sensitive scopes (so "execute as the user accessing" shows it to each of them); none within one Workspace domain; unverified users are capped | Documented | [Client verification](https://developers.google.com/apps-script/guides/client-verification) |
| Google answers an unknown deployment id with HTTP 404 "Sorry, the file you have requested does not exist.", and a signed-out request to a deployment it will not serve to that visitor with HTTP 404 "Sorry, unable to open the file at present." — the Drive error page, no redirect to sign-in. The wording varies by language ("at this time" in US English reports) | Kit observation | curl and headless Chrome, fresh profile, 2026-10-25 |
| In a browser signed in to several accounts, the link can open under an account that has no access and show "Sorry, unable to open the file at this time"; `authuser=N` or `/u/N/` in the address shows which account was used; works in a private window or with only the right account signed in | Community pattern | [Power My Analytics help](https://support.powermyanalytics.com/portal/en/kb/articles/error-sorry-unable-to-open-the-file-at-this-time), [codejam.info (2022)](https://www.codejam.info/2022/04/google-apps-script-unable-to-open-the-file.html), [Apps Script community](https://groups.google.com/g/google-apps-script-community/c/MISPY9W5R3o) |
| In Chrome with multiple accounts signed in, `/macros/u/1/...` routes trigger a Google Drive container ACL check against browser Account 0 (primary default profile) rather than Account 1 (developer/owner). If the container spreadsheet/folder is Restricted, Drive aborts with HTTP 404 ("Sorry, unable to open the file at present") before Apps Script boots. Fixes: 1. Set container file/folder to `ANYONE_WITH_LINK, VIEW`; 2. Append `?authuser=0`; 3. In-sheet modal launcher (`showModalDialog`); 4. Pure, instant `doGet(e)` (<50ms). | Kit observation | Confirmed on live production web apps, October 2026 |
| A web app URL with the account index in its path (`/macros/u/2/s/…/exec`) failed ("No action matching …") and worked with one account signed in | Community pattern | [Issue 167692852](https://issuetracker.google.com/167692852) (search snippet; the page needs sign-in) |
| Workspace deployment URLs carry the domain (`/a/macros/<domain>/s/<id>/exec`); keeping the domain in a shared or embedded link made it open under the right account for people with several accounts | Community pattern | [Apps Script community](https://groups.google.com/g/google-apps-script-community/c/MISPY9W5R3o), [tanaike: service account gist](https://gist.github.com/tanaikech/304fea821ca36b8e9ccebe9814eaed82) |
| No "Anyone" choice in a Workspace account's deploy dialog: the admin turned off sharing outside the organization (Admin console → Drive and Docs → Sharing settings). The admin page documents the setting, not its effect on Apps Script | Community pattern | [Apps Script community](https://groups.google.com/g/google-apps-script-community/c/owFeX5fTcyo), [Workspace admin: external sharing](https://knowledge.workspace.google.com/admin/drive/manage-external-sharing-for-your-organization) |
| "Authorization is required to perform that action.": "To authorize the script, open the script editor and run any function"; new services need re-authorization (checked 2026-10-25) | Documented | [Troubleshooting](https://developers.google.com/apps-script/guides/support/troubleshooting) |
| `google.script.run` failures reading "We're sorry, a server error occurred while reading from storage. Error code PERMISSION_DENIED." are widely blamed on several signed-in accounts; the thread found does not confirm the cause | Unverified | [Apps Script community](https://groups.google.com/g/google-apps-script-community/c/sSvuWW0ejr4) |

### Added 2026-11-14: health reference values in the Day 8 clinic template

Used by `sharable-app-templates/examples/day-08-clinic-patient-manager/ClinicService.gs` and recipe 47. Read on 2026-11-14. The template shows these as adult screening categories, never as a diagnosis. The AHA's own page (heart.org) refused automated reading (HTTP 403), so the categories were read from CDC's table, which credits the ACC and AHA guidelines.

| Fact | Status | Source |
|---|---|---|
| Adults (18+): underweight is BMI < 18.5, overweight BMI ≥ 25, obesity BMI ≥ 30; "normal" in the template is 18.5 to < 25 (between the two published cut-offs) | Documented | [WHO GHO: body mass index](https://www.who.int/data/gho/data/themes/topics/topic-details/GHO/body-mass-index), [WHO fact sheet](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight) |
| Children and teenagers use WHO growth references (BMI-for-age; weight-for-height under 5), not the adult cut-offs — the template gives no category under 18 | Documented | [WHO fact sheet](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight) |
| Blood pressure (adults): normal < 120 and < 80; elevated 120–129 and < 80; stage 1 130–139 or 80–89; stage 2 ≥ 140 or ≥ 90; above 180 and/or above 120 is "severe hypertension", and with symptoms a hypertensive emergency (page dated 2026-10-13; it credits ACC/AHA guidelines without naming a year) | Documented | [CDC: high blood pressure facts](https://www.cdc.gov/high-blood-pressure/about/index.html) |
| Prescription frequency abbreviations (OD/QD once, BD/BID twice, TDS/TID three times, QDS/QID four times, HS at bedtime) are common clinical usage; the template calculates quantities only for these and for x-y-z patterns and asks the clinician for anything else | Kit convention | — |

### Added 2026-12-07: embedding and deploying Apps Script web apps on Google Sites

Used by [skills/gas-google-sites](../skills/gas-google-sites/SKILL.md), `templates/backend/Config.gs`, and `templates/backend/WebApp.gs`. Read directly on 2026-12-07.

| Fact | Status | Source |
|---|---|---|
| Google Sites Data API (`developers.google.com/workspace/sites/docs/developers_guide`) is **deprecated** ("might stop working at any time"), can only access Classic Sites, and **cannot access** the rebuilt version of Google Sites launched on November 22, 2016 (page updated 2026-10-06) | Documented | [Google Sites Data API overview](https://developers.google.com/workspace/sites/docs/developers_guide) |
| Classic Apps Script `SitesApp` reference URLs (`/apps-script/reference/sites/sites-app`) redirect to `/apps-script/reference` (no rebuilt-Sites API is listed) | Observed (HTTP redirect, 2026-12-07) | [Apps Script reference](https://developers.google.com/apps-script/reference) |
| Embedding an Apps Script web app into modern Google Sites requires deploying it first and copying the deployed `/exec` URL, then in Google Sites selecting **Insert > Embed** (by URL) or **Pages > Add > Full page embed** and publishing the site | Documented | [Web apps: Embed your web app in Google Sites](https://developers.google.com/apps-script/guides/web), [Sites Help: Add Google files & website content](https://support.google.com/sites/answer/90569) |
| `HtmlOutput.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)` omits the `X-Frame-Options` header so any site can iframe the page; `DEFAULT` is used if unset. Google warns developers using `ALLOWALL` to implement their own clickjacking protection | Documented | [XFrameOptionsMode](https://developers.google.com/apps-script/reference/html/x-frame-options-mode) |
| `google.script.history` and `google.script.url` are **not recommended** for web apps embedded in Google Sites | Documented | [Web apps: Web Apps and Browser History](https://developers.google.com/apps-script/guides/web) |
| Google Sites **Embed code** accepts static HTML, CSS (`<style>`), and JavaScript (`<script>`) blocks; **Publish & share** sets **Published site** to **Restricted** or **Public**; **Settings > Custom domains** connects up to 5 custom domains (with Search Console verification and registrar DNS mapping; up to 48 hours to become visible) | Documented | [Sites Help: Add website content](https://support.google.com/sites/answer/90569), [Publish & share](https://support.google.com/sites/answer/6372880), [Custom domain](https://support.google.com/sites/answer/9068867) |
| `HtmlOutput` exposes `addMetaTag`, `setFaviconUrl`, `setTitle`, `setWidth`, `setHeight`, `setXFrameOptionsMode` (and no method to emit custom `Content-Security-Policy: frame-ancestors` headers) | Documented | [HtmlOutput](https://developers.google.com/apps-script/reference/html/html-output) |
| Embedded Google Apps Script interactive prompts (`Execute as: User accessing` OAuth/login) may fail inside cross-site iframes when browsers block third-party cookies or `accounts.google.com` blocks framing; providing a `target="_blank"` launch link or using `Execute as: Me` + `ANYONE_ANONYMOUS` + kit app accounts avoids iframe auth walls | Documented ("your site viewers may need to authorize the web app") / Community pattern (browser cookie & frame blocking) | [Web apps](https://developers.google.com/apps-script/guides/web) |

## Where each kind of fact is recorded

- Quotas and limits that shape design: `SKILL.md` (rule 10), `skills/gas-performance-quotas/SKILL.md`, `research/limitations.md`.
- Per-service capabilities and minimal examples: `catalog/src/capabilities.mjs` → `reference/capabilities.md`.
- UI requirement → implementation mapping with method names: `catalog/src/mapping.mjs` → `reference/ui-mapping.md`.
- Libraries, services and alternatives with licence notes: `catalog/src/integrations.mjs` → `reference/integrations.md`.

## All documentation links (generated from catalog/src/docs.mjs)

### HTML Service and editor UI

| Source | Key in docs.mjs |
|---|---|
| [HTML Service overview](https://developers.google.com/apps-script/guides/html) | html |
| [HTML Service best practices](https://developers.google.com/apps-script/guides/html/best-practices) | htmlBest |
| [HTML Service restrictions (IFRAME sandbox)](https://developers.google.com/apps-script/guides/html/restrictions) | htmlRestrictions |
| [HTML templates & scriptlets](https://developers.google.com/apps-script/guides/html/templates) | htmlTemplates |
| [Client-to-server communication](https://developers.google.com/apps-script/guides/html/communication) | communication |
| [google.script.run reference](https://developers.google.com/apps-script/guides/html/reference/run) | scriptRun |
| [google.script.host reference](https://developers.google.com/apps-script/guides/html/reference/host) | host |
| [google.script.url reference](https://developers.google.com/apps-script/guides/html/reference/url) | urlApi |
| [google.script.history reference](https://developers.google.com/apps-script/guides/html/reference/history) | historyApi |
| [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs) | dialogs |
| [Custom menus](https://developers.google.com/apps-script/guides/menus) | menus |
| [HtmlOutput (title, favicon, meta tags)](https://developers.google.com/apps-script/reference/html/html-output) | htmlOutput |
| [HtmlService.XFrameOptionsMode (DEFAULT, ALLOWALL)](https://developers.google.com/apps-script/reference/html/x-frame-options-mode) | xFrameOptionsMode |

### Web apps, triggers and platform

| Source | Key in docs.mjs |
|---|---|
| [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web) | webApps |
| [Apps Script deployments (head, versioned, archived)](https://developers.google.com/apps-script/concepts/deployments) | deployments |
| [Apps Script troubleshooting (multiple Google accounts)](https://developers.google.com/apps-script/guides/support/troubleshooting) | gasTroubleshooting |
| [ScriptApp Service (the web app URL)](https://developers.google.com/apps-script/reference/script/service) | scriptService |
| [Content Service (JSON/text output)](https://developers.google.com/apps-script/guides/content) | content |
| [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas) | quotas |
| [Simple triggers](https://developers.google.com/apps-script/guides/triggers) | triggers |
| [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) | installable |
| [Event objects](https://developers.google.com/apps-script/guides/triggers/events) | events |
| [ClockTriggerBuilder](https://developers.google.com/apps-script/reference/script/clock-trigger-builder) | clockTrigger |
| [ScriptApp](https://developers.google.com/apps-script/reference/script/script-app) | scriptApp |
| [Manifest (appsscript.json)](https://developers.google.com/apps-script/manifest) | manifest |
| [Manifest: web app access and execute-as](https://developers.google.com/apps-script/manifest/web-app-api-executable) | manifestWebApp |
| [Authorization scopes & granular consent](https://developers.google.com/apps-script/concepts/scopes) | scopes |
| [V8 runtime](https://developers.google.com/apps-script/guides/v8-runtime) | v8 |
| [Libraries](https://developers.google.com/apps-script/guides/libraries) | libraries |
| [Apps Script best practices](https://developers.google.com/apps-script/guides/support/best-practices) | bestPractices |
| [Logging](https://developers.google.com/apps-script/guides/logging) | logging |
| [Apps Script API: execute functions](https://developers.google.com/apps-script/api/how-tos/execute) | executionApi |
| [Apps Script release notes](https://developers.google.com/apps-script/release-notes) | releaseNotes |
| [clasp guide](https://developers.google.com/apps-script/guides/clasp) | claspGuide |
| [google/clasp on GitHub](https://github.com/google/clasp) | clasp |

### Core services

| Source | Key in docs.mjs |
|---|---|
| [LockService](https://developers.google.com/apps-script/reference/lock/lock-service) | lock |
| [Cache (CacheService)](https://developers.google.com/apps-script/reference/cache/cache) | cache |
| [Properties Service](https://developers.google.com/apps-script/guides/properties) | properties |
| [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app) | urlFetch |
| [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities) | utilities |
| [Session (identity, time zone)](https://developers.google.com/apps-script/reference/base/session) | session |
| [SpreadsheetApp](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) | spreadsheetApp |
| [Range](https://developers.google.com/apps-script/reference/spreadsheet/range) | range |
| [Sheet](https://developers.google.com/apps-script/reference/spreadsheet/sheet) | sheet |
| [Extending Google Sheets](https://developers.google.com/apps-script/guides/sheets) | sheetsGuide |
| [Advanced Sheets service](https://developers.google.com/apps-script/advanced/sheets) | sheetsAdvanced |
| [Custom functions in Sheets](https://developers.google.com/apps-script/guides/sheets/functions) | customFunctions |
| [Google Sheets macros (Apps Script)](https://developers.google.com/apps-script/guides/sheets/macros) | sheetsMacros |
| [Manifest: sheets.macros](https://developers.google.com/apps-script/manifest/sheets) | macrosManifest |
| [Google Workspace data regions](https://support.google.com/a/answer/14310028) | dataRegions |
| [Google Workspace admin: manage external sharing](https://knowledge.workspace.google.com/admin/drive/manage-external-sharing-for-your-organization) | workspaceExternalSharing |
| [Google Workspace Marketplace: how to publish](https://developers.google.com/workspace/marketplace/how-to-publish) | marketplacePublish |
| [Configure the Google Workspace Marketplace SDK](https://developers.google.com/workspace/marketplace/enable-configure-sdk) | marketplaceSdk |
| [Create a Marketplace store listing](https://developers.google.com/workspace/marketplace/create-listing) | marketplaceListing |
| [About Marketplace app review](https://developers.google.com/workspace/marketplace/about-app-review) | marketplaceReview |
| [Publish a Google Workspace add-on](https://developers.google.com/workspace/add-ons/how-tos/publish-add-on-overview) | addOnPublish |
| [Update a published add-on](https://developers.google.com/workspace/add-ons/how-tos/update-published-add-on) | addOnUpdate |
| [Apps Script: OAuth client verification](https://developers.google.com/apps-script/guides/client-verification) | gasClientVerification |
| [Apps Script: Google Cloud projects (default vs standard)](https://developers.google.com/apps-script/guides/cloud-platform-projects) | gasCloudProjects |
| [OAuth app verification (Google Cloud help)](https://support.google.com/cloud/answer/13463073) | oauthVerification |
| [When OAuth app verification is not needed](https://support.google.com/cloud/answer/13464323) | oauthVerificationExempt |
| [OAuth app verification requirements](https://support.google.com/cloud/answer/13464321) | oauthVerificationRequirements |
| [EmbeddedChartBuilder (native Sheets charts)](https://developers.google.com/apps-script/reference/spreadsheet/embedded-chart-builder) | embeddedChart |
| [FormApp](https://developers.google.com/apps-script/reference/forms/form-app) | formApp |
| [CalendarApp](https://developers.google.com/apps-script/reference/calendar/calendar-app) | calendarApp |
| [Advanced Calendar service](https://developers.google.com/apps-script/advanced/calendar) | calendarAdvanced |
| [GmailApp](https://developers.google.com/apps-script/reference/gmail/gmail-app) | gmailApp |
| [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) | mailApp |
| [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) | driveApp |
| [Advanced Drive service](https://developers.google.com/apps-script/advanced/drive) | driveAdvanced |
| [Drive File (getBlob, setSharing, getSharingAccess)](https://developers.google.com/apps-script/reference/drive/file) | driveFile |
| [DriveApp.Access (ANYONE_WITH_LINK …)](https://developers.google.com/apps-script/reference/drive/access) | driveAccess |
| [DriveApp.Permission](https://developers.google.com/apps-script/reference/drive/permission) | drivePermission |
| [Drive API files resource (thumbnailLink, webContentLink)](https://developers.google.com/workspace/drive/api/reference/rest/v3/files) | driveApiFiles |
| [DocumentApp](https://developers.google.com/apps-script/reference/document/document-app) | documentApp |
| [SlidesApp](https://developers.google.com/apps-script/reference/slides/slides-app) | slidesApp |
| [Docs Editors help: REPT (cell character limit)](https://support.google.com/docs/answer/3094134) | docsCellLimit |
| [Docs Editors help: import data sets & spreadsheets (.xlsx, .csv)](https://support.google.com/docs/answer/40608) | sheetsImport |
| [Docs Editors help: create, view, download or copy a file](https://support.google.com/docs/answer/49114) | docsFileCopy |

### Advanced services, Cloud and add-ons

| Source | Key in docs.mjs |
|---|---|
| [Vertex AI advanced service](https://developers.google.com/apps-script/advanced/vertex-ai) | vertexAi |
| [JDBC (Cloud SQL, MySQL…)](https://developers.google.com/apps-script/guides/jdbc) | jdbc |
| [BigQuery advanced service](https://developers.google.com/apps-script/advanced/bigquery) | bigquery |
| [People API advanced service](https://developers.google.com/apps-script/advanced/people) | people |
| [ContactsApp (deprecated)](https://developers.google.com/apps-script/reference/contacts/contacts-app) | contactsDeprecated |
| [Card Service (Workspace add-ons)](https://developers.google.com/apps-script/reference/card-service) | cardService |
| [Google Workspace add-on types](https://developers.google.com/workspace/add-ons/concepts/types) | addonTypes |
| [Google Workspace add-ons overview](https://developers.google.com/workspace/add-ons/overview) | addonsOverview |
| [Gmail add-on manifest resource](https://developers.google.com/apps-script/manifest/gmail-addons) | gmailAddonManifest |
| [Build a Google Chat app with Apps Script](https://developers.google.com/workspace/chat/quickstart/apps-script-app) | chatAppsScript |
| [Advanced Gmail service](https://developers.google.com/apps-script/advanced/gmail) | gmailAdvanced |
| [Advanced Docs service](https://developers.google.com/apps-script/advanced/docs) | docsAdvanced |
| [Advanced Slides service](https://developers.google.com/apps-script/advanced/slides) | slidesAdvanced |
| [Admin SDK Directory advanced service](https://developers.google.com/apps-script/advanced/admin-sdk-directory) | adminDirectory |
| [Admin SDK Reports advanced service](https://developers.google.com/apps-script/advanced/admin-sdk-reports) | adminReports |
| [Advanced Google services guide](https://developers.google.com/apps-script/guides/services/advanced) | advancedServices |
| [Migrate scripts to the V8 runtime](https://developers.google.com/apps-script/guides/v8-runtime/migration) | v8Migration |
| [DeveloperMetadata (Spreadsheet service)](https://developers.google.com/apps-script/reference/spreadsheet/developer-metadata) | developerMetadata |
| [Google Chat apps as Google Workspace add-ons](https://developers.google.com/workspace/add-ons/chat) | chatAddOns |
| [Extend Google Workspace Studio (custom steps and starters)](https://developers.google.com/workspace/add-ons/studio) | workspaceStudio |
| [Workspace Studio quickstart: a calculator step in Apps Script](https://developers.google.com/workspace/add-ons/studio/quickstart-calculator) | studioQuickstart |
| [Workspace Studio: build a step](https://developers.google.com/workspace/add-ons/studio/build-a-step) | studioBuildStep |
| [Workspace Studio: output variables](https://developers.google.com/workspace/add-ons/studio/output-variables) | studioOutputs |
| [Workspace Studio: handle errors](https://developers.google.com/workspace/add-ons/studio/handle-errors) | studioErrors |
| [Workspace Studio: event objects](https://developers.google.com/workspace/add-ons/studio/event-objects) | studioEvents |
| [Codelab: Workspace Studio custom steps with Apps Script](https://codelabs.developers.google.com/workspace-studio-custom-extensions) | studioCodelab |
| [Workspace Studio: build a starter (workflowTrigger, triggers.fire)](https://developers.google.com/workspace/add-ons/studio/build-a-starter) | studioBuildStarter |
| [Triggers for Google Workspace add-ons](https://developers.google.com/workspace/add-ons/concepts/workspace-triggers) | addonTriggers |
| [Quickstart: a Google Chat app as a Workspace add-on (Apps Script)](https://developers.google.com/workspace/add-ons/chat/quickstart-apps-script) | chatAddOnQuickstart |
| [Configure the Google Chat API (app settings and triggers)](https://developers.google.com/workspace/chat/configure-chat-api) | chatConfigure |
| [Receive and respond to Google Chat interactions](https://developers.google.com/workspace/chat/receive-respond-interactions) | chatInteractions |
| [Cards v2 in Google Chat](https://developers.google.com/workspace/chat/api/reference/rest/v1/cards) | chatCards |
| [Build a homepage for a Google Chat app](https://developers.google.com/workspace/chat/send-app-home-card-message) | chatAppHome |
| [Google Workspace add-on event objects](https://developers.google.com/workspace/add-ons/concepts/event-objects) | addOnEvents |
| [Google Workspace add-on manifests](https://developers.google.com/workspace/add-ons/concepts/workspace-manifests) | addOnManifests |
| [Build a Google Chat app with an ADK AI agent](https://developers.google.com/workspace/add-ons/chat/quickstart-adk-agent) | chatAdkAgent |
| [Build a Chat app with an Agent2Agent agent](https://developers.google.com/workspace/add-ons/chat/quickstart-a2a-agent) | chatA2aAgent |
| [Google samples: Chat add-ons with AI agents (Apps Script)](https://github.com/googleworkspace/add-ons-samples/tree/main/apps-script/chat) | chatAgentSamples |
| [Google Chat: interactive dialogs (Workspace add-ons)](https://developers.google.com/workspace/add-ons/chat/dialogs) | chatDialogs |
| [Google Chat: collect and process information from users](https://developers.google.com/workspace/add-ons/chat/collect-information) | chatCollectInfo |
| [Google sample: Chat contact form with dialogs (Apps Script)](https://github.com/googleworkspace/add-ons-samples/tree/main/apps-script/chat/contact-form-app) | chatContactFormSample |
| [Google Workspace developer release notes](https://developers.google.com/workspace/release-notes) | workspaceReleaseNotes |
| [Chat API: spaces.messages (Message resource, markupSyntax)](https://developers.google.com/workspace/chat/api/reference/rest/v1/spaces.messages) | chatMessages |
| [Chat API: spaces.messages.replaceCards](https://developers.google.com/workspace/chat/api/reference/rest/v1/spaces.messages/replaceCards) | chatReplaceCards |
| [Editor add-on manifest: linkPreviewTriggers](https://developers.google.com/apps-script/manifest/editor-addons) | linkPreviewManifest |
| [CardService LinkPreview (Apps Script reference)](https://developers.google.com/apps-script/reference/card-service/link-preview) | cardLinkPreview |
| [Google sample: link previews for third-party resources (3p-resources)](https://github.com/googleworkspace/add-ons-samples/tree/main/apps-script/3p-resources) | linkPreviewSample |
| [Looker Studio connector reference (getAuthType, getConfig, getSchema, getData)](https://developers.google.com/looker-studio/connector/reference) | lookerReference |
| [Looker Studio connector field semantics and types](https://developers.google.com/looker-studio/connector/semantics) | lookerSemantics |
| [Looker Studio connector authentication (KEY, USER_PASS, NONE)](https://developers.google.com/looker-studio/connector/auth) | lookerAuth |
| [Looker Studio connector manifest (dataStudio)](https://developers.google.com/looker-studio/connector/manifest) | lookerManifest |
| [Looker Studio connector error handling (newUserError)](https://developers.google.com/looker-studio/connector/error-handling) | lookerErrors |
| [Looker Studio: force viewer's credentials (data credentials)](https://developers.google.com/looker-studio/connector/force-viewers-credentials) | lookerViewerCreds |
| [AddOnsResponseService (Apps Script reference)](https://developers.google.com/apps-script/reference/add-ons-response-service) | addOnsResponse |
| [Preview links with smart chips (Workspace add-ons)](https://developers.google.com/workspace/add-ons/editors/gsao/preview-links) | linkPreviews |
| [Build a Looker Studio community connector](https://developers.google.com/looker-studio/connector/build) | lookerConnectors |
| [AppSheet: call Apps Script from an automation](https://support.google.com/appsheet/answer/11997142) | appsheetAppsScript |
| [Work with tabs in Google Docs (Apps Script)](https://developers.google.com/apps-script/guides/docs/tabs) | docsTabs |
| [Advanced Chat service](https://developers.google.com/apps-script/advanced/chat) | chatAdvanced |
| [Workspace Events advanced service](https://developers.google.com/apps-script/advanced/events) | workspaceEvents |
| [Google Workspace Events API: overview and supported events](https://developers.google.com/workspace/events) | workspaceEventsOverview |
| [Workspace Events: create a subscription](https://developers.google.com/workspace/events/guides/create-subscription) | workspaceEventsCreate |
| [Workspace Events: authentication and scopes](https://developers.google.com/workspace/events/guides/auth) | workspaceEventsAuth |
| [Workspace Events: subscription lifecycle events](https://developers.google.com/workspace/events/guides/events-lifecycle) | workspaceEventsLifecycle |
| [Workspace Events: update or renew a subscription](https://developers.google.com/workspace/events/guides/update-subscription) | workspaceEventsUpdate |
| [Workspace Events: usage limits](https://developers.google.com/workspace/events/guides/limits) | workspaceEventsLimits |
| [Drive Labels advanced service](https://developers.google.com/apps-script/advanced/drive-labels) | driveLabels |
| [Analytics Data advanced service](https://developers.google.com/apps-script/advanced/analyticsdata) | analyticsData |

### Charts, BI and no-code alternatives

| Source | Key in docs.mjs |
|---|---|
| [Google Charts](https://developers.google.com/chart) | charts |
| [Google Charts FAQ (hosting, data)](https://developers.google.com/chart/interactive/faq) | chartsFaq |
| [Looker Studio](https://lookerstudio.google.com/) | lookerStudio |
| [AppSheet](https://about.appsheet.com/home/) | appsheet |
| [Files you can store in Google Drive (Sheets limits)](https://support.google.com/drive/answer/37603) | sheetsLimits |

### Third-party APIs

| Source | Key in docs.mjs |
|---|---|
| [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api) | whatsappCloud |
| [Meta Graph API versions](https://developers.facebook.com/docs/graph-api/changelog/versions) | graphVersions |
| [Razorpay payment links API](https://razorpay.com/docs/payments/payment-links/apis/) | razorpayLinks |
| [Razorpay Standard Checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/build-integration/) | razorpayCheckout |
| [Automate Chats API documentation](https://docs.automatebusiness.com/automate-chats/) | automateChatsDocs |
| [OpenWA: unofficial self-hosted WhatsApp API gateway (GitHub, MIT)](https://github.com/rmyndharis/OpenWA) | openwa |
| [OpenWA API specification (sessions, messages, webhooks)](https://github.com/rmyndharis/OpenWA/blob/main/docs/06-api-specification.md) | openwaApi |
| [OpenWA risk management (account bans, R002)](https://github.com/rmyndharis/OpenWA/blob/main/docs/16-risk-management.md) | openwaRisk |

### Claude Code and MCP

| Source | Key in docs.mjs |
|---|---|
| [Claude Code skills](https://code.claude.com/docs/en/skills) | claudeSkills |
| [Create a Claude Code plugin](https://code.claude.com/docs/en/plugins/create) | claudePlugins |
| [Model Context Protocol](https://modelcontextprotocol.io) | mcp |

### AI agents and skills

| Source | Key in docs.mjs |
|---|---|
| [Agent Skills specification](https://agentskills.io/specification) | agentSkillsSpec |
| [Claude Code: create a plugin marketplace](https://code.claude.com/docs/en/plugin-marketplaces) | claudeMarketplaces |
| [OpenAI Codex: Agent Skills](https://developers.openai.com/codex/skills) | codexSkills |
| [OpenAI Codex: AGENTS.md](https://developers.openai.com/codex/guides/agents-md) | codexAgentsMd |
| [Authoring Google Antigravity Skills (codelab)](https://codelabs.developers.google.com/getting-started-with-antigravity-skills) | antigravitySkills |
| [Gemini CLI: Agent Skills](https://geminicli.com/docs/cli/skills/) | geminiCliSkills |
| [Gemini CLI: GEMINI.md context files](https://geminicli.com/docs/cli/gemini-md) | geminiMd |
| [Cursor: Agent Skills](https://cursor.com/docs/skills) | cursorSkills |
| [GitHub Copilot: about agent skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills) | copilotSkills |

### Web platform, accessibility and security

| Source | Key in docs.mjs |
|---|---|
| [MDN: FileReader](https://developer.mozilla.org/en-US/docs/Web/API/FileReader) | mdnFileReader |
| [MDN: HTMLCanvasElement.toBlob()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) | mdnCanvasToBlob |
| [MDN: HTML Drag and Drop API](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API) | mdnDnd |
| [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) | mdnVisibility |
| [MDN: crossorigin attribute (limited window.onerror for cross-origin scripts)](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/crossorigin) | mdnCrossorigin |
| [MDN: ResizeObserver (observation errors: the "loop completed" error event)](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver) | mdnResizeObserver |
| [ARIA APG: Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) | apgCombobox |
| [ARIA APG: Modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) | apgDialog |
| [ARIA APG: Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) | apgTabs |
| [ARIA APG: Grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) | apgGrid |
| [WCAG: Contrast (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) | wcagContrast |
| [WCAG: Target size (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | wcagTargetSize |
| [OWASP: CSV injection](https://owasp.org/www-community/attacks/CSV_Injection) | csvInjection |
| [OWASP: Password storage cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) | owaspPasswords |
| [OWASP Top 10:2025](https://top10.owasp.org/2025/) | owaspTop10 |
| [OWASP AI Security Prompts (community prompts, GitHub)](https://github.com/Alexanderdunlop/OWASP-AI-Security-Prompts) | owaspAiPrompts |
| [NIST SP 800-63B-4: Authentication (passwords)](https://pages.nist.gov/800-63-4/sp800-63b.html) | nistPasswords |
| [RFC 8018: PKCS #5 password-based cryptography (PBKDF2)](https://www.rfc-editor.org/rfc/rfc8018) | rfc8018 |

### Health reference data (sharable templates)

| Source | Key in docs.mjs |
|---|---|
| [WHO Global Health Observatory: body mass index](https://www.who.int/data/gho/data/themes/topics/topic-details/GHO/body-mass-index) | whoBmi |
| [WHO fact sheet: obesity and overweight](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight) | whoObesity |
| [CDC: high blood pressure facts (ACC/AHA categories)](https://www.cdc.gov/high-blood-pressure/about/index.html) | cdcBloodPressure |

### Google Sites embedding and domains

| Source | Key in docs.mjs |
|---|---|
| [Google Sites Data API overview (deprecated, classic Sites only)](https://developers.google.com/workspace/sites/docs/developers_guide) | sitesDevelopersGuide |
| [Google Sites help: add files, videos & website content (Embed URL / Full page embed)](https://support.google.com/sites/answer/90569) | sitesEmbedHelp |
| [Google Sites help: publish & share your site](https://support.google.com/sites/answer/6372880) | sitesPublishHelp |
| [Google Sites help: use a custom domain for your site](https://support.google.com/sites/answer/9068867) | sitesCustomDomain |
