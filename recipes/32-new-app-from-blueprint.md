# 32 · A new app from a blueprint (`tools/create-app.mjs`)

**Problem.** Starting a new Apps Script app means picking files from the kit by hand: which modules a page needs, which tables, which integrations, which OAuth scopes. Too much gets copied (and asks for permissions it never uses), or too little (routes answer `Unknown action`).

**Recommended solution.** Pick a blueprint (a list of screens) and let the generator work out the rest from the kit's own sources: page → server actions → files that own those routes → tables, integrations and scopes. You get a branded, clasp-ready project with its own tests.

**Prerequisites.** Node.js 22+. The kit folder (run `node tools/build-catalog.mjs` once so the generated pages exist).

## 1. Choose

```bash
node tools/create-app.mjs --list
```

| Blueprint | Pages | Sign-in |
|---|---|---|
| `starter` | Customers (rename it), Notifications, Users, Settings, Logs | google |
| `crm` | Pipeline, Customers, Tasks, Calendar + admin pages | google |
| `services` | Dashboard, Customers, Calendar, Payments, Campaigns, Analytics, Reports, Register (public), Portal + admin pages | both |
| `inventory` | Inventory, Search (orders), Customers + admin pages | google |
| `approvals` | Approvals, Tasks, Form builder, Files + admin pages | google |
| `portal` | Customers, Payments, Calendar, Portal (customers sign in) + admin pages | both |
| `helpdesk` | Helpdesk, Customers + admin pages | google |
| `hr` | Hr, Customers + admin pages | google |
| `events` | Events, Register, Customers + admin pages | google |
| `membership` | Dashboard, Customers (Members), Register, Payments, Reports, AiCopilot + admin pages | both |

Admin pages = Notifications, Users, Settings, Logs. Your own selection: `--pages Customers,Tasks,Users,Settings --home Tasks`.

## 2. Generate

```bash
node tools/create-app.mjs --blueprint crm --name "Acme CRM" --company "Acme Ltd" \
  --color "#1d4ed8" --locale en-US --currency USD --timezone America/New_York --out ../acme-crm --dry-run
```

`--dry-run` prints the plan (pages, modules, integrations, tables, AppRoutes routes, scopes, Script Properties, deployment) and writes nothing. Drop it to write. The tool refuses a non-empty folder (unless `--force`, which only overwrites the files it generates and never deletes) and refuses to write inside the kit.

Customize the plan with `--pages Customers,Tasks,Users,Settings --home Tasks` (page order is navigation order), `--add I18n,Stripe` (optional kit files), `--logo`, `--support-email`, `--access`, `--execute-as`, or `--standalone`. Run `node tools/create-app.mjs --help` for the accepted values. The browser app maker offers the same generator options plus page-specific presentation/access settings and the field-level options described below.

## 3. What you get

```
acme-crm/
├── src/                appsscript.json (scopes the copied code needs), Config.gs (your APP values),
│                       kit files unchanged, Schemas.gs and AppRoutes.gs cut down to what the pages use,
│                       KitPages.gs (only your pages), Page*.html, UiKit.html, AppShell.html, Sidebar.html
├── tests/app.test.mjs  smoke tests on the kit's fakes (+ tests/lib copied from the kit)
├── README.md           setup steps, Script Properties, sign-in, next steps
├── AGENTS.md           rules for any AI agent (CLAUDE.md: one line pointing Claude Code at it)
├── app.json            the choices (blueprint, branding, pages, scopes) for later upgrades
└── .clasp.json.example, .gitignore
```

What decides what:

| Copied | Because |
|---|---|
| A feature module | It owns a route one of your pages calls (or `--auth` ≠ google → `Accounts.gs`; or another module's header says it needs it) |
| An integration | A module's header says "Needs: X.gs", the blueprint lists it (Messaging for email), or a copied route calls it (`files.*` → DriveFiles) |
| `Http`, `Jobs`, `Triggers`, `Webhook` | An included integration calls `Http`; a module has jobs or triggers; WhatsApp/Razorpay need webhooks |
| A table | A copied module declares or uses it, a page names it, or a copied route writes it |
| A scope | A copied file calls that service (`CalendarApp` → calendar, `DriveApp` → drive, `UrlFetchApp` → external_request …) |

## 4. Then

1. `cd ../acme-crm && node --test "tests/*.test.mjs"` — works before you touch Google.
2. Follow the generated README: `clasp create-script … --rootDir src`, `clasp push`, run `setupDatabase`, deploy, **Settings → Branding**.
3. Extend with the kit's skills: new screens with `gas-ui-ux-builder`, new tables in `src/Schemas.gs`, routes in `src/AppRoutes.gs`.

## 5. Or: a project prompt for your AI agent

The catalog's **New project** tab (`previews/index.html#project`, also in the standalone bundle) writes the whole job down as one Markdown file. Step 6, **Describe it**, takes your goal, users, data, rules, automations, integrations and "done when", plus optional extras (Chat app, Studio steps, link previews, Looker connector, sheet formulas, agent access). Step 8, **Project prompt**, shows the result, with **Copy prompt** and **Download .md**. The same file from the command line:

```bash
node tools/create-app.mjs --blueprint crm --name "Acme CRM" --company "Acme Ltd" --brief acme-brief.md \
  --agent codex --extras chat,looker --goal "Track every deal from lead to invoice." --done "Weekly pipeline review works on a phone"
```

| Part of the prompt | Comes from |
|---|---|
| First line (`/gas:gas-app-blueprints`, `$gas-app-blueprints`, "Use the gas-app-blueprints skill.") | The agent you pick (PROMPT-GUIDE §2) |
| 1–8: goal, users, data, screens, rules, automations, integrations, done | Your answers. An empty part says _Not given_ and asks the agent to propose it. Each part adds what the plan already fixes |
| Data: one table per record type, with fields and rules | `SCHEMAS` in `templates/data/Schemas.gs` (type, required, unique, values, access, `ownRows`) |
| Screens: each page's server actions, production rules and limits | The mockup's implementation notes and MOCK ROUTES |
| The plan: files, routes, tables, scopes, Script Properties, triggers, web app | `planApp()`: the same plan as `--dry-run` |
| Build steps with commands; skills in order; how to work; done when; checks on a real account | APP-FLOWS.md stages 3–11, the kit's rules, recipe 35 |

The app maker is also available on its own page (`previews/app-maker.html`, offline `dist/gas-app-maker.html`). It keeps multiple browser-saved projects, supports duplicate/rename/delete, example starting points, simple and advanced modes, and a step navigator with completion status. Advanced page settings control navigation order, title, section and a minimum role (the selected role can only be stricter than the page's default). Deployment settings include access and execute-as; the added-files checklist can include optional backend libraries or integrations. Browser-saved work stays in that browser; use the answers export to move it elsewhere.

- **Your own tables**: start from a table template or add tables and fields. Field rules include type, required, unique, enum choices, minimum, maximum and default. Set read, write and delete roles; `ownRows` limits customers to their own rows, while `ownWrite` controls whether they can create/update their own records. Mark a table as a page to include a generic schema-driven list and form in the generated app. The generator adds system fields (`id`, `createdAt`, `updatedAt`, `archivedAt`) and the generated tests exercise the table routes.
- **Answers file**: **Save answers (.json)** and **Load answers…** (`.json` or a downloaded project prompt). The prompt ends with the same JSON. `node tools/create-app.mjs --answers field-ops-answers.json --out ../field-ops` builds from it; explicit flags override answers, while own tables and page settings are supplied by the answers.
- **`BRIEF.md`**: every project `create-app` writes gets the prompt in its in-project form (step 1 marked done, kit tools called by path). An existing `BRIEF.md` is never overwritten, even with `--force`.

`--detail short` leaves out the field tables and per-page notes. The wizard and `--brief` run the same code (`previews/brief.js`, loaded in Node by `tools/lib/brief.mjs`); `tests/brief.test.mjs` checks that every path and skill the prompt names exists.

## 6. Checklist

- [ ] `--dry-run` reviewed: no scope you cannot explain to your users.
- [ ] App name and company correct (they also show in the sheet menu and emails).
- [ ] Sign-in mode and web app access match who uses the app (recipe 31).
- [ ] Generated tests pass; README steps done; first deployment's /exec URL recorded.
- [ ] Tests of the generator: `tests/create-app.test.mjs` (every blueprint loads, sets up and serves its pages; scopes; validation; folder safety).
