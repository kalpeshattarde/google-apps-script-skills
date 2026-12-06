# Setup Guide — deploying an AKcelerateHQ app

**For:** whoever installs an app (an AKcelerateHQ operator, or a customer's technical contact). It applies to **any** of the apps — they share the same structure. Each app's own `README.md` lists its exact OAuth scopes and Script Properties.

> **Status note:** these are the documented steps from the kit. The apps are **local-tested only** and have **not yet been deployed to a real Google account**, so treat the first deployment as a verification run — confirm each step and report anything that differs.

## What you need

- A **Google account** (the one that will own the app and its data). For multi-staff use, a **Google Workspace** account is best (see access model below).
- **Node.js 22+** — only to run the local tests; not needed to deploy.
- **clasp** (Google's Apps Script CLI): `npm install -g @google/clasp`, then `clasp login`. Command names vary by clasp version — check `clasp --help`.

## Steps (same for every app)

Run these from inside the app's folder (e.g. `apps/invoice-manager/`).

1. **(Optional) Run the tests** — proves the logic before you deploy:
   `node --test "tests/*.test.mjs"`
2. **Create the Apps Script project**, bound to a new spreadsheet, with `src/` as the root:
   `clasp create-script --type sheets --title "<App Name>" --rootDir src`
   (or copy `.clasp.json.example` to `.clasp.json` and paste an existing script id).
3. **Push the code:** `clasp push`.
   - *Tip (Single-File HTML Mode):* If you prefer manual copy-pasting into the Apps Script editor without juggling multiple template partials (`UiKit.html`, `AppShell.html`, etc.), each app includes `Index.html` — a 100% standalone Single Page Application with embedded CSS and routing. Copying only `Index.html` and the `.gs` files is fully supported; `WebApp.gs` automatically falls back to `Index.html`.
4. **Open the editor** (script.google.com) and **run `setupDatabase` once.** It creates the sheets and makes **you the first admin**. Approve the OAuth permissions it requests (these match `src/appsscript.json`).
   - Run it as the account that owns the script: since 2026-11-07, `setupDatabase`, `seedSampleData` and `installTriggers` refuse anyone who is neither that owner nor an admin. Before, any visitor of the web app could run them from the browser.
5. **Run `installTriggers` once**, from the account that should own the automations (the daily reminder/overdue jobs). Only that account's triggers fire, so pick a stable "service" account.
6. **Deploy → New deployment → Web app.** Keep the settings from `src/appsscript.json`. Note the `/exec` URL. For each later change: `clasp push`, then **Manage deployments → Edit → Version: New** (the `/exec` URL stays the same).
7. **Choose the access model** (Deploy settings → "Who has access"):
   - **Workspace owner:** "Anyone within <domain>" (the default) — staff sign in with their work Google accounts.
   - **Personal Gmail owner (no domain): not solved yet, decide before deploying.** The apps run "as me" (the owner). Google then gives the app a **blank e-mail** for every visitor outside the owner's Workspace domain (official `Session.getActiveUser` docs). The app can't tell staff apart, so they get the `none` role and see nothing. "Anyone with a Google account" + in-app roles therefore does **not** work, although an earlier version of this guide recommended it. Options:
     - the client gets Google Workspace;
     - app passwords (`AUTH_MODE=password`; the code is in every kit app, never tested live);
     - "Execute as: user accessing" + share the spreadsheet with each person. Weak: anyone who can edit the sheet bypasses every in-app permission.
     - Details: [Sales CRM security review, item A](../apps/sales-crm/docs/SECURITY-REVIEW.md).
   - Whatever you choose, the in-app role check is what protects data. Don't assume "private" means secure.
8. **Brand it:** open the web app → **Settings → Branding** → set app/company name, logo, colour, address, tax id, locale and currency.
9. **Add your people:** **Users** page → add each staff email with a role (none / customer / viewer / editor / admin). Switch **Active** off to remove access.

## Per-app notes

- **All apps:** the daily automations (reminders, overdue, etc.) need `installTriggers` to have been run; email uses the owner's Gmail quota (100/day personal, 1,500/day Workspace).
- **AKcelerateHQ Invoice Manager / AKcelerateHQ Coaching Academy Manager:** `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` (Script Properties) are **optional** — only if you want payment links; manual payment recording works without them. AKcelerateHQ Invoice Manager's **branded PDF is not built yet** (it needs live Drive/Sheets export).
- **AKcelerateHQ Appointment Booking:** staff book clients; each booking sends a Google Calendar invite to the client. The guest route (`appointments.publicBook`, open to anyone who could open the web app) was removed in v0.4.1: a public booking page needs its own review (rate limit, spam check) before it is added.
- **AKcelerateHQ Coaching Academy Manager:** the public **admissions enquiry** endpoint is open to anyone who can open the web app — add a captcha / rate-limit before advertising it publicly.
- **AKcelerateHQ Appointment Booking:** the server has a guest booking route (`appointments.publicBook`, open to anyone who can open the web app), but no page uses it yet, and guests can't see free slots (`appointments.availability` needs the `customer` role). Review it before advertising guest booking.
- **AKcelerateHQ Sales CRM:** "Web-to-Lead" is for staff (editors) recording inquiries; there is no public form for website visitors in this version. Loading sample data is admin-only and only works on an empty Customers sheet.
- **Sample data** (the "Load Sample Data" button and the menu item): admins only. Use it on DEV/DEMO copies, never on a client's live sheet.
- **Secrets** (any provider keys) go in **Project Settings → Script properties**, never in code.

## Script Properties & scopes

Each app's `README.md` has the authoritative list of OAuth scopes (in `src/appsscript.json`) and optional Script Properties. Add only what a feature you use needs.

## Backup, export & handover

The data is the customer's own Google Sheet — they can **File → Download** it any time, and **File → Version history** gives built-in backups. Handover = transfer ownership of the spreadsheet + the Apps Script project to the customer's account.

## When something doesn't work

Check the in-app **Logs** page (and the Apps Script editor's Executions view) first.
- **Permissions errors:** usually a scope wasn't approved in step 4, or the user's role is too low (step 9).
- **"Only the app owner or an admin can run this":** you ran a set-up function from an account that is neither the script's owner nor an admin.
- **Staff see nothing although they are on the Users page, on a Gmail-owned deployment:** that's the blank-e-mail limit in step 7.
- **Triggers not firing:** usually step 5 was skipped or run from a different account.
