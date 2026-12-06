# GitHub collaboration guide

**For:** the AKcelerateHQ team and our clients. No technical knowledge assumed. Words in **bold** are explained where they first appear, and in the [glossary](../getting-started/START_HERE.md#glossary-every-word-you-will-meet).

## Quick start

**Daily work, in 8 commands** (from the project folder in PowerShell):

```powershell
git switch main            # 1. go to the approved version
git pull                   # 2. get everyone's latest changes
git switch -c fix-invoice-date   # 3. start your own branch for this task
#   ... edit files in VS Code ...
git status                 # 4. see what you changed
git add -A                 # 5. pick all changes to save
git commit -m "Fix invoice date format"   # 6. save a snapshot with a description
git push -u origin fix-invoice-date       # 7. send your branch to GitHub
gh pr create --fill        # 8. ask for it to be reviewed and merged
```

**For clients:** you don't need to install anything. Accept the e-mail invitation, then open the repository in your browser to see the code, history and progress (section C).

---

## A. What is GitHub?

Imagine a shared folder in the cloud that **remembers every version of every file**, who changed what, when and why, and lets several people work at once without overwriting each other. That is GitHub.

| Word | Everyday comparison | In practice |
|---|---|---|
| **Repository** ("repo") | A project binder | One application's folder on GitHub, with its complete history |
| **Commit** | A dated, signed entry in the binder's logbook: "changed page 4 because…" | A saved snapshot of changes, with a short description |
| **Branch** | A photocopy of the binder to try changes on, without touching the original | A separate line of work. `main` is the approved original |
| **Pull request** | "Here are my changes on the copy. Please check them before they go into the original" | A request to merge a branch into `main`, with a review and automatic checks |
| **Merge** | Putting the approved pages into the original binder | The branch's commits join `main` |
| **Release** | Printing edition 2.0 of the binder | A numbered, frozen version (e.g. `sales-crm-v0.5.0`) with a downloadable package |

**Why we use GitHub for client applications**

- **Nothing gets lost.** Every change is kept; we can always see or restore an earlier version.
- **Everyone sees the same truth.** The client can watch progress and history any time.
- **Changes are checked before they matter.** Automatic checks run on every pull request (tests, "no passwords in the code", and so on).
- **Clear ownership.** On the Master Plan, the repository moves into the client's own GitHub account at the end, history included.
- **Safe publishing.** Publishing to a client's live system is a button in GitHub that only works with the client's recorded approval.

## B. How AKcelerateHQ works with GitHub

There are five places your work lives. Each has one job.

```mermaid
flowchart TB
  subgraph AK[AKcelerateHQ on GitHub]
    M[1. Master repository<br/>google-apps-script-skills<br/>every app + kit, developed once]
    C[2. Client repository<br/>one private repo per client<br/>released app + client changes]
  end
  subgraph CL[Client]
    CG[3. Client's GitHub account<br/>can view; owns the repo<br/>after a Master Plan transfer]
    GS[5. Client's Google account<br/>Sheet + Apps Script project<br/>+ all data]
  end
  PC[4. Developer's PC<br/>local copies, clasp, Claude Code]
  M -- releases a version --> C
  PC <-- pull / push --> M
  PC <-- pull / push --> C
  C -- publish TEST / PRODUCTION --> GS
  CG -. invited, views .-> C
```

| # | Place | What lives there | Who changes it |
|---|---|---|---|
| 1 | **Master repository** (`google-apps-script-skills`) | Every application, the kit, the shared tools, these guides. Never any client's data or logins | Maintainers / developers |
| 2 | **Client repository** (e.g. `client-007-sales-crm`) | One client project: a released copy of the app (`core/`), the client's own changes (`custom/`), approvals, the access register | AKcelerateHQ, visible to the client |
| 3 | **Client's GitHub account** | Their own login to GitHub, to view the client repository (and own it after a Master Plan transfer) | The client |
| 4 | **Developer's PC** | Copies (clones) of the repositories, where work is done | You |
| 5 | **Google Apps Script project** | The running application, inside the client's Google account, with their Sheet and data | Published from the client repository |

**Our branch rules**

| Repository | Branches |
|---|---|
| Master | `develop` = shared work in progress; `main` = approved, stable releases only. Feature branches → `develop` → (approved release) → `main` |
| Client | `main` = what is (or may be) in production. Every change arrives on a branch through a pull request |

## C. How to collaborate with a client, step by step

| Step | Client does | AKcelerateHQ does |
|---|---|---|
| 1. GitHub account | Creates a free account at https://github.com/signup (or gives us an existing username) and turns on two-factor authentication | Explains why (seeing progress; on the Master Plan, receiving the repository) |
| 2. Private repository | Nothing | Creates the **private** client repository in the AKcelerateHQ organisation ([CLIENT_SETUP.md](../../clients/client-template/CLIENT_SETUP.md)) |
| 3. Invitation | Nothing | Repository → **Settings → Collaborators and teams → Add people** → client's username → role **Read** → **Add**. Records it in `ACCESS_REGISTER.json` |
| 4. Accept | Opens the e-mail from GitHub (or https://github.com/notifications) → **View invitation** → **Accept invitation** | Checks the client appears under Collaborators |
| 5. Development | Sends requests and feedback (e-mail, or **Issues** in the repository) | Works on branches, opens pull requests |
| 6. Upload | Nothing | Pushes commits to GitHub (`git push`) |
| 7. Visibility | Can open the repository any time: **Code** (files), **Commits** (history), **Pull requests** (proposed changes), **Actions** (checks and publishing logs), **Releases** | Writes clear commit and pull-request descriptions, in plain words |
| 8. Review before production | Tries each change on the **TEST** copy and approves in writing | Publishes to TEST, records the approval in `RELEASE_APPROVAL.json`, then publishes to production |
| 9. Transfer (Master Plan only) | Accepts the transfer e-mail within one day | After acceptance and final payment: removes our credentials **first**, then transfers ([HANDOVER_CHECKLIST.md](../../clients/client-template/HANDOVER_CHECKLIST.md)) |

**What the client can see:** all code, all history, every pull request and its discussion, every check and publishing log, every release.
**What the client cannot see:** the values of secrets (nobody can, once saved), our master repository, other clients' repositories.
**What the client never needs to manage:** branches, commits, commands, secrets, publishing. We do those.

📷 *Screenshot placeholder: the invitation e-mail with "View invitation".*
📷 *Screenshot placeholder: a repository's top menu (Code, Issues, Pull requests, Actions).*

## D. Everyday GitHub workflow

Each command below runs in PowerShell, inside the project folder. Lines after `#` are explanations.

### 1. Download (clone) a project, once per computer

```powershell
cd <projects-root>\client-projects
gh repo clone <org>/client-007-sales-crm
cd client-007-sales-crm
```
`gh repo clone` makes a full copy of the repository, with its history, in a new folder.

### 2. Get the latest changes, every time you start work

```powershell
git switch main
git pull
```
`git switch main` moves you onto the approved line. `git pull` downloads what others have merged since your last pull. **Always pull before you start**, so you don't work on an old copy.

### 3. Create a branch for your task

```powershell
git switch -c add-gst-to-receipt
```
`-c` creates the branch. Use a short name that says what the task is. Your changes now stay on this branch until they are approved.

### 4. Save changes (commit)

```powershell
git status                       # list what changed (red = not selected yet)
git diff                         # show the exact lines you changed (press q to exit)
git add -A                       # select all changes
git commit -m "Add GST line to receipts"
```
Write the description as "what this does", in plain words. Commit small, finished steps rather than one huge change.

### 5. Send your branch to GitHub (push)

```powershell
git push -u origin add-gst-to-receipt
```
`origin` is GitHub. `-u` remembers the link, so next time `git push` alone is enough.

### 6. Ask for review (pull request)

```powershell
gh pr create --fill
```
Or on GitHub: the yellow banner **Compare & pull request** → write what changed and how to test it → **Create pull request**. The automatic **Check** runs (wait for the green tick ✅).

### 7. Review and merge

The reviewer opens the pull request → **Files changed** (reads every change) → **Review changes** → **Approve** or **Request changes**. When approved and the checks are green: **Merge pull request** → **Confirm**. Then everyone runs `git switch main ; git pull` to get it.

> Reviewers check: does it do what was asked, is anything secret in it, is the description clear, did the checks pass?

### 8. Create a release (master repository)

Releases are made by a workflow, never by hand, so every release is checked and recorded the same way:

1. Raise the app's `version` in `deployment/manifests/apps.json` (for example `0.4.0` → `0.5.0`), through a pull request to `develop`, then into `main`.
2. GitHub → master repository → **Actions** → **Release app** → **Run workflow** → branch `main` → pick the app → **Run workflow**.
3. It tests the app, builds the release package, and creates the release `<app>-v<version>` with the package attached.

Full details: [Release & deployment guide](../deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md).

### Version numbers

`MAJOR.MINOR.PATCH`, e.g. `1.4.2`: **PATCH** (1.4.**3**) = a fix; **MINOR** (1.**5**.0) = a new feature that changes nothing existing; **MAJOR** (**2**.0.0) = something existing changes (clients may need to adapt).

## E. Master Plan vs Middle Plan

| | **Master Plan** | **Middle Plan** |
|---|---|---|
| Who owns the repository during the project | AKcelerateHQ (in our organisation) | AKcelerateHQ |
| Who owns it after acceptance and final payment | **The client** (we transfer it to their GitHub account) | AKcelerateHQ |
| Who owns the Google Sheet, script and data | The client, always | The client, always |
| Who manages the code | AKcelerateHQ; after transfer, the client (with us as a collaborator if maintenance is agreed) | AKcelerateHQ |
| Who approves production changes | The client, in writing, every time | The client, in writing, every time |
| Who presses "publish" | AKcelerateHQ (after transfer: whoever the client allows) | AKcelerateHQ |
| Future customisation | Through pull requests in the client's own repository (by us under maintenance, or anyone they choose) | We do it in the repository we keep |
| Getting new AKcelerateHQ features | Under maintenance: we install selected releases. Without maintenance: by a new agreement | We install selected releases, as agreed |
| When the maintenance contract ends | The client keeps the repository and everything in it. We remove our access and credentials | The client keeps their Google files, data and running app. They may get a ZIP copy of the code. We revoke our access and archive the repository |

## F. Pictures of the flow

**A change, from idea to production**

```mermaid
sequenceDiagram
  participant Dev as Developer
  participant GH as Client repository (GitHub)
  participant T as TEST (client Google)
  participant Cl as Client
  participant P as PRODUCTION (client Google)
  Dev->>GH: push branch + open pull request
  GH-->>Dev: automatic Check ✅
  Dev->>GH: merge into main
  Dev->>T: Run "Deploy client TEST"
  Cl->>T: tries it
  Cl-->>Dev: "Approved" (in writing)
  Dev->>GH: record approval (RELEASE_APPROVAL.json, pull request)
  Dev->>P: Run "Deploy client production" (types client ID + version)
```

**Branches, simply**

```mermaid
gitGraph
  commit id: "v0.4.0"
  branch add-gst
  commit id: "GST line"
  commit id: "tests"
  checkout main
  merge add-gst id: "PR #12 merged"
  commit id: "approval 0.4.1"
```

## Common mistakes and how to fix them

| Mistake | Fix |
|---|---|
| Worked on `main` by accident | Before committing: `git switch -c my-branch` (your changes come with you). After committing: ask for help before pushing |
| `git push` says **rejected** / "fetch first" | Someone pushed before you: `git pull`, fix any conflict, then `git push` |
| **Merge conflict** (`<<<<<<<` marks in a file) | Two people changed the same lines. Open the file in VS Code, choose the right version with **Accept Current / Incoming / Both**, save, `git add -A`, `git commit` |
| Committed a password or key | **Treat it as leaked.** Change (rotate) it at its provider first, then remove it from the code. Deleting the commit isn't enough; tell the owner ([SECURITY.md](../../SECURITY.md)) |
| Client can't see the repository | They haven't accepted the invitation (it expires after 7 days): resend it under **Settings → Collaborators** |
| "Permission denied" when pushing | Your account has no write access to that repository, or `gh auth status` shows a different account |
| Pull request checks are red ❌ | Click **Details** next to the check, read the first ✖ line, fix it on your branch, push again |
| Error mentioning `workflow` scope when pushing workflow files | `gh auth refresh -s workflow`, then push again |
