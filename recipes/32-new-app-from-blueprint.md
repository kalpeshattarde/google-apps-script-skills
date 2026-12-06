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
2. Follow the generated README: create the script with `clasp create-script` **in an empty folder next to the project** and copy its `scriptId` into `.clasp.json` (run inside the project, it would replace `src/appsscript.json` — skill `gas-clasp`), `clasp push`, run `setupDatabase`, deploy, **Settings → Branding**.
3. Extend with the kit's skills: new screens with `gas-ui-ux-builder`, new tables in `src/Schemas.gs`, routes in `src/AppRoutes.gs`.

## 5. Or: a project prompt for your AI agent

The catalog's **New project** tab (`previews/index.html#project`, also in the standalone bundle) writes the whole job down as one Markdown file. Step 6, **Describe it**, takes your goal, users, data, rules, automations, integrations and "done when", plus optional extras (Chat app, Studio steps, Studio starter, link previews, Looker connector, sheet formulas, agent access). Step 8, **Project prompt**, shows the result, with **Copy prompt** and **Download .md**. The same file from the command line:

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

The app maker is also available on its own page (`previews/app-maker.html`, offline `dist/gas-app-maker.html`). It keeps multiple browser-saved projects, supports duplicate/rename/delete, example starting points, simple and advanced modes, and a step navigator with completion status. Advanced page settings control navigation order, title, section, the menu icon (one of the UI kit's icons) and a minimum role (the selected role can only be stricter than the page's default). Deployment settings include access and execute-as; the added-files checklist can include optional backend libraries or integrations. Browser-saved work stays in that browser; use the answers export to move it elsewhere.

- **Your own tables**: start from a table template or add tables and fields. Field rules include type, required, unique, enum choices, minimum, maximum and default. Set read, write and delete roles; `ownRows` limits customers to their own rows, while `ownWrite` controls whether they can create/update their own records. Mark a table as a page to include a generic schema-driven list and form in the generated app. The generator adds system fields (`id`, `createdAt`, `updatedAt`, `archivedAt`) and the generated tests exercise the table routes.
- **Field options** (Advanced; ↑ and ↓ set the order of the form in any mode). The app maker and `create-app` apply the same rules with the same messages.

  | Option | What it does in the generated app | Rules |
  |---|---|---|
  | Label, help line | The form and list show the label instead of `dueDate`; the help line sits under the input and is read out with it | Label ≤ 40, help ≤ 120 characters, no `<` `>` |
  | List column | The records page lists the marked fields (otherwise the first five) | At most 6 per table; not for hidden fields |
  | Hidden (server only) | Never sent to pages and never set by them, like the kit's `calendarEventId`; only server code, automations and defaults fill it | Can't be required (give it a default) or a list column |
  | Read-only for pages | Pages show it but can't change it | Can't be required; the field customers are matched on (`ownRows`) can't be hidden or read-only |
  | Format, its message | `Validate.gs` refuses a value unless the **whole** value matches, with your message (for example `[0-9]{6}` for a PIN code) | String and text fields; a valid regular expression ≤ 200 characters; a default must match |
  | Example | The input's placeholder; the generated test uses it as the value | String and text fields; must match the format and min/max. A required field with a format needs an example or a default |

  `Schemas.gs` gets `pattern: new RegExp('^(?:…)$')` built from an escaped string (never a regex literal from your text), and `label`, `help`, `example` and `list`, which `Validate.gs` ignores and `records.schema` passes to the page.
- **Links between tables**: the field type **link to a record** (`type: 'ref'`, `ref: '<Table>'`) points at another of your tables, the same table (a parent record) or a kit table the records pages serve (Customers, Products, Users…; not internal ones like Sessions). A linked kit table joins the plan, so `setupDatabase()` creates it. A link to the same table can't be required (the first record would have nothing to link to). The server refuses a link to a missing or archived record; the records page shows names and picks by name (recipe 02, `records.options`). Links follow a renamed table in the wizard.
- **Auto-number fields**: the field type **auto number** (`type: 'autonumber'`, with optional `prefix` and `digits`, e.g. `WO-0001`). Sequential identifiers assigned atomically under `Db.withLock_` on record create, import and sample row generation; stored as `@` text to preserve leading zeros; read-only to pages and non-reusable when rows are deleted.
- **Photo fields**: the field type **photo** (`type: 'image'`), holding `app-image:<id>` or `https://...`. Automatically pulls the `Images.gs` module, `Images` table, Drive scope, and `IMAGES_FOLDER_ID` into the plan. `RecordsPage.html` displays thumbnails and offers client-side image resizing and upload.
- **Page preview in the wizard**: on any own table with a page, **Preview page** tests the generated records page live in an iframe backed by the real server `.gs` files on fakes. Switch roles (Admin, Editor, Viewer, Customer) and screen widths (desktop 1366 px, phone 390 px) to verify layout, validation, cards, and sample records.
- **Sample rows** (1–20 per table): `create-app` adds `src/SampleRows.gs` with those counts. Run **addSampleRows** once in the editor, as an admin, after `setupDatabase`: it fills only tables that are still empty, linked tables first, with values made from each field's rules (choices in turn, numbers within min and max, the example where there's a format, links to existing records) and written through `Db`, so they pass validation. A required link to an empty kit table skips that table until it has a record. The generated tests run it.
- **Page layout**: **List** (a table, the default) or **Cards** (`view: 'cards'`, for a table with a page). `KIT_PAGES` gets `view: 'cards'`, `doGet` passes it to the page, and the records page shows each record as a card: its name as the heading, choice and yes/no list fields as badges, up to four other list fields as lines, the same menu; one column on phones.
- **+ From a spreadsheet…**: paste a header row and a few rows copied from Google Sheets or Excel (tab-separated, CSV or semicolon CSV). The app maker proposes a table: camelCase field names, the sheet's own wording kept as labels, and types guessed from up to 50 rows (email, url, date, date-time, yes/no, money for currency signs or headers like Amount or Fee, phone for headers like Mobile or numbers starting with +, whole numbers, numbers, choices for a few repeated values, text for long values). Codes with leading zeros stay text, and an `ID` column is left out because every table gets `id`. A name the kit already uses gets a number (`Members` → `Members2`). Everything runs in the browser, and you adjust the result in the editor.
- **Answers file**: **Save answers (.json)** and **Load answers…** (`.json` or a downloaded project prompt). The prompt ends with the same JSON. `node tools/create-app.mjs --answers field-ops-answers.json --out ../field-ops` builds from it; explicit flags override answers, while own tables and page settings are supplied by the answers.
- **`BRIEF.md`**: every project `create-app` writes gets the prompt in its in-project form (step 1 marked done, kit tools called by path). An existing `BRIEF.md` is never overwritten, even with `--force`.

`--detail short` leaves out the field tables and per-page notes. The wizard and `--brief` run the same code (`previews/brief.js`, loaded in Node by `tools/lib/brief.mjs`); `tests/brief.test.mjs` checks that every path and skill the prompt names exists.

## 6. Checklist

- [ ] `--dry-run` reviewed: no scope you cannot explain to your users.
- [ ] App name and company correct (they also show in the sheet menu and emails).
- [ ] Sign-in mode and web app access match who uses the app (recipe 31).
- [ ] Generated tests pass; README steps done; first deployment's /exec URL recorded.
- [ ] Tests of the generator: `tests/create-app.test.mjs` (every blueprint loads, sets up and serves its pages; scopes; validation; folder safety).
