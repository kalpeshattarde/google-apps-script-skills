// catalog/src/skills.mjs — every skill in skills/, segregated by use (the nine use-wise categories).
//
// SOURCE OF TRUTH for: SKILL-CATEGORIES.md, catalog/skills.json, reference/skills.md, the generated data block in
// templates/sharable-app-templates/core/SkillPanel.gs (and its mirror in sharable-app-templates/core/) and the MOCK data in
// mockups/navigation/skills-panel.html. `name` and `description` come from each skills/<id>/SKILL.md at build time.
//
// Rules, checked by node tools/build-catalog.mjs (tools/lib/skills-catalog.mjs):
// - one entry per skills/<id> folder and one folder per entry (adding a skill = add the folder AND an entry here);
// - 1–3 categories from SKILL_CATEGORIES; the first one is where the skill is listed first;
// - summary ≤ 200 characters; 2–4 whenToUse; 3–6 howToUse steps; keyFiles exist in the kit;
// - prompt names the skill id, so the agent that receives it loads the right SKILL.md;
// - quickAction is one of the actions SkillPanel.gs executes (or null).

export const SKILL_CATEGORIES = [
  { id: 'development', name: 'Development', icon: '🛠️', tagline: 'Full-stack GAS backend, responsive HTML, database, workflows, APIs & AI copilots.',
    purpose: 'Core full-stack application development in Google Apps Script: business logic, relational schemas, responsive HTML interfaces, long-running automations, external API connectors and AI agents.' },
  { id: 'production', name: 'Production', icon: '🚀', tagline: 'Hardening, security review, multi-account browser fix, quotas, clasp & CI/CD.',
    purpose: 'Hardening, security review, quotas and performance, testing, releases and upkeep for apps that real people depend on.' },
  { id: 'template_dummy', name: 'Template (with Dummy Data)', icon: '📦', tagline: 'Pre-seeded applications with realistic synthetic test data for instant demos.',
    purpose: 'Production-grade application templates pre-seeded with realistic synthetic data, for demonstrations, evaluation and fast customisation.' },
  { id: 'sharable_template', name: 'Sharable Template', icon: '🌐', tagline: 'Distributable "Make a copy" solutions with zero-config cloning & company onboarding.',
    purpose: 'Distributable white-label solutions that others clone with a 1-click "Make a copy" link and configure without touching code.' },
  { id: 'portfolio', name: 'Portfolio', icon: '📂', tagline: 'Multi-app factory management, shared framework sync, manifests & client repos.',
    purpose: 'Running many apps as one product line: shared framework modules, manifests, client repositories, releases and version parity.' },
  { id: 'edit_existing', name: 'Edit in Existing Project', icon: '✏️', tagline: 'Safely modify, extend, refactor, or migrate legacy data without breaking production.',
    purpose: 'Changing, extending or modernising an existing spreadsheet or Apps Script project without breaking what works.' },
  { id: 'solo_dev', name: 'Development for Myself', icon: '⚡', tagline: 'Solo developer workflows, fast local feedback loop, communication bots & personal automations.',
    purpose: 'Tools for yourself: fast local loops, personal automations, messaging and spreadsheet power features.' },
  { id: 'new_idea', name: 'New Idea Help (Trying to Build Something New)', icon: '💡', tagline: 'Transform raw startup & business ideas into production GAS architectures within quotas.',
    purpose: 'From a vague idea or client request to an Apps Script architecture that fits the platform limits, with a build path.' },
  { id: 'reverse_engineering', name: 'Reverse Engineer', icon: '🔍', tagline: 'Deconstruct messy sheets, formulas, legacy scripts, or third-party APIs into clean apps.',
    purpose: 'Deconstructing undocumented sheets, formulas, legacy scripts, third-party apps and APIs into clean specifications and modern code. Inspired by Understand-Anything and REA.' }
];

export default [
  {
    id: 'gas-business-app-architect',
    title: 'Business App Architect', badge: 'Architecture',
    categories: ['development', 'new_idea'],
    summary: 'Orchestrate multi-module business applications across backend services, schemas, and UI views.',
    whenToUse: [
      'Planning a complete multi-feature app from scratch',
      'Designing interactions between CRM, Payments, and Notifications',
      'Structuring folder and module layout for medium-to-large business tools'
    ],
    howToUse: [
      '1. Define core domain entities and user roles',
      '2. Select required kit backend modules (Db, Auth, Jobs, Http)',
      '3. Run create-app.mjs or assemble templates/modules/',
      '4. Implement route contracts in APP_ROUTES'
    ],
    inputs: ['Domain entity list', 'Role definitions (Admin, Editor, Customer)', 'Target integration list'],
    keyFiles: ['tools/create-app.mjs', 'templates/backend/', 'APP-FLOWS.md'],
    quickAction: 'openAppMaker',
    prompt: 'Act as a senior Google Apps Script architect using gas-business-app-architect. Plan a complete business application for [BUSINESS_PURPOSE]: core entities, kit modules, role-based route handlers and the specialist skills to load for each part.'
  },
  {
    id: 'gas-sheets-database',
    title: 'Sheets Relational Database', badge: 'Database',
    categories: ['development'],
    summary: 'Use Google Sheets as a typed relational database with CRUD, locking, and unique constraints.',
    whenToUse: [
      'Creating tables, schemas, and foreign key relations',
      'Performing transactional atomic writes without race conditions',
      'Batch reading and updating data without hitting cell-by-cell quota limits'
    ],
    howToUse: [
      '1. Define table schema in templates/data/Schemas.gs',
      '2. Run setupDatabase() to generate sheet tabs and headers',
      '3. Execute writes through Db.create / Db.update with short locks',
      '4. Query rows via Db.query with server-side filtering and sorting'
    ],
    inputs: ['SCHEMAS object', 'Unique constraints', 'Field types (string, number, date, ref, autonumber)'],
    keyFiles: ['templates/backend/Db.gs', 'templates/data/Schemas.gs', 'recipes/02-schema-driven-crud.md'],
    quickAction: 'runSetupDatabase',
    prompt: 'Design and implement the relational tables for [TABLE_NAMES] in Google Apps Script with gas-sheets-database (Db.gs and Schemas.gs): schemas, unique constraints, locked writes and tests on fakes.'
  },
  {
    id: 'gas-html-service',
    title: 'HtmlService & UI Pages', badge: 'Frontend',
    categories: ['development'],
    summary: 'Sidebars, modal dialogs, and web app pages with google.script.run and instant doGet.',
    whenToUse: [
      'Building interactive user interfaces inside Google Sheets or as standalone web apps',
      'Wiring client-to-server calls via google.script.run',
      'Handling multi-login cookie partitioning without breaking UI loads'
    ],
    howToUse: [
      '1. Create UI layout in templates/frontend/ using UiKit.html tokens',
      '2. Call server routes via gasRun(action, payload)',
      '3. Return client-safe ISO strings (never raw Date objects)',
      '4. Use textContent or UI.h to render untrusted text safely'
    ],
    inputs: ['HTML file', 'Client-safe JSON contracts', 'Theme tokens'],
    keyFiles: ['templates/frontend/Index.html', 'templates/frontend/UiKit.html', 'recipes/04-menus-sidebars-dialogs.md', 'recipes/06-client-server-calls.md'],
    quickAction: null,
    prompt: 'Build an interactive HtmlService interface for [FEATURE_NAME] with gas-html-service: UiKit.html, gasRun calls through api(), loading, empty and error states, client-safe ISO dates, keyboard access.'
  },
  {
    id: 'gas-automation-engine',
    title: 'Automation & Long Jobs', badge: 'Backend',
    categories: ['development'],
    summary: 'Time-driven triggers, background queues, lease-based long jobs, and auto-resuming.',
    whenToUse: [
      'Running tasks that exceed the 6-minute Google Apps Script timeout',
      'Processing batch email, PDF generation, or data synchronization pipelines',
      'Scheduling recurring hourly or daily background workflows'
    ],
    howToUse: [
      '1. Register job handler in APP_JOB_HANDLERS with init and step',
      '2. Start job via Jobs.enqueue() with time-budgeted execution',
      '3. Acquire short lock and store cursor state in _Jobs sheet tab',
      '4. Re-trigger automatically if budget nears 6 minutes'
    ],
    inputs: ['Job handler definition', 'Batch cursor state', 'Time limit (300,000 ms)'],
    keyFiles: ['templates/backend/Jobs.gs', 'templates/backend/Triggers.gs', 'recipes/10-checkpointed-batch-jobs.md', 'recipes/11-trigger-management.md'],
    quickAction: null,
    prompt: 'Design the automation for [PROCESS] with gas-automation-engine: time-driven triggers in Triggers.gs, checkpointed Jobs.gs steps that resume within the 6-minute limit, leases for long work and a status view, with tests.'
  },
  {
    id: 'gas-business-ai-agent',
    title: 'Business AI Copilot', badge: 'AI & GenAI',
    categories: ['development'],
    summary: 'Build governed AI agents with allowlisted business tools using Gemini or Claude APIs.',
    whenToUse: [
      'Adding natural language AI chat to business spreadsheets or web apps',
      'Allowing AI to query inventory, create leads, or draft invoices with strict guards',
      'Parsing unstructured emails or messages into structured database records'
    ],
    howToUse: [
      '1. Store AI API key in Script Properties (GEMINI_API_KEY / ANTHROPIC_API_KEY)',
      '2. Define allowlisted tool schemas in AiTools.gs',
      '3. Route queries through AiClient.gs with system prompt and function calling',
      '4. Validate AI tool invocations before committing writes to Db.gs'
    ],
    inputs: ['API Key', 'Tool schema definitions', 'Role permission allowlists'],
    keyFiles: ['templates/integrations/AiClient.gs', 'templates/integrations/AiTools.gs', 'templates/integrations/AgentApi.gs', 'recipes/25-ai-features.md'],
    quickAction: null,
    prompt: 'Add a governed AI assistant to this app with gas-business-ai-agent: AiClient.gs (Claude or Gemini), allowlisted tools in AiTools.gs, permission-aware AgentApi.gs endpoints, budgets and logging, with tests.'
  },
  {
    id: 'gas-cold-email-engine',
    title: 'Cold Email & Outreach Engine', badge: 'Outreach OS',
    categories: ['development'],
    summary: 'High-volume outreach, RFC 2822 threading, Hostinger REST API, quote-stripping reply classifier, and timezone gating.',
    whenToUse: [
      'Building high-volume cold email outreach engines that bypass Google daily email limits',
      'Maintaining conversation threads (In-Reply-To/References) for automated follow-ups',
      'Classifying prospect replies without false positives from quoted pitches'
    ],
    howToUse: [
      '1. Configure external SMTP or Hostinger Mail REST API token in Script Properties',
      '2. Construct RFC 2822 headers with In-Reply-To and References for follow-up sequence',
      '3. Strip quoted history using stripQuotedReply_ before regex/AI classification',
      '4. Apply timezone send-window gating (10 AM to 3 PM recipient local time)'
    ],
    inputs: ['Hostinger/SMTP API token', 'Lead database schema', 'Timezone mapping'],
    keyFiles: ['recipes/41-high-volume-outreach-and-email-threading.md', 'mockups/automation/cold-email-portal.html', 'templates/backend/Http.gs'],
    quickAction: null,
    prompt: 'Build a high-volume cold outreach and email threading engine in Google Apps Script using gas-cold-email-engine. Ensure RFC 2822 headers, quote stripping, 4.5-minute time budgeting, and timezone send windows are implemented.'
  },
  {
    id: 'gas-ai-copywriter',
    title: 'AI Copywriter & Outreach DMs', badge: 'Copy & AI',
    categories: ['development', 'solo_dev'],
    summary: 'Anti-AI cold copy generation across 12 B2B niches, mobile DMs under 50 words, and daily token budget guards.',
    whenToUse: [
      'Drafting human-sounding cold emails and social DMs without robotic filler words or em dashes',
      'Applying industry-specific prompt frameworks (SaaS, Manufacturing, Healthcare, Real Estate)',
      'Enforcing daily AI generation quotas (AI_DAILY_LIMIT) to prevent budget exhaustion'
    ],
    howToUse: [
      '1. Store AI API key and AI_DAILY_LIMIT in Script Properties',
      '2. Select from the 12 B2B niche frameworks in gas-ai-copywriter',
      '3. Merge lead tokens with defaults (FirstName, Company, PainPoint)',
      '4. Enforce strict anti-AI linting (zero em dashes, DMs < 50 words, emails < 120 words)'
    ],
    inputs: ['Lead details', 'B2B niche framework', 'Call-to-action offer'],
    keyFiles: ['templates/integrations/AiClient.gs', 'recipes/41-high-volume-outreach-and-email-threading.md'],
    quickAction: null,
    prompt: 'Draft personalized, high-converting cold outreach copy using gas-ai-copywriter for [LEAD_OR_NICHE]. Enforce strict anti-AI rules: zero em dashes, no buzzwords, DMs under 50 words, and single low-friction CTA.'
  },
  {
    id: 'gas-lead-finder-ingestion',
    title: 'Lead Finder & Ingestion Pipeline', badge: 'Lead Ingestion',
    categories: ['development'],
    summary: 'Multi-source lead intake (IndiaMart, Apollo, webhooks, CSV), phone E.164 normalization, and suppression list gates.',
    whenToUse: [
      'Ingesting B2B leads from external APIs, webhooks, CSV exports, or scraping feeds into Sheets',
      'Deduplicating leads across email, normalized E.164 phone, and company domain 30-day throttles',
      'Sanitizing company names by stripping legal noise ("Pvt Ltd", "LLC")'
    ],
    howToUse: [
      '1. Strip legal suffixes from company names with cleanCompanyName_',
      '2. Normalize phone numbers to E.164 (+91...) format',
      '3. Gate against the NeverContact suppression list',
      '4. Insert into Leads table wrapped inside Db.withLock_ to prevent race conditions'
    ],
    inputs: ['Raw lead JSON/CSV', 'NeverContact sheet', 'Phone format rules'],
    keyFiles: ['templates/backend/Validate.gs', 'templates/backend/Webhook.gs', 'recipes/22-file-uploads-csv-import.md'],
    quickAction: null,
    prompt: 'Build an automated B2B lead ingestion pipeline in Google Apps Script using gas-lead-finder-ingestion. Implement legal suffix stripping, E.164 phone normalization, 30-day domain throttling, and suppression gates.'
  },
  {
    id: 'gas-qr-attendance',
    title: 'QR Attendance & Mobile Check-In', badge: 'Check-In',
    categories: ['development', 'template_dummy', 'sharable_template'],
    summary: 'Tamper-proof HMAC QR generation, native camera BarcodeDetector scanner in HtmlService, and offline buffers.',
    whenToUse: [
      'Building student, employee, or event attendee check-in systems with mobile phone cameras',
      'Generating tamper-proof badges with HMAC signatures',
      'Supporting offline check-in with local queues and background auto-sync'
    ],
    howToUse: [
      '1. Generate HMAC-signed QR badge URLs for attendees',
      '2. Embed native BarcodeDetector camera scanner in HtmlService',
      '3. Record check-ins in Attendance sheet under Db.withLock_',
      '4. Handle offline check-in queue in localStorage and flush upon online event'
    ],
    inputs: ['Attendee roster', 'Secret HMAC key', 'Attendance sheet schema'],
    keyFiles: ['recipes/43-mobile-qr-attendance-check-in.md', 'mockups/business/qr-attendance.html', 'sharable-app-templates/examples/day-04-qr-attendance-kiosk/'],
    quickAction: null,
    prompt: 'Implement a mobile QR code attendance check-in engine in Google Apps Script using gas-qr-attendance. Include HMAC badge signing, native BarcodeDetector camera scanning in HtmlService, and concurrency-safe logging.'
  },
  {
    id: 'gas-quote-to-invoice',
    title: 'Quote-to-Invoice & GST Engine', badge: 'Billing Engine',
    categories: ['development', 'template_dummy', 'sharable_template'],
    summary: 'Reviewed GST inputs, quote approval, retry-safe invoice snapshots, payment receipts, PDF download and receivables aging.',
    whenToUse: [
      'Converting approved quotes/estimates into binding itemized tax invoices with 1 click',
      'Applying explicitly reviewed tax treatment and per-line rates to domestic INR invoices',
      'Categorizing unpaid invoices into Accounts Receivable aging buckets (Current, 1-30, 31-60, 90+ days)'
    ],
    howToUse: [
      '1. Start from the Day 6 template and verify identity, tax inputs and existing invoice numbering',
      '2. Reuse the tested integer-paise arithmetic; do not infer place of supply from GSTIN alone',
      '3. Approve quotes, reserve numbers and append invoice snapshots under a lock; retries return the existing invoice',
      '4. Record payments with request tokens, reconcile balances and review calendar-day aging',
      '5. Download an escaped PDF and verify statutory particulars and live-account behavior before release'
    ],
    inputs: ['Reviewed line items, rates and tax treatment', 'Company/customer details and place of supply', 'Due date and existing invoice series'],
    keyFiles: ['recipes/45-gst-invoicing-quote-to-cash.md', 'mockups/shared/quote-cash.js', 'sharable-app-templates/examples/day-06-gst-invoicing-quote-to-cash/'],
    quickAction: null,
    prompt: 'Use gas-quote-to-invoice and the tested Day 6 template to build reviewed quote approval, invoice snapshots, retry-safe numbering, payment receipts, PDF download and aging. Keep tax treatment explicit; research separately any requested export, TDS or statutory filing support.'
  },
  {
    id: 'gas-multitenant-sharding',
    title: 'Multi-Tenant & Sheet Sharding', badge: 'Architecture',
    categories: ['development', 'portfolio'],
    summary: 'Multi-tenant architecture: row-level partitioning vs physical spreadsheet-per-tenant sharding via DbSharding.gs, automated template provisioning, and cross-tenant rollups.',
    whenToUse: [
      'Building multi-tenant SaaS applications in Google Apps Script serving multiple companies or organizations',
      'Overcoming the 10-million-cell limit per spreadsheet by sharding tenants into isolated workbooks',
      'Provisioning dedicated tenant spreadsheets from a master template with zero manual setup'
    ],
    howToUse: [
      '1. Choose between Row-level (tenantId in shared tables) vs Physical sharding (DbSharding.gs)',
      '2. Register tenant spreadsheet IDs in MasterTenants registry',
      '3. Route CRUD queries via DbSharding.getTenantDb_(tenantId)',
      '4. Execute cross-tenant analytics rollups via scatter-gather batch jobs'
    ],
    inputs: ['Tenant metadata schema', 'Master template Sheet ID', 'Shared Drive root folder'],
    keyFiles: ['templates/backend/DbSharding.gs', 'recipes/02-schema-driven-crud.md'],
    quickAction: null,
    prompt: 'Architect a multi-tenant Google Apps Script application using gas-multitenant-sharding. Implement physical spreadsheet-per-tenant routing with DbSharding.gs, automated Drive template provisioning, and cross-tenant analytics rollups.'
  },
  {
    id: 'gas-advanced-services',
    title: 'Advanced Google Services', badge: 'Google APIs',
    categories: ['development'],
    summary: 'Enable and call advanced services (Sheets, Drive, Docs, Calendar, Gmail, BigQuery, Admin SDK and more) when a built-in service lacks the method you need.',
    whenToUse: [
      'SpreadsheetApp or DriveApp has no method for the job (batchUpdate, revisions, Gmail labels)',
      'Bulk structural edits that are slow or impossible with the built-in service',
      'Calling a Google REST API with the user token and no OAuth plumbing'
    ],
    howToUse: [
      '1. Check the built-in service first (the decision ladder in section 1)',
      '2. Enable the service in appsscript.json (enabledAdvancedServices) and the Cloud project',
      '3. Call it as Namespace.Resource.method(resource, params) and batch where the API allows',
      '4. Request only the scopes the calls need; verify quotas before relying on it'
    ],
    inputs: ['Which Google API and method', 'Scopes the project may request'],
    keyFiles: ['templates/backend/appsscript.json', 'catalog/src/docs.mjs'],
    quickAction: null,
    prompt: 'Use gas-advanced-services to call [API / METHOD] from Apps Script: enable the advanced service, add the minimal scopes, batch the calls and handle quota errors.'
  },
  {
    id: 'gas-api-integrations',
    title: 'External APIs & Webhooks', badge: 'Integrations',
    categories: ['development'],
    summary: 'UrlFetch auth, retries with Retry-After, idempotency keys, pagination and fetchAll; inbound webhooks through the _Inbox queue with URL keys and dedupe; provider adapters.',
    whenToUse: [
      'Connecting to any third-party REST API (payments, WhatsApp, Slack, Shopify, AI)',
      'Receiving webhooks although doPost cannot read headers or set status codes',
      'Retrying, paginating or de-duplicating outbound calls safely'
    ],
    howToUse: [
      '1. Outbound: wrap calls in Http.gs (auth, retry, idempotency key, pagination)',
      '2. Inbound: route doPost through Webhook.gs into the _Inbox queue with a URL secret, then re-verify with the provider',
      '3. Process the queue in a checkpointed job and isolate poison messages',
      '4. Keep secrets in Script Properties and log without tokens'
    ],
    inputs: ['Provider API documentation', 'Auth scheme (API key, OAuth2, JWT)', 'A sample webhook payload'],
    keyFiles: ['templates/backend/Http.gs', 'templates/backend/Webhook.gs', 'templates/integrations/', 'recipes/12-http-retries-pagination.md', 'recipes/13-webhook-ingestion.md'],
    quickAction: null,
    prompt: 'Integrate [PROVIDER] with this Apps Script app using gas-api-integrations: outbound calls through Http.gs with retries and idempotency, inbound webhooks through Webhook.gs with dedupe.'
  },
  {
    id: 'gas-business-data-modeling',
    title: 'Business Data Modeling', badge: 'Schema',
    categories: ['development', 'new_idea'],
    summary: 'Design and evolve Sheets schemas: entities, relationships, stable IDs, validation, ownership and audit fields, imports, migrations and scale limits.',
    whenToUse: [
      'Adding an entity or changing persisted business data',
      'Deciding keys, references and uniqueness before writing code',
      'Planning a migration that must not lose old data'
    ],
    howToUse: [
      '1. List entities, fields, types and relations; pick stable UUID keys',
      '2. Encode them in Schemas.gs (types, required, unique, access, searchable)',
      '3. Add audit fields (createdAt, updatedAt, archivedAt) and ownership',
      '4. Write a Migrations.gs step for every schema change and test it on fixtures'
    ],
    inputs: ['Entities and relationships', 'Expected row counts'],
    keyFiles: ['templates/data/Schemas.gs', 'templates/backend/Db.gs', 'templates/backend/Migrations.gs'],
    quickAction: null,
    prompt: 'Model the data for [FEATURE] with gas-business-data-modeling: entities, references, unique constraints and audit fields in Schemas.gs plus a migration step, with tests.'
  },
  {
    id: 'gas-business-workflow-engine',
    title: 'Business Workflow Engine', badge: 'Workflow',
    categories: ['development'],
    summary: 'Approvals, status transitions, assignments, reminders, escalations and checkpointed background processing for multi-step operations.',
    whenToUse: [
      'An entity moves through statuses with rules about who may move it',
      'Follow-ups, reminders or escalations must run on a schedule',
      'Long work must survive the 6-minute limit'
    ],
    howToUse: [
      '1. Draw the state machine and list the allowed transitions per role',
      '2. Implement transitions as module routes under Db.withLock_',
      '3. Put scheduled steps in Jobs.gs handlers (bounded and idempotent)',
      '4. Install triggers with Triggers.gs and test every transition'
    ],
    inputs: ['States and transitions', 'Who may act at each step'],
    keyFiles: ['templates/backend/Jobs.gs', 'templates/backend/Triggers.gs', 'templates/modules/'],
    quickAction: null,
    prompt: 'Implement the [PROCESS] workflow with gas-business-workflow-engine: state machine routes under lock, reminders and escalations as checkpointed jobs, with transition tests.'
  },
  {
    id: 'gas-chat-apps',
    title: 'Google Chat Apps (bots)', badge: 'Chat',
    categories: ['development'],
    summary: 'A Google Chat app in Apps Script (add-on model or interaction events) that answers messages and slash commands, posts cards and runs in spaces and DMs.',
    whenToUse: [
      'The assistant lives inside Google Chat rather than on a web page',
      'Slash commands or cards that call the same api() routes',
      'Notifications posted into a space by a trigger'
    ],
    howToUse: [
      '1. Choose the model (addOns.chat or interaction events) per section 1',
      '2. Configure the Chat app in Cloud and the manifest',
      '3. Implement handlers that reuse api() with the caller as the user',
      '4. Test in a DM, then in a space; verify the limits'
    ],
    inputs: ['Commands and card layouts', 'Cloud project access'],
    keyFiles: ['templates/integrations/ChatAddOn.gs'],
    quickAction: null,
    prompt: 'Build a Google Chat app with gas-chat-apps for [PURPOSE]: manifest, handlers for messages and slash commands, cards, reusing the kit api() routes.'
  },
  {
    id: 'gas-dashboard-builder',
    title: 'Dashboards & Charts', badge: 'Analytics',
    categories: ['development', 'solo_dev'],
    summary: 'KPI cards, date-range filters, line, bar, donut and funnel charts (kit charts.js), server-side aggregation, caching, accessible chart rules and Looker Studio hand-off.',
    whenToUse: [
      'A KPI, analytics or report screen',
      'Charts that must stay readable on a phone and in dark mode',
      'Aggregations too slow to compute per request'
    ],
    howToUse: [
      '1. Aggregate on the server (Analytics.gs) and cache by period',
      '2. Render with charts.js: series tokens, one y-axis, a table view',
      '3. Add KPI cards with comparison deltas and empty states',
      '4. Check at 390 px; hand heavy analysis to Looker Studio'
    ],
    inputs: ['Metrics and dimensions', 'Date ranges and roles'],
    keyFiles: ['templates/modules/Analytics.gs', 'mockups/shared/charts.js', 'mockups/dashboards/dashboard-kpi.html', 'recipes/23-charts-dashboards.md'],
    quickAction: null,
    prompt: 'Build a dashboard with gas-dashboard-builder for [METRICS]: server aggregation in Analytics.gs, charts.js with a table view, KPI cards, cached per period.'
  },
  {
    id: 'gas-data-scale',
    title: 'Data at Scale (BigQuery, JDBC)', badge: 'Scale',
    categories: ['development', 'production'],
    summary: 'When a Sheet stops being the store: size ceilings, BigQuery for analytics, Cloud SQL over JDBC, and the decision table for moving hot data out.',
    whenToUse: [
      'Tables approach tens of thousands of hot rows or reads get slow',
      'Analytics over millions of rows',
      'An external database must be read or written from Apps Script'
    ],
    howToUse: [
      '1. Measure rows, cells and read time per request',
      '2. Apply the decision table (archive, shard, BigQuery, Cloud SQL)',
      '3. For BigQuery enable the advanced service and batch the inserts',
      '4. For JDBC follow the connection rules and keep transactions short'
    ],
    inputs: ['Current and projected row counts', 'Query patterns'],
    keyFiles: ['templates/backend/DbSharding.gs', 'research/limitations.md'],
    quickAction: null,
    prompt: 'Decide and implement the storage strategy with gas-data-scale for [TABLE]: measure, choose archive, shard, BigQuery or JDBC, and migrate with tests.'
  },
  {
    id: 'gas-forms-workflows',
    title: 'Forms & Intake Workflows', badge: 'Forms',
    categories: ['development'],
    summary: 'Google Forms with onFormSubmit, custom HTML forms and multi-step wizards, public registrations with throttling, approvals with audit trail, uploads and confirmations.',
    whenToUse: [
      'Intake, sign-up or request forms feeding the app',
      'Public registration that must resist spam',
      'Form submissions that start an approval or a notification'
    ],
    howToUse: [
      '1. Pick Google Forms or an HTML form per the decision table',
      '2. Validate on the server (Validate.gs) and throttle public endpoints',
      '3. Route submissions through Forms.gs or registrations.submit',
      '4. Confirm by email or WhatsApp; test with the multi-step form mockup'
    ],
    inputs: ['Fields and validation rules', 'Who may submit'],
    keyFiles: ['templates/modules/Forms.gs', 'mockups/forms/multi-step-form.html', 'recipes/27-forms-workflows.md'],
    quickAction: null,
    prompt: 'Build the [INTAKE] form flow with gas-forms-workflows: form technology choice, server validation, submission routing, confirmations and tests.'
  },
  {
    id: 'gas-frontend-quality',
    title: 'Frontend Error Prevention', badge: 'Quality',
    categories: ['development', 'production', 'edit_existing'],
    summary: 'The HtmlService error catalogue, the UI kit guards, client errors reported to the app log, and tools/page-check.mjs opening every page as each role at 1366 and 390 px.',
    whenToUse: [
      'A page shows errors or fails silently',
      'Before a release: every page, every role, phone width',
      'Reviewing pages written by someone else or by an AI'
    ],
    howToUse: [
      '1. Run node tools/page-check.mjs --project <app> --as owner,editor,viewer',
      '2. Fix script errors, failed calls, overflow, unlabeled inputs and broken text',
      '3. Keep UI.errors reporting on and read the client.error entries in the log',
      '4. Re-run until exit 0 at both widths, light and dark'
    ],
    inputs: ['App project folder', 'Roles to test as'],
    keyFiles: ['tools/page-check.mjs', 'mockups/shared/ui.js'],
    quickAction: null,
    prompt: 'Check and fix the pages of this app with gas-frontend-quality: run tools/page-check.mjs as each role at 1366 and 390 px, fix every finding, re-run to exit 0.'
  },
  {
    id: 'gas-image-urls',
    title: 'Pictures & Image URLs', badge: 'Images',
    categories: ['development'],
    summary: 'Upload a photo resized in the browser, store it in Drive, get a link and show it with UI.image; private pictures as app-image:<id>, public ones with anyone-with-link.',
    whenToUse: [
      'Product photos, avatars, logos or picture fields',
      'A link that must display on any page or in a PDF',
      'Deciding private versus public storage for pictures'
    ],
    howToUse: [
      '1. Decide where the picture lives (section 2)',
      '2. Upload through Images.gs and DriveFiles.gs with browser resizing',
      '3. Show with UI.image and UI.prepareImage',
      '4. Check the unverified items on a real account'
    ],
    inputs: ['Picture kinds and sizes', 'Public or private'],
    keyFiles: ['templates/modules/Images.gs', 'templates/integrations/DriveFiles.gs', 'recipes/36-images-and-photo-urls.md'],
    quickAction: null,
    prompt: 'Add pictures to [ENTITY] with gas-image-urls: browser-resized upload to Drive, stored link, UI.image rendering, private or public per the decision table.'
  },
  {
    id: 'gas-project-scaffolding',
    title: 'New Project Scaffolding', badge: 'Scaffold',
    categories: ['development', 'new_idea'],
    summary: 'Start a new project right: requirements, architecture choice (sidebar, web app, add-on, external backend), UI from the catalog, schema, kit templates, tests, first deployment.',
    whenToUse: [
      'A new app or automation that fits no blueprint',
      'Choosing between sidebar, dialog, web app or add-on',
      'Setting up tests and clasp from day one'
    ],
    howToUse: [
      '1. Ask at most five requirement questions',
      '2. Choose the architecture per section 2',
      '3. Pick the UI from the catalog and design Schemas.gs',
      '4. Copy templates/backend, add tests, deploy a first version'
    ],
    inputs: ['Purpose and users', 'Surface (Sheets, web, add-on)'],
    keyFiles: ['templates/backend/Config.gs', 'templates/data/Schemas.gs', 'PROJECT-STRUCTURE.md'],
    quickAction: null,
    prompt: 'Scaffold a new Apps Script project for [PURPOSE] with gas-project-scaffolding: requirements, architecture choice, catalog UI, Schemas.gs, kit templates, tests, first deployment.'
  },
  {
    id: 'gas-responsive-app-builder',
    title: 'Responsive App Builder', badge: 'Responsive',
    categories: ['development'],
    summary: 'Responsive HtmlService interfaces for desktop, laptop, tablet and phone: layout rules, navigation, tables, forms, dialogs, dashboards, touch and verification at 390 px.',
    whenToUse: [
      'A page breaks or scrolls sideways on a phone',
      'Designing layout and navigation for several screen sizes',
      'Reviewing cross-viewport defects'
    ],
    howToUse: [
      '1. Inspect the context (sidebar 300 px, dialog, web app)',
      '2. Reuse the ui.css tokens and layout utilities',
      '3. Apply the layout rules: stack, wrap, table-to-cards',
      '4. Verify with screenshots at 1366 and 390 px, light and dark'
    ],
    inputs: ['Pages to make responsive', 'Target widths'],
    keyFiles: ['mockups/shared/ui.css', 'templates/frontend/UiKit.html', 'tools/screenshot.mjs'],
    quickAction: null,
    prompt: 'Make [PAGE] responsive with gas-responsive-app-builder: kit layout rules and tokens, no horizontal scroll at 390 px, verified by screenshots at both widths and themes.'
  },
  {
    id: 'gas-user-accounts',
    title: 'Users, Roles & App Accounts', badge: 'Accounts',
    categories: ['development', 'sharable_template'],
    summary: 'Add people and choose the sign-in: Google accounts, or app accounts with login ID and password (PBKDF2, sessions, lockout, reset codes), roles in _Users, matching access setting.',
    whenToUse: [
      'Portals for people without Google accounts',
      'User management with roles and activation',
      'Password sign-in with sessions and lockout'
    ],
    howToUse: [
      '1. Choose the sign-in mode (section 1) and the web app access setting',
      '2. Manage roles in _Users through People.gs',
      '3. Enable Accounts.gs in the documented order',
      '4. Use the AppShell.html sign-in gate; test lockout and reset'
    ],
    inputs: ['Who signs in and how', 'Roles'],
    keyFiles: ['templates/modules/Accounts.gs', 'templates/modules/People.gs', 'templates/frontend/AppShell.html', 'recipes/31-password-sign-in.md'],
    quickAction: null,
    prompt: 'Add users and sign-in with gas-user-accounts: [GOOGLE OR APP ACCOUNTS], roles in _Users, Accounts.gs sessions and lockout, AppShell sign-in gate, with tests.'
  },
  {
    id: 'gas-workspace-addons',
    title: 'Workspace Add-ons (Card Service)', badge: 'Add-on',
    categories: ['development'],
    summary: 'Card Service add-ons inside Gmail, Calendar, Drive, Docs, Sheets and Slides, driven by homepage and contextual triggers in the addOns manifest.',
    whenToUse: [
      'The app must live in a host app side panel',
      'Context from the open email, event or file drives the UI',
      'Workspace Studio steps or starters'
    ],
    howToUse: [
      '1. Confirm an add-on is the right shape (section 1)',
      '2. Declare the triggers in appsscript.json addOns',
      '3. Return cards from the trigger functions and reuse the api() routes',
      '4. Test in each host app and verify the limits'
    ],
    inputs: ['Host apps', 'Context needed from the host'],
    keyFiles: ['templates/integrations/StudioSteps.gs', 'templates/integrations/StudioStarters.gs', 'templates/studio/manifest-fragment.json'],
    quickAction: null,
    prompt: 'Build a Workspace add-on with gas-workspace-addons for [HOST APP]: manifest triggers, Card Service UI, kit backend reuse, tested in the host.'
  },
  {
    id: 'gas-marketing-content-planner',
    title: 'Marketing Content Planner', badge: 'Marketing',
    categories: ['development', 'template_dummy'],
    summary: 'Content calendar (Idea, Draft, Approved, Published), leads-by-source rollup and campaign budget with cost per lead. Tracking, not publishing or attribution.',
    whenToUse: [
      'Planning posts and emails across channels with an approval step',
      'Seeing which source brings leads next to the campaign spend',
      'A small team that needs one shared calendar and status board'
    ],
    howToUse: [
      '1. Add the ContentItems and Campaigns tables and tag Customers.source',
      '2. Routes: content.list, content.setStatus, content.calendar, leads.bySource, campaigns.costPerLead',
      '3. Calendar and board pages from the mockups; a dashboard for the rollup',
      '4. Keep publishing manual, label correlation honestly, seed demo rows'
    ],
    inputs: ['Channels and statuses', 'Campaign budgets by month'],
    keyFiles: ['templates/modules/Campaigns.gs', 'templates/modules/Analytics.gs', 'templates/data/AppRoutes.gs', 'mockups/calendars/calendar-scheduler.html', 'mockups/automation/campaign-manager.html', 'recipes/23-charts-dashboards.md'],
    quickAction: null,
    prompt: 'Build a marketing content planner with gas-marketing-content-planner: ContentItems calendar with approvals, leads-by-source rollup, campaign cost per lead, demo seed, with tests.'
  },
  {
    id: 'gas-production-readiness',
    title: 'Production Readiness Audit', badge: 'Pre-flight',
    categories: ['production'],
    summary: 'Verify tests, security rules, error handling, quotas, and browser compatibility before launch.',
    whenToUse: [
      'Preparing to deploy an app to external business users or clients',
      'Validating that all mock data has been removed and real secrets are stored',
      'Checking mobile responsiveness and absence of console errors'
    ],
    howToUse: [
      '1. Run static checks and automated test suites',
      '2. Execute tools/page-check.mjs across all roles (owner, editor, viewer)',
      '3. Inspect live deployment with tools/live-check.mjs',
      '4. Verify Drive container file is set to ANYONE_WITH_LINK, VIEW'
    ],
    inputs: ['Web app deployment URL', 'Test logs', 'Script Properties verification'],
    keyFiles: ['tools/live-check.mjs', 'tools/gas-local.mjs', 'tools/page-check.mjs', 'tools/security-scan.mjs'],
    quickAction: 'runPreflightCheck',
    prompt: 'Perform a comprehensive Production Readiness audit on this Google Apps Script project using gas-production-readiness. Inspect security, quotas, error boundaries, and multi-account permissions.'
  },
  {
    id: 'gas-web-app-access',
    title: 'Multi-Account Browser Resilience', badge: 'Access Fix',
    categories: ['production'],
    summary: 'Fix "Sorry, unable to open the file" errors, Google Drive container ACL, and ?authuser=0 issues.',
    whenToUse: [
      'Users complain that web app links fail when they have multiple Google accounts logged in',
      'Redirect loops occur on /exec URLs',
      'Sandboxed iframes fail to authenticate third-party cookies'
    ],
    howToUse: [
      '1. Set spreadsheet container sharing to: Anyone with link can VIEW',
      '2. Clean URLs to strip /u/N/ and authuser parameter leaks',
      '3. Implement in-sheet modal dialogs for 100% auth cookie immunity',
      '4. Ensure doGet(e) returns in <50ms without write locks'
    ],
    inputs: ['Container spreadsheet ID', 'Deployment link', 'Sharing settings'],
    keyFiles: ['templates/backend/WebApp.gs', 'tools/live-check.mjs', 'recipes/21-deploy-version-maintain.md'],
    quickAction: 'syncAppIds',
    prompt: 'Harden this Google Apps Script web app against multi-account browser conflicts following gas-web-app-access. Verify container file ACLs, strip session indexes from URLs, and optimize doGet.'
  },
  {
    id: 'gas-security-review',
    title: 'OWASP Security Review', badge: 'Security',
    categories: ['production'],
    summary: 'Audit code against OWASP Top 10:2025 (access control, injection, SSRF, secrets).',
    whenToUse: [
      'Reviewing AI-generated Apps Script code for security vulnerabilities',
      'Checking for formula injection (=+ - @), XSS, or hardcoded API keys',
      'Auditing permission enforcement on server routes'
    ],
    howToUse: [
      '1. Run tools/security-scan.mjs over the codebase',
      '2. Verify all writes go through sanitizeCellValue_ and safe locks',
      '3. Ensure all public functions enforce Auth.context() roles',
      '4. Confirm zero secrets are committed to git'
    ],
    inputs: ['Codebase files', 'owasp-2025-checklist.md', 'Script properties list'],
    keyFiles: ['skills/gas-security-review/owasp-2025-checklist.md', 'tools/security-scan.mjs'],
    quickAction: null,
    prompt: 'Run a strict OWASP Top 10:2025 security review on this Google Apps Script codebase using gas-security-review. Check for formula injection, unescaped HTML, broken access control, and credential leaks.'
  },
  {
    id: 'gas-clasp',
    title: 'Clasp 3.x & CI/CD', badge: 'DevOps',
    categories: ['production'],
    summary: 'Local development with clasp 3.x, Git versioning, .claspignore, and automated pushes.',
    whenToUse: [
      'Developing Apps Script locally in VS Code or Cursor',
      'Setting up GitHub Actions CI/CD to push code to Google projects',
      'Managing multiple deployment targets (DEV vs LIVE)'
    ],
    howToUse: [
      '1. Install clasp: npm install -g @google/clasp',
      '2. Sign in with clasp login and configure .clasp.json',
      '3. Maintain strict .claspignore to prevent committing build artifacts',
      '4. Deploy semantic versions via clasp version and clasp deploy'
    ],
    inputs: ['.clasp.json', 'appsscript.json', 'Deployment IDs'],
    keyFiles: ['recipes/21-deploy-version-maintain.md', 'tools/deploy-app.mjs'],
    quickAction: null,
    prompt: 'Configure clasp 3.x and local deployment automation for this Apps Script project following gas-clasp. Set up .claspignore, appsscript.json scopes, and deployment commands.'
  },
  {
    id: 'gas-encrypted-vault',
    title: 'Encrypted Secret & Password Vault', badge: 'Security Vault',
    categories: ['production', 'sharable_template'],
    summary: 'AES-256 encrypted in-sheet secret storage, PBKDF2 key derivation, granular RBAC, and Drive backups.',
    whenToUse: [
      'Storing company credentials, client passwords, and API keys securely in Google Sheets',
      'Enforcing department and role-based decryption with immediate access revocation',
      'Maintaining an immutable append-only audit log with secrets redacted'
    ],
    howToUse: [
      '1. Derive 256-bit AES key and MAC key using PBKDF2-HMAC-SHA256 (Utilities.computeHmacSha256Signature)',
      '2. Encrypt plaintext secrets using AES-256-CBC and compute HMAC-SHA256 MAC',
      '3. Enforce granular permissions: Super Admin, Dept Admin, Member, Auditor',
      '4. Implement auto-clearing clipboard and 15s reveal countdown on client'
    ],
    inputs: ['Master passphrase / derived key', 'Department hierarchy', 'Audit log schema'],
    keyFiles: ['recipes/42-encrypted-in-sheet-secret-vault.md', 'mockups/business/encrypted-vault.html', 'sharable-app-templates/examples/day-03-client-vault-locker/'],
    quickAction: null,
    prompt: 'Design an AES-256 encrypted secret and password vault in Google Apps Script using gas-encrypted-vault. Ensure Encrypt-then-MAC integrity, granular role gates, immutable audit logs with redacted secrets, and automated Drive backups.'
  },
  {
    id: 'gas-client-onboarding-and-release',
    title: 'Client Onboarding & Release Pipeline', badge: 'Client Ops',
    categories: ['production', 'portfolio'],
    summary: '10 golden rules of credential governance, 4-tier environments (DEV/DEMO/LIVE/TEMPLATE), and handover SOPs.',
    whenToUse: [
      'Onboarding new client Google accounts without asking for their Google passwords',
      'Managing deployment releases across DEV, DEMO, LIVE, and TEMPLATE tiers',
      'Conducting clean project handover and stripping developer access'
    ],
    howToUse: [
      '1. Request client create TEST and LIVE sheets and share as Editor (never ask for Google passwords)',
      '2. Store runtime API keys in client Script Properties and deploy tokens in GitHub secrets',
      '3. Package release bundles and update client deployment repos with update-core.mjs',
      '4. Enforce mandatory client sign-off via RELEASE_APPROVAL.json before production deployment'
    ],
    inputs: ['Client Script IDs', 'ACCESS_REGISTER.json', 'RELEASE_APPROVAL.json'],
    keyFiles: ['tools/deploy-app.mjs', 'recipes/21-deploy-version-maintain.md', 'PROJECT-STRUCTURE.md'],
    quickAction: null,
    prompt: 'Set up client onboarding, credential governance, and multi-tier release pipeline following gas-client-onboarding-and-release. Ensure least privilege, Script Properties isolation, and formal approval gates.'
  },
  {
    id: 'gas-saas-billing-and-subscriptions',
    title: 'SaaS Billing & Subscriptions', badge: 'SaaS Ops',
    categories: ['production', 'sharable_template'],
    summary: 'Subscription lifecycle state machine (TRIAL → ACTIVE → PAST_DUE → SUSPENDED), seat limits, feature entitlements, 7-day grace periods, and payment webhook sync.',
    whenToUse: [
      'Building SaaS products, paid tools, or membership portals in Google Apps Script',
      'Enforcing plan-based feature gates, seat limits, and usage quotas',
      'Handling Stripe/Razorpay subscription webhooks and automated renewal dunning'
    ],
    howToUse: [
      '1. Define subscription state machine (TRIAL, ACTIVE, PAST_DUE, SUSPENDED, CANCELLED)',
      '2. Implement daily sweep trigger atHour(8) to flag expiring accounts and send dunning notices',
      '3. Enforce 7-day grace period before transitioning to SUSPENDED',
      '4. Process payment gateway webhooks in doPost(e) under LockService to reconcile invoices'
    ],
    inputs: ['Subscription plans matrix', 'Payment gateway webhook secrets', 'Tenant registry schema'],
    keyFiles: ['templates/modules/Payments.gs', 'templates/backend/Jobs.gs', 'recipes/13-webhook-ingestion.md', 'recipes/18-job-status-tracking.md'],
    quickAction: null,
    prompt: 'Implement a SaaS subscription lifecycle and recurring billing engine in Google Apps Script using gas-saas-billing-and-subscriptions. Build state transitions, 7-day grace period dunning, seat cap enforcement, and payment webhook reconciliation.'
  },
  {
    id: 'gas-auth-security',
    title: 'Auth, Roles & Secrets', badge: 'Security',
    categories: ['production', 'development'],
    summary: 'Identity per deployment type, server-side roles and row-level access, minimal scopes, secrets in Script Properties, XSS, formula and CSV injection defences, log hygiene.',
    whenToUse: [
      'Deciding who the script runs as and what Session returns on each surface',
      'Enforcing roles and row ownership on the server, not in the UI',
      'Reviewing a project for injection, secret leaks or over-broad scopes'
    ],
    howToUse: [
      '1. Map identity: execute-as, access setting and Session.getActiveUser() behaviour',
      '2. Put every check in Auth.context() and Auth.require() inside api()',
      '3. Store secrets with getSecret_(), never in code or logs',
      '4. Escape output, sanitize cell values and run the security review checklist'
    ],
    inputs: ['Deployment type (sidebar, web app, add-on)', 'Roles and row-ownership rules'],
    keyFiles: ['templates/backend/Auth.gs', 'templates/backend/Validate.gs', 'recipes/24-auth-roles-row-security.md'],
    quickAction: null,
    prompt: 'Review and harden this Apps Script project with gas-auth-security: identity, server-side roles, row-level access, scopes, secrets and injection defences; list findings with fixes.'
  },
  {
    id: 'gas-automated-reporting',
    title: 'Automated Business Reports', badge: 'Reporting',
    categories: ['production', 'solo_dev'],
    summary: 'Scheduled daily, weekly or monthly reports: deterministic KPIs, period comparisons, Docs, Sheets or PDF output, email delivery, checkpointed jobs and delivery logs.',
    whenToUse: [
      'A report must arrive on a schedule without anyone opening the app',
      'KPIs need period-over-period comparison and a reproducible definition',
      'PDF or Doc output archived in Drive and emailed to a list'
    ],
    howToUse: [
      '1. Define metrics in Analytics.gs with fixed formulas and time zone rules',
      '2. Render through Reports.gs and PdfEngine.gs',
      '3. Run as a checkpointed job from a time trigger and log each delivery',
      '4. Test the metrics on fixtures before scheduling'
    ],
    inputs: ['Metric definitions', 'Schedule and recipients'],
    keyFiles: ['templates/modules/Analytics.gs', 'templates/integrations/Reports.gs', 'templates/integrations/PdfEngine.gs', 'recipes/15-pdf-reports.md'],
    quickAction: null,
    prompt: 'Create a scheduled [DAILY / WEEKLY] report with gas-automated-reporting: deterministic KPIs in Analytics.gs, PDF via PdfEngine.gs, email delivery from a checkpointed job, with tests.'
  },
  {
    id: 'gas-deployment-maintenance',
    title: 'Deploy, Version & Maintain', badge: 'Release',
    categories: ['production'],
    summary: 'clasp v3 with git, versions versus deployments (one /exec URL), execute-as and access settings, properties and triggers per environment, rollback, ownership hand-over, maintenance calendar.',
    whenToUse: [
      'Releasing a change without changing the /exec URL',
      'Setting up DEV and LIVE projects with their own properties and triggers',
      'Rolling back, transferring ownership or planning upkeep'
    ],
    howToUse: [
      '1. Push with clasp and create a new version on the existing deployment',
      '2. Document per-environment Script Properties and trigger owners',
      '3. Smoke-test with tools/live-check.mjs and keep the previous version for rollback',
      '4. Follow the maintenance calendar and the release README template'
    ],
    inputs: ['Target environment', 'Who owns the triggers and the deployment'],
    keyFiles: ['tools/deploy-app.mjs', 'tools/live-check.mjs', 'recipes/21-deploy-version-maintain.md'],
    quickAction: null,
    prompt: 'Plan and execute the release with gas-deployment-maintenance: clasp push, new version on the existing deployment, properties and triggers per environment, rollback path, live-check.'
  },
  {
    id: 'gas-google-sites',
    title: 'Deploy & Embed on Google Sites', badge: 'Google Sites',
    categories: ['production', 'development'],
    summary: 'Deploy and embed Apps Script web apps on modern Google Sites (/exec, ALLOW_EMBED / XFrameOptionsMode.ALLOWALL, Insert > Embed & Full page embed, custom domains, access matching, clickjacking safety).',
    whenToUse: [
      'Hosting or embedding an Apps Script web app inside a Google Site or custom domain',
      'Fixing blank or refused-to-connect iframes in Google Sites (XFrameOptionsMode.ALLOWALL)',
      'Checking why Classic Sites Data API or SitesApp cannot edit modern Google Sites'
    ],
    howToUse: [
      '1. Enable ALLOW_EMBED (APP.ALLOW_EMBED in Config.gs or Script Property ALLOW_EMBED=true) and keep doGet read-only',
      '2. Deploy as a Web App (same /exec URL across versions) matching Site visibility (Public vs Restricted)',
      '3. In Google Sites use Insert > Embed > By URL or Pages > Full page embed with the /exec URL, then Publish',
      '4. Optionally set WEB_APP_URL to the Google Site URL and add clickjacking confirmations on api() routes'
    ],
    inputs: ['Canonical /exec URL', 'Google Site URL / visibility (Public or Restricted)', 'Required access mode'],
    keyFiles: ['templates/backend/WebApp.gs', 'templates/backend/Config.gs', 'tools/live-check.mjs', 'research/sources.md'],
    quickAction: null,
    prompt: 'Prepare and deploy this Apps Script web app for embedding on a Google Site using gas-google-sites: enable ALLOW_EMBED safely, match deployment access to Google Sites visibility, avoid google.script.history and _top traps, and provide embed and verification steps.'
  },
  {
    id: 'gas-performance-quotas',
    title: 'Performance & Quotas', badge: 'Performance',
    categories: ['production', 'edit_existing'],
    summary: 'Per-call cost model, batched Sheets I/O, caching, fetchAll, lock and flush misuse, checkpointed jobs, current quota numbers and the error messages they produce.',
    whenToUse: [
      '"Exceeded maximum execution time" or "service invoked too many times"',
      'A page or trigger got slow as data grew',
      'Budgeting a feature against daily quotas'
    ],
    howToUse: [
      '1. Measure with timings in Log.gs and find the loop doing per-cell I/O',
      '2. Batch reads and writes; cache with CacheService',
      '3. Split long work into Jobs.gs steps',
      '4. Re-check against the numbers in research/limitations.md'
    ],
    inputs: ['Slow function or error text', 'Data volume'],
    keyFiles: ['research/limitations.md', 'templates/backend/Log.gs', 'templates/backend/Jobs.gs'],
    quickAction: null,
    prompt: 'Diagnose and fix the slowness or quota error in [FUNCTION] with gas-performance-quotas: measure, batch I/O, cache, checkpoint long work, verify against the limits table.'
  },
  {
    id: 'gas-testing-debugging',
    title: 'Testing & Debugging', badge: 'Tests',
    categories: ['production', 'development'],
    summary: 'Node tests of .gs files on in-memory fakes (load order, Sheets, locks, triggers, UrlFetch), headless browser checks, in-editor smoke tests, logs, the debugger and common errors.',
    whenToUse: [
      'Writing tests for server modules without a Google account',
      'Tracking down an Apps Script error message',
      'Sandboxing edge cases and fault injection before a pilot'
    ],
    howToUse: [
      '1. Load the .gs files with tests/lib/load-gs.mjs on the fakes',
      '2. Test routes through api() as each role',
      '3. Use tools/sandbox.mjs for fault injection and edge cases',
      '4. Check UIs headless; read the execution logs for the rest'
    ],
    inputs: ['Module or bug to test', 'Roles involved'],
    keyFiles: ['tests/lib/load-gs.mjs', 'tools/sandbox.mjs', 'recipes/20-testing.md'],
    quickAction: null,
    prompt: 'Write tests for [MODULE] with gas-testing-debugging: load-gs fakes, api() as each role, edge cases via tools/sandbox.mjs, and a headless check of the page.'
  },
  {
    id: 'gas-workspace-admin',
    title: 'Workspace Admin (Admin SDK)', badge: 'Admin',
    categories: ['production'],
    summary: 'Admin SDK Directory (users, groups, org units, aliases) and Reports (login, usage, audit) automation run from an admin account.',
    whenToUse: [
      'Provisioning and offboarding users or groups',
      'Domain-wide usage or audit reports',
      'Group membership kept in sync with a sheet'
    ],
    howToUse: [
      '1. Enable the AdminDirectory and AdminReports advanced services',
      '2. Run as an admin with the least scopes',
      '3. Batch the operations with a dry run and logs',
      '4. Verify the limits before scheduling'
    ],
    inputs: ['Admin account', 'Operations and scope'],
    keyFiles: ['catalog/src/docs.mjs'],
    quickAction: null,
    prompt: 'Automate [ADMIN TASK] with gas-workspace-admin: Admin SDK Directory or Reports, least-privilege scopes, dry run, logs and limits.'
  },
  {
    id: 'gas-app-blueprints',
    title: '10 Kit Blueprints', badge: 'Blueprints',
    categories: ['template_dummy', 'new_idea'],
    summary: 'Generate fully functional Apps Script applications from 10 proven domain blueprints.',
    whenToUse: [
      'Building common business apps: CRM, Invoicing, Coaching Academy, Booking, Inventory',
      'Needing a fully working starter app with pre-seeded sample data',
      'Evaluating architectural patterns with zero setup'
    ],
    howToUse: [
      '1. Run node tools/create-app.mjs --blueprint <type> --name "<App Name>"',
      '2. Inspect generated src/Code.gs, Index.html, and Schemas.gs',
      '3. Run setupDatabase() to generate sample rows automatically',
      '4. Launch local preview with node tools/gas-local.mjs serve'
    ],
    inputs: ['Blueprint selection (sales-crm, quote-invoice, etc.)', 'App title'],
    keyFiles: ['tools/create-app.mjs', 'templates/data/SampleRows.gs', 'recipes/32-new-app-from-blueprint.md'],
    quickAction: 'openAppMaker',
    prompt: 'Scaffold a complete Google Apps Script application using gas-app-blueprints for [APP_NAME] based on the [BLUEPRINT_NAME] blueprint. Pre-seed with realistic dummy data for testing.'
  },
  {
    id: 'gas-sales-crm-templates',
    title: 'Sales CRM & Pipeline', badge: 'CRM Template',
    categories: ['template_dummy'],
    summary: 'Sales CRM with lead intake deduplication, Kanban deal flow, and dummy lead records.',
    whenToUse: [
      'Building a lead tracking and B2B sales pipeline application',
      'Calculating weighted revenue forecasts across deal stages',
      'Demonstrating CRM flows to clients with realistic sample data'
    ],
    howToUse: [
      '1. Scaffold sales-crm blueprint',
      '2. Verify Leads and Deals schemas with stage dropdowns',
      '3. Review sample demo data (5-10 pre-loaded leads and interactions)',
      '4. Customize deal stages in Settings'
    ],
    inputs: ['Lead stages', 'Custom lead fields', 'Follow-up reminder triggers'],
    keyFiles: ['mockups/crm/crm-pipeline.html', 'recipes/02-schema-driven-crud.md', 'recipes/11-trigger-management.md'],
    quickAction: null,
    prompt: 'Implement a Sales CRM template in Google Apps Script using gas-sales-crm-templates. Include lead deduplication, stage pipeline visualization, and realistic sample dummy records.'
  },
  {
    id: 'gas-booking-calendar-templates',
    title: 'Appointment Scheduling', badge: 'Booking Template',
    categories: ['template_dummy'],
    summary: 'Self-service calendar booking with live slot math, buffer times, and Google Meet sync.',
    whenToUse: [
      'Creating online booking systems for consultants, clinics, or coaches',
      'Syncing client appointments to Google Calendar without double-bookings',
      'Providing sample services, staff members, and pre-booked slots'
    ],
    howToUse: [
      '1. Configure Services and Staff availability tables',
      '2. Run slot calculation engine against Google Calendar events',
      '3. Pre-seed demo services (30 min discovery, 60 min review)',
      '4. Send automated Google Meet link invitations on booking'
    ],
    inputs: ['Service duration', 'Buffer time', 'Calendar ID'],
    keyFiles: ['templates/sharable-app-templates/core/CalendarBookingEngine.gs', 'templates/integrations/CalendarSync.gs', 'recipes/26-calendar-booking.md'],
    quickAction: null,
    prompt: 'Create an Appointment Booking system in Google Apps Script with gas-booking-calendar-templates. Include real-time slot calculation, Google Calendar & Meet integration, and dummy sample data.'
  },
  {
    id: 'gas-business-expense-templates',
    title: 'Expense Tracker & GST', badge: 'Finance Template',
    categories: ['template_dummy'],
    summary: 'Expense management with GST 2.0 multi-slab tax calculation and ITC analyzer.',
    whenToUse: [
      'Tracking corporate expenses, tax invoices, and vendor receipts',
      'Calculating GST tax splits (CGST/SGST vs IGST) from vendor GSTINs',
      'Pre-populating demo expense categories and sample vendor receipts'
    ],
    howToUse: [
      '1. Setup Expenses and Vendors tables with tax rate slabs',
      '2. Auto-detect tax type based on vendor state code vs company state code',
      '3. Generate itemized expense reports with Drive receipt attachments',
      '4. Review synthetic sample claims and vendor memory'
    ],
    inputs: ['Company GSTIN/Tax ID', 'Expense category taxonomy', 'Receipt upload folder'],
    keyFiles: ['sharable-app-templates/examples/day-02-expense-tracker/', 'recipes/02-schema-driven-crud.md'],
    quickAction: null,
    prompt: 'Build a Business Expense Tracker in Google Apps Script using gas-business-expense-templates. Include GST 2.0 multi-slab math, receipt attachment URLs, and sample dummy expense data.'
  },
  {
    id: 'gas-approval-workflow-templates',
    title: 'Approval Workflow Templates', badge: 'Template',
    categories: ['template_dummy', 'development'],
    summary: 'Multi-step approval state machine with one-click HMAC-signed email actions, an audit ledger, balance deduction and escalation triggers.',
    whenToUse: [
      'Leave, purchase, expense or content approvals with several approver tiers',
      'Approvers who decide from an email link without opening the app',
      'An audit trail and escalation of stale requests'
    ],
    howToUse: [
      '1. Copy ApprovalEngine.gs and define the states and allowed transitions',
      '2. Generate signed action links (HMAC token with expiry) and verify them in doGet',
      '3. Write every decision to the audit ledger under lock',
      '4. Install the escalation trigger and seed sample requests for the demo'
    ],
    inputs: ['Request types and approver tiers', 'Escalation deadlines'],
    keyFiles: ['templates/sharable-app-templates/core/ApprovalEngine.gs', 'mockups/business/approval-workflow.html', 'recipes/27-forms-workflows.md'],
    quickAction: null,
    prompt: 'Build an approval workflow with gas-approval-workflow-templates for [REQUEST TYPE]: state machine, HMAC email action links, audit ledger and escalation trigger, with sample data.'
  },
  {
    id: 'gas-doc-merge-templates',
    title: 'Docs & Slides Merge Templates', badge: 'Template',
    categories: ['template_dummy', 'solo_dev'],
    summary: 'Merge Sheet rows into Docs and Slides templates with {{Placeholders}}, batch PDF conversion, Drive folder organisation and Gmail delivery.',
    whenToUse: [
      'Certificates, contracts, letters or invoices generated from rows',
      'Hundreds of PDFs that must resume after the execution limit',
      'Delivering generated files by email automatically'
    ],
    howToUse: [
      '1. Copy DocMergeEngine.gs and prepare a Doc or Slides template with placeholders',
      '2. Map columns to placeholders with formatters for dates and money',
      '3. Run the merge as a resumable batch and store the PDFs in a dated folder',
      '4. Email within MailApp quotas; seed sample rows for demos'
    ],
    inputs: ['Template document ID', 'Column-to-placeholder map'],
    keyFiles: ['templates/sharable-app-templates/core/DocMergeEngine.gs', 'recipes/15-pdf-reports.md'],
    quickAction: null,
    prompt: 'Generate [DOCUMENT TYPE] from Sheet rows with gas-doc-merge-templates: DocMergeEngine.gs, placeholders, resumable batch PDFs in Drive, email delivery, sample data.'
  },
  {
    id: 'gas-offline-sync-templates',
    title: 'Offline-First Sync Templates', badge: 'Template',
    categories: ['template_dummy', 'development'],
    summary: 'Dual-storage offline-first templates: a browser mutation queue, status pills (Synced, Syncing, Not synced), a 30 s retry loop, UUID conflict rules and batch flush under lock.',
    whenToUse: [
      'Field staff with unreliable connectivity',
      'Forms that must keep working when the server call fails',
      'Batch syncing of queued changes without duplicates'
    ],
    howToUse: [
      '1. Include OfflineQueue.html and enqueue mutations with UUIDs',
      '2. Show the connection pill and retry every 30 s',
      '3. Flush batches to a server route under Db.withLock_',
      '4. Apply the conflict rules and seed sample queued items for the demo'
    ],
    inputs: ['Entities edited offline', 'Conflict policy'],
    keyFiles: ['templates/sharable-app-templates/core/OfflineQueue.html', 'recipes/09-locks-concurrency.md'],
    quickAction: null,
    prompt: 'Make [FEATURE] offline-first with gas-offline-sync-templates: OfflineQueue.html mutation queue, status pill, batch flush route under lock, conflict rules, sample data.'
  },
  {
    id: 'gas-sharable-app-templates',
    title: '1-Click Sharable Templates', badge: 'Distribution',
    categories: ['sharable_template', 'template_dummy'],
    summary: 'Distributable templates with 1-click /copy links, auto-setup, and welcome onboarding.',
    whenToUse: [
      'Distributing Google Apps Script products to customers via "Make a copy" links',
      'Ensuring copied spreadsheets automatically detect their new Sheet ID and Script ID',
      'Providing an embedded user onboarding guide (usersetup.html)'
    ],
    howToUse: [
      '1. Build app in a clean master container spreadsheet',
      '2. Transform spreadsheet edit link into /copy distribution link',
      '3. Include proactive ID auto-pinning in getSpreadsheet_()',
      '4. Deliver with step-by-step welcome dialog for first-time owners'
    ],
    inputs: ['Master spreadsheet ID', 'Distribution URL', 'Welcome guide steps'],
    keyFiles: ['sharable-app-templates/README.md', 'sharable-app-templates/core/AppBootstrapper.gs', 'sharable-app-templates/tools/'],
    quickAction: 'copyShareLink',
    prompt: 'Package this Google Apps Script application into a 1-click sharable template following gas-sharable-app-templates. Ensure dynamic ID discovery, /copy link generation, and zero-config onboarding.'
  },
  {
    id: 'gas-company-setup-wizard',
    title: 'Company Setup Wizard', badge: 'Setup Wizard',
    categories: ['sharable_template'],
    summary: 'Decoupled in-sheet company configuration dialog, Drive CDN photo maker, and PDF footer icons.',
    whenToUse: [
      'Allowing clients to brand their app (logo, favicon, owner details, tax/banking) without touching code',
      'Generating permanent Google Drive CDN URLs for uploaded logos and banners',
      'Applying dual setup presets (Global / Multi-Currency vs Selected Country e.g. India, US, UK)'
    ],
    howToUse: [
      '1. Call CompanySetup.openSetupDialog() from spreadsheet menu',
      '2. Upload brand photos via built-in Drive CDN photo maker',
      '3. Configure owner profile, social links, tax IDs, and date formats',
      '4. Click Save Settings to persist into Script Properties'
    ],
    inputs: ['Company name', 'Logo/Banner file', 'Tax details', 'Social links'],
    keyFiles: ['templates/sharable-app-templates/core/CompanySetup.gs', 'templates/sharable-app-templates/core/CompanySetup.html', 'recipes/30-company-branding.md'],
    quickAction: 'openCompanySetup',
    prompt: 'Integrate the Company Setup Wizard into this Google Apps Script project using gas-company-setup-wizard. Decouple setup into CompanySetup.gs and CompanySetup.html with Drive CDN photo hosting.'
  },
  {
    id: 'gas-app-branding',
    title: 'White-Label Branding', badge: 'Branding',
    categories: ['sharable_template'],
    summary: 'Dynamic branding engine: logo, theme colors, invoice prefixes, and regional currency.',
    whenToUse: [
      'Applying custom client themes without modifying HTML templates',
      'Enforcing 4.5:1 accessible color contrast across light and dark modes',
      'Injecting dynamic company branding into PDF invoices and email headers'
    ],
    howToUse: [
      '1. Read brand settings via Branding.get()',
      '2. Override default tokens in CSS via UI.brand in UiKit.html',
      '3. Format money via Branding.currency() and dates via Branding.date()',
      '4. Invalidate brand cache upon settings update'
    ],
    inputs: ['Brand primary color', 'Company logo URL', 'Currency code (INR, USD, EUR)'],
    keyFiles: ['templates/backend/Branding.gs', 'templates/modules/Settings.gs', 'recipes/30-company-branding.md'],
    quickAction: 'openCompanySetup',
    prompt: 'Implement dynamic white-label branding in this Apps Script project using gas-app-branding. Wire Branding.gs to provide logo, theme tokens, and regional formatting across all pages.'
  },
  {
    id: 'gas-template-forms',
    title: 'Template-Driven Google Forms', badge: 'Forms',
    categories: ['sharable_template', 'development'],
    summary: 'Generate and sync Google Forms from WhatsApp and email template variables, map variable types to questions, self-heal broken forms and dispatch on submit.',
    whenToUse: [
      'Message templates whose variables must be collected by a form',
      'Forms that break when someone edits them by hand',
      'Submissions that must trigger a message immediately'
    ],
    howToUse: [
      '1. Parse the template variables and map types to question kinds',
      '2. Generate the form with FormApp and store the item IDs',
      '3. Run the repair pass to restore missing items without data loss',
      '4. Wire onFormSubmit to the messaging route'
    ],
    inputs: ['Template texts with variables', 'Submit action'],
    keyFiles: ['templates/integrations/FormsBridge.gs', 'recipes/27-forms-workflows.md'],
    quickAction: null,
    prompt: 'Generate self-healing Google Forms from [TEMPLATES] with gas-template-forms: variable-to-question mapping, item ID tracking, repair pass, on-submit dispatch.'
  },
  {
    id: 'gas-portfolio-manager',
    title: 'Portfolio Manager', badge: 'Factory Ops',
    categories: ['portfolio'],
    summary: 'Manage, audit, sync, and deploy a fleet of Apps Script apps with shared framework modules.',
    whenToUse: [
      'Managing 5-20 Apps Script apps in a centralized monorepo (like AKcelerateHQ)',
      'Propagating framework fixes across all apps with npm run shared:sync',
      'Tracking release targets (DEV, DEMO, LIVE, TEMPLATE) in deployment/manifests/apps.json'
    ],
    howToUse: [
      '1. Structure workspace: apps/<slug>/, shared/kit/core/, deployment/',
      '2. Edit core framework modules in shared/ once, then sync to apps',
      '3. Run npm run validate to detect parity drift and uncommitted secrets',
      '4. Package client delivery bundles from clients/client-template/'
    ],
    inputs: ['apps.json manifest', 'shared/kit/core/ modules', 'Client templates'],
    keyFiles: ['tools/create-app.mjs', 'PROJECT-STRUCTURE.md', 'tools/deploy-app.mjs'],
    quickAction: null,
    prompt: 'Organize and manage multiple Google Apps Script applications following gas-portfolio-manager. Set up shared framework synchronization, manifest tracking, and client onboarding templates.'
  },
  {
    id: 'gas-project-audit',
    title: 'Project Health Audit', badge: 'Audit & Health',
    categories: ['portfolio', 'edit_existing', 'reverse_engineering'],
    summary: 'Comprehensive audit of existing projects: dead code, lock safety, quotas, and test suites.',
    whenToUse: [
      'Inheriting an unfamiliar Apps Script codebase before making changes',
      'Diagnosing recurring performance slowdowns or lock collisions',
      'Benchmarking test coverage and security hygiene across portfolio apps'
    ],
    howToUse: [
      '1. Check project structure against PROJECT-STRUCTURE.md',
      '2. Run static heuristic checks for top-level cross-file references',
      '3. Evaluate batch I/O efficiency and formula injection vulnerabilities',
      '4. Produce structured audit report with prioritized recommendations'
    ],
    inputs: ['Codebase directory', 'audit-checklist.md', 'Execution logs'],
    keyFiles: ['skills/gas-project-audit/audit-checklist.md', 'tools/security-scan.mjs', 'tools/understand-project.mjs'],
    quickAction: null,
    prompt: 'Perform an exhaustive codebase audit on this Apps Script project using gas-project-audit. Check for lock safety, batch I/O compliance, error handling, and test coverage.'
  },
  {
    id: 'gas-fleet-app-migration',
    title: 'Fleet App Migration', badge: 'Monorepo SOP',
    categories: ['portfolio', 'edit_existing', 'reverse_engineering'],
    summary: '7-phase migration of standalone Apps Script projects into monorepos with provenance tracking.',
    whenToUse: [
      'Migrating standalone Apps Script repositories or legacy client scripts into apps/<slug>/',
      'Conducting deep security and PII sweeps before merging external code into the fleet',
      'Preserving provenance and test baselines without disturbing LIVE production projects'
    ],
    howToUse: [
      '1. Execute Phase 1 source inventory and baseline test execution',
      '2. Create external git bundle backup and freeze production commits',
      '3. Scan full history for credentials and replace customer records with synthetic fixtures',
      '4. Restructure into apps/<slug>/ standard layout and link shared/kit/core/ modules'
    ],
    inputs: ['Standalone repo clone', 'AUDIT.md template', 'Provenance hash list'],
    keyFiles: ['tools/security-scan.mjs', 'PROJECT-STRUCTURE.md', 'tools/understand-project.mjs'],
    quickAction: null,
    prompt: 'Migrate a standalone Apps Script project into this multi-app monorepo following gas-fleet-app-migration. Execute the 7-phase SOP, verify provenance, scrub credentials, and synchronize shared framework modules.'
  },
  {
    id: 'gas-sheet-to-app',
    title: 'Sheet-to-App Intake', badge: 'Modernization',
    categories: ['edit_existing', 'reverse_engineering'],
    summary: 'Profile uploaded spreadsheets (.xlsx/.csv), define columns, and generate app schemas.',
    whenToUse: [
      'Converting an existing client spreadsheet into a clean web application',
      'Detecting column types, outliers, header rows, and potential PII',
      'Deciding with the client whether uploaded rows are production or dummy data'
    ],
    howToUse: [
      '1. Run node tools/sheet-intake.mjs profile <file.xlsx>',
      '2. Edit generated column dictionary to assign types and keys',
      '3. Run decide to mark data as production or dummy',
      '4. Generate create-app answers and install migration engine'
    ],
    inputs: ['Uploaded spreadsheet (.xlsx/.csv)', 'Column dictionary JSON'],
    keyFiles: ['tools/sheet-intake.mjs', 'recipes/39-sheet-to-app-and-legacy-migration.md'],
    quickAction: null,
    prompt: 'Convert an existing spreadsheet into a structured Apps Script application using gas-sheet-to-app. Profile columns, detect outliers, create a column dictionary, and generate kit schemas.'
  },
  {
    id: 'gas-data-migration',
    title: 'Legacy Data Migration', badge: 'Data Migration',
    categories: ['edit_existing', 'reverse_engineering'],
    summary: 'Migrate legacy sheet records into modern kit schemas without losing old IDs or notes.',
    whenToUse: [
      'Moving historical spreadsheet data into a newly built kit application',
      'Preserving legacy primary keys, author timestamps, and unstructured notes',
      'Requiring dry-run simulation and 1-click rollback capabilities'
    ],
    howToUse: [
      '1. Configure LegacyMigration.gs with source spreadsheet ID',
      '2. Run legacyDryRun() to identify validation issues without writing rows',
      '3. Execute legacyMigrate() with time budgeting and automatic resumption',
      '4. Archive all original rows in _LegacyRows for complete audit trail'
    ],
    inputs: ['Legacy source Sheet ID', 'Mapping rules in LegacyPlan.gs', 'LEGACY_SOURCE_ID property'],
    keyFiles: ['templates/data/LegacyMigration.gs', 'recipes/39-sheet-to-app-and-legacy-migration.md'],
    quickAction: null,
    prompt: 'Migrate legacy spreadsheet data into this modern Google Apps Script application using gas-data-migration and LegacyMigration.gs. Preserve old IDs, support dry runs, and ensure safe rollback.'
  },
  {
    id: 'gas-ui-ux-builder',
    title: 'Drop-In UI Components', badge: 'UI Extension',
    categories: ['edit_existing'],
    summary: 'Drop tested UI components, cards, tables, and dialogs into existing Apps Script codebases.',
    whenToUse: [
      'Adding a new feature (e.g. search filter, file upload, KPI dashboard) to an existing app',
      'Modernizing an outdated, clunky HTML interface without rebuilding the backend',
      'Reusing pre-built visual components from previews/index.html'
    ],
    howToUse: [
      '1. Find component in catalog (catalog/components.json)',
      '2. Copy markup and UI.h logic into existing template',
      '3. Connect to backend using gasRun(action, payload)',
      '4. Apply UiKit tokens for seamless visual cohesion'
    ],
    inputs: ['Component ID', 'Target template file', 'Backend route action'],
    keyFiles: ['previews/index.html', 'catalog/components.json', 'templates/frontend/pages/', 'skills/gas-ui-ux-builder/feature-prompt-template.md'],
    quickAction: null,
    prompt: 'Add a [COMPONENT_NAME] to this existing Google Apps Script application using gas-ui-ux-builder. Leverage UiKit.html tokens, wire server calls via gasRun, and ensure responsive rendering.'
  },
  {
    id: 'gas-migration',
    title: 'Migrate & Modernize Scripts', badge: 'Modernize',
    categories: ['edit_existing', 'portfolio'],
    summary: 'Fix Rhino scripts for V8, move from the online editor to clasp and git, replace deprecated services and rebuild ad-hoc scripts onto the kit modules in safe steps.',
    whenToUse: [
      'An old script broke after the V8 switch',
      'Bringing a project under clasp and version control',
      'Rebuilding a monolith onto Db, Api and Auth step by step'
    ],
    howToUse: [
      '1. Snapshot and test the current behaviour first',
      '2. Fix V8 breakages and replace deprecated services',
      '3. clasp clone into src/ with git',
      '4. Move one concern at a time onto kit modules and deploy a new version per step'
    ],
    inputs: ['Existing script or project ID', 'Known breakages'],
    keyFiles: ['templates/backend/', 'recipes/21-deploy-version-maintain.md'],
    quickAction: null,
    prompt: 'Modernize this legacy Apps Script project with gas-migration: V8 fixes, clasp and git, deprecated services replaced, kit modules adopted in safe deployable steps.'
  },
  {
    id: 'gas-visual-component-selector',
    title: 'Visual Component Selector', badge: 'Catalog',
    categories: ['edit_existing', 'new_idea'],
    summary: 'Match a described need to catalog components (100+ with mockups), check sidebar, dialog and web app fit and the implementation type, output a short component brief.',
    whenToUse: [
      'Deciding what UI to build for a feature',
      'Checking whether a UI idea is possible in a sidebar or dialog',
      'Choosing between similar patterns'
    ],
    howToUse: [
      '1. Describe the need and search reference/components.md',
      '2. Check the contexts (sidebar, dialog, web app, external)',
      '3. Open the mockup in previews/index.html',
      '4. Write the component brief for the builder'
    ],
    inputs: ['Feature description', 'Target surface'],
    keyFiles: ['reference/components.md', 'previews/index.html'],
    quickAction: null,
    prompt: 'Select the UI for [FEATURE] with gas-visual-component-selector: matching catalog components, context fit, mockup links and a component brief.'
  },
  {
    id: 'gas-deployment-emulator',
    title: 'Local Fast Emulator', badge: 'Local Dev',
    categories: ['solo_dev', 'production'],
    summary: 'Instant local development loop with gas-local serve without waiting for clasp push.',
    whenToUse: [
      'Building and testing web apps locally in sub-second iteration loops',
      'Simulating google.script.run, webhooks, and trigger runs without Google quotas',
      'Testing role switching (admin, editor, viewer) instantly on local port'
    ],
    howToUse: [
      '1. Run node tools/gas-local.mjs serve --project <app-dir>',
      '2. Open browser dashboard at http://127.0.0.1:8484/__gas/',
      '3. Test pages, simulate trigger ticks, and inspect outbox emails',
      '4. Once verified locally, deploy to Google via clasp push'
    ],
    inputs: ['App project directory', 'Port 8484'],
    keyFiles: ['tools/gas-local.mjs', 'tools/live-check.mjs', 'recipes/33-local-deployment-emulator.md'],
    quickAction: null,
    prompt: 'Set up and run local development emulation for this Google Apps Script project using gas-deployment-emulator. Verify web app routing, google.script.run round trips, and trigger handlers.'
  },
  {
    id: 'gas-whatsapp-automatechats',
    title: 'Automate Chats WhatsApp', badge: 'Messaging',
    categories: ['solo_dev'],
    summary: 'WhatsApp Cloud API integration, template messages, broadcast campaigns, and delivery tracking.',
    whenToUse: [
      'Sending automated WhatsApp notifications (order updates, appointment reminders, OTPs)',
      'Running broadcast messaging campaigns with approved Meta templates',
      'Migrating from WATI to Automate Chats with zero downtime'
    ],
    howToUse: [
      '1. Set AUTOMATE_CHATS_API_KEY in Script Properties',
      '2. Discover approved templates via AutomateChats.listApprovedTemplates()',
      '3. Send template via AutomateChats.sendTemplate(to, template, variables)',
      '4. Track delivery status (Sent -> Delivered -> Read) in WaMessages tab'
    ],
    inputs: ['API Key (ak_live_...)', 'Template Name/UUID', 'Recipient Phone (E.164)'],
    keyFiles: ['templates/integrations/AutomateChats.gs', 'recipes/38-automatechats-wati-migration.md'],
    quickAction: null,
    prompt: 'Integrate Automate Chats WhatsApp Cloud API into this Apps Script project using gas-whatsapp-automatechats. Implement template discovery, variable mapping, and delivery tracking.'
  },
  {
    id: 'gas-festival-greetings',
    title: 'Festival & Holiday Greetings', badge: 'Personal Bot',
    categories: ['solo_dev'],
    summary: 'Multi-year holiday, anniversary, and festival greetings scheduler with contact segmentation.',
    whenToUse: [
      'Sending personalized holiday/festival greetings to clients or team members automatically',
      'Handling lunar, solar, and Gregorian calendar event dates',
      'Segmenting messages by contact groups (VIP, Clients, Staff) with anti-duplicate logs'
    ],
    howToUse: [
      '1. Setup FestivalCalendar and Contacts sheet tabs',
      '2. Schedule daily morning trigger to scan today matches',
      '3. Dispatch personalized WhatsApp/Email messages with group templates',
      '4. Record dispatches in SentLog to strictly prevent duplicate sends'
    ],
    inputs: ['Festival calendar list', 'Contact groups', 'Daily scan trigger'],
    keyFiles: ['templates/integrations/AutomateChats.gs', 'recipes/10-checkpointed-batch-jobs.md'],
    quickAction: null,
    prompt: 'Implement an automated Festival and Birthday greeting engine in Google Apps Script using gas-festival-greetings. Include multi-year calendar scheduling, audience segmentation, and anti-duplicate logs.'
  },
  {
    id: 'gas-tiered-reminders',
    title: 'Tiered Payment Reminders', badge: 'Automation',
    categories: ['solo_dev'],
    summary: 'Progressive payment reminder state machine with timezone-proof integer day math.',
    whenToUse: [
      'Automating invoice overdue follow-ups (-3 days, due day, +3, +7, +14 days)',
      'Avoiding daylight saving and timezone off-by-one errors with integer day math',
      'Pausing reminders when invoices are marked as paid'
    ],
    howToUse: [
      '1. Define reminder tiers (e.g. [-3, 0, 3, 7, 14]) in Config',
      '2. Calculate days relative to due date via integer day math Math.floor(ms / 86400000)',
      '3. Dispatch WhatsApp/Email reminder matching the current tier',
      '4. Mark invoice status as Paid on webhook to stop reminders'
    ],
    inputs: ['Invoices table', 'Tier offset definitions', 'Trigger schedule'],
    keyFiles: ['templates/integrations/AutomateChats.gs', 'templates/modules/Payments.gs', 'recipes/09-locks-concurrency.md'],
    quickAction: null,
    prompt: 'Build a progressive Tiered Payment Reminder system in Google Apps Script using gas-tiered-reminders. Use timezone-proof integer day math, multi-tier schedules, and auto-pause on payment.'
  },
  {
    id: 'gas-docs-drive-automation',
    title: 'Docs, Slides & Drive Automation', badge: 'Workspace',
    categories: ['solo_dev', 'development'],
    summary: 'Generate documents from templates, mail-merge, export PDF and organise Drive files, folders and permissions with built-in or advanced services.',
    whenToUse: [
      'Paperwork that follows the same template every time',
      'Folder structures and sharing that must be created consistently',
      'Bulk edits where batchUpdate beats DocumentApp loops'
    ],
    howToUse: [
      '1. Choose built-in versus advanced service per section 1',
      '2. Copy the template, replace placeholders, export the PDF',
      '3. Organise by Drive folder with explicit permissions',
      '4. Batch and checkpoint large runs; log every file created'
    ],
    inputs: ['Template IDs', 'Folder and sharing rules'],
    keyFiles: ['templates/integrations/DriveFiles.gs', 'templates/integrations/Reports.gs', 'recipes/22-file-uploads-csv-import.md'],
    quickAction: null,
    prompt: 'Automate [DOCUMENT OR DRIVE TASK] with gas-docs-drive-automation: templated generation, PDF export, Drive organisation and permissions, checkpointed for volume.'
  },
  {
    id: 'gas-gmail-automation',
    title: 'Gmail Automation', badge: 'Gmail',
    categories: ['solo_dev'],
    summary: 'Send and reply with MailApp or GmailApp, search and process threads, labels, drafts, attachments, the advanced Gmail service and the daily recipient quota.',
    whenToUse: [
      'Inbox triage, auto-labels or auto-replies',
      'Templated sending from app data within quota',
      'Reading attachments into Drive or Sheets'
    ],
    howToUse: [
      '1. Choose MailApp, GmailApp or the Gmail advanced service',
      '2. Send through Messaging.gs (escaping and quota tracking)',
      '3. Process threads as search, act, label, in bounded batches',
      '4. Respect identity rules in triggers; test on fixtures'
    ],
    inputs: ['Search query or template', 'Daily volume'],
    keyFiles: ['templates/integrations/Messaging.gs', 'templates/integrations/GmailSync.gs', 'recipes/16-email-whatsapp-messaging.md'],
    quickAction: null,
    prompt: 'Automate [MAILBOX TASK] with gas-gmail-automation: search, process, label or send through Messaging.gs within quota, as a bounded trigger job.'
  },
  {
    id: 'gas-sheets-power',
    title: 'Sheets Power Features', badge: 'Sheets',
    categories: ['solo_dev', 'development'],
    summary: 'Beyond CRUD: Sheets API batchUpdate for pivots, conditional formatting, validation and banding; developer metadata; named ranges; custom functions; onEdit triggers.',
    whenToUse: [
      'Spreadsheet-native features the Db layer does not cover',
      'Custom functions or macros for power users',
      'Hidden keyed data with developer metadata'
    ],
    howToUse: [
      '1. Prefer built-in SpreadsheetApp and use batchUpdate for structure',
      '2. Keep custom functions pure and under 30 seconds',
      '3. Store keys in developer metadata, not in hidden cells',
      '4. Follow the SheetsPower.gs patterns and verify the limits'
    ],
    inputs: ['Sheet feature needed', 'Trigger or function type'],
    keyFiles: ['templates/backend/SheetsPower.gs'],
    quickAction: null,
    prompt: 'Add [SHEET FEATURE] with gas-sheets-power: batchUpdate or built-in service, developer metadata where keys are needed, pure custom functions, consistent with the kit.'
  },
  {
    id: 'gas-whatsapp-openwa',
    title: 'WhatsApp via OpenWA Gateway', badge: 'WhatsApp',
    categories: ['solo_dev', 'development'],
    summary: 'A self-hosted OpenWA gateway with Apps Script as the panel and business logic: scoped keys, ban-risk rules, polling instead of webhooks, OpenWA.gs and the WhatsApp page.',
    whenToUse: [
      'WhatsApp without Meta templates, on a number you control',
      'Reading and answering chats inside the app',
      'Someone names OpenWA'
    ],
    howToUse: [
      '1. Decide OpenWA versus the Cloud API (section 1)',
      '2. Run the gateway and store the scoped key in Script Properties',
      '3. Poll messages from a trigger and send with idempotency keys',
      '4. Enforce the ban-risk rules; troubleshoot by session state'
    ],
    inputs: ['Gateway URL and key', 'Number and warm-up status'],
    keyFiles: ['templates/integrations/OpenWA.gs', 'templates/modules/WaPanel.gs', 'recipes/40-whatsapp-openwa-panel.md'],
    quickAction: null,
    prompt: 'Connect WhatsApp through OpenWA with gas-whatsapp-openwa: OpenWA.gs, the WaPanel.gs page, a polling trigger, idempotent sends, ban-risk rules enforced.'
  },
  {
    id: 'gas-idea-to-architecture',
    title: 'Idea to Architecture', badge: 'Ideation',
    categories: ['new_idea'],
    summary: 'Scope ideas, assess feasibility vs platform quotas, model schemas, and map blueprints.',
    whenToUse: [
      'Starting with a raw concept or napkin sketch ("I want an Uber for office errands")',
      'Evaluating whether Google Apps Script is the right platform or if hybrid tools are needed',
      'Drafting initial entity ERDs, role boundaries, and implementation roadmaps'
    ],
    howToUse: [
      '1. Answer the 5 scoping questions (audience, surface, data volume, UI, integrations)',
      '2. Validate feasibility against GAS platform quotas (6-minute limit, email caps)',
      '3. Model core relational entities with primary keys and ref types',
      '4. Select closest kit blueprint and generate prompt for coding agents'
    ],
    inputs: ['Raw idea description', 'Target user personas', 'Expected transaction volume'],
    keyFiles: ['tools/create-app.mjs', 'PROMPT-GUIDE.md', 'research/limitations.md'],
    quickAction: 'openAppMaker',
    prompt: 'I have a new idea: [DESCRIBE_IDEA]. Act as a Google Apps Script Solutions Architect using gas-idea-to-architecture. Evaluate feasibility against GAS quotas, design the entity ERD, select the best kit blueprint, and generate an AI build prompt.'
  },
  {
    id: 'gas-skill-recipe-guide',
    title: 'Skill & Recipe Matrix', badge: 'Guide',
    categories: ['new_idea', 'edit_existing'],
    summary: 'Discover the exact combination of skills, recipes, and UI patterns for any new concept.',
    whenToUse: [
      'Unsure which skill or recipe to use for your specific feature',
      'Planning the sequence of steps from database to UI to automated triggers',
      'Finding working code examples for specialized requirements'
    ],
    howToUse: [
      '1. Consult SKILL-AND-RECIPE-GUIDE.md decision matrix',
      '2. Identify stage: Architecture -> Database -> UI -> Integrations -> Release',
      '3. Follow referenced recipes for step-by-step implementation code'
    ],
    inputs: ['Feature requirement', 'Stage of project'],
    keyFiles: ['SKILL-AND-RECIPE-GUIDE.md', 'recipes/README.md'],
    quickAction: null,
    prompt: 'Guide me on which skills, recipes, and UI templates to use for building [FEATURE_DESCRIPTION] in Google Apps Script using gas-skill-recipe-guide.'
  },
  {
    id: 'gas-reverse-engineering',
    title: 'Reverse Engineer Anything', badge: 'Understand & REA',
    categories: ['reverse_engineering'],
    summary: 'Reverse engineer sheets, formulas, legacy scripts, or third-party APIs into clean specs and apps.',
    whenToUse: [
      'Inheriting a 50-column spreadsheet with messy ARRAYFORMULA, QUERY, and IMPORTRANGE chains',
      'Deconstructing an unreadable 2,000-line monolithic Code.gs file',
      'Reverse engineering third-party SaaS webhooks or network API payloads into clean GAS modules'
    ],
    howToUse: [
      '1. Phase 1: Surface Discovery (Catalog sheets, formulas, scripts, external URLs)',
      '2. Phase 2: Formula Deconstruction (Translate QUERY/VLOOKUP to relational queries)',
      '3. Phase 3: State Machine Extraction (Map cell colors/dropdowns to formal lifecycles)',
      '4. Phase 4: API Tracing (Capture network payloads and map to Script Properties)',
      '5. Phase 5: Synthesize into clean PRD, Schemas.gs, and create-app answers'
    ],
    inputs: ['Existing spreadsheet file or URL', 'Legacy script files', 'Target workflow goal'],
    keyFiles: ['tools/sheet-intake.mjs', 'tools/understand-project.mjs', 'templates/backend/'],
    quickAction: null,
    prompt: 'Reverse engineer this existing [SPREADSHEET/SCRIPT/API] using gas-reverse-engineering. Analyze formulas, unravel legacy scripts into modular services, map the underlying state machine, and generate a clean kit specification.'
  },
  {
    id: 'gas-codebase-mental-model',
    title: 'Codebase Mental Model & Topology', badge: 'Understand-Anything',
    categories: ['reverse_engineering', 'edit_existing'],
    summary: 'Generate visual mental models, architectural topology maps, and entity knowledge graphs.',
    whenToUse: [
      'Exploring an unfamiliar Apps Script project with multiple files or a massive Code.gs',
      'Auditing data stores, server routes, script properties, and third-party APIs automatically',
      'Generating executive Mermaid diagrams for architectural reviews and client documentation'
    ],
    howToUse: [
      '1. Run node tools/understand-project.mjs <project-path> --out ../model.md --json ../graph.json --html ../dashboard.html',
      '2. Open the offline dashboard; search, switch layers, inspect callers and follow the guided tour',
      '3. Verify detected routes, tables, property names and MODULE sections against the source; extraction is heuristic',
      '4. Inspect authorization and lock coverage manually; markers do not prove runtime behavior',
      '5. After edits, run with --compare ../graph.json to review changed nodes, relationships and missing route declarations'
    ],
    inputs: ['Project folder path', 'Optional earlier graph JSON for comparison'],
    keyFiles: ['tools/understand-project.mjs'],
    quickAction: null,
    prompt: 'Generate a comprehensive mental model, architectural topology diagram (Mermaid), and entity knowledge graph for this Google Apps Script project using gas-codebase-mental-model and tools/understand-project.mjs.'
  },
  {
    id: 'gas-blackbox-disassembler',
    title: 'Black-Box Formula & Webhook Disassembler', badge: 'REA Disassembler',
    categories: ['reverse_engineering'],
    summary: 'Disassemble black-box formulas (ARRAYFORMULA/LAMBDA), unknown webhooks, and monolithic functions into clean V8 code.',
    whenToUse: [
      'Spreadsheets bogged down by complex ARRAYFORMULA, QUERY, or nested LAMBDA chains',
      'Receiving incoming SaaS webhooks with incomplete or missing API schema documentation',
      'Refactoring monolithic Code.gs functions with 100% golden-master behavioral parity'
    ],
    howToUse: [
      '1. Phase 1: Disassemble formula trees into pure JavaScript transformations',
      '2. Phase 2: Capture raw webhook payloads using inspection relay and infer JSON schema',
      '3. Phase 3: Record golden master characterization fixtures (50+ rows)',
      '4. Phase 4: Reconstruct into clean pure V8 modules wrapped in Db.withLock_',
      '5. Phase 5: Run characterization tests to guarantee zero regression'
    ],
    inputs: ['Formula text or sheet range', 'Raw webhook payload', 'Legacy function source'],
    keyFiles: ['tools/understand-project.mjs', 'tests/lib/load-gs.mjs'],
    quickAction: null,
    prompt: 'Disassemble this black-box [FORMULA / WEBHOOK / MONOLITHIC FUNCTION] using gas-blackbox-disassembler. Infer data schema, generate characterization test fixtures, and reconstruct a clean, lock-protected V8 pipeline.'
  }
];
