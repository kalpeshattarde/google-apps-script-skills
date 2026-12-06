# AKcelerateHQ Password Locker — Company Password Vault

*Formerly Pass-Locker (folder `apps/password-locker/`); renamed and moved here on 2026-11-06.*

A shared password vault for any company, run as a Google Apps Script web app with a private Google Sheet as its database. Passwords are encrypted with AES-256 (HMAC-SHA256 Encrypt-then-MAC). Every reveal is logged, and suspending someone cuts their access on their very next request.

Nothing in the code belongs to a particular company. The company name, contact details, logo and colour are set in the app under **Company profile**, so the same code can be deployed for any customer.

## Two ways to run it

Both run the same `src/`.

| | What it is | Link |
|---|---|---|
| **Live** | A running web app on a standalone script, with a private database sheet (deployment target `dev`, owner `owner@example.com`). Anyone with a Google account can open it; only people on the roster get in. | `<YOUR_WEB_APP_URL>/exec` |
| **Shareable template** | A spreadsheet with AKcelerateHQ Password Locker bound to it, holding code only (no data, no setup run). Anyone with the link can view it and make their own copy, which is their own independent AKcelerateHQ Password Locker (target `template`). | Copy: `https://docs.google.com/spreadsheets/d/<YOUR_TEMPLATE_SPREADSHEET_ID>/copy` |

**Live, first time only:** the script owner opens the live link and approves Google's permission screen. Google may first say the app isn't verified; choose *Advanced → Go to Password-locker*. That first visit sets everything up:
- the tables in the database sheet;
- the owner as the first super admin;
- the 🔒 AKcelerateHQ Password Locker menu in that sheet.

Then **Continue with Google → Company profile**. Release new code with `node apps/password-locker/tools/deploy.mjs akceleratehq-test --release`; the link stays the same.

**From the template** (each customer, in their own Google account):
1. Open the copy link → **Make a copy**.
2. In the copy, reload, then **🔒 AKcelerateHQ Password Locker → ⚡ Run setup** and approve. You become the first super admin.
3. **Extensions → Apps Script → Deploy → New deployment → Web app**: Execute as *Me*, Who has access *Anyone with a Google account*.
4. **🔒 AKcelerateHQ Password Locker → 🚀 Open the web app → Continue with Google → Company profile.**

Keep each copy **private**. Update the template's code with `node apps/password-locker/tools/deploy.mjs template` (copies already made are not affected).

## What it does

- **Vault**: search and filter every credential you can access; reveal (auto-hides after 15 s) or copy (clipboard auto-clears).
- **Department → People → Credentials**: open a department to see its people and the credentials it owns. Open a person to see every credential they can open and how they got it: their own department, a department-wide share, or a direct share.
- **Sharing**: give another department or one person *Can view*, *Can edit* or *Full control* on a credential.
- **People admin**: add people, change roles and departments, set passwords, suspend and reinstate.
- **Audit log**: every sign-in, reveal and change, with passwords redacted.
- **Company profile & branding** (super admins): company name, legal name, address, tax ID, support email and phone, website, work email domain, app name, tagline, brand colour and logo. See [below](#company-profile--branding).
- **Daily backups**: the whole database is saved to a private Google Drive folder and emailed to up to 3 addresses (Profile & backups).
- **Pearl Executive Light** day theme and **Pearl Night** dark theme, both coloured by the company's brand colour. Works on phones.

## Company profile & branding

Super admins open **Company profile** in the sidebar. Until a company name is saved, super admins see a "Finish setup" banner.

| Setting | Where it shows |
|---|---|
| Company name | Sign-in page heading, sidebar, page title, backup emails, the spreadsheet Launchpad tab, "contact an administrator at …" messages |
| Legal name, address, tax ID, website | Footer of backup emails; Launchpad tab |
| Support email and phone | Sign-in page ("Need access? Contact …"); backup emails |
| Work email domain | Sign-in and form hints (`name@yourcompany.com`). It does not restrict who can be added. |
| App name, tagline | Sign-in page, sidebar, browser tab, spreadsheet dialogs, backup email subject |
| Brand colour | Buttons, links, highlights and the active menu item in day and night mode. Text on it switches between white and dark for contrast. |
| Logo (upload) | Sign-in page, sidebar, loading screen. PNG, JPEG or WebP up to 32 KB; SVG is refused because it can carry script. |
| Logo URL | Used only when no logo is uploaded; must be `https://`. |
| Monogram | Up to 3 letters shown when there is no logo (blank = the company's initials). |

The form shows a live preview of the sign-in card, and the colour previews across the whole app until you leave the page. Saving applies it everywhere at once. Values are validated on save and again whenever they are read, so a bad value typed straight into the `_Config` sheet can't break a page. Company details are stored in `_Config`; the uploaded logo is stored in `_Assets`. Both are included in backups.

## Roles

| Role | Can do |
|---|---|
| Super admin | Everything, in every department. Company profile, settings, backups, departments. |
| Dept admin | Full control of their department's credentials; manages members (not other admins) of their department. |
| Member | Uses their department's credentials (Restricted = view only, Critical = no access) plus anything shared with them. |
| Auditor | Reads credential details and the audit log, never passwords. |
| Viewer | Only credentials shared with them directly. |

Full rules and the sheet schema: [docs/CONNECTED_SHEETS.md](docs/CONNECTED_SHEETS.md). End-user guide: [docs/USER-GUIDE.md](docs/USER-GUIDE.md).

## Try it locally (no Google account)

Double-click **`localindex.html`**. It behaves like the live web app:
- **Real code, fake Google:** the production `src/` code runs in your browser on fake Google services, and each request is a fresh execution, as live.
  - The fake spreadsheet follows Google Sheets' rules (`0042`, `+91…` and `TRUE` would be converted).
  - Drive, email, triggers and the spreadsheet menu are faked too.
- **Fresh install first:** on first open, setup runs as `owner@example.com`, the first super admin. Press **Continue with Google**.
- **The bar along the top:**
  - **Sign in as**: the Google account that "Continue with Google" reports. It can also be someone not on the roster, or no email at all.
  - **Sheet menu**: the 🔒 AKcelerateHQ Password Locker menu items.
  - **Sheet**: the database tabs; click a cell to type into it as a person would.
  - **Mail**: backup emails, captured and never sent, with the ZIP attachment.
  - **Drive**: backup files and triggers (**Fire now**).
  - **Log**, **+ Demo** (5 people, one per role, password `Preview#2026`, plus 16 demo credentials), **Reset** (fresh install), and Desktop/Phone.
- **Saving:** changes are kept in that browser; nothing leaves it.

Rebuild after changing `src/`: `node apps/password-locker/tools/build-localindex.mjs` (`tests/localindex.test.mjs` fails while it is stale). Not simulated:
- Google's sign-in and consent screens, and the HtmlService sandbox;
- real email delivery, and triggers firing by themselves;
- quotas over days, and several people at once.

## Deploying for a new company

Each Apps Script project is a **deployment target**: a git-ignored `deployments/<name>.json` with its script ID, and for a standalone script, its spreadsheet ID ([deployments/README.md](deployments/README.md)). The source stays generic. `node apps/password-locker/tools/deploy.mjs <name>` copies `src/` to `.deploy/<name>/`, fills that spreadsheet ID into `Deployment.gs`, runs `clasp push --force` and deletes the copy. Add `--release` to also publish the web app (the first release creates the deployment; later ones keep its URL), or `--dry-run` to build without pushing.

1. In the **customer's** Google account, either:
   - create a Google Sheet and open **Extensions → Apps Script** (a *bound* script, recommended: it uses that sheet; leave `spreadsheetId` out), or
   - create a standalone script at script.google.com plus a Google Sheet for the database, and put both IDs in the target.
2. Create `deployments/<name>.json`, run the tests, then `node apps/password-locker/tools/deploy.mjs <name>`. clasp must be logged in as an account that can edit the script.
3. In the Apps Script editor, run `autoSetup` once and approve the permissions. It:
   - creates the 8 tables and default settings,
   - adds 8 starter departments (Management, Human Resources, Finance & Accounts, Sales, Marketing, Technology / IT, Operations, Customer Support), which you can rename, add to or deactivate,
   - makes **you (the script owner) the first super admin**, but only if nobody is enrolled yet,
   - for a standalone script, adds the 🔒 AKcelerateHQ Password Locker menu to the database sheet with an open trigger (a standalone script's simple `onOpen` never runs).
   It never overwrites data and is safe to run again.
4. **Deploy → New deployment → Web app**: Execute as *Me*, Who has access *Anyone with a Google account* (matches `appsscript.json`).
5. Reload the spreadsheet. Use **🔒 AKcelerateHQ Password Locker → Open the web app**, sign in with Google, and fill in **Company profile**.
6. Add people (**People → Add person**). Seeded departments are a starting point only; no people or passwords are seeded.

Other spreadsheet menu items (only the sheet owner sees them):

- **Set a person's password**: account recovery. No password is built into the code.
- **Add a super admin**: adds a super admin, or promotes and reactivates an existing person. Use it if setup could not detect your email, or to recover from a lock-out.
- **Run database backup now**, **Run setup**, **Check database health**, **Rebuild Launchpad tab**.

### Updating an existing deployment

`node apps/password-locker/tools/deploy.mjs <name>`, then **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. Editing the existing deployment keeps the web app URL the same.

## Script Properties

Created automatically; none of them is a secret you type in.

| Property | Purpose |
|---|---|
| `PASSLOCKER_MASTER_ENCRYPTION_KEY_V1` | AES/HMAC master key (generated on first use). **Keep a private copy**: backups cannot be decrypted without it. |
| `PASSLOCKER_AUTH_PEPPER_V1` | Password-hash pepper (generated on first use). Keep a private copy with the key. |
| `PASSLOCKER_DATABASE_SPREADSHEET_ID` | The database spreadsheet (set on first run; a bound script uses its own sheet). A standalone deployment's `Deployment.gs` spreadsheet ID takes precedence. |
| `PASSLOCKER_WEB_APP_URL` | Optional. Set it if the menu or Launchpad links to the wrong deployment (for example the `/dev` URL). |
| `PASSLOCKER_BACKUP_FOLDER_ID`, `PASSLOCKER_BACKUP_LAST_RESULT`, `PASSLOCKER_BACKUP_LAST_SCHEDULED_AT` | Backup bookkeeping. |

## OAuth scopes (`src/appsscript.json`)

`spreadsheets` (database), `script.container.ui` (sheet menu), `drive` (backup folder), `script.send_mail` (backup email), `script.scriptapp` (daily backup trigger), `userinfo.email` (Google sign-in and the first-admin setup). Company profile and logo upload need no extra scopes: the logo is stored in the spreadsheet.

The time zone is `Asia/Kolkata` in `src/appsscript.json`; change it there for customers elsewhere (backups run at an hour in this zone).

## Daily backups

As a super admin, open **Profile & backups → Daily database backups**, turn it on, add up to 3 email addresses, choose a time and save. Saving installs the daily trigger. **Back up now** runs one immediately.

Each backup is a ZIP of CSV files (every table except sessions) plus a `manifest.json`, saved to a private "*Company* *App* Backups" folder in the owner's Drive (newest 30 kept) and emailed as an attachment. The email carries the company name, colour and contact details. Stored passwords remain AES-256 encrypted inside the backup; restoring them needs `PASSLOCKER_MASTER_ENCRYPTION_KEY_V1` and `PASSLOCKER_AUTH_PEPPER_V1`, so keep those somewhere safe and separate from the backups.

## Security checklist

- Keep the database spreadsheet **private** (Share → General access → *Restricted*). Anyone who can edit the sheet can change roles and passwords.
- Signing in is the only thing that works without a session. Every other request needs a valid session and re-checks that the account is still active.
- Company profile changes are super-admin only and checked on the server.
- Keep **Settings → Environment** on *Production* for real use. *Prototype* seeds 16 synthetic demo credentials (every one on `example.com`) that **Settings → Demo data → Remove demo credentials** deletes.

## Project layout

```
src/
  Code.gs               doGet (branded), sheet menu, autoSetup, runScheduledBackup, apiDispatch router
  SettingsService.gs    _Config settings, company profile & branding, logo upload
  AuthService.gs        sign-in (Google or password), sessions, lockout, roles, people admin, first super admin
  CredentialService.gs  encrypted vault, access rules, sharing, per-person access, demo data
  DepartmentService.gs  departments and the department drill-down
  BackupService.gs      daily Drive + email backups (branded email) and the trigger
  AuditService.gs       redacted, append-only audit log
  CryptoService.gs      AES-256-CBC + HMAC-SHA256, PBKDF2 password hashing
  Database.gs           Google Sheets engine (read cache, locking, batched updates, values stored as exact text)
  Deployment.gs         per-deployment settings, blank in the source (the deploy tool fills them in)
  TestRunner.gs         in-app security self-test (Settings → Run self-test)
  Index.html            page shell, icon sprite, brand-colour engine
  Styles.html           Pearl Executive Light / Pearl Night design tokens and components
  App.html              client application
  appsscript.json       manifest (V8, Asia/Kolkata, OAuth scopes)
scripts/                syntax and RPC-contract checks (PowerShell)
tests/                  Node test suites, live-like suite, two headless-Chrome tests
  lib/gas-fakes.js      fake Google services shared by the tests and localindex.html
tools/
  build-localindex.mjs  builds localindex.html
  deploy.mjs            pushes src/ to a deployment target with clasp
deployments/            deployment targets (git-ignored except README and example)
localindex.html         local preview (generated)
docs/                   user guide, sheet schema, hand-off, changes, memory
```

## Verification

```powershell
# from apps/password-locker/
node --test "tests/*.test.*"                                             # 109 tests (Node 22+; 2 need Chrome or Edge)
powershell -ExecutionPolicy Bypass -File scripts\test_syntax.ps1         # delimiters + HtmlService comment hazards
powershell -ExecutionPolicy Bypass -File scripts\test_rpc_contracts.ps1  # every client api() call has a server route
node tools/build-localindex.mjs --check                                  # localindex.html matches src/
```

The browser tests write screenshots to `%TEMP%\password-locker-ui`.

**Honest status:**
- **Verified locally:** an in-memory database, the live-like fakes (`tests/lib/gas-fakes.js`), and headless Chrome on the real HTML.
- **Pushed, not run live:** `src/` has been pushed with clasp to one test project (see [docs/CONTINUATION.md](docs/CONTINUATION.md)), but nothing has run there yet.
- **Still unverified live:**
  - Google sign-in and the first-admin setup from `Session.getEffectiveUser()`;
  - the standalone open trigger and the sheet menu;
  - Drive and email backups, and the daily trigger;
  - real Sheets behaviour and HtmlService rendering.

  The checklist is in [docs/CONTINUATION.md](docs/CONTINUATION.md).
