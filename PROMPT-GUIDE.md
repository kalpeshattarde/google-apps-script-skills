# Prompt guide

How to ask an AI coding assistant to build, extend or rebuild Google Apps Script apps with this kit — so you get working, safe code on the first or second try instead of the fifth.

Written for vibe coders: you describe the app; the assistant writes the code. You don't need to know Apps Script, but the clearer your prompt, the better the result. Folder layout for your projects: [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md). The workflow end to end: [USER-GUIDE.md](USER-GUIDE.md).

---

## 1. Which tool, and how it uses the kit

| Tool | How the kit reaches the assistant | Status |
|---|---|---|
| **Claude Code** (terminal, VS Code or JetBrains extension, desktop) | Skills load automatically once installed: `/google-apps-script`, `/gas-<name>` (personal skills) or `/gas:<skill-name>` (plugin). Claude reads the templates, recipes and catalog itself and can run the tests | Built and tested for this |
| **Agents that load Agent Skills** (OpenAI Codex, Google Antigravity, Gemini CLI, Cursor, GitHub Copilot) | Same skills, installed with `node tools/install-skills.mjs --agent <name>` ([AGENT-SETUP.md](AGENT-SETUP.md)). Call one by name where the agent supports it (Codex `$gas-project-audit`, Cursor `/gas-project-audit`) or name it in the prompt ("use the gas-project-audit skill") | Install folders follow each vendor's docs and the installer is tested; the skills have not been run inside each agent yet |
| **Other coding assistants that read files** | Point the assistant at the kit's Markdown: `SKILL.md` (routing table) plus the `skills/<name>/SKILL.md` it names, and keep the kit folder open in the workspace or add a rules file (see [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md#6-tell-your-ai-tool-about-the-kit)) | Should work as context; not tested |
| **Chat assistants without file access** (ChatGPT, Gemini, Claude.ai chat) | Upload or paste `App Script Skills.md` (one self-contained file) and the files you're working on. The assistant can't see your project or run tests — you paste results back | Works as reference material; you do the copying and testing |

Whatever the tool, the prompt structure below is the same.

---

## 2. The app brief — the structure of a good first prompt

Most bad results come from missing information the assistant then invents. Give it these eight parts. Short answers are fine; "don't know" is fine too — say so and ask the assistant to propose.

```text
GOAL
What the app is for and what "done" looks like for version 1, in one or two sentences.

USERS & WHERE IT RUNS
Who uses it (staff / clients / public), how many, Google accounts or not, phone or desktop.
Where: inside Google Sheets (sidebar/dialog), web app link, or a page on our existing website.

DATA
Sheets and their main columns (or "design them for me"). Rough size: rows now / in a year.
Existing spreadsheet? Give its name, not its contents. No real customer data in the prompt.

SCREENS
The screens (pick from the visual catalog if you can: component ids or mockup names).
For each: what the user sees and can do.

RULES
Who may see / edit / approve what. Validation (required fields, formats, limits).
Business rules (e.g. "no double booking", "can't approve your own request").

AUTOMATIONS
Schedules (daily 9 am…), reactions (on form submit, on payment), messages (email/WhatsApp), documents (PDF).

INTEGRATIONS
Outside services (WhatsApp Cloud API, Razorpay, Stripe, a CRM, an AI model). Which accounts exist already.

CONSTRAINTS & DONE
Must-haves (works on phones, Hindi labels, fast for 5,000 rows), must-nots (no new paid services),
and how you'll accept it (e.g. "I can add a booking from my phone and get a WhatsApp confirmation").
```

Then add the **working instructions** — the part that makes the assistant behave like a careful engineer:

```text
HOW TO WORK
1. Inspect my project first (appsscript.json, every .gs/.html file, the sheets involved). Reuse what exists.
2. Before writing code, give me a short plan: screens and states, server routes and roles, sheet columns,
   triggers, scopes, Script Properties, and anything Apps Script can't do well for this (with the alternative).
3. Build the smallest complete version; validate on the server; lock writes; return ISO dates, not Date objects;
   render data with textContent; no secrets in code.
4. Test what can be tested (the kit's Node tests on fakes; the UI at phone width) and tell me what you could not test.
5. Finish with: files changed, Script Properties to set, triggers to install and from which account,
   deployment steps (new version on the existing deployment), rollback, open questions.
Ask before anything that sends messages, changes sharing, deletes data, or needs broad Google permissions.
```

In Claude Code, put the skill command on the first line (`/gas:gas-project-scaffolding` for a new app, `/gas:gas-ui-ux-builder` for a screen, `/gas:gas-project-audit` for an existing project; without the plugin, `/gas-project-scaffolding` and so on). In Codex write `$gas-project-scaffolding`; in Antigravity, Gemini CLI, Cursor or Copilot name the skill in the first line ("Use the gas-project-scaffolding skill."). The skill already contains the working instructions, so you can shorten that block — keep the brief.

---

## 3. Prompts by stage

Copy, fill the `<…>` parts, delete what doesn't apply. Claude Code plugin commands are shown; in other agents swap the first line for the skill's name (Codex `$gas-…`, others "Use the gas-… skill.") and keep the text.

### 3.0 Orchestrate a complete business application

```text
/gas:gas-business-app-architect
I want to build a <business application: e.g. membership management system with member registration, renewals, a dashboard, scheduled reports, and an AI assistant>.
Audience: <staff in our domain / external members signing in with app accounts / both>.
Volume: <expected active records / transactions per year>.

Follow the 10-step orchestration protocol:
1. Identify any missing critical business information and propose safe defaults.
2. Select the base blueprint (e.g. membership) and coordinate specialist skills.
3. Design the entity data model, validation rules, and status transitions in SCHEMAS.
4. Scaffold the application using tools/create-app.mjs.
5. Implement server routes, workflows, scheduled triggers, and reporting.
6. Configure the AI assistant with allowlisted tools and human confirmation for mutations.
7. Verify multi-viewport responsiveness (320px to 1920px).
8. Run the 5-gate production readiness review before deployment.
```

### 3.1 Decide the architecture (before any code)

```text
/gas:gas-project-scaffolding
I want to build <one-line idea>. Users: <who>. Don't write code yet.
Recommend the architecture (Sheets sidebar, web app, Workspace add-on, AppSheet, or an external backend),
explain why in five lines, list the sheets and screens, and say what Apps Script can't do for this idea.
Ask me at most five questions.
```

### 3.2 Start a new app

If the app fits a blueprint, let the catalog write this prompt for you: **New project** tab → step 8, **Project prompt**. It fills the eight parts from your answers and the blueprint, and adds the kit's own plan: ordered pages with server actions and access settings, tables with fields, permissions, deployment settings and triggers. It also records guided or autonomous working mode, non-goals, design direction, build steps with commands, skills in order and an acceptance checklist. Empty parts are marked for the agent to propose. From the command line: `node tools/create-app.mjs --blueprint <id> --name "<App>" --brief app-brief.md`. Otherwise:

```text
/gas:gas-project-scaffolding
<APP BRIEF from section 2>
Project folder: <path>. Use the kit's templates; copy only the modules this app needs.
```

### 3.3 Build one screen from the catalog

Use the **Use in my project** button on a component page in `previews/index.html` — it fills this in for you. By hand:

```text
/gas:gas-ui-ux-builder <component-id> <project folder>
Where it runs: <sidebar | dialog | web app | external page>
Data: <sheet and columns>
Users: <who, Google accounts or not>
Extra: <anything else>
```

### 3.4 Add a feature to an existing app

```text
/gas:gas-project-audit
Goal: add <feature> to this project. Users: <who>. Data: <sheets>.
Keep these working exactly as they are: <list>.
Inspect first, then propose the smallest change. Don't restructure files unless you explain why.
```

### 3.5 Rebuild or clean up an existing project

```text
/gas:gas-project-audit
This project works but is <slow | fragile | hard to change | insecure>. Audit it first:
ranked findings with file:line, severity and effort. Then propose a migration plan in small steps,
each step deployable on its own, that moves it onto the kit's structure (single api() entry point,
schemas, locks, jobs). Step 1 only after I approve the plan. Never mix the playbook's modules with
templates/ in one project — they define the same global names.
```

### 3.6 Fix a bug

```text
/gas:gas-testing-debugging
Symptom: <what happens>. Expected: <what should happen>.
When: <always | sometimes | after N rows | only for some users>. Error text: <paste>.
Where: <sidebar | web app | trigger | webhook>, deployment: <dev | exec, version N>.
Find the cause before changing code; add a test that fails before the fix and passes after.
```

### 3.7 Add an integration

```text
/gas:gas-api-integrations
Connect <service> for <purpose>. We have: <accounts / keys exist? sandbox?>.
Keys go in Script Properties (I'll add them — tell me the names). Webhooks: <yes/no>.
Money or messages must never be sent twice; show me how retries and duplicates are handled.
```

### 3.8 Make it fast or stop timeouts

```text
/gas:gas-performance-quotas
<function or screen> takes <time> / fails with "<error>" at about <N> rows.
Measure first (log timings), then fix the biggest cost. If it can exceed 6 minutes, use a checkpointed job.
```

### 3.9 Ship it

```text
/gas:gas-deployment-maintenance
Prepare release <name>: checklist of Script Properties, triggers (owner account: <who>),
scopes that changed, the deployment to update (new version, same URL), smoke test steps and rollback.
Write it into the project README.
```

Before that, rehearse it locally:

```text
/gas:gas-deployment-emulator
Rehearse this release in the local emulator: deploy the current version, then show me /dev vs /exec,
the pages as <owner | staff@our-domain | an outsider | anonymous>, a test webhook from <provider> through
the redirect into _Inbox and processInbox, and the triggers. Tell me what the emulator cannot prove.
```

### 3.10 Security review

```text
/gas:gas-auth-security
Review this project for: who can call which server function, identity in this deployment type,
row-level access, secrets, injection (HTML, formulas, CSV), scopes, and public endpoints.
Ranked findings with file:line; fix only the critical ones after I confirm.
```

---

## 4. Briefs for different kinds of apps

Starting points — adjust the words to your business. Component ids come from the visual catalog (`previews/index.html`); open their pages to see demos and limits.

| App | Where it usually runs | Components to name in the prompt | Things to state in the brief |
|---|---|---|---|
| Client CRM and follow-ups | Web app for staff | `mini-crm`, `sales-pipeline`, `record-detail-drawer`, `activity-feed` | Stages, who owns which client, reminder rules |
| Bookings and appointments | Web app (staff) + client portal | `appointment-scheduler`, `booking-registration`, `customer-portal` | Opening hours, durations, double-booking rule, Google Calendar or not, cancellations |
| Fee or installment collection | Web app or dialog | `payment-installment-tracker`, `invoice-receipt`, `kpi-cards` | Who marks "paid", payment links (Razorpay?), reminder schedule, never-twice rule |
| Inventory and orders | Web app | `inventory-orders`, `csv-import-export`, `bulk-actions` | Units, low-stock threshold, who adjusts stock, audit trail |
| Approvals (leave, purchase, expenses) | Web app | `approval-workflow`, `multi-step-wizard`, `notification-center` | Levels, approvers, no self-approval, rejection reasons, notifications |
| Public registration or enquiry form | Web app (anyone) or your website | `booking-registration`, `multi-step-wizard`, `review-confirmation` | Spam protection, consent text, confirmation message, what happens next |
| Staff attendance | Web app on phones | `employee-attendance`, `date-range-filter-dashboard` | Check-in rules, location needed? (limited in Apps Script), monthly report |
| Tasks and projects | Web app | `kanban-board`, `task-project-management` | Columns, WIP limits, who can move cards |
| Owner dashboard | Web app or dialog | `kpi-cards`, `trend-comparison`, `date-range-filter-dashboard`, `line-area-charts`, `drill-down-detail` | The 4–6 numbers that matter, periods to compare, who may see money |
| Tool inside a spreadsheet | Sheets sidebar + menu | `sheets-sidebar`, `custom-menu`, `sheets-modal-dialog` | Which sheet and row it acts on, what the buttons do |
| Background automation only (reminders, syncs) | Triggers, no UI or a small status page | `background-job-progress`, `execution-logs-viewer` | Schedule, volume, what to do on failure, who gets alerts |
| Reports and PDFs | Dialog or web app | `report-builder`, `print-layout`, `invoice-receipt` | Template (Google Doc?), where files go in Drive, who receives them |
| Admin and settings | Web app (admins) | `admin-control-panel`, `user-roles-permissions` | Roles and what each can do, settings that change behaviour |
| Client self-service portal | Web app (clients with Google accounts) | `customer-portal` | What clients see (only their rows), what they can change, how they sign in |

If the brief needs **live updates for everyone at once, offline use, logins without Google accounts, or very large tables**, say so in the brief: the assistant should then recommend another platform for that part ([research/limitations.md](research/limitations.md)).

### Example: a complete brief

```text
/gas:gas-project-scaffolding
GOAL: A booking app for our studio. Version 1 is done when a client can book a class from their phone
and both of us get a confirmation; staff see today's schedule.
USERS & WHERE IT RUNS: 3 staff (Google Workspace), ~300 clients with Gmail accounts, mostly phones. Web app.
DATA: New spreadsheet. Classes (name, day, time, capacity, instructor), Bookings (class, client email, status).
~2,000 bookings a year.
SCREENS: appointment-scheduler for staff, customer-portal for clients (only their own bookings).
RULES: No booking when the class is full; clients cancel up to 4 hours before; staff can book for anyone.
AUTOMATIONS: Reminder email the evening before; weekly attendance summary to the owner on Monday 8 am.
INTEGRATIONS: None yet (WhatsApp later).
CONSTRAINTS & DONE: Works at 390 px width; no paid services; times in Asia/Kolkata.
Project folder: D:\Projects\studio-bookings
```

---

## 5. Follow-up prompts that keep quality high

| When | Say |
|---|---|
| The plan arrives | "Which of these steps can't be tested locally? What needs my Google account?" |
| Code arrives | "Show me how this fails: server error, empty data, slow network, two people at once." |
| Before deploying | "List every scope and Script Property this change adds, and why." |
| Something feels big | "What is the smallest version of this I can ship today?" |
| It wants to rewrite | "Keep the working parts; change only what the goal needs, and list what you did not touch." |
| After deploying | "Write the release notes and rollback steps into README.md." |
| It claims something about quotas or APIs | "Which official page says that? Link it." |

---

## 6. Things that make prompts fail

| Don't | Instead |
|---|---|
| "Make me a CRM." | The app brief: goal, users, data, screens, rules |
| Paste real customer data, API keys or tokens | Describe columns; put keys in Script Properties yourself |
| Ask for everything at once | Version 1 with 2–4 screens; add features in later prompts |
| "Rewrite the whole project" | Audit first, then small deployable steps |
| Mix the playbook's code and `templates/` | Pick one; they share global names |
| Accept broad permissions without asking | Ask why each scope is needed; prefer narrow ones |
| "Make it realtime / offline / like a native app" | Ask what Apps Script can do instead, or which part should move elsewhere |
| Skip testing because "it's simple" | Ask for the failure paths and a smoke test |

## 7. Checklist before you press enter

- [ ] Goal and "done" in one or two sentences
- [ ] Who uses it and where it runs
- [ ] Sheets and columns (or "design them")
- [ ] Screens, ideally with catalog component ids
- [ ] Rules: permissions, validation, business rules
- [ ] Automations and integrations
- [ ] Constraints and how you'll accept it
- [ ] Project folder path and the skill command (Claude Code)
- [ ] No secrets or real personal data in the prompt
