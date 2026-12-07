---
name: gas-web-app-access
description: Make one Apps Script deployment usable by many people, and fix "Sorry, unable to open the file at this time/present" and access errors — autofetch sheet ID and script ID into Script Properties/config, execute-as and access rules, /exec vs /dev links, multi-account browser conflict resolution, Web App relay pattern, and copied project detection.
---

# One web app, many people — and "Sorry, unable to open the file"

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/Config.gs` (`appIds_`, `pinAppIds_`, `getSpreadsheet_`, `appSpreadsheetId_`, `cleanAppUrl_`, `syncAppIds`, `autoSetupAllAtOnce`), `templates/backend/WebApp.gs` (`doGet` pins ids, `publicAppUrl_`, clean `baseUrl`), `templates/backend/Webhook.gs` (Web App Relay via `doPost`), `templates/diagnostics/ContextProbe.gs`, `tools/live-check.mjs`. Facts and their status: `research/sources.md`, section "Added 2026-10-25". Related: `gas-user-accounts` (sign-in modes), `gas-deployment-maintenance` (releases), `gas-deployment-emulator` (rehearse access rules locally), `gas-google-sites` (embedding `/exec` in Google Sites).

## 1. Read the error page first
Both pages come from Google (the Google Drive look) **before `doGet` runs** — no code in the project can show, hide or change them.

| Page | What it means (kit observation, 2026-10-25) |
|---|---|
| "Sorry, the file you have requested does not exist." | No deployment with that id: a typo, a deleted or replaced deployment, or a reserved parameter `c` / `sid` in the URL (documented: HTTP 405 with this text) |
| "Sorry, unable to open the file at this time." (US English) / "…at present." (other English locales) | The deployment exists, but Google Drive blocks it before Apps Script runs. **Root cause in multi-account browsers:** Chrome redirects `/macros/s/...` to `/macros/u/1/...`. Google Drive validates the container file (the spreadsheet) against **Account 0 (the browser's primary/default profile)** instead of Account 1. If the sheet is Private/Restricted to Account 1, Google Drive aborts with an HTTP 404. |

## 2. Find the cause in five steps
1. **Look at the link.** Ends in `/dev` → only people with edit access can open it (documented); share the `/exec` URL. Has `/u/1/` (any `/u/N/`) in the path or `authuser=1` → the browser used another of the person's accounts (§4).
2. **Open it in a private (incognito) window.** Works after signing in there with the right account → their normal window used another account (§4). Fails even there → the deployment's settings (step 3).
3. **As the owner:** Deploy → Manage deployments → the **active** deployment: is its URL the one people have? What do "Execute as" and "Who has access" say? Archived deployments and old URLs from a replaced deployment do not open.
4. **From outside:** `node tools/live-check.mjs --url <…/exec>` (add `--expect-public` if everyone should open it). It names Google's page and what it means.
5. **One person only?** Their account is outside "Who has access" (another domain, or "Only myself"), or their Workspace admin blocks it.

## 3. Choose the settings once (one owner, many people)
| Who opens it | Execute as | Who has access (manifest `access`) | Who they are in the app | Spreadsheet shared with |
|---|---|---|---|---|
| Staff of one Google Workspace domain | Me | Anyone within the domain (`DOMAIN`) | Their Google email (same domain, so `getActiveUser()` works) | Only the owner |
| People with personal Gmail or other domains | Me | Anyone (`ANYONE_ANONYMOUS`) + app accounts (`AUTH_MODE` `both` / `password`, `gas-user-accounts`) | Their app account | Only the owner |
| Public form, webhook receiver | Me | Anyone (`ANYONE_ANONYMOUS`) | Nobody | Only the owner |
| Each person must act with their own Google permissions | User accessing | Anyone with a Google account (`ANYONE`) or the domain | Their Google email | Every person (they then can open the raw sheet) |
| Only you | Me | Only myself (`MYSELF`) | You | — |

Why "Execute as me" for many people: the code runs as the owner whichever account opened the page, so it opens the owner's spreadsheet by its pinned id (§5) and nobody else needs access to the file. With "Anyone" (`ANYONE_ANONYMOUS`) the browser's account does not matter at all. Costs: everyone shares the owner's quotas (30 simultaneous executions per user, `gas-performance-quotas`).

- **Execute as me + "Anyone with Google account" (`ANYONE`)** lets any account in, but the app sees a **blank email** for people outside the owner's Workspace domain (documented), so roles by email do not work. Use app accounts instead.
- **"User accessing"** asks each person to authorize; people outside the owner's domain see Google's **unverified-app screen** for sensitive scopes, and unverified apps have a user cap (documented; `gas-workspace-addons/publishing.md` for verification).
- **Personal (@gmail.com) owner:** the kit's default manifest says `DOMAIN` (built for Workspace staff apps). What `DOMAIN` does for a personal owner is not documented — choose explicitly in the deploy dialog, or generate with `--access ANYONE_ANONYMOUS` (or `ANYONE`).
- **No "Anyone" in a Workspace account's dialog:** the admin turned off sharing outside the organization (Admin console → Drive and Docs → Sharing settings) — community pattern; ask the admin or stay within the domain.

**Change settings without changing the URL:** Deploy → Manage deployments → Edit (pencil) → Execute as / Who has access → Version: New version → Deploy. Never "New deployment" for this: it makes a new URL.

## 4. Several Google accounts in one browser
Documented: "Multi-login, or being logged into multiple Google Accounts at once, isn't supported for Apps Script, add-ons, or web apps."

### How to make the web app open with multiple accounts logged in simultaneously
To ensure that any user can open your web app even when multiple Google accounts are signed in simultaneously in their browser:

1. **The Deployment Configuration (Golden Rule):**
   - **Execute as:** `Me (the owner)` (`USER_DEPLOYING`)
   - **Who has access:** `Anyone` (`ANYONE_ANONYMOUS`) or `Anyone with a Google account` (`ANYONE`).
   - *Why this works:* When the web app executes as "Me" and access is open to "Anyone", Google's front-door authentication lets the request pass directly to `doGet` without checking if the active browser session (`u/0`) owns or has direct Drive access to the spreadsheet. The visitor runs code using the owner's authorization.

2. **The Drive Permissions Fix (Critical for Multi-Account Handshake):**
   - *The Hidden Failure Mode:* When Chrome has multiple accounts logged in, Google's proxy checks the container file's Drive ACL against **Account 0 (the browser's primary/default profile)**. If the master Google Sheet or project folder is Restricted (Private), Google Drive aborts with: *"Sorry, unable to open the file at present"*, or redirects to `/macros/u/1/` and throws a 404 before Apps Script ever runs.
   - *The Solution:* Set the connected Google Spreadsheet, root folder, and Apps Script project to **`ANYONE_WITH_LINK (VIEW)`** in Google Drive:
     ```javascript
     function fixDrivePermissionsForMultiAccount_() {
       var ss = getSpreadsheet();
       DriveApp.getFileById(ss.getId()).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
       var folder = getRootFolder();
       if (folder) folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
       DriveApp.getFileById(ScriptApp.getScriptId()).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
     }
     ```
     Once set to `ANYONE_WITH_LINK, VIEW`, Account 0 has View access to the container, and Google Drive never blocks the request.

3. **Explicit `?authuser=0` URL Parameter (Prevents Google from Rewriting to `/u/1/`):**
   - If a multi-account browser automatically converts `/macros/s/...` into `/macros/u/1/s/...`, explicitly append `?authuser=0` to the canonical URL:
     ```text
     https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec?authuser=0
     ```
     This forces Google to handle the request under the browser's default session index 0 without rewriting the path to `/u/1/`. Because execution is `Execute as: Me`, it executes under the host account with full database access.

4. **The In-Sheet Panel Launcher (v3 Master Architecture — 100% Multi-Login Proof):**
   - Provide a spreadsheet menu item: `🚀 App Name → 📱 Open Toolkit (panel)` calling:
     ```javascript
     function openToolkitPanel() {
       var html = HtmlService.createHtmlOutputFromFile('Index').setWidth(3000).setHeight(2000);
       SpreadsheetApp.getUi().showModalDialog(html, 'App Title');
     }
     ```
   - *Why this works:* It runs directly inside Google Sheets, where the user is already authenticated. It completely bypasses browser URL rewrites, Google Drive container resolution errors, and iframe cookie partitioning.

5. **Pure, Side-Effect-Free `doGet(e)`:**
   - `doGet(e)` must NEVER perform synchronous spreadsheet writes (`syncConfigSheet`, `setValues`) or heavy Drive checks during page load. Writes belong in `autoSetupAllAtOnce()`, `onOpen()`, or manual setup functions. `doGet` should return `HtmlService.createHtmlOutputFromFile('Index')` instantly (<50ms).

6. **Always share clean `/exec` URLs (never `/u/N/`):**
   - Share strictly canonical URLs: `https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec`.
   - Never copy the URL from a browser address bar that has `/macros/u/1/s/…` or `?authuser=1`. Hardcoding `/u/1/` forces other users' browsers to try their 2nd account index, triggering "Sorry, unable to open the file at present."
   - The kit's `publicAppUrl_()` and `cleanAppUrl_()` automatically strip `/macros/u/\d+/s/` and `authuser=\d+`.

7. **Domain-specific URLs for Google Workspace:**
   - If your deployment belongs to a company Workspace domain, share: `https://script.google.com/a/macros/<domain>/s/<DEPLOYMENT_ID>/exec`.
   - Google automatically selects the user's Workspace account within that browser session, ignoring personal `@gmail.com` accounts.

8. **Web App Relay Fallback (`doPost`):**
   - If `google.script.run` inside an HTML modal or sidebar is blocked by iframe cookie confusion in a multi-account browser, the frontend (`gasRun` in `ui.js`) seamlessly falls back to calling the Web App relay endpoint (`doPost` with `source: 'api'`), which executes safely under the host account.

| Technique | How it helps multi-account users |
|---|---|
| Deploy as "Execute as: Me" + "Anyone" | Google never checks the browser's active Drive permissions at the front door |
| Set Sheet & Folder to `ANYONE_WITH_LINK, VIEW` | Eliminates Google Drive 404 container check collisions against browser Account 0 |
| Append `?authuser=0` | Prevents Google from rewriting the URL to `/u/1/` |
| In-Sheet Panel (`showModalDialog`) | 100% immune to browser URL redirects and cookie blocks |
| Instant side-effect-free `doGet` | Prevents page load timeouts and unauthenticated sheet write exceptions |
| Strip `/u/N/` from all links | Prevents hardcoded account session index mismatches across different devices |
| Workspace domain URLs (`/a/macros/<domain>/…`) | Directs Google to pick the company account among multiple signed-in accounts |
| Script Properties auto-pin (`syncAppIds`) | Guarantees headless runs and triggers always open the right spreadsheet file |
| Web App Relay (`doPost` `source: 'api'`) | Bypasses `google.script.run` sandboxed auth cookie failures |

## 5. Autofetching and pinning IDs in Script Properties & Config
In headless execution (Web App requests, time-driven triggers, background jobs, installable triggers, webhooks), `SpreadsheetApp.getActiveSpreadsheet()` returns `null` because there is no open UI window. Without autofetched IDs, headless runs crash with "No spreadsheet available".

Script Properties are shared by every user of a script and never between scripts (documented), making them the ideal store for environment identity.

| Property | Autofetched & Pinned by | Used for |
|---|---|---|
| `SPREADSHEET_ID` | `getSpreadsheet_()`, `onOpen()`, `setupDatabase()`, `syncAppIds()`, or first `/exec` request | `getSpreadsheet_()` opens the same file in every context (triggers, webhooks, background jobs, add-on runs) |
| `SCRIPT_ID` & `APP_SCRIPT_ID` | `pinAppIds_()` / `ScriptApp.getScriptId()` | Project identity & **copy detection**: IDs inherited from another project are ignored or re-pinned from the copy's own file |
| `WEB_APP_URL` | First page request through `/exec` (never `/dev`) | `publicAppUrl_()`: outbound links in emails, notifications, and menus (stripped of `/u/N/`) |

### Multi-Environment Spreadsheet Resolver Pattern
The kit's resolver (`getSpreadsheet_()` in `Config.gs`, aligned with the production `v3` pattern) checks:
1. `APP.SPREADSHEET_ID` (hardcoded override in code, if set).
2. Pinned `SPREADSHEET_ID` from Script Properties.
3. Active container (`SpreadsheetApp.getActiveSpreadsheet()`). When found in a fresh bound project, it **immediately autofetches and pins** `SPREADSHEET_ID` and `SCRIPT_ID` into Script Properties so subsequent headless executions never fail.
4. `openById(id)` with sanitized error logging.

### 1-Click Self-Healing Commands
- **`syncAppIds()`**: Custom menu item `appName() → Sync app IDs & properties`. Auto-fetches container ID and script ID, updates Script Properties, verifies connectivity, and displays a status dialog.
- **`autoSetupAllAtOnce()`**: Master 1-click initialization: runs `syncAppIds()`, `setupDatabase()`, and deduplicates triggers (`Triggers.installAll()`).

## 6. Every access error: cause and fix
| What people see | Cause | Fix |
|---|---|---|
| "Sorry, unable to open the file at present / at this time." | Google Drive checks container file ACL against browser primary account (Account 0) instead of Account 1 | Run `fixDrivePermissionsForMultiAccount_()`: set Sheet, folder, and script to `ANYONE_WITH_LINK, VIEW`; append `?authuser=0`; or launch via in-sheet panel (§4) |
| "Sorry, unable to open the file at present / at this time." | Signed in to several Google accounts; the link opened with one that has no access | §4: private window, dedicated Chrome profile, sign out of others, or deploy with "Anyone" (§3) |
| "Sorry, unable to open the file…" | "Who has access" excludes them (Only myself; another domain; personal owner with `DOMAIN`) | §3: Deploy → Manage deployments → Edit → Version: New version |
| "Sorry, unable to open the file…" | They have the `/dev` link | Share the `/exec` URL; app's own links come from `publicAppUrl_()` |
| "Sorry, unable to open the file…" | `/u/N/` or `authuser=N` hardcoded in link | `cleanAppUrl_()` removes account indices; share clean `/macros/s/<id>/exec` |
| "Sorry, unable to open the file…" | Archived deployment or replaced deployment ID | Release updates by editing existing deployment (New version), never "New deployment" |
| "Sorry, unable to open the file…" | Project ownership transferred to another domain or shared drive | Deploy again under the new host account |
| "Sorry, the file you have requested does not exist." | Typo in deployment ID, deleted deployment, or reserved parameter `c` / `sid` | Correct URL; rename parameter |
| "No spreadsheet available. Bind the script to a spreadsheet or set Script Property SPREADSHEET_ID" | Headless execution (trigger/webhook) ran before `SPREADSHEET_ID` was pinned | Run `syncAppIds()` or `setupDatabase()` from the spreadsheet menu |
| "You do not have permission to access the requested document" | Web App running as "User accessing" on a spreadsheet not shared with the user | Change deployment to "Execute as: Me" |
| `google.script.run` fails: "PERMISSION_DENIED" / "Authorization required" | Multi-login browser session iframe token mismatch | Open in incognito window, or use Web App Relay via `doPost` (`source: 'api'`) |
| Duplicate triggers firing multiple messages | Setup re-run without trigger cleanup | Run `Triggers.installAll()` or `autoSetupAllAtOnce()` to deduplicate |

## 7. What to tell the people who use the app
```text
Open the app: <the /exec URL>
If you see "Sorry, unable to open the file", your browser is signed in to more than one Google account.
Open the link in a private (incognito) window and sign in with <the account that has access>,
or use a browser profile that has only that account.
```

## 8. Checklist
- [ ] Pinned IDs: run `syncAppIds()` or `setupDatabase()`; verify `SPREADSHEET_ID` and `SCRIPT_ID` in Script Properties.
- [ ] Container ACL: If multi-account browsers are used, set container spreadsheet/folder to `ANYONE_WITH_LINK, VIEW` via `DriveApp` so Account 0 passes Drive's check.
- [ ] Instant `doGet`: Ensure `doGet(e)` executes in <50ms without synchronous Sheet/Drive writes.
- [ ] In-Sheet Panel: Provide `SpreadsheetApp.getUi().showModalDialog()` launcher for 100% multi-login immunity.
- [ ] The link people get ends in `/exec`, has no `/u/N/` or `authuser=`, and is the active deployment's URL.
- [ ] Execute as / Who has access match §3 — "Execute as: Me" and "Anyone" (or domain) chosen in the deploy dialog.
- [ ] Tested in a private window as someone who is not the owner (and signed out, for public apps).
- [ ] No spreadsheet IDs or `/exec` URLs written in code; emailed links come from `publicAppUrl_()`.
- [ ] `node tools/live-check.mjs --url <…/exec>` passes (`--expect-public` for public apps).
- [ ] Releases edit the existing deployment (`gas-deployment-maintenance`).
