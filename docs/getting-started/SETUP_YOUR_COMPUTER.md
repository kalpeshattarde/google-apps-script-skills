# Set up your computer (from nothing)

**For:** someone who has never installed developer tools. **Computer:** Windows 10 or 11. **Time:** about 45 minutes.
**You will install:** Node.js, Git, Visual Studio Code, GitHub CLI, clasp, and (optional) Claude Code. All free.

## Quick start (if you have done this before)

```powershell
winget install OpenJS.NodeJS.LTS ; winget install Git.Git ; winget install Microsoft.VisualStudioCode ; winget install GitHub.cli
# close and reopen PowerShell, then:
npm install -g @google/clasp
git config --global user.name "Your Name" ; git config --global user.email "you@akceleratehq.com"
gh auth login
clasp login
node --version ; git --version ; gh --version ; clasp --version
```

---

## Step 0: Open PowerShell (the command window)

Many steps say "run this command". That means: type it (or paste it) into **PowerShell** and press **Enter**.

1. Press the **Windows key**, type `PowerShell`, click **Windows PowerShell** (or **Terminal**).
2. A dark window opens with a line like `PS C:\Users\You>`. This is where you type.
3. To paste: **right-click** inside the window, or press **Ctrl + V**.
4. Wait until the `PS …>` line comes back before typing the next command.

> **Tip:** when a guide shows a grey box of commands, copy one line at a time. Lines starting with `#` are notes; you don't need to type them.

📷 *Screenshot placeholder: a PowerShell window.*

## Step 1: Install Node.js (runs clasp and our check scripts)

1. Go to **https://nodejs.org** and download the **LTS** version (the one marked "Recommended"). We need version **22 or newer**. Google's clasp page asks for 20+, but the clasp project itself asks for 22+, so take the current LTS.
2. Open the downloaded file and click **Next** through the installer, keeping the default options.
3. **Close PowerShell and open it again** (it only sees new programs after a restart).
4. Check it worked:
   ```powershell
   node --version
   npm --version
   ```
   You should see numbers like `v24.20.0` and `11.6.0`. If you see "not recognized", restart the computer and try again.

*Or, in one line:* `winget install OpenJS.NodeJS.LTS`

## Step 2: Install Git (saves the history of your work)

1. Go to **https://git-scm.com/download/win** and download **Git for Windows**.
2. Run the installer. **Keep every default option**; just click **Next**, then **Install**.
3. Reopen PowerShell and check: `git --version` → `git version 2.x.x`.
4. Tell Git who you are (it writes this on every change you save):
   ```powershell
   git config --global user.name "Your Name"
   git config --global user.email "you@akceleratehq.com"
   ```
   Use the e-mail address of your GitHub account.

*Or:* `winget install Git.Git`

## Step 3: Install Visual Studio Code (where you read and edit files)

1. Go to **https://code.visualstudio.com**, download, install with the defaults. Tick **"Add to PATH"** if asked.
2. Open a project folder with **File → Open Folder…**
3. VS Code has its own terminal: **Terminal → New Terminal**. It's the same as PowerShell, already in your project folder.

*Or:* `winget install Microsoft.VisualStudioCode`

## Step 4: Create a GitHub account and install GitHub CLI

1. Go to **https://github.com/signup** and create an account with your work e-mail address.
2. **Turn on two-factor authentication** (a code from your phone at every sign-in): profile picture → **Settings** → **Password and authentication** → **Enable two-factor authentication**. AKcelerateHQ requires it.
3. Ask the AKcelerateHQ owner to add you to the **AKcelerateHQ organisation** on GitHub.
4. Install GitHub CLI (the `gh` command) from **https://cli.github.com**, or `winget install GitHub.cli`.
5. Reopen PowerShell, then sign in:
   ```powershell
   gh auth login
   ```
   Answer: **GitHub.com** → **HTTPS** → **Yes** (authenticate Git) → **Login with a web browser**. Copy the code it shows, press Enter, paste the code in the browser page, and approve.
6. Check: `gh auth status` → "Logged in to github.com account <you>".

## Step 5: Install clasp (Google's Apps Script command-line tool)

```powershell
npm install -g @google/clasp
clasp --version
```

- `npm install -g` installs a tool for the whole computer ("g" = global).
- You should see `3.4.1` or newer.

**Turn on the Apps Script API** for your Google account. clasp can't work without it, and it is off by default:

1. Open **https://script.google.com/home/usersettings** while signed in to the Google account you will use for work.
2. Switch **Google Apps Script API** to **On**.

📷 *Screenshot placeholder: Apps Script settings page with the API switch on.*

**Sign clasp in to Google:**

```powershell
clasp login
```

A browser page opens: choose your **AKcelerateHQ work Google account** (not a personal one) and click **Allow**. When it says "Logged in", go back to PowerShell.

```powershell
clasp show-authorized-user
```

This shows which Google account clasp is using. **Check it every time before you send code anywhere.** Details: [CLASP_GETTING_STARTED.md](../clasp-guide/CLASP_GETTING_STARTED.md).

> **Never share or copy the file `C:\Users\<you>\.clasprc.json`.** It is your clasp login. Anyone who has it can change every Apps Script project you can reach.

## Step 6 (optional): Install Claude Code (AI help in the terminal and VS Code)

Follow the official instructions at **https://docs.claude.com/en/docs/claude-code/setup**. For the VS Code version, open **Extensions** (the four-squares icon), search **Claude Code**, and install it. Claude Code reads this repository's `AGENTS.md` and follows its rules.

## Step 7: Make your projects folder and download the master repository

Keep every AKcelerateHQ project in one place, with clients side by side:

```text
<projects-root>\
├── google-apps-script-skills\     ← the master repository (skills + kit + all apps)
└── client-projects\
    ├── client-001-sales-crm\       ← one folder per client repository
    └── client-002-coaching-academy-manager\
```

```powershell
mkdir <projects-root>
cd <projects-root>
gh repo clone kalpeshattarde/google-apps-script-skills
cd google-apps-script-skills
git switch main
```

- `mkdir` makes a folder; `cd` moves into it.
- `gh repo clone` downloads the repository.
- `git switch main` ensures you start from the clean `main` branch.

*Already cloned it elsewhere? Use that folder path wherever this guide says the master repository.*

## Step 8: Check everything works

From the master repository folder:

```powershell
npm run validate
npm test
```

- `npm run validate` checks the repository's rules (no secrets, valid settings…). The last line should say **0 error(s)**.
- `npm test` runs every app's automatic tests on your computer, with **fake** Google services. It takes a few minutes and should end with **0 failed**.

Nothing here touches a real Google account. You are set up. Next: [the GitHub guide](../github-guide/GITHUB_COLLABORATION_GUIDE.md).

## Common problems

| You see | Why | Fix |
|---|---|---|
| `'node' is not recognized` (or git, gh, clasp) | PowerShell was open during the install | Close and reopen PowerShell; if it persists, restart the computer |
| `running scripts is disabled on this system` (for `clasp` or `npm`) | Windows blocks script shims by default | Run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, answer **Y**, reopen PowerShell |
| `npm ERR! EACCES` / permission denied while installing | Installing without rights | Open PowerShell with **Run as administrator** for the install only |
| `clasp login` opens the wrong Google account | The browser is signed in to several accounts | Use a private (incognito) window: copy the login link from PowerShell into it, or run `clasp login --no-localhost` and paste the code |
| `User has not enabled the Apps Script API` | Step 5's switch is off for this account | https://script.google.com/home/usersettings → On, wait a minute, try again |
| `gh: command not found` after install | Same as the first row | Reopen PowerShell |
| `npm test` shows some tests as **skipped** ("no Chrome/Edge found") | The browser tests need Google Chrome or Microsoft Edge | Install Chrome (Edge is already on Windows), or set `BROWSER` to its path. Skipped is not passed: say so when you report results |
