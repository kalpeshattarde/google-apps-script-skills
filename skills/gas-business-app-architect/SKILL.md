---
name: gas-business-app-architect
description: Plan and orchestrate complete Google Apps Script business applications from business requirements. Use for new business systems, workflow-heavy apps, or when several features and specialist skills must be coordinated.
---

# Business app architect

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `tools/create-app.mjs`, `templates/backend/Api.gs` and `skills/gas-business-app-architect/orchestration-checklist.md`.

## Objective

Turn a business problem into a scoped, testable and deployable application. Coordinate specialist skills; do not reimplement their capabilities or add every feature to every app.

## Blueprint selection

| Business domain | Recommended blueprint (`--blueprint <id>`) | Included pages & capabilities |
|---|---|---|
| Memberships & clubs | `membership` | Member directory, registration, renewals, payments, KPI dashboard, scheduled reports, governed AI assistant |
| Sales & pipeline | `crm` | Leads, deals, drag-and-drop pipeline, tasks, booking calendar |
| Services & bookings | `services` | Appointments, installments, client portal, automated campaigns, reports |
| Stock & orders | `inventory` | Products, stock movements, low-stock warnings, advanced search |
| Internal requests | `approvals` | Purchase, leave, refund and discount requests with one approve/reject decision and a note, tasks, form builder, file uploads (more approval levels: build them with `gas-business-workflow-engine`) |
| Customer portal | `portal` | App accounts (login ID + password), self-service invoices, booking history |
| Support & ticketing | `helpdesk` | Support queues, SLA calculation, ticket replies, agent assignment |
| Staff & leaves | `hr` | Employee directory, onboarding, leave requests and balances |
| Events & tickets | `events` | Event capacity, attendee registration, check-in by ticket code (typed or from a keyboard-style scanner; QR codes are not built) |
| General custom app | `starter` | Single records CRUD, user roles, branding, settings, execution logs |

## 10-step orchestration protocol

1. **Intake & gap analysis:** Discover users, roles, core records, statuses, workflows, notifications, reports, volumes and deployment target. Consult `skills/gas-business-app-architect/orchestration-checklist.md`.
2. **Platform fit check:** Verify suitability for Apps Script (6-minute execution limit, batch I/O, roughly 50k hot rows per table — a kit planning heuristic, not a Google limit). Direct offline/PWA or high-concurrency needs to external architectures (`research/limitations.md`).
3. **Skill & blueprint composition:** Select the base blueprint and coordinate:
   - Data modeling: `gas-business-data-modeling`
   - Responsive UI: `gas-responsive-app-builder`
   - Workflows & triggers: `gas-business-workflow-engine`
   - Automated reporting: `gas-automated-reporting`
   - Governed AI: `gas-business-ai-agent`
   - Production readiness: `gas-production-readiness`
4. **Data model & validation:** Design UUID primary keys, required fields, foreign references, unique constraints, and status enums in `SCHEMAS`. Enforce validation server-side.
5. **Scaffolding:** Run `node tools/create-app.mjs --blueprint <id> --name <name> --dry-run` to preview files, scopes, and tables before generating into `--out <path>`.
6. **Authentication & roles:** Configure `APP.AUTH_MODE` (`google`, `password`, or `both`) in `Config.gs`. Roles are `APP.ROLES` (`none` < `customer` < `viewer` < `editor` < `admin`); every route in `API_ROUTES`/`APP_ROUTES`/a module declares its minimum `role`, and `api()` (`Api.gs`) enforces it.
7. **Business workflows & automation:** Implement status transitions in module routes. Use `Jobs.gs` and `Triggers.gs` for background work with checkpoints.
8. **Deterministic reporting:** Implement KPI queries in code. Schedule reports with `Analytics.gs` / `Reports.gs` and prevent duplicate sends with idempotency keys.
9. **Governed AI assistant:** Restrict tools to `AGENT_TABLES`. Require human confirmation for data mutations. Never execute arbitrary code or URLs.
10. **Evidence-based gating:** In the generated project run its tests (`node --test "tests/*.test.mjs"`); from the kit run the security scanner (`node tools/security-scan.mjs --check`) and the emulator (`node tools/gas-local.mjs serve --project <app>`), then the responsive multi-viewport checks (`gas-responsive-app-builder`).

## Non-negotiable rules

- Apps Script files share global scope; avoid top-level cross-file dependencies (`class A extends B` across files, `const A = B.c`).
- Never mix the standalone playbook with copied templates that define identical globals.
- No secrets or real personal data in source, mockups or tests.
- No model-generated code execution or arbitrary tool/URL dispatch; AI actions use explicit allowlists.
- No destructive migration, external message, sharing change, payment or production deployment without required authorization/confirmation.
- Never treat a mockup as a working backend.

## Definition of done

Acceptance checklist exists; core workflows enforce server-side validation and permissions; relevant tests pass; responsive states are checked across viewports; scopes and secrets are documented; live-verification gaps are explicit; setup and rollback instructions are usable.
