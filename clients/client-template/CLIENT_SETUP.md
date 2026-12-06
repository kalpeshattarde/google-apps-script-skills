# Client setup: starting a new client project

**For:** the AKcelerateHQ person setting up a new client. **Time:** about 1 to 2 hours, plus waiting for the client to share access.
**You need first:** your computer set up ([docs/getting-started/SETUP_YOUR_COMPUTER.md](https://github.com/kalpeshattarde/google-apps-script-skills/blob/main/docs/getting-started/SETUP_YOUR_COMPUTER.md) in the master repository), and a **release** of the application (a `.package.json` file; see step 1).

## Quick start (when you have done it before)

```powershell
cd "<path-to-google-apps-script-skills>"
node deployment/scripts/create-client-project.mjs --package dist/releases/sales-crm-v0.4.0.package.json --client-id CLIENT-007 --client-name "Example Traders" --plan middle --out ..\client-projects\client-007-sales-crm --repo-owner your-org --repo-name client-007-sales-crm
cd ..\client-projects\client-007-sales-crm
git init -b main ; git add -A ; git commit -m "Start CLIENT-007 sales-crm 0.4.0"
gh repo create your-org/client-007-sales-crm --private --source . --push
node tooling/check.mjs ; node tooling/build.mjs
```

Then: create the GitHub Environments and secrets (step 6), get Google access from the client (step 7), and deploy to TEST ([DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)).

---

## Step 1: Get the release package

A **release package** is one file, for example `sales-crm-v0.4.0.package.json`. It contains the application's code at an approved version, with a fingerprint (SHA-256) for every file so nobody can change it unnoticed.

- **Normal way:** on GitHub, open the master repository → **Releases** (right-hand side) → pick the version → under **Assets**, download the `.package.json` file.
- **Before the first release exists:** build one on your PC from the master repository:
  ```powershell
  node deployment/scripts/package-app.mjs --app sales-crm
  ```
  This writes `dist/releases/sales-crm-v<version>.package.json`. If it says the folder has uncommitted changes, commit them first; a client must only ever get code that exists as a commit.

## Step 2: Choose the client ID and names

| What | Rule | Example |
|---|---|---|
| Client ID | `CLIENT-` + a number, never reused. Take the next free number from your client list | `CLIENT-007` |
| Client name | The company name (not a person) | `Example Traders` |
| Plan | `master` (the repository moves to the client after acceptance) or `middle` (AKcelerateHQ keeps it) | `middle` |
| Repository name | `client-<number>-<app>`, lowercase. Using the number instead of the name keeps client names out of URLs | `client-007-sales-crm` |
| Repository owner | The AKcelerateHQ GitHub organisation (every client starts there, on both plans) | `akceleratehq` |

## Step 3: Create the project folder

From the master repository folder, run (one line):

```powershell
node deployment/scripts/create-client-project.mjs --package <path to the .package.json> --client-id CLIENT-007 --client-name "Example Traders" --plan middle --out ..\client-projects\client-007-sales-crm --repo-owner akceleratehq --repo-name client-007-sales-crm
```

What it does: it copies this template, writes `project.config.json`, puts the application in `core/` and the tools in `tooling/`. It only writes files on your PC. It refuses to write inside the master repository or into a folder that already has files.

**`project.config.json`, field by field** (it starts from [PROJECT_CONFIG.example.json](PROJECT_CONFIG.example.json)):

| Field | Meaning | Who fills it |
|---|---|---|
| `client_id`, `client_name`, `plan` | From step 2 | The script |
| `application` | Which AKcelerateHQ app this is (`sales-crm`, `coaching-academy-manager`, …) | The script (from the package) |
| `repository_owner`, `repository_name` | Where the repository lives on GitHub | The script (from your command) |
| `core_version` | The version of the standard application in `core/` | The tools. Never edit it |
| `environments.test`, `environments.production` | One block per Google copy: `google_owner` (production is always `client`), `project_type` (`container-bound` if the script lives inside a Google Sheet, `standalone` if it is its own file in Drive) | You: check `project_type` |
| `environments.*.secrets` | The **names** of the GitHub secrets that hold the login and IDs. Fixed: `TEST_…` and `PRODUCTION_…` | Leave as they are |
| `maintenance` | Whether a maintenance agreement exists, and when it ends | You |

> **Why there is no Script ID in this file:** a Script ID isn't a password, but it is the address of the client's live project. Copies of a repository (downloads, forks, a transferred repository) carry every committed file. So IDs live only in GitHub secrets and in your PC's git-ignored `deployments/` folder.

## Step 4: Save it with Git (on your PC)

```powershell
cd ..\client-projects\client-007-sales-crm
git init -b main
git add -A
git commit -m "Start CLIENT-007 sales-crm 0.4.0"
```

- `git init -b main` turns the folder into a Git project whose main line is called `main`.
- `git add -A` selects every file to be saved (Git skips the private ones listed in `.gitignore`).
- `git commit -m "…"` saves a snapshot with a description.

## Step 5: Create the private GitHub repository

```powershell
gh repo create akceleratehq/client-007-sales-crm --private --source . --push
```

This creates the repository **as private** on GitHub and uploads your commit. Then, on GitHub, open the repository → **Settings**:

1. **Branches** → add a rule (or "ruleset") for `main`: require a pull request before merging, require the **Check** status check, block force pushes. *(Needs GitHub Team for private repositories in an organisation.)*
2. **Collaborators and teams** → invite the client's GitHub account with **Read** access, if the client wants to follow the project (see the GitHub guide). Record it in `ACCESS_REGISTER.json` (ACC-005).

📷 *Screenshot placeholder: repository Settings → Branches → rule for `main`.*

## Step 6: Create the two GitHub Environments and their secrets

An **environment** on GitHub is a named locked box for passwords that only certain workflows may open. Create two: `test` and `production`.

1. Repository → **Settings** → **Environments** → **New environment** → name it `test` → **Configure environment**.
2. Under **Deployment branches and tags**, choose **Selected branches** and add `main`.
3. Under **Environment secrets**, add the secrets below (**Add environment secret**).
4. Repeat for `production`. If the AKcelerateHQ organisation is on GitHub Enterprise, also tick **Required reviewers** and **Prevent self-review** for `production`.

| Secret | What to paste | Where it comes from |
|---|---|---|
| `TEST_CLASPRC_JSON` / `PRODUCTION_CLASPRC_JSON` | The whole content of a clasp login file | [CLIENT_ACCESS_AND_CREDENTIALS.md](https://github.com/kalpeshattarde/google-apps-script-skills/blob/main/docs/client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md), "Make a clasp login for one client environment". **One per environment, made only for this client** |
| `TEST_SCRIPT_ID` / `PRODUCTION_SCRIPT_ID` | The Script ID | Apps Script editor → ⚙️ **Project Settings** → **IDs** → Script ID |
| `TEST_DEPLOYMENT_ID` / `PRODUCTION_DEPLOYMENT_ID` | The web-app deployment ID (starts with `AKfyc`) | Created in [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) step 1, then **Deploy** → **Manage deployments** |

Update `ACCESS_REGISTER.json` (ACC-003, ACC-004): set `status` to `active` and fill `last_used_on` after the first deploy.

📷 *Screenshot placeholder: Settings → Environments → production → Environment secrets.*

## Step 7: Get access to the client's Google files

Follow [CLIENT_ACCESS_AND_CREDENTIALS.md](https://github.com/kalpeshattarde/google-apps-script-skills/blob/main/docs/client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md). In short:

1. The **client** creates (or already owns) the Google Sheet for TEST and the one for PRODUCTION.
2. In each Sheet: **Extensions → Apps Script** once, so the script project exists. A script created inside the client's Sheet belongs to the client even if we write all the code.
3. The client **shares each Sheet** with the right AKcelerateHQ account as **Editor**. Sharing the Sheet shares its script.
4. You copy each Script ID into the matching GitHub secret (step 6) and into `deployments/test.json` / `deployments/production.json` on your PC (copy [deployments/example.json](deployments/example.json); git ignores these files).

**Before the first push, look inside.** Pushing **replaces every file** in the Apps Script project. If the client's project already has code, clone it first to keep a copy:

```powershell
mkdir ..\backup-client-007-test ; cd ..\backup-client-007-test
clasp clone <the TEST Script ID>
```

## Step 8: Check and build

```powershell
node tooling/check.mjs
node tooling/build.mjs
```

- `check` looks for problems: wrong config, hand edits in `core/`, committed secrets, expired access. ✖ lines must be fixed; ⚠ lines are reminders.
- `build` puts `core/` + `custom/` together into `build/`, which is what gets published.

Commit and push any changes (`git add -A ; git commit -m "…" ; git push`), then continue with [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).

## Common mistakes

| Mistake | What happens | Fix |
|---|---|---|
| Creating the client folder inside the master repository | The script refuses; the master's checks also fail on anything under `clients/` except the template | Use a folder next to it, e.g. `..\client-projects\` |
| Repository created as public | Anyone could read it | **Settings → General → Danger Zone → Change visibility → Private** right away; check nothing secret was pushed |
| One clasp login reused for several clients | One leak exposes every client; transfers hand the login to the wrong owner | One login per client environment, made for that client only |
| Pasting a key or password into `ACCESS_REGISTER.json` | `check` fails | Remove it, **rotate that credential**, and record only where it is stored |
| Editing a file in `core/` | `check` and `build` fail ("edited by hand") | `git checkout -- core/`, then make the change in `custom/` |
