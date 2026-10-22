---
name: gas-business-app-architect
description: Plan and orchestrate complete Google Apps Script business applications from business requirements. Use for new business systems, workflow-heavy apps, or when several features and specialist skills must be coordinated.
---

# Business app architect

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `tools/create-app.mjs` and `templates/backend/Api.gs`.
## Objective
Turn a business problem into a scoped, testable and deployable application plan. Coordinate specialist skills; do not reimplement their capabilities or add every feature to every app.

## Required workflow
1. Discover users, roles, records, lifecycle/statuses, actions, notifications, reports, integrations, expected volume, data sensitivity and deployment audience. Ask only for blocking unknowns; state other assumptions.
2. Check platform fit. Decide among Sheets-bound tool, Apps Script web app, client portal, automation or hybrid. Identify needs that Apps Script cannot safely satisfy alone (offline/PWA, realtime push, high concurrency, strong external identity, signed webhooks, heavy processing). Recommend an external service where needed.
3. Reuse first. Inspect `catalog/components.json`, `catalog/integrations.json`, `templates/modules/`, `templates/backend/`, `templates/integrations/`, recipes and blueprints. Prefer existing tested modules.
4. Plan before code: screens; entities and relationships; role/permission matrix; routes; jobs/triggers; reports; integrations; Script Properties names; minimal OAuth scopes; migration plan; risks; acceptance tests.
5. Use `tools/create-app.mjs --dry-run` for supported blueprints/pages. Otherwise use `gas-project-scaffolding`. Never write into the toolkit or overwrite an existing project.
6. Build vertical slices: schema + server route + authorization + UI + tests together. Keep business rules and authorization on the server. Mutations must be validated and safe to retry where relevant.
7. Compose specialist skills: `gas-business-data-modeling`, `gas-responsive-app-builder`, `gas-business-ai-agent`, `gas-automated-reporting`, `gas-business-workflow-engine` and `gas-production-readiness` as needed.
8. Verify evidence: run generator checks, unit/integration tests, browser and viewport tests, security scans, and emulator rehearsals available. Label local tests, browser tests, emulator rehearsals and live Google/provider verification separately. Never claim no issues or live-tested without evidence.
9. Deliver handover: architecture, setup, deployment, Script Properties names, scopes/reasons, trigger owner, migration, limitations, backup/rollback and unresolved issues.

## Rules
- Apps Script files share global scope; avoid top-level cross-file initialization dependencies and duplicate globals.
- Do not mix the standalone playbook with copied templates that define the same names.
- No secrets or real personal data in source, mockups or tests.
- No model-generated code execution or arbitrary tool/URL dispatch; AI actions use explicit allowlists.
- No destructive migration, external message, sharing change, payment or production deployment without required authorization/confirmation.
- Never treat a mockup as a working backend.

## Definition of done
Acceptance checklist exists; core workflows enforce server-side validation and permissions; relevant tests pass; responsive states are checked; scopes and secrets are documented; live-verification gaps are explicit; setup and rollback are usable.
