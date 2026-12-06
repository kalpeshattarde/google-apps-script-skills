# clasp: getting started

**For:** anyone at AKcelerateHQ who will touch an Apps Script project from a computer. No technical knowledge assumed.
**Checked against:** Google's clasp guide (https://developers.google.com/apps-script/guides/clasp), the clasp project (https://github.com/google/clasp), and `clasp --help` of **clasp 3.4.1**, on 2026-11-06.
**First:** set up your computer ([SETUP_YOUR_COMPUTER.md](../getting-started/SETUP_YOUR_COMPUTER.md)).

## Quick start

```powershell
clasp login                      # once: connect clasp to your work Google account
clasp show-authorized-user       # ALWAYS check which account is active
mkdir <projects-root>\scratch\look-client-007 ; cd <projects-root>\scratch\look-client-007
clasp clone <SCRIPT_ID>          # download a project you have been given access to
clasp pull                       # later: get the newest code from Google
clasp show-file-status           # see which files a push would send
```

To **publish** to a client, don't use raw clasp: use the client repository's workflows or `node tooling/deploy.mjs` ([DEPLOYMENT_GUIDE.md](../../clients/client-template/DEPLOYMENT_GUIDE.md)). They check the project, the approval and the account for you.

---

## A. What is clasp?

Google Apps Script code normally lives in the browser editor at script.google.com. **clasp** ("Command Line Apps Script Projects") is Google's free tool that copies that code **to and from your computer**. You can then use VS Code, Git, GitHub and Claude Code on it, and keep its history.

```mermaid
flowchart LR
  PC[Your PC<br/>project folder] -- "git push / git pull" --> GH[GitHub repository<br/>history, review, approvals]
  PC -- "clasp push<br/>(copy code up)" --> AS[Apps Script project<br/>in the client's Google account]
  AS -- "clasp pull / clone<br/>(copy code down)" --> PC
  AS -- "version + deployment<br/>(publish)" --> WA[Live web app<br/>what users open]
```

| Place | What it is | Moved with |
|---|---|---|
| Local project on your PC | Your working copy of the files | You edit here |
| GitHub repository | The shared, reviewed history | `git push` / `git pull` |
| Apps Script project | Where the code runs, in Google | `clasp push` / `clasp pull` |
| Deployment | The live version users see, at a fixed web address | `clasp update-deployment` (or the editor's **Manage deployments**) |

### Pull, push, deploy: the three words that matter most

| Word | What it does | Do users see it? |
|---|---|---|
| **Pull** | Copies the code **from** Google **to** your PC (overwrites your local files) | No |
| **Push** | Copies the code **from** your PC **to** Google, **replacing every file** in the project | No, the live web app still runs the old version. (Editors can preview it at the `/dev` test link) |
| **Deploy** | Makes a numbered **version** and points the live web address at it | **Yes, at once** |

So: *push* = upload the draft; *deploy* = publish it.

> **Rule:** once a project is managed from GitHub, **don't edit it in the browser editor.** The next push replaces those edits without asking. Google's own clasp guide says the same: the repository becomes the single source of truth.

## B. Initial setup

Full, click-by-click steps are in [SETUP_YOUR_COMPUTER.md](../getting-started/SETUP_YOUR_COMPUTER.md). The essentials:

| Need | Official requirement | Command to check |
|---|---|---|
| **Node.js** | Google's guide: "Node.js version 20.0.0 or later". The clasp project's README: "NodeJS version >= 22.0.0". **Use the current LTS (22 or newer).** Installing it needs administrator rights | `node --version` |
| **Git** | Any current version | `git --version` |
| **clasp** | `npm install -g @google/clasp` | `clasp --version` (we use 3.4.1) |
| **Apps Script API** | Must be **on** for the Google account clasp uses: https://script.google.com/home/usersettings | none: clasp says so if it is off |
| **Claude Code** (optional) | https://docs.claude.com/en/docs/claude-code/setup | `claude --version` |

```bash
npm install -g @google/clasp     # install clasp for the whole computer
clasp --version                  # prove it is installed (shows e.g. 3.4.1)
clasp login                      # opens the browser: pick the AKcelerateHQ account, click Allow
```

`clasp login` saves your login in `C:\Users\<you>\.clasprc.json`. **That file is a key to every Apps Script project your account can edit.** Never email it, commit it, or put it in a shared folder.

## C. Connect an existing Apps Script project

clasp can only open projects your Google account has been **given access to**. Access comes first, always.

1. **The client creates or owns the project.** For our apps that is usually a Google Sheet with a script inside it (**container-bound**): the client opens the Sheet → **Extensions → Apps Script** once, so the project exists. Whoever owns the Sheet owns the script, even if we write the code.
2. **The client shares it with the designated AKcelerateHQ account**, as **Editor**:
   - Container-bound (inside a Sheet, Doc or Form): share **the Sheet** (**Share** → add our account → **Editor**). That shares the script too; a bound script can't be shared on its own.
   - Standalone (its own file in Drive): share **the script file** in Google Drive.
3. **The client copies the Script ID** for us: Apps Script editor → ⚙️ **Project Settings** → **IDs** → **Script ID** → copy. (It isn't a password, but send it privately.)
4. **We sign in with the right account:**
   ```powershell
   clasp show-authorized-user      # who am I?
   clasp logout ; clasp login      # if it's the wrong account
   ```
5. **Clone it into its own, empty folder:**
   ```powershell
   mkdir <projects-root>\scratch\look-client-007-test
   cd <projects-root>\scratch\look-client-007-test
   clasp clone 1AbC…the-script-id…
   ```
   `clasp clone` downloads every file and writes `.clasp.json` (which project this folder belongs to).
6. **Open the folder** in VS Code (**File → Open Folder**) or start Claude Code there (`claude`).

📷 *Screenshot placeholder: Project Settings → IDs → Script ID.*

> **Why a "scratch" folder?** For a client project we publish from the **client repository**, whose tools create a fresh, temporary `.clasp.json` for each deploy. Cloning into a scratch folder is for *looking* (and for a backup before the first push), not for publishing.

## D. The important clasp commands

clasp 3 renamed most commands. The old names still work as **aliases** (checked with `clasp --help`, 3.4.1), except `open`. Google's guide page still shows the old names.

| Command (old name) | What it does | When we use it |
|---|---|---|
| `clasp login` | Connects clasp to a Google account (browser sign-in) | Once per computer, or to switch account |
| `clasp logout` | Forgets the saved login on this computer | Before switching to another account; on a shared PC |
| `clasp show-authorized-user` | Shows which account clasp is using | **Before every push.** Every time |
| `clasp clone-script <id>` (`clone`) | Downloads a project into the current folder and links the folder to it | First look at a client project; backup before first push |
| `clasp pull` | Downloads the newest code from Google, **overwriting** local files | To see what's really in Google (e.g. someone edited in the browser) |
| `clasp push` | Uploads local code, **replacing all files** in the project. Asks before changing `appsscript.json` unless `--force` | Inside our tools only. By hand only on DEV or scratch projects |
| `clasp show-file-status` (`status`) | Lists which files a push would send | Before a manual push |
| `clasp open-script` (2.x: `open`) | Opens the project in the browser editor | To look around, see Executions logs, Triggers |
| `clasp list-deployments` (`deployments`) | Lists the project's deployments and the version each one points to | To find a deployment ID; to check what's live |
| `clasp create-deployment` (`deploy`) | Makes a version and a **new** deployment (a **new web address!**) | First deployment only. Otherwise use the next one |
| `clasp update-deployment <id>` (`redeploy`) | Makes a version and points an **existing** deployment at it (same web address) | Publishing an update: this is what our tools run |
| `clasp create-version "note"` (`version`) | Makes a frozen version without publishing it | Rarely; versions are made automatically on deploy |
| `clasp list-versions` (`versions`) | Lists versions (max **200** per project) | Rollback: find the previous number |

**Old syntax on Google's page vs clasp 3:** the guide shows `clasp redeploy <deploymentId> <version> <description>`. In clasp 3 that is `clasp update-deployment <deploymentId> -V <version> -d "<description>"`. Leaving out `-V` makes a new version from the code you last pushed. Command options can change between clasp versions: run `clasp <command> --help` to see yours.

> **Most common expensive mistake:** running `clasp deploy` to "update" an app. It creates a **second** web address, while users keep using the old one. To update, use `clasp update-deployment <the existing deployment ID>`.

## E. Many clients on one computer

Keep one folder per client project, and never mix them:

```text
<projects-root>\
├── google-apps-script-skills\         (master: never connected to a client's Google project)
├── client-projects\
│   ├── client-001-sales-crm\           (client repo: deployments\test.json, deployments\production.json)
│   ├── client-002-coaching-academy-manager\
│   └── client-003-cold-email\
└── scratch\                           (clasp clone copies for looking and backups)
```

**Each folder points at its own Apps Script projects**, through its own git-ignored `deployments\*.json` files (Script ID and deployment ID). **Never** copy a `deployments\*.json` or `.clasp.json` from one client folder to another.

**Before any push or deploy, check all four:**

1. **Which folder am I in?** The PowerShell prompt shows it (`PS D:\…\client-001-sales-crm>`).
2. **Which Google account?** `clasp show-authorized-user`.
3. **Which project?** Our tool prints the client ID, environment and the start of the Script ID. Compare it with the client's Project Settings.
4. **TEST or PRODUCTION?** Practise with `--dry-run` first:
   ```powershell
   node tooling/deploy.mjs --env test --target deployments/test.json --dry-run
   ```

**Separate logins per client** (optional, recommended when you handle many clients): clasp can keep several named logins:

```powershell
clasp login --user client-007          # a login stored under the name "client-007"
clasp --user client-007 show-authorized-user
node tooling/deploy.mjs --env test --target deployments/test.json --user client-007
```

**Never mix** Script IDs, client data or logins between folders, chats or e-mails. Never paste one client's data into another client's TEST copy.

## F. Google service access (what clasp does *not* do)

clasp only moves code. **It doesn't give the app access to anyone's Gmail, Sheets, Drive or Calendar.** Access comes from four separate things:

| Layer | What it controls | Example | Who sets it |
|---|---|---|---|
| **1. File sharing** | Who may open and edit the Sheet, script or folder | The client shares their Sheet with our account as Editor | The file owner (client) |
| **2. OAuth permissions ("scopes")** | What the *running app* may do on behalf of whoever runs it | "See and edit this spreadsheet only", "Send email as you" | Listed in the app's `appsscript.json`; each user approves them once |
| **3. Advanced Google services / APIs** | Extra Google APIs beyond the built-in ones | The Cold Email Engine turns on **Gmail API v1** | Listed in `appsscript.json` (`enabledAdvancedServices`); sometimes also enabled in a Google Cloud project |
| **4. Workspace admin rules** | Company-wide limits on a client's Google Workspace | Blocking sharing outside the company, or unapproved apps | The client's Google Workspace administrator |

**Scopes in plain words**: our apps list exactly what they need in `src/appsscript.json` under `oauthScopes`. For example, the AKcelerateHQ Sales CRM asks for:

| Scope | Means |
|---|---|
| `spreadsheets.currentonly` | Only the spreadsheet the script is attached to, no other Sheets |
| `script.container.ui` | Show menus and sidebars in that Sheet |
| `script.scriptapp` | Set up its own scheduled jobs (triggers) |
| `script.send_mail` | Send email (reminders) |
| `userinfo.email` | Know the e-mail address of who is signed in (for user roles) |

Rules:

- **Ask for the narrowest scope that works.** Never "all of Drive" when "this one spreadsheet" is enough. We never request every Google permission by default.
- **A new scope is a client decision.** When an update adds one, the update report lists it, and the client approves it before production. Users will see a new consent screen.
- **The consent screen** may say *"Google hasn't verified this app"*. That's normal for a private business app; Google requires verification only for apps published publicly. Show the client what to click, once, in the pilot.
- **Who the app runs as matters.** Scheduled jobs (triggers) always run as the person who created them. The web app's "Execute as: Me" runs as whoever deployed it. In production that should be the **client's** account, so emails come from the client and nothing breaks when our access is removed.
- **Workspace clients:** their administrator may need to allow sharing with our account's domain, and allow the app. Ask before the project starts ([credentials guide](../client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md)).

## G. Common errors

| Error | What it means | Simple fix |
|---|---|---|
| **"User has not enabled the Apps Script API"** | The switch for your account is off | https://script.google.com/home/usersettings → **Google Apps Script API: On** → wait a minute, retry |
| **Not authorized / 401 / `invalid_grant`** | Your saved login expired or was revoked (logins die after six months unused, or when revoked) | `clasp logout` then `clasp login`. In GitHub: make a new login and replace the secret |
| **Script ID not found / "Requested entity was not found"** | The ID is wrong (copied badly), or your account can't see that project | Copy the ID again from Project Settings; check `clasp show-authorized-user`; ask the client to share it |
| **Permission denied / "The caller does not have permission"** | Your account can view but not edit, or isn't shared at all | The client shares the Sheet (or script file) with **Editor** access for the account clasp uses |
| **OAuth scope error / "Authorization is required to perform that action"** | The app needs a permission nobody has approved yet (often after an update added a scope) | The account that runs the app opens the editor and runs any function once, then approves. Check the scope is in `appsscript.json` |
| **Wrong Google account** | You pushed with your personal (or another client's) account | `clasp show-authorized-user` → `clasp logout` → `clasp login` with the right one. Use private browser windows or `clasp login --user <name>` |
| **Push failed** | Usually one of the rows above, or a code error (`Syntax error … line 12`) | Read the first error line. A syntax error names the file and line: fix it and push again |
| **"Manifest file has been updated. Do you want to push and overwrite?"** | `appsscript.json` differs from Google's copy | Check *why* first (a scope change?). Our tools use `--force` only after their checks pass |
| **Deployment not updated: users still see the old version** | You pushed but didn't deploy; or you created a new deployment instead of updating the existing one | `clasp list-deployments` → `clasp update-deployment <the existing ID>`, or editor → **Deploy → Manage deployments → Edit → Version: New version** |
| **Push succeeded but the code didn't change** | The folder's `.clasp.json` points at a different project | `clasp open-script` and look at which project opens; fix the Script ID |
| **Container-bound script: can't see or clone it** | Bound scripts don't appear in Drive and are shared only through their Sheet | Ask the client to share **the Sheet** (Editor). Open it → **Extensions → Apps Script** to see the script |
| **`running scripts is disabled on this system`** | Windows blocks the clasp command shim | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, reopen PowerShell |
| **"Service invoked too many times"** | A daily Google quota was used up (e.g. 100 emails/day on gmail.com, 1,500 on Workspace) | Wait until tomorrow; reduce sends; Workspace accounts have higher limits |

## About Google's CI example

Google's guide ends with a GitHub Actions example that writes the login with `echo '${{ secrets.CLASPRC_JSON }}' > ~/.clasprc.json` and **deploys on every merge**. Ours differs on purpose:

- The login is passed through an environment variable and written with `printf` to a file only that job can read, then deleted. Pasting a secret straight into a shell command can break or leak it (`npm run validate` refuses that pattern).
- Nothing deploys automatically. Production needs a person, the client's recorded approval and a typed confirmation, because clients choose their updates.
- Each client environment has its own login secret, never one shared login for all clients.
