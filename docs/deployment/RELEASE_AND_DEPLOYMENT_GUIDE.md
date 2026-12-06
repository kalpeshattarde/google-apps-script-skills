# Release and deployment guide

**For:** whoever releases a new version of an AKcelerateHQ app and updates clients. No technical knowledge assumed; each button and command is explained.

## Quick start

| Task | Where | How |
|---|---|---|
| Try an app on our own DEV project | Master repository | **Actions → Deploy to DEV → Run workflow** → pick the app |
| Release a new version | Master repository, branch `main` | Raise `version` in the manifest → **Actions → Release app → Run workflow** |
| See what's released | Master repository | `npm run release:status` |
| Give a client the new version | That client's repository | `node tooling/update-core.mjs --package <file>` → pull request |
| Publish to a client's TEST / PRODUCTION | That client's repository | **Actions → Deploy client TEST** / **Deploy client production** |

## The whole path in one picture

```mermaid
flowchart LR
  subgraph Master[Master repository]
    D[develop<br/>work in progress] -- approved PR --> M[main<br/>stable]
    D -. Deploy to DEV .-> DEV[(AKcelerateHQ<br/>DEV project)]
    M -- Release app --> REL[GitHub Release<br/>app-vX.Y.Z<br/>+ package file]
  end
  subgraph Client[One client repository]
    REL -- update-core<br/>pull request --> CM[main]
    CM -- Deploy client TEST --> T[(Client TEST)]
    CM -- approval record +<br/>Deploy client production --> P[(Client PRODUCTION)]
  end
```

Nothing moves on its own: every arrow is a person clicking a button or merging a pull request.

## 1. Deploy to DEV (our own testing project)

**What it's for:** seeing an app run in real Google before releasing it. DEV uses AKcelerateHQ's account and sample data only.

**One-time setup per app** (manual, see [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md)):
1. Create the app's DEV Apps Script project in the AKcelerateHQ development account, push it once and create the web-app deployment ([clasp guide](../clasp-guide/CLASP_GETTING_STARTED.md)).
2. Master repository → **Settings → Environments → `dev`** → add `CLASPRC_JSON` (the development account's login), `<PREFIX>_DEV_SCRIPT_ID` and `<PREFIX>_DEV_DEPLOYMENT_ID`. The prefix for each app is `secretPrefix` in [apps.json](../../deployment/manifests/apps.json), e.g. `SALES_CRM_DEV_SCRIPT_ID`.
3. In `deployment/manifests/apps.json`, change that app's `environments.dev.status` from `not-configured` to `configured` (by pull request).

**Each time:** **Actions → Deploy to DEV → Run workflow** → choose the app → **Run workflow**. It first runs the full app check (tests, secret scan); then deploys that one app only. The run page shows a **Deployment log**.

It refuses: apps whose DEV isn't configured yet, apps still published from an old repository, and AKcelerateHQ Password Locker (it has its own tool: `node apps/password-locker/tools/deploy.mjs <target>`).

## 2. Release a new version

A **release** freezes one app at one version so clients can receive exactly that, with proof of which code it was.

1. **Choose the number** (`MAJOR.MINOR.PATCH`): a fix → `0.4.1`; a new feature → `0.5.0`; a change that existing users must adapt to → `1.0.0`.
2. **Change it** in [deployment/manifests/apps.json](../../deployment/manifests/apps.json) (`version`) and, for apps under `apps/`, also in their `app.config.json`. Write what changed in the app's `docs/CHANGES.md`. Do it on a branch → pull request into `develop`.
3. **Bring it to `main`:** pull request from `develop` into `main`, reviewed and approved, with green checks.
4. **Release:** master repository → **Actions → Release app → Run workflow** → branch **`main`** → choose the app → **Run workflow**.
5. It checks everything again, then creates:
   - a **tag** `<app>-v<version>` on that exact commit (e.g. `sales-crm-v0.5.0`);
   - a **GitHub Release** with the **package file** `<app>-v<version>.package.json` attached. That's the file clients get. The release notes list the commit and the Google permissions the app asks for.
6. **Check:** `npm run release:status` (after `git pull`) shows the new tag.

It refuses: running from any branch but `main`; a version that was already released (raise the number); prototypes (AKcelerateHQ Marketing Planner); code with failing tests or a secret.

**Each app has its own version and its own releases.** Releasing the Sales CRM never changes the Invoice Manager.

## 3. Give a client the new version (a selective update)

Per client, only when you decide to. In **the client's** repository on your PC:

```powershell
git switch main ; git pull
git switch -c update-sales-crm-0.5.0
gh release download sales-crm-v0.5.0 -R <owner>/google-apps-script-skills -p "*.package.json"
node tooling/update-core.mjs --package sales-crm-v0.5.0.package.json --report update-report.md
git add -A ; git commit -m "Update sales-crm 0.4.0 -> 0.5.0"
git push -u origin update-sales-crm-0.5.0
gh pr create --title "Update sales-crm 0.4.0 -> 0.5.0" --body-file update-report.md
```

What each line does:

1. Get the client repository's latest `main`.
2. Start a branch for this update.
3. Download the package from the master repository's release (or download it in the browser: **Releases → Assets**).
4. Install it. It replaces `core/` and `tooling/` and writes a report: changed files, **new Google permissions**, client customisations to review. It never touches `custom/`.
5. to 7. Save, upload, and open a pull request with the report as its description.

Then for that client: merge after review → [Deploy client TEST](../../clients/client-template/DEPLOYMENT_GUIDE.md) → client tests → written approval recorded in `RELEASE_APPROVAL.json` → **Deploy client production**.

## 4. Publish to a client's production

Only from that client's repository: **Actions → Deploy client production → Run workflow** on `main`, typing the client ID and version. Step-by-step, including first-time setup and rollback: [clients/client-template/DEPLOYMENT_GUIDE.md](../../clients/client-template/DEPLOYMENT_GUIDE.md).

**Why production deploys don't run from the master repository:** each client repository holds one client's code, approvals and credentials only. A mistake in one client's repository can't reach another client, the master never holds client logins, and a Master Plan client receives a repository that already knows how to deploy itself.

**How approval is enforced:** GitHub's "required reviewers" button only works on Enterprise plans or public repositories, and ours are private. So the workflow itself refuses to run unless:
1. it was started from `main`;
2. the typed client ID and version match the repository;
3. `RELEASE_APPROVAL.json`, merged into `main`, approves exactly this version;
4. all checks pass.

## 5. Keep track

- **Master repository:** `npm run release:status` → every app's version, latest release tag, and changes since.
- **Clients:** your private `deployment/manifests/clients.json` (shape: [clients.example.json](../../deployment/manifests/clients.example.json)). After each production deploy, update `deployed_version` and `last_release`. `npm run validate:clients` checks it.
- **Logs:** each deploy run's page shows a **Deployment log** (result, version, who, when; IDs shortened), also saved for 90 days under **Artifacts**. Copy the run link into the client's notes for a permanent record.

## Common problems

| Problem | Fix |
|---|---|
| Release app: "is already released" | Raise `version` (step 2) and merge to `main` first |
| Release app: "Run Release app from the main branch" | Re-run and pick branch `main` |
| Deploy to DEV: `"not-configured"` | Do the one-time setup (section 1) |
| `update-core`: "core/ does not match the installed release" | Someone edited `core/` by hand: move that change into `custom/` (or discard it), then retry |
| `update-core`: build stops on an override | See [custom/README.md](../../clients/client-template/custom/README.md), "After an update" |
| `gh release download`: not found | You need read access to the master repository, and the exact tag (`gh release list -R <owner>/google-apps-script-skills`) |
