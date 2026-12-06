# AKcelerateHQ Coaching Academy Manager

*Formerly CoachFlow (folder `apps/coaching-academy-manager/`); renamed and moved here on 2026-11-06.*

Generated on 2026-10-20 from the Google Apps Script kit and built into **AKcelerateHQ Coaching Academy Manager — Coaching & Classes Manager** (AKcelerateHQ product #3).
Core built: batches, enrollment and per-class attendance (`src/Code.gs` (section `Classes.gs`)); students live in Customers and fees use the kit Payments module. Admissions, fee plans and dashboards are next — see [docs/CONTINUATION.md](docs/CONTINUATION.md) and the spec [../../docs/specs/03-coaching-classes.md](../../docs/specs/03-coaching-classes.md).

| | |
|---|---|
| Pages | Batches (home), Admissions, Students, Payments, Notifications, Users, Settings, Logs — open one with the web app URL + `?page=Name` |
| Server modules | Accounts.gs, Notifications.gs, Payments.gs, People.gs, Settings.gs |
| Your routes | `src/Code.gs` (section `AppRoutes.gs`) — the kit routes these pages use: `sheet.selection` |
| Tables (sheets) | Customers, Payments, Attendance, Notifications, NotificationPrefs, Credentials, Sessions, Users — created by `setupDatabase()` |
| Integrations | Messaging.gs |
| Sign-in | google (APP.AUTH_MODE in `src/Code.gs` (section `Config.gs`); the Script Property AUTH_MODE overrides it) |
| Web app | execute as USER_DEPLOYING, access DOMAIN (`src/appsscript.json`) |
| OAuth scopes | `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email` |

## Set up (once)

1. Install clasp and sign in (`npm install -g @google/clasp`, then `clasp login`). Command names differ between clasp versions: check `clasp --help`.
2. Create the Apps Script project bound to a new spreadsheet, with `src` as its root folder, for example
   `clasp create-script --type sheets --title "AKcelerateHQ Coaching Academy Manager" --rootDir src`
   — or copy `.clasp.json.example` to `.clasp.json` and paste the script id of an existing project.
3. `clasp push`, open the project in the Apps Script editor (script.google.com) and run **setupDatabase** once: it creates the sheets and makes you the first admin. Approve the permissions it asks for.
4. Run **installTriggers** once, from the account that should own the automations (markOverduePayments, pruneNotifications, pruneSessions).
5. **Deploy → New deployment → Web app**. Keep the settings from `src/appsscript.json`. For every later change: Manage deployments → Edit → Version: New (the /exec URL stays the same).
6. Open the web app → **Settings → Branding**: check the name, upload your logo, pick your colour, add the company address and tax number.
7. Optional Script Properties: `AUTH_ALLOW_RESET`, `AUTH_MODE`, `AUTH_PBKDF2_ITERATIONS`, `GRAPH_API_VERSION`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `SPREADSHEET_ID`, `WABA_PHONE_ID`, `WABA_TOKEN`.

## Name, logo and colours

Change them any time in the app: **Settings → Branding** (stored in Script Properties). The defaults are `APP.NAME` and `APP.BRAND` in `src/Code.gs` (section `Config.gs`). Colours are adjusted automatically so text stays readable (4.5:1) in light and dark themes.

## People and sign-in

People sign in with their **Google account**. Add each person on the **Users** page with a role.
Roles, lowest to highest: none, customer (only their own rows), viewer, editor, admin. Removing a person's access: switch **Active** off on Users.

## Single-File HTML Mode (Zero Template Dependencies)

If you prefer not to manage multiple HTML templates in the Apps Script editor, `src/Index.html` is a 100% standalone Single Page Application (SPA). You can copy just `src/Index.html` along with the `.gs` files into Apps Script. `WebApp.gs` automatically falls back to `Index.html` if individual `Page*.html` files are absent.

## Next steps

The coaching core (batches, enrollment, attendance, penny-exact fee plan generator, admissions pipeline, and live KPI summary) is built and verified with **29/29 tests pass** (2026-11-07), including 3 headless-browser CDP tests (Batches, Admissions, and Index SPA). Nothing is live-tested yet; see [docs/CONTINUATION.md](docs/CONTINUATION.md).

Kit used to generate this app: the unified repository root (`../..` from this folder) (catalog: `previews/index.html`, skills: `skills/`).

## Local preview (localindex.html)

Open `localindex.html` in this folder (double-click) to try the app in your browser, **no Google account needed**.

- It's generated from this folder's production `src/Code.gs` + `src/Index.html`, which run in the browser on fake Google services.
- It's prefilled with sample data and signed in as **admin**. Switch to editor or viewer in the **LOCAL PREVIEW** panel (bottom-left) to see what each role can do; the server enforces roles exactly as in production.
- Changes are saved in that browser. **Reset sample data** in the panel starts again.
- **Emails** land in the panel's Outbox instead of being sent. **WhatsApp and payment calls** are blocked and listed. **PDFs** are placeholders.
- **Not simulated:** triggers and schedules, Google sign-in, quotas, and several people using the app at once. Deploying is still the real test.

After changing `src/`, rebuild it from the repo root: `node tools/build-localindex.mjs coaching-academy-manager`. `tests/localindex.test.mjs` fails until you do.

Opening `src/Index.html` directly shows a "Not connected to Google Apps Script" banner: that file only works when Apps Script serves it.

## Tests

`node --test "tests/*.test.mjs"` runs the local tests on in-memory fakes of the Google services and headless-browser CDP tests — no Google account needed (currently **29/29 pass**). Node.js 22+.
