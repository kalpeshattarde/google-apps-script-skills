# Recipes

Task-focused guides. Each has: problem → recommended solution → prerequisites → complete code with file names → scopes/config → example → testing → common failures → performance & security. Shared modules are complete and tested in `templates/` (recipes show how to use them, not copies of them).

> **Not sure which recipe or skill to choose?** See the comprehensive [Skill and Recipe Guide](../SKILL-AND-RECIPE-GUIDE.md) and the `gas-skill-recipe-guide` skill for archetype decision trees and problem diagnostics.

| # | Recipe | Main files |
|---|---|---|
| 01 | [Read and write sheet data efficiently](01-read-write-sheet-data.md) | Db.gs |
| 02 | [Schema-driven CRUD](02-schema-driven-crud.md) | Schemas.gs, Db.gs, Api.gs |
| 03 | [Server-side search, filters, pagination](03-server-side-pagination-filtering.md) | Db.query |
| 04 | [Menus, sidebars and dialogs](04-menus-sidebars-dialogs.md) | WebApp.gs, Sidebar.html |
| 05 | [Templated web app](05-templated-web-app.md) | WebApp.gs, Index.html |
| 06 | [Client ↔ server calls](06-client-server-calls.md) | Api.gs, UiKit (gasRun) |
| 07 | [Validate and sanitize inputs](07-validate-sanitize-inputs.md) | Validate.gs, Utils.gs |
| 08 | [Dates and time zones](08-dates-time-zones.md) | Utils.gs |
| 09 | [Locks and concurrency](09-locks-concurrency.md) | Db.withLock_, leases |
| 10 | [Checkpointed batch jobs](10-checkpointed-batch-jobs.md) | Jobs.gs |
| 11 | [Trigger management](11-trigger-management.md) | Triggers.gs |
| 12 | [HTTP retries, rate limits, pagination](12-http-retries-pagination.md) | Http.gs |
| 13 | [Webhook ingestion](13-webhook-ingestion.md) | Webhook.gs |
| 14 | [Idempotency and de-duplication](14-idempotency-dedup.md) | Webhook.gs, Jobs.gs |
| 15 | [PDFs and reports](15-pdf-reports.md) | Reports.gs |
| 16 | [Email and WhatsApp messaging](16-email-whatsapp-messaging.md) | Messaging.gs, WhatsApp.gs |
| 17 | [Search and autocomplete](17-search-autocomplete.md) | UiKit |
| 18 | [Job status, live refresh, notifications](18-job-status-tracking.md) | Jobs.gs, UiKit |
| 19 | [Errors and logging](19-errors-logging.md) | Log.gs, Api.gs |
| 20 | [Testing](20-testing.md) | tests/ |
| 21 | [Deploy, version, maintain](21-deploy-version-maintain.md) | clasp |
| 22 | [File uploads and CSV import](22-file-uploads-csv-import.md) | DriveFiles.gs, Db.importRows |
| 23 | [Charts and dashboards](23-charts-dashboards.md) | charts.js |
| 24 | [Identity, roles, row security, secrets](24-auth-roles-row-security.md) | Auth.gs, Schemas.gs |
| 25 | [AI features and agent access](25-ai-features.md) | AiClient.gs, AgentApi.gs, mcp-bridge |
| 26 | [Calendar booking](26-calendar-booking.md) | AppRoutes.gs |
| 27 | [Forms and workflows](27-forms-workflows.md) | Triggers.gs, AppRoutes.gs |
| 28 | [External frontends and CORS](28-external-frontend-cors.md) | Webhook.gs |
| 29 | [Safe testing sandbox, fault injection & edge cases](29-safe-testing-sandbox-edge-cases.md) | sandbox.mjs, tools/sandbox.mjs |
| 30 | [Company branding: name, logo, colours, locale, currency](30-company-branding.md) | Branding.gs, Settings.gs, UiKit (UI.brand) |
| 31 | [Sign-in with app accounts (login ID + password)](31-password-sign-in.md) | Accounts.gs, Auth.gs, AppShell.html, UiKit (UI.signIn) |
| 32 | [A new app from a blueprint](32-new-app-from-blueprint.md) (and its project prompt) | tools/create-app.mjs, previews/brief.js |
| 33 | [Rehearse a deployment locally, then check the real one](33-local-deployment-emulator.md) | tools/gas-local.mjs, tools/live-check.mjs |
| 34 | [Your app's actions as Workspace Studio steps](34-workspace-studio-steps.md) | StudioSteps.gs, templates/studio/manifest-fragment.json |
| 35 | [Check the unverified parts on your account](35-verify-on-your-account.md) | templates/diagnostics/ContextProbe.gs, tools/live-check.mjs |
| 36 | [Pictures: upload a photo, get a link, show it on any page](36-images-and-photo-urls.md) | modules/Images.gs, UiKit (UI.image, UI.prepareImage) |
| 37 | [Start Workspace Studio flows from your app (starters)](37-workspace-studio-starters.md) | StudioStarters.gs, templates/studio/starter-manifest-fragment.json |
| 38 | [Automate Chats WhatsApp messaging & WATI migration](38-automatechats-wati-migration.md) | AutomateChats.gs |
| 39 | [From an uploaded sheet to an app, and old data in without losing context](39-sheet-to-app-and-legacy-migration.md) | tools/sheet-intake.mjs, data/LegacyMigration.gs |
| 40 | [WhatsApp through your own OpenWA gateway, with an Apps Script panel](40-whatsapp-openwa-panel.md) | integrations/OpenWA.gs, modules/WaPanel.gs |
| 41 | [High-volume outreach and RFC 2822 email threading](41-high-volume-outreach-and-email-threading.md) | HostingerMail.gs, CampaignEngine.gs, ReplyScanner.gs |
| 42 | [Encrypted in-sheet secret vault](42-encrypted-in-sheet-secret-vault.md) | CryptoService.gs, CredentialService.gs, AuditService.gs |
| 43 | [Mobile QR attendance and camera barcode scanner](43-mobile-qr-attendance-check-in.md) | QrAttendance.gs, AttendanceScanner.html |
| 44 | [Coaching academy admissions, batch scheduling, and fee instalments](44-coaching-admissions-batch-management.md) | CoachingBatches.gs, FeeScheduler.gs, StudentAttendance.gs |
| 45 | [Reviewed GST inputs, quote-to-cash, and receivables aging](45-gst-invoicing-quote-to-cash.md) | Day 6 Code.gs, shared quote-cash.js, tests/quote-cash.test.mjs |
| 46 | [Appointment booking, slot calculation, and double-booking prevention](46-appointment-booking-slot-scheduling.md) | Day 7 Code.gs, BookingService.gs, tests/test-booking-math.mjs |
| 47 | [Clinic patient records, vital signs assessment, and digital prescriptions](47-clinic-patient-prescription-manager.md) | Day 8 Code.gs, ClinicService.gs, tests/test-clinic-math.mjs |
| 48 | [Property site-visit scheduling, buyer lead pipeline, and token deposits](48-property-lead-site-visit-tracker.md) | Day 9 Code.gs, PropertyService.gs, tests/test-property-math.mjs |
| 49 | [Support ticket triage, SLA deadline tracking, and resolution workflow](49-helpdesk-sla-ticket-portal.md) | Day 10 Code.gs, HelpdeskService.gs, tests/test-helpdesk-math.mjs |
| 50 | [Building and distributing viral 1-click container-bound business apps](50-viral-sharable-app-distribution.md) | SessionGuard.gs, AppBootstrapper.gs, usersetup.html |
