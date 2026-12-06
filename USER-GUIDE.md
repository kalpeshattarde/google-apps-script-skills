# User guide

For people who build Google Apps Script tools with Claude Code and want to start from "I want a screen like this" rather than from code. You don't need to know Apps Script well; you do need a Google account, a spreadsheet to work with, and Claude Code.

If you only want to install the kit, see [README.md](README.md#install-for-your-ai-agent) (any agent: [AGENT-SETUP.md](AGENT-SETUP.md)); to see which apps you can build and the steps for each, [APP-FLOWS.md](APP-FLOWS.md). For how to phrase requests (and use other AI tools), see [PROMPT-GUIDE.md](PROMPT-GUIDE.md); for how to lay out each app's folder, see [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md).

---

## 1. The idea in one picture

```
 Visual catalog            Component page                 Claude Code                 Your Apps Script project
 (previews/index.html) →   demo + 10 answers + prompt  →  inspects, plans, builds  →  tested, deployed
      pick a screen            understand it                 using the kit's templates      new version
```

Three things make this work:

- **The catalog is honest.** Every component says whether it works in a Sheets sidebar, a dialog, a web app, or an external website — and what to do instead when it doesn't.
- **The mockups talk to a fake server** that uses the same action names as the real server code (`records.list`, `jobs.start`, …). Ready-made production pages (`templates/frontend/pages/Page<Name>.html`) are compiled directly from the mockups, dropping mock fixtures and wiring navigation automatically.
- **The prompt tells Claude Code to look at your project first,** so it reuses what you have instead of pasting a new framework over it.

---

## 2. Browse the catalog

Open `previews/index.html` by double-clicking it. (Prefer one file you can email or keep on a USB stick? Open `dist/gas-kit-standalone.html` — same catalog, all mockups and the docs in one file.)

**Search** understands plain words: try `approval`, `upload`, `overdue`, `sidebar`, `chart`, `whatsapp`. Results are ranked by name first, then keywords, then descriptions.

**Filters** (left side; a **Filters** button on phones):

| Filter | Use it when |
|---|---|
| Category | You know the kind of screen (tables, forms, dashboards, business apps…) |
| Complexity | You want something you can ship this week (Basic) |
| Implementation | You want to avoid external libraries or extra services |
| Apps Script compatibility | It **must** run in a specific place, e.g. inside the Sheets sidebar |
| Only with interactive demo | You want to click around first |

**Reading a card:**

- Badge: **Native** (built into Google), **Custom HTML** (the kit builds it), **Library** (needs an external JS library), **Backend** (needs another service), **Unsupported** (Apps Script can't do it; the page explains the alternative).
- Letters **S D W E** = Sidebar, Dialog, Web app, External site. Green = works, amber = works with limits, struck-through = not supported.
- **Quick look** opens the mockup in a popup.

The other tabs:

- **UI → Apps Script** — for each requirement ("paginate a large table", "send a WhatsApp reminder") the preferred implementation, the alternative, and when to choose a different architecture.
- **Capabilities** — what each Apps Script service can do, with a minimal code example to copy.
- **Integrations** — libraries, services and alternatives (AppSheet, Looker Studio, Supabase…) with licence and security notes.
- **Skills & workflow** — the Claude Code commands.

---

## 3. Read a component page

Every component page answers the same ten questions, in order:

1. What am I looking at?
2. What business problem does it solve?
3. When should I use it (and when not)?
4. What will the user experience look like?
5. Which Apps Script services and functions are involved?
6. Which HTML/CSS/JavaScript techniques are involved?
7. What files do I need? (a suggested project tree: ✓ = ready in the kit, + = you write it)
8. How do I connect it to Google Sheets or another Google service? (steps + starter code)
9. What changes make the mockup production-ready?
10. What are the limitations, security risks and performance implications?

**The demo** at the top is the real mockup in a frame. Switch **Sidebar 300 / Phone 390 / Tablet 768 / Desktop 1280** to see how it behaves at each width. The dark bar at the bottom of every mockup is a developer bar:

| Control | What it shows you |
|---|---|
| Latency | How the screen behaves on a slow connection (skeletons, disabled buttons) |
| Fail next call | What users see when the server fails — every screen should recover gracefully |
| Empty data | The first-run experience |
| Theme | Light / dark / follow the system |
| Implementation notes | The Apps Script services, server routes, files and limits for that screen |

Nothing in the demo is saved anywhere; reloading resets it.

---

## 4. Generate the prompt

At the bottom of a component page, **Use in my project**:

| Field | What to write | Example |
|---|---|---|
| Project folder or script | Where your Apps Script code lives on your computer (after `clasp clone-script`), or the script id | `D:\Projects\studio-payments` |
| Where it runs | Sidebar, dialog, web app or external — only supported options are listed | Apps Script web app |
| Data source | Sheet name and main columns | Sheet "Payments": customer, phone, amount, due date, status |
| Users and identity | Who uses it | Staff in our Google Workspace domain |
| Extra requirements | Anything else | Works on phones; reminders in English and Hindi |

Press **Copy prompt**. Nothing is sent anywhere — the prompt is built in your browser.

**Copy implementation notes** gives you the same information as Markdown, handy for a ticket or a teammate.

---

## 5. Build it with Claude Code

1. Get your project locally if it isn't yet: install clasp (`npm install -g @google/clasp`), run `clasp login`, then `clasp clone-script <SCRIPT_ID>` in an empty folder. (Script id: Apps Script editor → Project Settings.)
2. Open Claude Code in that folder and paste the prompt.
3. Claude Code will:
   - **inspect** your `appsscript.json`, files, existing helpers and sheets;
   - **propose** screens and states, server routes with roles, the sheet columns, and any scope or deployment change — *read this carefully and answer its questions*;
   - **implement** the smallest complete version;
   - **test** what it can locally;
   - **report** files changed, Script Properties to set, triggers to install, deployment and rollback steps, and what it could not verify.
4. Push and try it: `clasp push`, then open the **test deployment** (`/dev` URL: Deploy → Test deployments) and click through every state.
5. Release: Deploy → Manage deployments → Edit → Version: **New version** → Deploy. This keeps the same `/exec` URL. Never create a brand-new deployment for a release — webhooks and bookmarks would break.

**Say no when something looks wrong.** If the plan sends emails or WhatsApp messages, changes sharing, deletes columns, or needs broad Google permissions, ask why first.

---

## 6. Other ways to use the kit

### Start a whole branded app from a blueprint

To see the plan before asking Claude: open the catalog's **New project** tab (or press **Start a project with this page** on a component). Pick a blueprint, tick the pages you want and fill in your company details; it lists the server files, spreadsheet tables, Google permissions, Script Properties and triggers your app will need, and gives you the exact `node tools/create-app.mjs …` command to copy. Nothing is created in the browser.

The app maker keeps several projects in the browser, can duplicate, rename or remove them, and can start from an example. Choose simple mode for the essentials or advanced mode to work through the full set of options; the step navigator shows what's complete. In the page step, search and order pages, customize a page's title, section and menu icon, and require a stricter minimum role.

In step 6, **Describe it**, write what you know about the goal, users, data, rules, automations, integrations and "done when". All of these are optional; advanced mode also lets you state non-goals and design direction, and choose guided or autonomous agent work. Tick extras such as a Chat app, Workspace Studio steps, link previews, a Looker Studio connector, sheet formulas or agent access. Step 8, **Project prompt**, turns all of it into one Markdown file for your AI agent. It contains:

- your answers, as the eight-part brief from [PROMPT-GUIDE.md](PROMPT-GUIDE.md#2-the-app-brief--the-structure-of-a-good-first-prompt);
- every page with its server actions, production rules and limits;
- every table with its fields;
- the permissions, settings and triggers;
- the build steps with exact commands, the skills in order, working rules and an acceptance checklist.

The app maker also has its own page: [previews/app-maker.html](previews/app-maker.html) (offline in one file: `dist/gas-app-maker.html`). **Your own tables** adds record types the kit has no table for. Start from a table template, from a spreadsheet (**+ From a spreadsheet…**: paste a header row and a few rows; it proposes field names, labels and types for you to adjust), or define fields (type, required, unique, choices, minimum, maximum and default; in advanced mode also a label, a help line, list columns, hidden or read-only fields, and a format with its own message and an example). ↑ and ↓ set the order of the form. A field of type **link to a record** points at a record of another table (yours, the same one, or a kit table such as Customers): the generated page shows the record's name and lets people pick it by name. A field of type **auto number** assigns formatted sequential numbers (e.g. `WO-0001`) under lock. A field of type **photo** holds image references (`app-image:<id>` or URLs) and automatically brings the `Images.gs` module and Drive permissions into the plan. Set read/write/delete roles and choose whether customers see only their own rows or can write their own. Mark a table as a page to get the generic schema-driven list and form in the generated app, shown as a table or, with **Page layout: Cards**, as cards. **Preview page** tests the generated records page live in an iframe with fakes, sample data, and mobile/desktop widths. **Sample rows to try it** (0–20) adds `src/SampleRows.gs`: run **addSampleRows** once after `setupDatabase` to fill the empty tables with made-up rows that follow your field rules. **Save answers (.json)** keeps your choices; **Load answers…** reads them back, or a downloaded prompt. `node tools/create-app.mjs --answers <file> --out ../<folder>` builds the project from them, and writes the prompt into it as `BRIEF.md`.

Pick your agent (Claude Code, Codex, Antigravity, Gemini CLI, Cursor, Copilot) so the first line starts the right skill. Then press **Copy prompt** or **Download .md**. Paste the prompt into the agent opened in the kit folder, or keep the file in the project as `BRIEF.md`. Parts you left empty are marked for the agent to propose and check with you. The same file from the command line: `node tools/create-app.mjs --blueprint crm --name "Acme CRM" --brief acme-brief.md` (add `--agent codex`, `--goal "…"`, `--extras chat`; `--help` lists them).

Want a working app, not one screen? `/gas:gas-app-blueprints` (or "build me a CRM / booking / inventory / approvals / client-portal / membership app"). Claude Code runs `node tools/create-app.mjs`, which assembles a clasp-ready project with only the pages, modules, tables and Google permissions that app needs. It will ask for your **app name, company name, brand colour, locale, currency** and **who signs in**, show you a dry-run plan (especially the permissions), then write the folder and run its tests before any Google step. See [skills/gas-app-blueprints/SKILL.md](skills/gas-app-blueprints/SKILL.md).

### Start from the spreadsheet you already use

Give the agent your sheet (.xlsx or CSV, kept outside the project folder) and say "build an app on this sheet" (`gas-sheet-to-app`). It profiles every column and shows you a table: what each column becomes, its type, whether it looks like personal data, and masked examples — never your rows. Then it asks you one question: **are these real records the app must keep, or sample rows?** You go through the columns together (what "A" and "L" mean, which date format you used, which columns nobody uses any more), and it makes the app from that.

Real records move in with `gas-data-migration`: it rehearses on your computer and on dummy rows first, then migrates in Google from a copy of your sheet. Nothing is dropped — every old row is kept in `_LegacyRows`, each record keeps its old number ("Old record"), and values that didn't fit are written into the record's notes. You can run it again safely, and undo it. Steps: [recipe 39](recipes/39-sheet-to-app-and-legacy-migration.md).

### Plan and orchestrate a complete business app

Need an end-to-end system with custom entities, workflows, dashboards, scheduled reporting, and an AI assistant? Ask `/gas:gas-business-app-architect` (or "architect an app for..."). It orchestrates specialist skills across the full lifecycle:
- **Data modeling & schemas:** [skills/gas-business-data-modeling/SKILL.md](skills/gas-business-data-modeling/SKILL.md)
- **Responsive frontend & multi-device viewports:** [skills/gas-responsive-app-builder/SKILL.md](skills/gas-responsive-app-builder/SKILL.md)
- **Business workflows & state transitions:** [skills/gas-business-workflow-engine/SKILL.md](skills/gas-business-workflow-engine/SKILL.md)
- **Automated reporting & KPI calculation:** [skills/gas-automated-reporting/SKILL.md](skills/gas-automated-reporting/SKILL.md)
- **Governed AI assistant:** [skills/gas-business-ai-agent/SKILL.md](skills/gas-business-ai-agent/SKILL.md)
- **Pre-release quality & security gates:** [skills/gas-production-readiness/SKILL.md](skills/gas-production-readiness/SKILL.md)
See [skills/gas-business-app-architect/SKILL.md](skills/gas-business-app-architect/SKILL.md).

### Make it yours: name, logo and colours

The app is white-label — nothing says "Kit Wellness". In the running app, open **Settings → Branding** and set the app and company name, logo (upload a small PNG/JPEG or paste an image URL), brand colour, address and tax id, and **Settings → General** for locale and currency. The colour is adjusted automatically so text stays readable in light and dark. Ask Claude Code `/gas:gas-app-branding` if any company detail is still hard-coded anywhere. See [skills/gas-app-branding/SKILL.md](skills/gas-app-branding/SKILL.md).

### Add users and choose how they sign in

Two ways people get in: **Google sign-in** (best for staff in your Google Workspace) or **app accounts** — a login ID and password for customers or staff who don't have a Google account the app can see. Open **Users** to add a person and set their role; to turn on app accounts give someone an app password there, then switch `AUTH_MODE` to `both`. Passwords are stored hashed (salted, peppered PBKDF2) with lockout and emailed reset codes; this is a small-portal auth, not a replacement for an identity provider with 2-step verification. Ask `/gas:gas-user-accounts`. See [skills/gas-user-accounts/SKILL.md](skills/gas-user-accounts/SKILL.md).

### Try the app as a deployment before Google sees it

`node tools/gas-local.mjs serve --project <your app folder>` opens a dashboard at `http://127.0.0.1:8484/__gas/`. From there you can make versions and deployments, open the real pages as different people (owner, a colleague, an outsider, anonymous), send a test webhook and watch it arrive in `_Inbox`, run triggers, and read an execution log — all on your computer, with nothing sent anywhere. It answers the way an Apps Script deployment does (redirects, `/exec` versus `/dev`, who may open what), but it is a rehearsal: after the real deploy, run `node tools/live-check.mjs --url <your /exec URL>` and click through `/dev`. Recipe: [recipes/33-local-deployment-emulator.md](recipes/33-local-deployment-emulator.md).

### Fix or extend an existing project

Ask Claude Code: `/gas:gas-project-audit` (plugin install) or "audit this Apps Script project" (personal-skill install). It reads everything, ranks problems (critical → low) with file and line, and proposes the smallest fix. Typical finds: slow cell-by-cell loops, formulas wiped by bulk writes, duplicate triggers, webhook events lost when busy, missing error handlers in the UI, secrets in code.

### Start a new project

`/gas:gas-project-scaffolding` with a one-line description. It asks up to five questions, picks the architecture (sidebar vs web app vs AppSheet vs external backend — and explains why), designs the sheets, copies the templates and gets a first version deployed.

### Ask for a component by description

`/gas:gas-visual-component-selector a page where clients see their sessions and pay dues` returns a short brief: the component, why, where it works, its mockup, server routes, files, and the top two things to watch out for.

### Quick questions

Just ask: "why does my sidebar get null from google.script.run?", "how do I run something every morning at 9?", "my script stops after 6 minutes". The master skill routes the question to the right specialist.

---

## 7. Worked example: overdue payment reminders

Goal: staff see overdue payments and send WhatsApp reminders, with email as a fallback.

1. Catalog → search `payment` → **Payment & installment tracker**. Works in dialog and web app; sidebar is limited.
2. Demo → **Fail next call** → send a reminder for an overdue row → see the error message and that nothing is marked as reminded. That's the behaviour you want in production. **Remind all overdue** shows the background-job version with progress.
3. The page shows the pieces: the `Payments` schema, `Jobs.gs` for bulk sends, `Messaging.gs` (WhatsApp first, email fallback), `Razorpay.gs` for payment links, and a daily trigger that marks Due → Overdue.
4. Prompt: web app, sheet "Payments", staff in our domain, "WhatsApp first, email fallback; never send twice the same day".
5. Claude Code's plan should mention: Script Properties `WABA_TOKEN`, `WABA_PHONE_ID`, `GRAPH_API_VERSION`; an approved WhatsApp template name; a `remindedOn` column so a retry never double-sends; the bulk send as a background job; scope `script.external_request`.
6. You set the Script Properties (Project Settings → Script properties), run `setupDatabase()` once, run `installTriggers()` from the account that should own the automation, deploy a new version.

Every action the mockups call has a real server route in the kit's feature modules (`templates/modules/` — this example uses `Payments.gs`), tested on simulated Google services. The only exception is `projects.list`, which just feeds the app-shell navigation demo. Claude Code copies the module you need and the production page (`PagePayments.html`) into your project and adapts it.

---

## 8. Troubleshooting

| Symptom | Likely cause | What to do |
|---|---|---|
| Catalog page is blank | `previews/catalog-data.js` missing | Run `node tools/build-catalog.mjs` in the kit folder |
| A demo frame is blank | Mockup file moved or blocked by the browser | Open the mockup file directly from `mockups/` |
| `/google-apps-script` not found | Skills not installed for this agent, or installed after the session started | `node tools/install-skills.mjs --agent claude --check` (any agent: `--agent all`), then start a new session — [AGENT-SETUP.md](AGENT-SETUP.md#6-troubleshooting) |
| `/gas:…` not found | Claude Code not started with `--plugin-dir` | See [README](README.md#option-b--plugin) |
| Page works in `/dev` but not for users | Old version on the deployment | Deploy → Manage deployments → Edit → New version |
| People see Google's "Sorry, unable to open the file at this time" (or "…at present") | Their browser is signed in to several Google accounts, "Who has access" leaves them out, or they have the `/dev` link | Open it in a private window; share the `/exec` URL; check Execute as / Who has access — [gas-web-app-access](skills/gas-web-app-access/SKILL.md) |
| A copy of the app (another account) shows the original's data, or "cannot open its spreadsheet" | A spreadsheet id written in code or copied with the project | Leave `APP.SPREADSHEET_ID` empty; run `setupDatabase()` in the copy — it keeps its own ids in Script Properties |
| Server call returns `null` in the UI | A `Date` in the returned data | Return ISO strings (the kit's `toClientSafe_` does this) |
| "Exceeded maximum execution time" | Work longer than 6 minutes | Background job with checkpoints (recipe 10) |
| Automation stopped after a colleague left | Their triggers died with their access | Reinstall triggers from a shared account |
| Phone numbers show as `9.19E+11` | Sheet column formatted as number | Format the column as plain text; the kit stores phones as text |

More: [skills/gas-testing-debugging/SKILL.md](skills/gas-testing-debugging/SKILL.md).

---

## 9. Words you'll see

| Term | Meaning |
|---|---|
| Bound script | A script attached to one spreadsheet (Extensions → Apps Script) |
| Sidebar / dialog | HTML panels opened inside Sheets from a menu |
| Web app | A page served at a `script.google.com/.../exec` URL |
| Deployment / version | A deployment is the URL; a version is a frozen copy of your code. Releases = new version on the same deployment |
| Trigger | Something that runs a function automatically: on a schedule, on edit, on form submit |
| Script Properties | Per-project settings store; where secrets go |
| Scope | A permission the script asks users for (e.g. "send email as you") |
| Route | A named server action in the kit, e.g. `records.list`, called from pages with `gasRun('records.list', {...})` |
| Mock server | The fake server inside the mockups (`mockups/shared/mock.js`) |
| clasp | Google's command-line tool for Apps Script projects |
