# AKcelerateHQ Sales CRM

*Formerly LeadFlow (folder `apps/sales-crm/`); renamed and moved here on 2026-11-06.*

Generated on 2026-10-19 from the Google Apps Script kit (`tools/create-app.mjs`), blueprint **Sales CRM** (scoped), then extended into a **Lead & Follow-up Manager** (v0.2.0).
Leads and customers, a drag-and-drop deal pipeline with activities, a task board, and daily follow-up reminders. (The blueprint's booking-calendar page was dropped in this build.)

| | |
|---|---|
| Pages | Pipeline (home), Customers, Tasks, Notifications, Users, Settings, Logs — open one with the web app URL + `?page=Name` |
| Server modules | Accounts.gs, Notifications.gs, People.gs, Settings.gs |
| Your routes | `src/Code.gs` (section `AppRoutes.gs`) (`deals.activities`, `deals.logActivity`, `sheet.selection`, `tasks.move`) and `src/Code.gs` (section `Followups.gs`) (`followups.due`) |
| Tables (sheets) | Customers, Deals, Activities, Tasks, Attendance, Notifications, NotificationPrefs, Credentials, Sessions, Users — created by `setupDatabase()` |
| Integrations | Messaging.gs (email) |
| Automations | `leadFollowupReminders` (daily, ~08:00) — lead follow-up reminders; run `installTriggers` once |
| Sign-in | google (APP.AUTH_MODE in `src/Code.gs` (section `Config.gs`); the Script Property AUTH_MODE overrides it) |
| Web app | execute as USER_DEPLOYING, access DOMAIN (`src/appsscript.json`) |
| OAuth scopes | `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email` |

## Set up (once)

1. Install clasp and sign in (`npm install -g @google/clasp`, then `clasp login`). Command names differ between clasp versions: check `clasp --help`.
2. Create the Apps Script project bound to a new spreadsheet, with `src` as its root folder, for example
   `clasp create-script --type sheets --title "AKcelerateHQ Sales CRM" --rootDir src`
   — or copy `.clasp.json.example` to `.clasp.json` and paste the script id of an existing project.
3. `clasp push`, open the project in the Apps Script editor (script.google.com) and run **setupDatabase** once: it creates the sheets and makes you the first admin. Approve the permissions it asks for.
4. Run **installTriggers** once, from the account that should own the automations (pruneNotifications, pruneSessions).
5. **Deploy → New deployment → Web app**. Keep the settings from `src/appsscript.json`. For every later change: Manage deployments → Edit → Version: New (the /exec URL stays the same).
6. Open the web app → **Settings → Branding**: check the name, upload your logo, pick your colour, add the company address and tax number.
7. Optional Script Properties: `AUTH_ALLOW_RESET`, `AUTH_MODE`, `AUTH_PBKDF2_ITERATIONS`, `GRAPH_API_VERSION`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `SPREADSHEET_ID`, `WABA_PHONE_ID`, `WABA_TOKEN`.

## Name, logo and colours

Change them any time in the app: **Settings → Branding** (stored in Script Properties). The defaults are `APP.NAME` and `APP.BRAND` in `src/Code.gs` (section `Config.gs`). Colours are adjusted automatically so text stays readable (4.5:1) in light and dark themes.

## People and sign-in

People sign in with their **Google account**. Add each person on the **Users** page with a role.
Roles, lowest to highest: none, customer (only their own rows), viewer, editor, admin. Removing a person's access: switch **Active** off on Users.

## Lead follow-up reminders (built in v0.2.0)

Every open lead (a `Deals` row) can carry a **Next follow-up** date. Once a day, `leadFollowupReminders` (installed by `installTriggers`) notifies each owner — in-app and by email — of their leads due today or overdue, grouped into one digest. Set the date in the Pipeline **New deal** form or the deal drawer. Code: `src/Code.gs` (section `Followups.gs`) + the `followups.due` route; full spec: [docs/PRD.md](docs/PRD.md).

## Single-File HTML Mode (Zero Template Dependencies)

If you prefer not to manage multiple HTML templates in the Apps Script editor, `src/Index.html` is a 100% standalone Single Page Application (SPA). You can copy just `src/Index.html` along with the `.gs` files into Apps Script. `WebApp.gs` automatically falls back to `Index.html` if individual `Page*.html` files are absent.

## Next steps

- **Verify on a real Google account** (deploy, triggers firing, real email, the Pipeline follow-up UI, the deployment access model) — checklist in [docs/CONTINUATION.md](docs/CONTINUATION.md). Nothing here has been live-tested yet.
- Later: public web-form lead capture (v1.1), a "leads with no follow-up / overdue" dashboard, optional WhatsApp channel.

Kit used to generate this app: the unified repository root (`../..` from this folder) (catalog: `previews/index.html`, skills: `skills/`).

## Local preview (localindex.html)

Open `localindex.html` in this folder (double-click) to try the app in your browser, **no Google account needed**.

- It's generated from this folder's production `src/Code.gs` + `src/Index.html`, which run in the browser on fake Google services.
- It's prefilled with sample data and signed in as **admin**. Switch to editor or viewer in the **LOCAL PREVIEW** panel (bottom-left) to see what each role can do; the server enforces roles exactly as in production.
- Changes are saved in that browser. **Reset sample data** in the panel starts again.
- **Emails** land in the panel's Outbox instead of being sent. **WhatsApp and payment calls** are blocked and listed. **PDFs** are placeholders.
- **Not simulated:** triggers and schedules, Google sign-in, quotas, and several people using the app at once. Deploying is still the real test.

After changing `src/`, rebuild it from the repo root: `node tools/build-localindex.mjs sales-crm`. `tests/localindex.test.mjs` fails until you do.

Opening `src/Index.html` directly shows a "Not connected to Google Apps Script" banner: that file only works when Apps Script serves it.

## Tests

`node --test "tests/*.test.mjs"` runs the local tests (`tests/app.test.mjs`, `tests/followups.test.mjs`) on in-memory fakes of the Google services, plus headless-browser CDP tests (`tests/index.browser.test.mjs`, `tests/localindex.test.mjs`, need Chrome/Edge) — no Google account needed (currently **29/29 pass**). Node.js 22+. Project docs (PRD, problem/solution, rules, agents, context, memory, changelog, hand-off) are in [docs/](docs/).
