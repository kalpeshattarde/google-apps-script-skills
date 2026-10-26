---
name: gas-app-blueprints
description: Start a new, branded Apps Script app from a blueprint (starter, CRM, services, inventory, approvals, portal, helpdesk, HR, events, membership) with tools/create-app.mjs - works out pages, modules, tables, integrations and minimal OAuth scopes and writes a clasp-ready project with its own tests. Use when someone wants a new app of a common type or a general app to customise.
---

# New app from a blueprint

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Tool: `tools/create-app.mjs` (logic in `tools/lib/create-app.mjs`, `blueprints.mjs`, `kit-graph.mjs`). Recipe 32. Tests: `tests/create-app.test.mjs`. Related skills: `gas-app-branding`, `gas-user-accounts`, `gas-ui-ux-builder` (add screens), `gas-project-scaffolding` (apps that fit no blueprint).

## 1. Pick the blueprint
| The app is mainly about… | Blueprint | Home page | Sign-in |
|---|---|---|---|
| One kind of record you will rename (members, students, assets, projects) | `starter` | Customers | google |
| Leads, deals, follow-ups, meetings | `crm` | Pipeline | google |
| Appointments, installment payments, reminders, campaigns, client portal | `services` | Dashboard | both |
| Products, stock, orders | `inventory` | Inventory | google |
| Leave / purchase / expense requests, team tasks, forms, files | `approvals` | Approvals | google |
| Customers who log in to see their bookings and invoices | `portal` | Customers | both |
| Customer support ticket queues, SLA tracking, agent replies | `helpdesk` | Helpdesk | google |
| Employee directory, onboarding checklist, leave quotas | `hr` | Hr | google |
| Events, ticket codes, attendee check-in console | `events` | Events | google |
| Member directory, registration, renewals, dues, reports, AI assistant | `membership` | Dashboard | both |
| None of these | `--pages A,B,C --home A` with any pages from `--list`, or `gas-project-scaffolding` | | |

Admin pages in every blueprint: Notifications, Users, Settings, Logs. `node tools/create-app.mjs --list` prints the current list.

## 2. Procedure
1. Ask only what is missing: app name, company (legal) name, colour, locale, currency, time zone, who signs in (Google accounts / app accounts / both), extra or fewer pages.
2. Dry run, then show the user the plan, especially **scopes** and **Script Properties**:
   `node tools/create-app.mjs --blueprint <id> --name "<App>" --company "<Co>" --color "#rrggbb" --locale en-US --currency USD --timezone Area/City --out ../<folder> --dry-run`
3. Write it (same command without `--dry-run`). Never into the kit folder; never `--force` into a folder with someone's work without asking.
4. `cd <folder> && node --test "tests/*.test.mjs"` — must pass before any Google step.
5. Walk the user through the generated `README.md`: `clasp create-script` in an **empty folder** next to the project, its `scriptId` copied into `.clasp.json` (never inside the project: it would replace `src/appsscript.json` — `gas-clasp`), `clasp push`, `setupDatabase`, `installTriggers` (if listed), deploy, **Settings → Branding**, Script Properties.
6. Record the deployment id and /exec URL in the app's README.

Own tables or an answers file from the app maker? Run `node tools/create-app.mjs --answers <file.json|prompt.md> --out ../<folder>` (flags win). The new project gets `BRIEF.md`; read it first.
The tables should match a spreadsheet someone uploaded? Use `gas-sheet-to-app` first: `node tools/sheet-intake.mjs answers <dictionary.json>` writes the answers file from its column dictionary.
Given a project prompt from the catalog's New project wizard (or `create-app --brief`)? Follow its "Build it, step by step" section. Its plan is worked out from the kit's files, so prefer it to guesses. Before building, ask the user about every part marked _Not given_, and save the prompt in the new project as `BRIEF.md`.

For a customized build, use `--pages` to choose and order pages, `--home` to choose the landing page, `--add` to include optional libraries/integrations, and `--access` / `--execute-as` for deployment settings. The browser app maker additionally supports per-page title/section/minimum role, reusable schema-driven pages for own tables (as a list or as cards: `view`), field validation rules (minimum, maximum and default), links between tables (`type: 'ref'`), sample rows (`samples` → `src/SampleRows.gs`, run `addSampleRows` once), and `ownWrite`. Review the generated plan before writing; added files may introduce permissions or Script Properties.

## 3. What the generator decides (so you don't hand-pick)
| Copied | Rule |
|---|---|
| Feature module | Owns a route a chosen page calls; `Accounts.gs` when sign-in ≠ google; modules another module's header "Needs:" |
| Integration | Module header "Needs: X.gs", blueprint `integrations`, or a copied route calls it (`files.*` → DriveFiles) |
| `Http` / `Jobs` / `Triggers` / `Webhook` | Integration calls `Http`; module has `jobs`/`triggers` or Automations page; WhatsApp/Razorpay present |
| Tables (`Schemas.gs`) | Declared/used by copied modules, named by pages, written by copied routes; nothing else |
| `AppRoutes.gs` | Only the routes the pages call, plus their helper functions |
| OAuth scopes | Services the copied code calls (`CalendarApp` → calendar, `DriveApp` → drive, `UrlFetchApp` → external_request, `MailApp` → send_mail) |
| `Config.gs` | `APP.NAME`, `APP.BRAND.*`, `APP.AUTH_MODE`, `APP.HOME_PAGE`; the rest unchanged |

## 4. Customise after generating
- **Rename what people see, keep the key.** `Customers` → "Members": set `sheet: 'Members'` in `src/Schemas.gs` and the page title in `src/KitPages.gs`; leave the key `Customers` so routes and pages keep working. Change field labels in the page's column list.
- **Add a field:** add it to `SCHEMAS.<Table>.fields`, re-run `setupDatabase` (adds the column, never deletes), add it to the page's columns/form.
- **Add a page:** pick a mockup in the catalog (`gas-visual-component-selector`), copy `templates/frontend/pages/Page<Name>.html` and its `KIT_PAGES` entry, plus the module that owns its routes (check with `--dry-run --pages …`).
- **Own-table page:** mark a user-defined table as a page in the app maker. The generated generic records page reads the table schema and caller permissions from `records.schema`; field rules and role restrictions remain enforced by the server.
- **Field options and a table from a spreadsheet:** labels, help lines, list columns, hidden (server-only) and read-only fields, a whole-value format with its message and an example, field order, page menu icons; or paste a sheet's header and a few rows to get a proposed table. Rules, limits and what each does at run time: recipe 32 §5. Formats are written as `new RegExp(<escaped string>)`, never a regex literal from the person's text.
- **Branding later:** in the app, Settings → Branding (`gas-app-branding`).
- **Upgrade the kit files later:** regenerate with the same options (`app.json`) into a new folder and diff; keep your `Schemas.gs`, `AppRoutes.gs` and `Config.gs` changes.

## 5. Checklist
- [ ] Dry-run plan reviewed with the user (pages, scopes, properties, deployment access).
- [ ] Generated tests pass locally.
- [ ] README steps done; first admin exists; Settings → Branding filled; triggers installed if listed.
- [ ] Sign-in matches the audience (`gas-user-accounts`): app accounts need access ANYONE_ANONYMOUS.
- [ ] Nothing in the kit folder was changed for this app.
