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

| Fact | Status | Source |
|---|---|---|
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
| External sites can call a web app with a `text/plain` POST (no CORS preflight) and read the JSON after the redirect | Community pattern | No official page; see `recipes/28-external-frontend-cors.md` |
| `UrlFetchApp.fetchAll` has a fixed maximum batch size | Unverified | Not stated in the reference; the kit does not assume a number |
| `google.script.run` maximum payload size | Unverified | Not documented; the kit caps uploads at 5 MB and recommends Google Picker for larger files |
| Camera and geolocation work inside the HTML Service iframe | Unverified | Depends on browser permission policy; the kit marks it unsupported and offers `<input type="file" capture>` |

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

### Web apps, triggers and platform

| Source | Key in docs.mjs |
|---|---|
| [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web) | webApps |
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
| [EmbeddedChartBuilder (native Sheets charts)](https://developers.google.com/apps-script/reference/spreadsheet/embedded-chart-builder) | embeddedChart |
| [FormApp](https://developers.google.com/apps-script/reference/forms/form-app) | formApp |
| [CalendarApp](https://developers.google.com/apps-script/reference/calendar/calendar-app) | calendarApp |
| [Advanced Calendar service](https://developers.google.com/apps-script/advanced/calendar) | calendarAdvanced |
| [GmailApp](https://developers.google.com/apps-script/reference/gmail/gmail-app) | gmailApp |
| [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) | mailApp |
| [DriveApp](https://developers.google.com/apps-script/reference/drive/drive-app) | driveApp |
| [Advanced Drive service](https://developers.google.com/apps-script/advanced/drive) | driveAdvanced |
| [DocumentApp](https://developers.google.com/apps-script/reference/document/document-app) | documentApp |
| [SlidesApp](https://developers.google.com/apps-script/reference/slides/slides-app) | slidesApp |
| [Docs Editors help: REPT (cell character limit)](https://support.google.com/docs/answer/3094134) | docsCellLimit |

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

### Claude Code and MCP

| Source | Key in docs.mjs |
|---|---|
| [Claude Code skills](https://code.claude.com/docs/en/skills) | claudeSkills |
| [Create a Claude Code plugin](https://code.claude.com/docs/en/plugins/create) | claudePlugins |
| [Model Context Protocol](https://modelcontextprotocol.io) | mcp |

### Web platform, accessibility and security

| Source | Key in docs.mjs |
|---|---|
| [MDN: FileReader](https://developer.mozilla.org/en-US/docs/Web/API/FileReader) | mdnFileReader |
| [MDN: HTML Drag and Drop API](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API) | mdnDnd |
| [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) | mdnVisibility |
| [ARIA APG: Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) | apgCombobox |
| [ARIA APG: Modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) | apgDialog |
| [ARIA APG: Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) | apgTabs |
| [ARIA APG: Grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) | apgGrid |
| [WCAG: Contrast (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) | wcagContrast |
| [OWASP: CSV injection](https://owasp.org/www-community/attacks/CSV_Injection) | csvInjection |
| [OWASP: Password storage cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) | owaspPasswords |
| [NIST SP 800-63B-4: Authentication (passwords)](https://pages.nist.gov/800-63-4/sp800-63b.html) | nistPasswords |
| [RFC 8018: PKCS #5 password-based cryptography (PBKDF2)](https://www.rfc-editor.org/rfc/rfc8018) | rfc8018 |
