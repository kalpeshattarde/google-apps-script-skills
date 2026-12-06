# Project structure guide

How to organise your own Apps Script projects so this kit — and the AI assistant using it — can build, extend and rebuild them cleanly. One kit, many apps.

Companion docs: [PROMPT-GUIDE.md](PROMPT-GUIDE.md) (what to ask), [USER-GUIDE.md](USER-GUIDE.md) (the workflow), [templates/README.md](templates/README.md) (scopes and Script Properties per module).

---

## 1. Kit and projects are separate folders

The kit is a **reference library**. Each app you build is its **own project folder** with its own Apps Script project and spreadsheet. Never build an app inside the kit folder.

```
<your-workspace>\
├── google-apps-script-skills\        ← the repository (skills, catalog, templates, shared framework, apps\). Read from kit templates; build apps in Projects\ or apps\.
└── Projects\                          ← your apps, one folder each
    ├── studio-bookings\
    ├── fee-collection\
    ├── inventory\
    └── sheets-tools\
```

Why: each app gets its own git history, deployments, Script Properties and triggers; the kit can be updated without touching your apps; the assistant can tell "kit code" from "your code".

---

## 2. Inside one project folder

```
studio-bookings/
├── .clasp.json            { "scriptId": "…", "rootDir": "src" }      — links the folder to the Apps Script project
├── .gitignore             node_modules/, *.log, local notes with secrets (none should exist)
├── README.md              the app's own facts (template in section 9)
├── AGENTS.md              instructions for every AI agent (template in section 6)
├── CLAUDE.md              one line for Claude Code: "read AGENTS.md"
├── src/                   ← everything clasp pushes to Apps Script, and nothing else
│   ├── appsscript.json        manifest: V8, timeZone, oauthScopes, webapp settings
│   │
│   ├── Config.gs              ┐
│   ├── Utils.gs               │
│   ├── Validate.gs            │ core, copied from the kit's templates/backend
│   ├── Auth.gs                │ (keep the names; edit only Config.gs's APP block)
│   ├── Log.gs                 │
│   ├── Db.gs                  │
│   ├── Api.gs                 │
│   ├── WebApp.gs              ┘
│   ├── Http.gs / Jobs.gs / Triggers.gs / Webhook.gs    only if the app needs them
│   │
│   ├── Schemas.gs             YOUR tables (start from templates/data, delete the examples you don't use)
│   ├── AppRoutes.gs           YOUR server actions: const APP_ROUTES = { 'bookings.create': {…}, … }
│   ├── AppJobs.gs             YOUR background jobs: const APP_JOB_HANDLERS = { … }   (if any)
│   ├── WhatsApp.gs …          integrations you use, from templates/integrations
│   ├── Payments.gs …          feature modules for the screens you use, from templates/modules (unchanged)
│   │
│   ├── Index.html             page shell (from templates/frontend)
│   ├── App.html               single-page view logic (optional if using pages)
│   ├── AppShell.html          production shell with navigation (from templates/frontend)
│   ├── KitPages.gs            production page registry (from templates/frontend/pages)
│   ├── PagePayments.html …    the screens you use (from templates/frontend/pages)
│   ├── Sidebar.html           only for Sheets sidebars
│   └── UiKit.html             copied unchanged from the kit (generated; never edit)
│
├── tests/
│   ├── lib/                   copied from the kit's tests/lib (gas-mocks.mjs, load-gs.mjs)
│   └── app.test.mjs           your tests (example in section 5)
└── docs/                      optional: decisions, screenshots, chosen mockups
```

Rules that keep it working:

- **Everything in `src/` shares one global scope** once it reaches Apps Script, however you name or nest files. clasp turns subfolders into file names with a slash (`src/server/Api.gs` becomes `server/Api`), but that is only a label.
- **Your code goes in your files** (`Schemas.gs`, `AppRoutes.gs`, `AppJobs.gs`, `App.html`); kit files stay as copied, so a newer kit version can replace them. If you must change a kit file, note it in the app README.
- **One definition per global name.** Don't keep a kit file and an older helper that defines the same function or `const` (`doGet`, `api`, `getSpreadsheet_` …). A duplicate `const` stops the whole project ("Identifier has already been declared"); a duplicate `function` silently uses whichever file loads last. The same applies to the single-file playbook's modules: use either them or `templates/`, not both.
- **Registries, not top-level patches.** Add routes and jobs inside `APP_ROUTES` / `APP_JOB_HANDLERS` object literals — never `API_ROUTES.x = …` or `JOB_HANDLERS.x = …` from another file.
- **No secrets in any file.** Keys go in Script Properties (Project Settings → Script properties).
- Local file extension: depending on your clasp version and settings, server files are `.gs` or `.js` locally; both become script files in Apps Script. If `clasp push` skips your `.gs` files, check the script-extension options for your clasp version (`clasp --help`).

---

## 3. Pick modules by app type

Copy only what the app uses. ✓ = needed, ○ = optional, blank = leave out.

| Module (kit file) | Sheets tool (sidebar/menu) | Staff web app | Client portal | Public form | Automation only | Webhook receiver |
|---|---|---|---|---|---|---|
| Config, Utils, Validate, Log | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Branding (`getBranding_`, white-label name/logo/colour) | ○ | ○ | ○ | ○ | | |
| Auth (roles from `_Users`) | ✓ | ✓ | ✓ | ○ | | |
| Accounts (app sign-in: login ID + password) | | ○ | ○ (no Google account) | | | |
| Db + Schemas | ✓ | ✓ | ✓ | ✓ | ○ | ○ |
| Api + AppRoutes | ✓ | ✓ | ✓ | ✓ | | |
| WebApp (`doGet`, menu, sidebar) | ✓ | ✓ | ✓ | ✓ | | ○ (health check) |
| Index + App + UiKit | ○ (dialog) | ✓ | ✓ | ✓ | | |
| Sidebar | ✓ | | | | | |
| Jobs + Triggers | ○ | ○ | ○ | ○ | ✓ | ✓ |
| Http | ○ | ○ | ○ | ○ | ✓ | ✓ |
| Webhook (`doPost`, inbox) | | ○ | ○ | ○ | | ✓ |
| Messaging / WhatsApp / Razorpay / Stripe / Shopify / Slack / Twilio / Reports / PdfEngine / DriveFiles / GmailSync / CalendarSync / FormsBridge / ExcelBridge / OAuth2Client / AiClient / AiTools | as needed | as needed | as needed | as needed | as needed | as needed |
| Feature modules (`templates/modules/`) — Payments, People, Settings, Notifications, Portal, Inventory, Analytics, Campaigns, Forms, Accounts, Helpdesk, HR, Events | per screen | per screen | Portal, Payments, Notifications, Helpdesk | — | Payments / Campaigns (jobs) | — |

Feature modules are the server side of the catalog's mockups: pick the module for each screen you use (the table in [templates/README.md](templates/README.md#feature-modules) lists routes, tables and dependencies). Copy them unchanged, like the other kit files; your own routes still go in `AppRoutes.gs`.

For the screens themselves, you can copy the pre-generated `templates/frontend/pages/Page<Name>.html` files along with `templates/frontend/AppShell.html` and `templates/frontend/pages/KitPages.gs`. `WebApp.gs` automatically routes `?page=Name` to each page with role checking and responsive navigation, without needing to hand-port mockup logic.

Deployment settings per type: [skills/gas-project-scaffolding/SKILL.md](skills/gas-project-scaffolding/SKILL.md) (architecture table) and [recipes/21-deploy-version-maintain.md](recipes/21-deploy-version-maintain.md).

Things one Apps Script project should not try to be (move that part elsewhere): realtime collaboration, offline apps, logins for people without Google accounts at scale, header-signed webhooks, very large or heavily concurrent tables — see [research/limitations.md](research/limitations.md).

---

## 4. Set up a new project (step by step)

**Fastest path — let the generator do this section for you.** For a common app type, `node tools/create-app.mjs --blueprint <starter|crm|services|inventory|approvals|portal|helpdesk|hr|events|membership> --name "<App>" --company "<Co>" --out ../<folder>` writes the folder below with only the modules, tables, pages and scopes that app needs (and `Accounts.gs` when sign-in isn't Google-only), then its own tests. See [skills/gas-app-blueprints/SKILL.md](skills/gas-app-blueprints/SKILL.md). The manual steps below are for an app that fits no blueprint, or to understand what the generator produced.

PowerShell, from your Projects folder. Replace `<KIT>` with the repository path, e.g. `D:\Projects\google-apps-script-skills`.

```powershell
# 1. Create the Apps Script project (bound to a new spreadsheet) and the folder
mkdir studio-bookings; cd studio-bookings
mkdir src, tests
clasp create-script --type sheets --title "Studio bookings" --rootDir src   # clasp 3; while src is still empty: it writes its own
Remove-Item src\Code.gs                                                    # appsscript.json and Code.gs there (the kit's manifest replaces it below)

# 2. Copy the kit modules you chose (section 3)
Copy-Item "<KIT>\templates\backend\*"  src\
Copy-Item "<KIT>\templates\data\*"     src\
Copy-Item "<KIT>\templates\frontend\*" src\
Copy-Item "<KIT>\tests\lib" tests\lib -Recurse

# 3. Version control
git init; git add .; git commit -m "Start from kit templates"
```

Then, with the assistant (or by hand):

1. Edit `src/appsscript.json`: `timeZone`, `oauthScopes`, `webapp` settings.
2. Edit `APP` in `src/Config.gs`; trim `Schemas.gs`, `AppRoutes.gs`, `TRIGGER_SPECS` to your app.
3. `clasp push`, open the editor, run `setupDatabase()` once (you become admin in `_Users`), add Script Properties, run `installTriggers()` from the account that should own automations.
4. Test deployment (`/dev`), then Deploy → New deployment → Web app. Record the deployment id in the app README.

Easier: open Claude Code in the new folder and use the brief from [PROMPT-GUIDE.md](PROMPT-GUIDE.md#32-start-a-new-app) — `/gas:gas-project-scaffolding` does these steps with you.

---

## 5. Tests in your project

The kit's fakes run your `.gs` files on your computer — no Google account needed. After copying `tests/lib/`, write tests that load **your** files:

```javascript
// tests/app.test.mjs — run with: node --test "tests/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const FILES = ['Config', 'Utils', 'Validate', 'Auth', 'Log', 'Db', 'Api', 'WebApp', 'Schemas', 'AppRoutes']
  .map(name => 'src/' + name + '.gs');

test('files load in any order', () => {
  assert.doesNotThrow(() => loadGs([...FILES].reverse()));
});

test('the first user becomes admin and can list a table', () => {
  const { run } = loadGs(FILES);
  run('setupDatabase()');                      // creates the sheets; the fake signed-in user becomes admin
  const res = run(`api('records.list', { table: 'Customers' })`);
  assert.equal(res.ok, true, JSON.stringify(res.error));
});

test('people not in _Users are refused', () => {
  let user = 'owner@example.com';                        // the fake signed-in user, changeable per step
  const { run } = loadGs(FILES, { activeUser: () => user });
  run('setupDatabase()');                                 // owner becomes admin
  user = 'stranger@example.com';
  const res = run(`api('records.list', { table: 'Customers' })`);
  assert.equal(res.error.code, 'FORBIDDEN');
});
```

Paths in `loadGs` are relative to the project folder (the folder that contains `tests/`). Adjust `FILES` to the files you kept, and the table name to one in your `Schemas.gs`. Requires Node.js 22+.

---

## 6. Tell your AI tool about the kit

### Install the skills once

`node <KIT>/tools/install-skills.mjs --agent all` makes the kit's skills available to Claude Code, Codex, Antigravity, Gemini CLI, Cursor and Copilot in every project ([AGENT-SETUP.md](AGENT-SETUP.md)); `--scope project --project .` limits them to one project.

### The project's rules file

Put the rules in `AGENTS.md` at the project root — Codex, Copilot and Cursor read it, Gemini CLI can import it from `GEMINI.md` (`@./AGENTS.md`), and a one-line `CLAUDE.md` ("Read AGENTS.md before any change") covers Claude Code. `tools/create-app.mjs` writes both for you.

```markdown
# <App name> — instructions for AI coding agents

Google Apps Script project. Code to push lives in `src/`; tests in `tests/` (`node --test "tests/*.test.mjs"`).
Kit: <KIT> — use the `google-apps-script` skill (or `/gas:*` skills). Read the kit's templates and recipes
instead of inventing patterns; adapt them to this project.

Rules
- Inspect before editing; keep working behaviour; smallest change; explain removals.
- Server actions are routes in `APP_ROUTES` (src/AppRoutes.gs); tables in `SCHEMAS` (src/Schemas.gs);
  background jobs in `APP_JOB_HANDLERS` (src/AppJobs.gs). No new public functions, no top-level cross-file references.
- Kit files in src/ (Config, Utils, Validate, Auth, Log, Db, Http, Api, Jobs, Triggers, Webhook, WebApp, UiKit, and feature modules such as Payments.gs)
  are not edited unless noted in README.md.
- No secrets in code. New Script Properties and scopes must be listed in README.md.
- Ask before sending messages, changing sharing, deleting data or adding broad scopes.
- After changes: run the tests, then list what to deploy (new version on deployment <id>) and how to roll back.
```

### Other assistants

Tools that read a rules file but not skills: point them at `<KIT>\SKILL.md` (the routing table) and the `<KIT>\skills\<name>\SKILL.md` it names, or at `<KIT>\App Script Skills.md`. Other rules-file locations exist (`.github/copilot-instructions.md`, `.cursor/rules/`) — check the tool's current documentation.

For chat-only assistants (no file access), upload `App Script Skills.md` and paste the files you're changing; paste test output back yourself.

---

## 7. Several apps: share code or copy it?

| Option | Use when | Watch out |
|---|---|---|
| **Copy kit templates into each project** (recommended) | Most cases | Each app updates on its own schedule; note the kit date in the app README |
| **Apps Script library** for shared helpers | Several apps need the exact same stable helpers | Pin a library version; library functions can't be called by `google.script.run` from pages; every change needs a new library version and an update in each app |
| **One big project for many apps** | Avoid | Triggers, quotas, permissions and deployments get tangled; one bad push breaks everything |

Update an app to a newer kit: diff the kit's `templates/` against the app's copies, take the changes into the kit files only, run the app's tests, deploy a new version.

---

## 8. Rebuild an existing project into this structure

For a project that works but is messy, slow or risky. Do it in small, deployable steps — never one big rewrite.

1. **Get it local and safe:** `clasp clone-script <SCRIPT_ID>` into a new folder; `git init`; commit exactly what's deployed ("baseline").
2. **Audit:** `/gas:gas-project-audit` — ranked findings and a migration plan. Write down what must not change.
3. **Add tests around today's behaviour** for the parts you'll touch (tests/lib + a few cases).
4. **Move in steps**, deploying after each:
   1. Manifest: V8, time zone, explicit scopes.
   2. Secrets out of code into Script Properties.
   3. Add `Utils.gs`/`Log.gs`; replace duplicated helpers one at a time (delete the old definition in the same step).
   4. Introduce `Api.gs` with routes that call the existing functions; switch pages to `api()`; make old public functions private (`_`).
   5. Describe existing sheets in `Schemas.gs` (match current headers; never rename or delete columns silently); move reads/writes to `Db`.
   6. Long loops → jobs; triggers → `TRIGGER_SPECS` installed from one owner account; webhooks → inbox.
   7. UI screens → kit components, one screen at a time.
5. **After each step:** tests pass, `/dev` checked, new version on the same deployment, note in the README.

---

## 9. The app's README (template)

```markdown
# <App name>
Purpose: <one line>. Users: <who>. Architecture: <bound sidebar | web app (execute as …, access …)> — why: <reason>.

| Item | Value |
|---|---|
| Script id | … |
| Spreadsheet | <name> (id in Script Property SPREADSHEET_ID if standalone) |
| Deployment id / URL | … / …/exec |
| Kit version | templates copied on <date> |

Script Properties: NAME — purpose (never the value)
Triggers (owner: <account>): runJobs every 5 min; dailyMaintenance 03:00; …
Scopes: <list and why>
Kit files changed locally: <none | file — reason>
Releases: <date> v<N> "<summary>" — rollback: v<N-1>
Open issues: …
```

---

## 10. Naming conventions

| Thing | Convention | Example |
|---|---|---|
| Project folder | kebab-case, purpose first | `fee-collection` |
| Data sheets | Plural nouns, PascalCase | `Bookings`, `Payments` |
| System sheets | Leading underscore | `_Users`, `_Logs`, `_Jobs`, `_Inbox` |
| Columns | camelCase field names in row 1 | `customerEmail`, `dueDate` |
| Server actions (routes) | `area.action` | `bookings.create`, `payments.remind` |
| Private functions | trailing underscore | `sendReminder_` |
| Script Properties | UPPER_SNAKE_CASE | `WABA_TOKEN`, `WEBHOOK_KEY_RAZORPAY` |
| Your files | Purpose names | `AppRoutes.gs`, `AppJobs.gs`, `Bookings.html` |

## 11. Checklist for a new project folder

- [ ] Separate folder outside the kit; git initialised
- [ ] `.clasp.json` with `rootDir: "src"`; only Apps Script files in `src/`
- [ ] Only the modules the app needs (section 3); no duplicate global names
- [ ] `appsscript.json`: V8, time zone, narrow scopes, web app settings
- [ ] Your tables in `Schemas.gs`, your actions in `AppRoutes.gs`, your jobs in `AppJobs.gs`
- [ ] `tests/lib` copied; at least the load-order test and one test per route you wrote
- [ ] `AGENTS.md` (plus a one-line `CLAUDE.md`) pointing at the kit; skills installed for your agent ([AGENT-SETUP.md](AGENT-SETUP.md))
- [ ] App README with ids, Script Properties (names only), triggers and owner, release log
