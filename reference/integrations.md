# Integrations, libraries & alternatives

Generated from `catalog/src/integrations.mjs` (verified 2026-10-17). Licenses and versions change — re-check before adopting and pin exact versions.

## Frontend libraries

### <a id="google-charts"></a>Google Charts — *ok*

Google’s interactive chart library (line, bar, pie, geo, timeline, gauge, org…).

- **Integration:** Load https://www.gstatic.com/charts/loader.js in the page; prepare data arrays in .gs and draw client-side.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Free to use; Google Charts terms of service. Cannot be downloaded/self-hosted.
- **Security:** Chart data in HTTP requests may be kept in temporary logs for up to two weeks (FAQ); do not chart secrets.
- **Notes:** Requires network access to gstatic.com. The kit’s charts.js is a dependency-free alternative.
- **Docs:** [Google Charts](https://developers.google.com/chart) · [Google Charts FAQ (hosting, data)](https://developers.google.com/chart/interactive/faq)

### <a id="chart-js"></a>Chart.js — *ok*

Popular canvas chart library.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** Labels from data are drawn on canvas (not HTML), but tooltip callbacks that build HTML must escape.
- **Notes:** Canvas charts need an explicit table view for accessibility.

### <a id="apache-echarts"></a>Apache ECharts — *ok*

Feature-rich chart library (large datasets, maps, dashboards).

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it.
- **Contexts:** sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Apache-2.0 (verify at adoption).
- **Security:** Escape rich-text labels built from data.
- **Notes:** Heavy bundle; use only for advanced visualizations.

### <a id="tabulator"></a>Tabulator — *ok*

Interactive data grid: sorting, filtering, editing, pagination, export.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it. Feed it rows from records.list; use remote pagination with your api() route for big data.
- **Contexts:** sidebar: **no** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** Formatter functions that return HTML must escape cell values.
- **Notes:** Good when you need spreadsheet-like editing in the browser.

### <a id="ag-grid-community"></a>AG Grid Community — *caution*

Enterprise-grade data grid (Community edition).

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it.
- **Contexts:** sidebar: **no** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Community: MIT; Enterprise features need a commercial license (verify at adoption).
- **Security:** Cell renderers returning HTML must escape.
- **Notes:** Large bundle; overkill for most Apps Script tools.

### <a id="sortablejs"></a>SortableJS — *recommended*

Drag-and-drop reordering with touch support.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it. Call your move route on onEnd.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** —
- **Notes:** Fixes the main weakness of native HTML5 DnD: touch devices.
- **Docs:** [MDN: HTML Drag and Drop API](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API)

### <a id="fullcalendar"></a>FullCalendar — *ok*

Full-featured calendar UI (month/week/day/list, drag to reschedule).

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it. Event source = a function calling appointments.range.
- **Contexts:** sidebar: **no** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Standard: MIT; premium plugins (e.g. resource timelines) need a commercial license (verify).
- **Security:** eventContent hooks returning HTML must escape titles.
- **Notes:** Use when the kit’s month view is not enough.

### <a id="flatpickr"></a>Flatpickr — *ok*

Lightweight date/time picker with ranges.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** —
- **Notes:** Native <input type=date> is often enough and more accessible.

### <a id="tom-select"></a>Tom Select — *ok*

Searchable select / tagging with remote loading.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it. load() → gasRun("records.list", { search }).
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Apache-2.0 (verify at adoption).
- **Security:** Custom render functions must escape.
- **Notes:** The kit’s combobox pattern covers simple cases.
- **Docs:** [ARIA APG: Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)

### <a id="dompurify"></a>DOMPurify — *recommended*

HTML sanitizer for user-provided rich text.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it. Sanitize before inserting any HTML from data.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Apache-2.0 or MPL-2.0 (dual; verify at adoption).
- **Security:** Client-side sanitizing is defense-in-depth; still store and render untrusted text with textContent wherever possible.
- **Notes:** Required companion for any rich text editor.

### <a id="papaparse"></a>Papa Parse — *ok*

Robust CSV parser (streaming, workers).

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** Treat parsed values as untrusted.
- **Notes:** Server-side alternative: Utilities.parseCsv.
- **Docs:** [Utilities](https://developers.google.com/apps-script/reference/utilities/utilities)

### <a id="sheetjs"></a>SheetJS Community Edition — *caution*

Read/write Excel files in the browser.

- **Integration:** Load from the vendor’s official CDN (the npm registry copy is outdated) or inline it.
- **Contexts:** sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Apache-2.0 for CE (verify at adoption).
- **Security:** Large/untrusted workbooks can be slow; cap file size.
- **Notes:** For simple exports, CSV with a UTF-8 BOM opens fine in Excel.

### <a id="jspdf"></a>jsPDF — *ok*

Generate PDFs in the browser.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it.
- **Contexts:** sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** —
- **Notes:** For official documents prefer Docs templates (Reports.gs) so files land in Drive.

### <a id="quill"></a>Quill — *ok*

Rich text editor.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it. Store sanitized HTML (DOMPurify) and sanitize again on render.
- **Contexts:** sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** BSD-3-Clause (verify at adoption).
- **Security:** Stored HTML = stored XSS risk; sanitize on save and render.

### <a id="alpinejs"></a>Alpine.js — *ok*

Small declarative UI framework (x-data, x-bind) for HTML-first apps.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it. Call gasRun from Alpine methods.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** x-html with data is an XSS vector — use x-text.
- **Notes:** Good middle ground between vanilla and a full SPA framework.

### <a id="vue-react"></a>Vue / React (bundled) — *caution*

Full SPA frameworks.

- **Integration:** Build locally (Vite) into a single inlined HTML file and push with clasp; or host the SPA externally and call the web app as an API.
- **Contexts:** sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** Frameworks escape by default; dangerouslySetInnerHTML / v-html are XSS vectors.
- **Notes:** Adds a build step; worth it for large apps only.
- **Docs:** [clasp guide](https://developers.google.com/apps-script/guides/clasp)

### <a id="tailwind"></a>Tailwind CSS — *caution*

Utility-first CSS framework.

- **Integration:** Build the CSS locally and inline it in Styles.html. The Play CDN is intended for development/prototyping, not production.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** —
- **Notes:** The kit’s ui.css avoids a build step entirely.

### <a id="bootstrap"></a>Bootstrap — *ok*

Component CSS framework.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (verify at adoption).
- **Security:** —
- **Notes:** Heavier than needed for sidebars.

### <a id="leaflet"></a>Leaflet — *ok*

Interactive maps.

- **Integration:** Load over HTTPS (IFRAME sandbox requirement) from a CDN pinned to an exact version, or paste the minified file into an .html partial and include() it. Tiles come from a tile provider with its own usage policy.
- **Contexts:** sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** BSD-2-Clause (verify at adoption).
- **Security:** Escape popup content.
- **Notes:** Geocode server-side with the Maps service (quotas apply).
- **Docs:** [Quotas and limitations](https://developers.google.com/apps-script/guides/services/quotas)

### <a id="google-picker"></a>Google Picker — *ok*

Google’s file chooser/upload dialog for Drive.

- **Integration:** Use inside a custom HTML dialog; needs a developer key and OAuth token (see the Apps Script dialogs guide sample).
- **Contexts:** sidebar: **no** · dialog: **yes** · webapp: **limited** · external: **yes**
- **License:** Google API terms.
- **Security:** The OAuth token handed to the Picker carries the script’s scopes — keep scopes narrow (drive.file).
- **Notes:** Best path for large uploads and choosing existing Drive files.
- **Docs:** [Dialogs and sidebars](https://developers.google.com/apps-script/guides/dialogs)

## External services

### <a id="whatsapp-cloud-api"></a>WhatsApp Business Cloud API — *recommended*

Send template/session messages; receive messages and delivery statuses by webhook.

- **Integration:** templates/integrations/WhatsApp.gs (send) + Webhook.gs (statuses, hub.challenge verification).
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Meta platform terms; per-conversation pricing.
- **Security:** Token in Script Properties; webhook key in the callback URL (signature header unreadable in Apps Script).
- **Notes:** Graph API v25.0 available until 2028-07-29; v26.0 released 2026-07-29 (checked 2026-10-17). 200 = accepted, not delivered.
- **Docs:** [WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api) · [Meta Graph API versions](https://developers.facebook.com/docs/graph-api/changelog/versions)

### <a id="automate-chats"></a>Automate Chats (WhatsApp Cloud Platform) — *recommended*

Automate Chats WhatsApp messaging platform: template discovery, skeletons, external sends, session messages, campaigns, and delivery tracking.

- **Integration:** templates/integrations/AutomateChats.gs: X-API-Key header authentication, auto-paginated approved template synchronization, variableMapping payloads, and delivery status settling.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Commercial service (automatebusiness.com).
- **Security:** API Key stored in Script Properties (AUTOMATE_CHATS_API_KEY); never log keys or customer numbers.
- **Notes:** Direct alternative and migration target from WATI. Supports positional variables and variableMapping JSON.
- **Docs:** [Automate Chats API documentation](https://docs.automatebusiness.com/automate-chats/)

### <a id="openwa"></a>OpenWA (self-hosted WhatsApp gateway) — *caution*

Open-source gateway you run yourself (Docker) that keeps a WhatsApp Web session online and offers a REST API: send text and files, check numbers, list messages, webhooks.

- **Integration:** templates/integrations/OpenWA.gs (sends with an Idempotency-Key, number check, a 5-minute poll trigger that reads incoming messages into WaMessages) + templates/modules/WaPanel.gs (the WhatsApp page).
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** MIT (v0.25.0, checked 2026-10-26).
- **Security:** API key (X-API-Key) in Script Properties, scoped to one session and, if you can, to chats; https only. Webhook signatures travel in a header Apps Script cannot read, and OpenWA does not follow the web app’s redirect: the kit polls instead.
- **Notes:** Unofficial (reverse-engineered WhatsApp Web): the project warns the number can be restricted or banned. Dedicated number, people who expect your messages, no cold messages, a fallback channel. Not for regulated or large-scale use: use the Cloud API.
- **Docs:** [OpenWA: unofficial self-hosted WhatsApp API gateway (GitHub, MIT)](https://github.com/rmyndharis/OpenWA) · [OpenWA API specification (sessions, messages, webhooks)](https://github.com/rmyndharis/OpenWA/blob/main/docs/06-api-specification.md) · [OpenWA risk management (account bans, R002)](https://github.com/rmyndharis/OpenWA/blob/main/docs/16-risk-management.md)

### <a id="razorpay"></a>Razorpay — *recommended*

Indian payments: orders, Standard Checkout, payment links, webhooks.

- **Integration:** templates/integrations/Razorpay.gs: orders/links via REST (Basic auth), HMAC verification for checkout and link callbacks, API re-check for webhooks.
- **Contexts:** sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Commercial service.
- **Security:** Webhook X-Razorpay-Signature is a header (unreadable) → confirm via GET /payments/{id} before marking paid.
- **Notes:** Amounts in paise.
- **Docs:** [Razorpay payment links API](https://razorpay.com/docs/payments/payment-links/apis/) · [Razorpay Standard Checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/build-integration/)

### <a id="stripe"></a>Stripe — *recommended*

Global payments, PaymentIntents, Checkout Sessions, refunds and automated webhook reconciliation.

- **Integration:** templates/integrations/Stripe.gs: PaymentIntents in subunits/cents, Idempotency-Key headers, checkout sessions, and API re-verified settlement on webhook events.
- **Contexts:** sidebar: **limited** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Commercial service.
- **Security:** Signature header cannot be read by doPost; settlePayment_ always verifies status with the Stripe API before updating payment rows.
- **Notes:** Amounts in cents/subunits.

### <a id="twilio"></a>Twilio (SMS / voice / WhatsApp) — *recommended*

Global SMS, MMS, and voice delivery with status callbacks.

- **Integration:** templates/integrations/Twilio.gs: sendSms with E.164 phone normalization, Basic Auth via UrlFetchApp, and delivery status callback handling.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Commercial service.
- **Security:** X-Twilio-Signature header is unreadable in Apps Script — URL token keys authenticate incoming delivery callbacks.

### <a id="transactional-email"></a>Transactional email (SendGrid, Brevo, Postmark…) — *ok*

High-volume email with deliverability tooling.

- **Integration:** REST API via UrlFetchApp with an API key in Script Properties.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Commercial services.
- **Security:** Keys in Script Properties; escape template data.
- **Notes:** Use when MailApp recipient quotas are too low.
- **Docs:** [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app)

### <a id="anthropic-claude"></a>Anthropic Claude API — *recommended*

LLM for classification, extraction, drafting.

- **Integration:** templates/integrations/AiClient.gs (raw HTTP; Apps Script has no SDK): anthropic-version 2023-06-01, output_config.format json_schema, refusal handling, fallbacks "default".
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Commercial API.
- **Security:** Key in Script Properties; treat output as untrusted; avoid sending unnecessary personal data.
- **Notes:** No streaming in Apps Script; keep max_tokens modest; run bulk work as jobs.

### <a id="gemini-vertex"></a>Gemini via Vertex AI advanced service — *ok*

Google models through Vertex AI (GA in Apps Script 2026-01-12).

- **Integration:** VertexAI.Endpoints.generateContent(payload, model) — see AiClient.gs.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Google Cloud billing.
- **Security:** Cloud project IAM.
- **Docs:** [Vertex AI advanced service](https://developers.google.com/apps-script/advanced/vertex-ai)

### <a id="automation-platforms"></a>n8n / Zapier / Make / Pabbly — *ok*

Workflow platforms that can call or be called by Apps Script.

- **Integration:** Outbound: UrlFetchApp POST to their webhook URL. Inbound: their HTTP step POSTs to your web app with ?source=…&key=….
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Various.
- **Security:** Put a secret key in the URL/body; they can send headers but Apps Script cannot read them.
- **Notes:** Good for connecting SaaS tools without writing each API client.
- **Docs:** [Web apps (doGet/doPost, deployments)](https://developers.google.com/apps-script/guides/web)

### <a id="crm-apis"></a>HubSpot / Zoho CRM APIs — *ok*

Sync contacts/deals with an external CRM.

- **Integration:** OAuth2 library + Http.gs with pagination and retries; a scheduled job copies changes both ways.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Commercial services.
- **Security:** Scope tokens narrowly.
- **Notes:** Watch URL Fetch quotas on full syncs; use incremental sync cursors.
- **Docs:** [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app)

### <a id="slack"></a>Slack (Web API & Block Kit) — *recommended*

Team notifications, interactive Block Kit approval cards, and url_verification handshake.

- **Integration:** templates/integrations/Slack.gs: postMessage, postApprovalCard with Approve/Reject interactive buttons, and fast-path url_verification challenge handshake.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Slack platform terms.
- **Security:** Bot token stored in Script Properties; url_verification handshake verified with secret token.
- **Docs:** [UrlFetchApp](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app)

### <a id="shopify"></a>Shopify Admin REST API — *recommended*

E-commerce sync: orders, inventory adjustments, and order webhook ingestion.

- **Integration:** templates/integrations/Shopify.gs: Admin REST API with X-Shopify-Access-Token, order listing, stock level adjustment, and orders/paid webhook handling.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Shopify partner terms.
- **Security:** Access token stored in Script Properties; orders/paid webhook reconciled with API before marking paid.

### <a id="ai-tools"></a>AI Tool-Calling & Document Extraction — *recommended*

Dynamic tool generation from SCHEMAS, safe tool execution dispatcher, natural-language querying, and multimodal OCR.

- **Integration:** templates/integrations/AiTools.gs: dynamic Claude & Gemini tool schema generation, safe Db tool dispatcher, natural language sheet querying, and multimodal invoice OCR.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Commercial API.
- **Security:** Role and table allowlists enforced; model output treated as untrusted input.

## Tools & libraries for Apps Script

### <a id="oauth2-library"></a>OAuth2 for Apps Script (library) — *ok*

Google-maintained library to run OAuth2 flows for third-party APIs (HubSpot, Zoho, Xero…).

- **Integration:** Add the library by script id from the googleworkspace/apps-script-oauth2 repository; tokens stored in PropertiesService.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **no**
- **License:** Apache-2.0 (verify at adoption).
- **Security:** Store tokens in User or Script properties deliberately (who should share the connection?).
- **Notes:** Repository: github.com/googleworkspace/apps-script-oauth2.
- **Docs:** [Libraries](https://developers.google.com/apps-script/guides/libraries)

## Backends (when Apps Script is not enough)

### <a id="cloud-run"></a>Cloud Run / Cloud Functions — *ok*

Serverless containers/functions on Google Cloud.

- **Integration:** Put in front of Apps Script to verify webhook signatures, return proper status codes, or run heavy/long jobs; call with UrlFetchApp + ID token.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Google Cloud billing.
- **Security:** IAM, Secret Manager.
- **Notes:** Use when you hit the header/status-code/6-minute walls.

### <a id="firebase"></a>Firebase (Hosting, Auth, Firestore, FCM) — *ok*

Hosting, user auth, realtime database, push notifications.

- **Integration:** Host the frontend on Firebase; keep Sheets/Apps Script for back-office workflows; sync via REST.
- **Contexts:** sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes**
- **License:** Google Cloud billing.
- **Security:** Security rules.
- **Notes:** Fixes: non-Google user login, realtime, offline, push.

### <a id="supabase"></a>Supabase (Postgres + Auth + Realtime) — *ok*

Managed Postgres with auth, row-level security and realtime.

- **Integration:** Apps Script calls the REST API (service key in Script Properties, server-side only); or the frontend talks to Supabase directly with RLS.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Open source + hosted plans.
- **Security:** Never expose the service role key to browsers.
- **Notes:** Move here when the sheet becomes the bottleneck.

### <a id="bigquery-cloudsql"></a>BigQuery / Cloud SQL — *ok*

Analytical warehouse / managed relational DB.

- **Integration:** BigQuery advanced service; Jdbc.getCloudSqlConnection for Cloud SQL.
- **Contexts:** sidebar: **yes** · dialog: **yes** · webapp: **yes** · external: **yes**
- **License:** Google Cloud billing.
- **Security:** Parameterized SQL only.
- **Docs:** [BigQuery advanced service](https://developers.google.com/apps-script/advanced/bigquery) · [JDBC (Cloud SQL, MySQL…)](https://developers.google.com/apps-script/guides/jdbc)

## Alternatives to an Apps Script UI

### <a id="appsheet"></a>AppSheet — *ok*

Google’s no-code app builder on Sheets/databases with mobile apps, offline mode and automations.

- **Integration:** A separate product that can use the same spreadsheet; this kit has no AppSheet templates or skills.
- **Contexts:** sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes**
- **License:** Per-user pricing (Workspace editions vary).
- **Security:** Managed auth.
- **Notes:** Choose it for field/mobile/offline CRUD apps where custom UI is not essential.
- **Docs:** [AppSheet](https://about.appsheet.com/home/)

### <a id="looker-studio"></a>Looker Studio — *ok*

Free BI dashboards on Sheets and other sources.

- **Integration:** Connect to the spreadsheet; link or embed reports.
- **Contexts:** sidebar: **no** · dialog: **no** · webapp: **limited** · external: **yes**
- **License:** Free (Pro tier available).
- **Security:** Report sharing settings.
- **Notes:** Choose for read-only analytics.
- **Docs:** [Looker Studio](https://lookerstudio.google.com/)

### <a id="retool-glide-airtable"></a>Retool, Glide, Airtable — *ok*

Internal-tool builders (Retool), spreadsheet-to-app builders (Glide), and spreadsheet-databases (Airtable).

- **Integration:** Patterns studied in research/market-patterns.md; not reproduced — this kit builds original components.
- **Contexts:** sidebar: **no** · dialog: **no** · webapp: **no** · external: **yes**
- **License:** Commercial SaaS.
- **Security:** Vendor-managed.
- **Notes:** Choose them when you want hosting, auth and components managed for you and can pay per user.

