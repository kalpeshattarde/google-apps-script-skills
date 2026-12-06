# AKcelerateHQ Appointment Booking

*Formerly SlotFlow (folder `apps/appointment-booking/`); renamed and moved here on 2026-11-06.*

Generated on 2026-10-20 from the Google Apps Script kit (`tools/create-app.mjs`), scoped into an **Appointment & Booking Manager** (AKcelerateHQ product #4).
Staff book clients into available slots (double-booking is re-checked inside a lock and a Google Calendar invite is sent), and a daily job emails each client a reminder before their appointment. Built on a Messaging-only base — no payment or WhatsApp scopes.

| | |
|---|---|
| Pages | Calendar (home), Customers, Notifications, Users, Settings, Logs — open one with the web app URL + `?page=Name` |
| Server modules | Accounts.gs, Notifications.gs, People.gs, Settings.gs |
| Your routes | `src/Code.gs` (section `AppRoutes.gs`) — the kit routes these pages use: `appointments.availability`, `appointments.book`, `appointments.range`, `sheet.selection` |
| Tables (sheets) | Customers, Appointments, Attendance, Notifications, NotificationPrefs, Credentials, Sessions, Users — created by `setupDatabase()` |
| Integrations | Messaging.gs (email) |
| Automations | `appointmentReminders` (daily, ~09:00) — emails clients before upcoming appointments; run `installTriggers` once |
| Sign-in | google (APP.AUTH_MODE in `src/Code.gs` (section `Config.gs`); the Script Property AUTH_MODE overrides it) |
| Web app | execute as USER_DEPLOYING, access DOMAIN (`src/appsscript.json`) |
| OAuth scopes | `spreadsheets.currentonly`, `script.container.ui`, `script.scriptapp`, `script.send_mail`, `userinfo.email`, `calendar` |

## Set up (once)

1. Install clasp and sign in (`npm install -g @google/clasp`, then `clasp login`). Command names differ between clasp versions: check `clasp --help`.
2. Create the Apps Script project bound to a new spreadsheet, with `src` as its root folder, for example
   `clasp create-script --type sheets --title "AKcelerateHQ Appointment Booking" --rootDir src`
   — or copy `.clasp.json.example` to `.clasp.json` and paste the script id of an existing project.
3. `clasp push`, open the project in the Apps Script editor (script.google.com) and run **setupDatabase** once: it creates the sheets and makes you the first admin. Approve the permissions it asks for.
4. Run **installTriggers** once, from the account that should own the automations (`appointmentReminders`, `pruneNotifications`).
5. **Deploy → New deployment → Web app**. Keep the settings from `src/appsscript.json`. For every later change: Manage deployments → Edit → Version: New (the /exec URL stays the same).
6. Open the web app → **Settings → Branding**: check the name, upload your logo, pick your colour, add the company address and tax number.
7. Optional Script Properties: `BOOKING_SERVICES` (your services, see below), `COMPANY_NAME` (older; ⚙ → Business name replaces it), `AUTH_ALLOW_RESET`, `AUTH_MODE`, `AUTH_PBKDF2_ITERATIONS`, `GRAPH_API_VERSION`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `SPREADSHEET_ID`, `WABA_PHONE_ID`, `WABA_TOKEN`.

## Your services, hours and name (v0.5.0)

- **Services:** the Script Property `BOOKING_SERVICES` (Extensions → Apps Script → Project Settings → Script properties) holds your own list as JSON, service name → minutes, for example `{"Haircut": 30, "Colour & cut": 90}`. Each needs a name of up to 80 characters and a whole number of minutes from 5 to the length of the working day; other entries are left out, and with none usable the app offers its defaults (Consultation 45, Follow-up 30, Group session 60, Assessment 60). Before v0.5.0 a service outside the four defaults could not be booked.
- **Hours:** slots run from 9:00 to 18:00 every day, every 30 minutes, up to 60 days ahead (`BOOKING` in `src/Code.gs`, section `AppRoutes.gs`; the project time zone, India in the template). Anything already in your Google Calendar at a time (a meeting, a blocked day) is not offered.
- **One diary:** bookings and your calendar's busy times share one diary, so no two appointments overlap. It suits one practitioner, one room or one chair.
- **Your name in messages:** ⚙ → **Business name** signs the reminder e-mails and the WhatsApp texts; until it is set they go unsigned (before v0.5.0 they were signed "AKcelerateHQ"). The older Script Property `COMPANY_NAME` still signs the WhatsApp texts if a copy set it.
- **Status by the clock:** an appointment is marked **Done** from its day and **No-show** once its time has started; a cancelled one is booked again, never re-opened.

## Name, logo and colours

Change them any time in the app: **Settings → Branding** (stored in Script Properties). The defaults are `APP.NAME` and `APP.BRAND` in `src/Code.gs` (section `Config.gs`). Colours are adjusted automatically so text stays readable (4.5:1) in light and dark themes.

## People and sign-in

People sign in with their **Google account**. Add each person on the **Users** page with a role.
Roles, lowest to highest: none, customer (only their own rows), viewer, editor, admin. Removing a person's access: switch **Active** off on Users.

## Appointment reminders (built)

Every upcoming appointment (status Booked/Confirmed, starting within 48 h) gets one reminder email to the client, sent by `appointmentReminders` (installed by `installTriggers`, daily ~09:00) and made idempotent by `Appointments.reminderSentAt`. Code: `src/Code.gs` (section `Reminders.gs`) — tune the window/hour there. Full spec: [docs/PRD.md](docs/PRD.md).

## Single-File HTML Mode (Zero Template Dependencies)

If you prefer not to manage multiple HTML templates in the Apps Script editor, `src/Index.html` is a 100% standalone Single Page Application (SPA). You can copy just `src/Index.html` along with the `.gs` files into Apps Script. `WebApp.gs` automatically falls back to `Index.html` if individual `Page*.html` files are absent.

## Next steps

- **Verify on a real Google account** (deploy, Calendar invites actually sending, the daily reminder email, the deployment access model) — nothing here is live-tested yet. Checklist: [docs/CONTINUATION.md](docs/CONTINUATION.md).
- Later: customer self-booking portal (app accounts), SMS/WhatsApp reminders, multi-provider scheduling, a deposit at booking (Razorpay).

Kit used to generate this app: the unified repository root (`../..` from this folder) (catalog: `previews/index.html`, skills: `skills/`).

## Local preview (localindex.html)

Open `localindex.html` in this folder (double-click) to try the app in your browser, **no Google account needed**.

- It's generated from this folder's production `src/Code.gs` + `src/Index.html`, which run in the browser on fake Google services.
- It's prefilled with sample data and signed in as **admin**. Switch to editor or viewer in the **LOCAL PREVIEW** panel (bottom-left) to see what each role can do; the server enforces roles exactly as in production.
- Changes are saved in that browser. **Reset sample data** in the panel starts again.
- **Emails** land in the panel's Outbox instead of being sent. **WhatsApp and payment calls** are blocked and listed. **PDFs** are placeholders.
- **Not simulated:** triggers and schedules, Google sign-in, quotas, and several people using the app at once. Deploying is still the real test.

After changing `src/`, rebuild it from the repo root: `node tools/build-localindex.mjs appointment-booking`. `tests/localindex.test.mjs` fails until you do.

Opening `src/Index.html` directly shows a "Not connected to Google Apps Script" banner: that file only works when Apps Script serves it.

## Tests

`node --test "tests/*.test.mjs"` runs the local tests on in-memory fakes of the Google services and headless-browser CDP tests (`tests/index.browser.test.mjs`, `tests/localindex.test.mjs`, need Chrome/Edge) — no Google account needed (currently **36/36 pass**, 2026-11-20; the booking desk's rules on a fixed clock: `tests/bookingrules.test.mjs`). Node.js 22+.

Project docs (PRD, rules, context, memory, changelog, hand-off) are in [docs/](docs/).
