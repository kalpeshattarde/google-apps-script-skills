# AKcelerateHQ Invoice Manager

*Formerly InvoiceFlow (folder `apps/invoice-manager/`); renamed and moved here on 2026-11-06.*

Generated on 2026-10-20 from the Google Apps Script kit and built into **AKcelerateHQ Invoice Manager — Quote, Invoice & Payment Tracker** (AKcelerateHQ product #2).
Core built: sequential invoice numbering, overdue reminders, itemised quotes/invoices with GST, payment reconciliation and quote→invoice conversion (`src/Code.gs` (section `Billing.gs`)). The Invoices page supports listing, issuing, viewing statements and recording payments. The branded PDF is the remaining spec item — see [docs/CONTINUATION.md](docs/CONTINUATION.md) and the spec [../../docs/specs/02-quote-invoice-payment.md](../../docs/specs/02-quote-invoice-payment.md).

| | |
|---|---|
| Pages | Payments (home), Invoices, Customers, Notifications, Users, Settings, Logs — open one with the web app URL + `?page=Name` |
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
   `clasp create-script --type sheets --title "AKcelerateHQ Invoice Manager" --rootDir src`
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

## Invoice builder

Sidebar → **Builder**:
- **New document**: invoice or quote form with a live preview.
- **Layouts**: the document designer.
- **Catalog**: products and services.
- **Business profile**: the "From" block, bank details and UPI.

Open an invoice or quote and choose **Preview / PDF** to print it, download the PDF, or email the PDF to the customer.

- The preview and the saved document use the same code (`DocEngine` in Code.gs), so what you see is what the PDF contains.
- Each document keeps a copy of the layout and business details it was issued with.
- PDF: Apps Script's HTML→PDF conversion (`Utilities`). Email: the existing `script.send_mail` scope. **No new OAuth scopes and no new Script Properties.**
- After upgrading, run **setupDatabase** once. It only adds the new sheets and columns.
- Kit-file edit: `renderPage_` prints the engine source into Index.html (`t.docEngineJs`). Recorded in docs/CHANGES.md.

## Next steps

Locally verified (46/46 tests, including headless-browser tests). Live Google behaviour is **unverified**: PDF output, download/print inside the Apps Script iframe, and email delivery. Run the live checklist in [docs/CONTINUATION.md](docs/CONTINUATION.md).

Kit used to generate this app: the unified repository root (`../..` from this folder) (catalog: `previews/index.html`, skills: `skills/`).

## Local preview (localindex.html)

Open `localindex.html` in this folder (double-click) to try the app in your browser, **no Google account needed**.

- It's generated from this folder's production `src/Code.gs` + `src/Index.html`, which run in the browser on fake Google services.
- It's prefilled with sample data and signed in as **admin**. Switch to editor or viewer in the **LOCAL PREVIEW** panel (bottom-left) to see what each role can do; the server enforces roles exactly as in production.
- Changes are saved in that browser. **Reset sample data** in the panel starts again.
- **Emails** land in the panel's Outbox instead of being sent. **WhatsApp and payment calls** are blocked and listed. **PDFs** are placeholders.
- **Not simulated:** triggers and schedules, Google sign-in, quotas, and several people using the app at once. Deploying is still the real test.

After changing `src/`, rebuild it from the repo root: `node tools/build-localindex.mjs invoice-manager`. `tests/localindex.test.mjs` fails until you do.

Opening `src/Index.html` directly shows a "Not connected to Google Apps Script" banner: that file only works when Apps Script serves it.

## Tests

`node --test "tests/*.test.mjs"` runs the local tests on in-memory fakes of the Google services and headless-browser CDP tests — no Google account needed (currently **46/46 pass**). Browser tests require Chrome/Edge; Node.js 22+.
