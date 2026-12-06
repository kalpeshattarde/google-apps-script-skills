# AKcelerateHQ Sales CRM — Context & Decisions

Background for anyone picking this up cold: what AKcelerateHQ Sales CRM is, how it's built, and *why* those choices were made. Facts and lessons live in [MEMORY.md](MEMORY.md); this file is the reasoning.

## Origin

AKcelerateHQ Sales CRM was generated on 2026-10-19 from the kit (`../..`, v1.5.0) using `tools/create-app.mjs`, blueprint **`crm`**, then extended on 2026-10-20 with a lead follow-up layer. It is the first product build of the AKcelerateHQ factory, chosen from the discovery pass as the easiest-to-explain, easiest-to-install, most-likely-to-sell first product.

## Architecture (inherited from the kit)

- **One web app, one router.** `doGet` (WebApp.gs) serves `Page*.html`; the client calls a single server function `api(action, payload)` (Api.gs) against an explicit route table. One public entry point = a reviewable attack surface.
- **Sheets as the database.** Each `SCHEMAS` table (Schemas.gs) is one sheet. `Db.gs` does schema-driven CRUD with a script lock, flush, optimistic concurrency, formula-injection-safe cells, and stable UUID ids. Row numbers are never exposed.
- **Roles server-side.** `Auth.gs` + each schema's `access` block decide read/write/delete; the UI never decides permissions.
- **Feature modules.** A module object (`{ name, routes?, triggers? }`) listed in `kitModules_()` (Config.gs) is auto-wired into Api and Triggers at call time — no load-order coupling. This is the extension point AKcelerateHQ Sales CRM's follow-up layer uses.
- **Branding at runtime.** Name, logo, colour, locale, currency come from Settings → Branding (Script Properties), not code.

## Key decisions (and why)

1. **Blueprint `crm`, not a hand-built app.** Closest fit: it already ships a stage pipeline (`Deals`), per-lead activity log (`Activities` + `deals.logActivity`), a task board and roles. Building that by hand would duplicate tested code.
2. **Dropped the Calendar/booking page** (`--pages` without Calendar). Lead follow-up doesn't need a booking calendar, and dropping it removed the `calendar` OAuth scope and its abuse surface. Scopes now: `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email`.
3. **A lead = a `Deals` row.** Rather than invent a Leads table, a lead is an open `Deals` row tied to a `Customers` contact. The follow-up layer adds `nextFollowUp` + `lostReason` — exactly what the blueprint flagged as `toBuild`.
4. **Follow-up reminders as a daily digest, not per-lead spam.** One `leadFollowupReminders` trigger (~08:00 project time) groups due leads by owner and sends each owner one message via `NotificationsModule.notify(owner, 'followup', …)` (in-app + email, honouring the owner's prefs). Reusing `notify` avoids duplicating the email/quota/consent logic in Messaging.gs.
5. **Sign-in = Google (`AUTH_MODE: google`).** v1 is an internal tool for the business's own staff; Google sign-in needs no password management. The kit's app-account (ID+password) code is present but unused — switchable later via the `AUTH_MODE` Script Property for a customer portal.
6. **Internal lead capture only in v1.** A public web form is the biggest abuse/validation surface; the factory rule is to analyse that before exposing a public endpoint, so it's deferred to v1.1.
7. **Owner defaults to the signed-in user.** The generated "new deal" form hard-coded a demo owner (`asha@example.com`); that's fake data in a production path, so it was changed. Unassigned leads are allowed but are surfaced (counted) by the reminder run rather than silently skipped.

## Present-but-unused in v1

Carried in by the Users page / crm blueprint and harmless: the `Attendance`, `Credentials` and `Sessions` tables, and `Accounts.gs` (only active when `AUTH_MODE` is `password`/`both`). Left in place so enabling customer portals later is a config change, not a rebuild.

## Deployment model (important for the target buyer)

The app deploys to the **customer's own** Google account and spreadsheet (they own the data). The generated web-app access is **DOMAIN** (`appsscript.json`), which assumes a Google Workspace domain. **Many target buyers (solo consultants/coaches) are on personal Gmail with no domain** — for them the deployment access must be set to "Anyone with Google account" (relying on in-app roles) during setup. This is a known setup decision to confirm live; see [CONTINUATION.md](CONTINUATION.md).

## Environment

- Kit: repository root (`../..`; `tools/create-app.mjs`, `skills/`, `templates/`).
- App: `apps/sales-crm/` in this unified repository (`google-apps-script-skills`).
- Node 24.20.0 (on PATH). clasp v3 for push/deploy (not yet run for this app).
