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

The catalog's **New project** tab (`previews/index.html#project`, also in the standalone bundle) writes the whole job down as one Markdown file. Step 4, **Describe it**, takes your goal, users, data, rules, automations, integrations and "done when", plus optional extras (Chat app, Studio steps, link previews, Looker connector, sheet formulas, agent access). Step 6, **Project prompt**, shows the result, with **Copy prompt** and **Download .md**. The same file from the command line:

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

Also in the app maker (own page: `previews/app-maker.html`, offline `dist/gas-app-maker.html`):

- **Your own tables** (step 4): tables the kit doesn't have. Name (`WorkOrders`), fields of the types `Validate.gs` knows (string, text, email, phone, url, number, integer, money, boolean, date, datetime, enum with choices), required and unique flags, read/write/delete roles, and optionally "customers see only their own rows" by an email field (`ownRows`). `create-app` adds `id`, `createdAt`, `updatedAt` and `archivedAt` and writes them into `src/Schemas.gs`. The `records.*` routes serve them, and the generated tests add and list a row in each. Pages for them are listed under "still to build".
- **Answers file**: **Save answers (.json)**, **Load answers…** (a `.json` or a downloaded prompt). The prompt ends with the same JSON. `node tools/create-app.mjs --answers field-ops-answers.json --out ../field-ops` builds from it; flags win over it; own tables come only from it.
- **`BRIEF.md`**: every project `create-app` writes gets the prompt in its in-project form (step 1 marked done, kit tools called by path). An existing `BRIEF.md` is never overwritten, even with `--force`.

`--detail short` leaves out the field tables and per-page notes. The wizard and `--brief` run the same code (`previews/brief.js`, loaded in Node by `tools/lib/brief.mjs`); `tests/brief.test.mjs` checks that every path and skill the prompt names exists.

## 6. Checklist

- [ ] `--dry-run` reviewed: no scope you cannot explain to your users.
- [ ] App name and company correct (they also show in the sheet menu and emails).
- [ ] Sign-in mode and web app access match who uses the app (recipe 31).
- [ ] Generated tests pass; README steps done; first deployment's /exec URL recorded.
- [ ] Tests of the generator: `tests/create-app.test.mjs` (every blueprint loads, sets up and serves its pages; scopes; validation; folder safety).
