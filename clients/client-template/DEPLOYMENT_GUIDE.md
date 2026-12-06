# Deployment guide: TEST, approval, production, updates, rollback

**For:** the AKcelerateHQ person who publishes this client's application. **Read first:** [CLIENT_SETUP.md](CLIENT_SETUP.md) (it must be finished).

## Quick start

| I want to… | Do this |
|---|---|
| Publish to the client's TEST copy | GitHub → **Actions** → **Deploy client TEST** → **Run workflow** |
| Record the client's approval | Edit `RELEASE_APPROVAL.json` in a pull request to `main` (step 4) |
| Publish to PRODUCTION | **Actions** → **Deploy client production** → **Run workflow** on `main` → type the client ID and the version |
| Install a new version of the app | `node tooling/update-core.mjs --package <file>` on a new branch, then a pull request (step 6) |
| Go back to the previous version | Step 7 (rollback) |

Three words to keep apart:

- **Push** = copy the code into the Apps Script project. The live web address still runs the **old** version.
- **Version** = a frozen, numbered snapshot of the code (Google keeps up to **200** per project).
- **Deploy** = point the live web address at a version. **This** is the moment users see the change.

The workflows do all three for you, in that order.

---

## Step 1: First time only, create the web-app deployment (by hand, once per environment)

A workflow can only *update* an existing deployment, so the first one is made in the editor:

1. Open the TEST Sheet → **Extensions → Apps Script**.
2. Run the deploy workflow once without a deployment ID (step 2): it pushes the code only.
3. In the editor: **Deploy → New deployment** → click ⚙️ next to "Select type" → **Web app**.
4. Settings: copy them from the app's README (usually **Execute as: Me**, **Who has access**: as the README says). Click **Deploy**, approve the permissions.
5. Copy the **Deployment ID** (starts with `AKfyc`) into the `TEST_DEPLOYMENT_ID` secret and your `deployments/test.json`.

> **Who must click "Deploy" for PRODUCTION:** the **client's own account**, or the account the app should run as. "Execute as: Me" runs the app as the person who deployed it, so mail is sent from their mailbox and their quotas are used. The same goes for setting up **triggers** (scheduled jobs): they always run as the account that created them. Test in the pilot who the app runs as after an AKcelerateHQ update ([IMPLEMENTATION_STATUS.md](https://github.com/kalpeshattarde/google-apps-script-skills/blob/main/docs/IMPLEMENTATION_STATUS.md), pilot tests).

📷 *Screenshot placeholder: Deploy → New deployment → Web app settings.*

## Step 2: Publish to TEST

1. GitHub → this repository → **Actions** (top menu).
2. On the left, click **Deploy client TEST** → **Run workflow** → branch `main` (or the branch you are testing) → **Run workflow**.
3. Wait for the green tick (about 1 to 2 minutes). Click the run to see the **Deployment log**: result, version, who ran it.
4. Open the TEST web app and check the change yourself.

From your PC instead (same result):

```powershell
node tooling/check.mjs
node tooling/build.mjs
node tooling/deploy.mjs --env test --target deployments/test.json --dry-run   # shows what would happen
node tooling/deploy.mjs --env test --target deployments/test.json             # does it
```

`--target` reads the Script ID and deployment ID from your private `deployments/test.json`. `clasp` must be logged in as an account that can edit the TEST project (`clasp show-authorized-user` shows which).

## Step 3: The client tests

Send the client the TEST link with a short list of what changed and what to try. Use **sample data only** on TEST, never a copy of their real customers.

## Step 4: Record the written approval

When the client says yes **in writing** (an email or a message you can quote is enough):

1. Create a branch, edit [RELEASE_APPROVAL.json](RELEASE_APPROVAL.json):
   ```json
   {
     "version": "0.4.0",
     "approved_by": "Operations head, Example Traders",
     "approved_on": "2026-11-20",
     "evidence": "Email of 2026-11-20, subject \"Approve AKcelerateHQ Sales CRM 0.4.0\", filed in the client folder",
     "recorded_by": "your-github-username"
   }
   ```
   - `version` must be exactly the `core_version` in `project.config.json`.
   - Name a person or a role. Don't add e-mail addresses; the check refuses them.
2. Open a pull request, wait for the green **Check**, merge it into `main`.

This file **is** the production gate: the production workflow refuses any version it doesn't approve. *(GitHub's "required reviewers" button would add a second person's click, but it only works on GitHub Enterprise or public repositories.)*

## Step 5: Publish to PRODUCTION

1. **Actions** → **Deploy client production** → **Run workflow**.
2. Branch: **`main`** (any other branch is refused).
3. Type the client ID (e.g. `CLIENT-007`) and the version (e.g. `0.4.0`). Typing them is your "I am sure" step: they must match this repository.
4. **Run workflow.** Before any login is used, it checks the approval record, your typing, the code and the secrets.
5. Open the run → **Deployment log**. Save the run link in your client notes. The log file is also kept for 90 days under **Artifacts**.
6. Open the live app and check it works. Tell the client it is live.
7. Update the client registry in the master repository (`deployment/manifests/clients.json`, on your PC): `deployed_version.production`, `last_release`.

## Step 6: Install a new version of the application (an update)

AKcelerateHQ releases a new version in the master repository. Each client gets it **only when you choose**:

```powershell
git switch main ; git pull
git switch -c update-sales-crm-0.5.0
node tooling/update-core.mjs --package <downloaded sales-crm-v0.5.0.package.json> --report update-report.md
git add -A ; git commit -m "Update sales-crm 0.4.0 -> 0.5.0"
git push -u origin update-sales-crm-0.5.0
gh pr create --fill --body-file update-report.md
```

- `update-core` replaces `core/` and `tooling/`, never `custom/`. It refuses if someone edited `core/` by hand.
- The **report** lists changed files, **new Google permissions** (the client must agree to those) and any customisation that needs review.
- If the build stops with "core changed X since it was overridden", read [custom/README.md](custom/README.md), "After an update".

Then: TEST (step 2), client test (3), approval for the new version (4), production (5).

## Step 7: Rollback (go back to the version before)

**Fastest (minutes, in the editor):** Apps Script editor → **Deploy → Manage deployments** → select the web app → ✏️ **Edit** → **Version**: pick the previous number → **Deploy**. The web address stays the same. Write down what you did in the client notes.

**Proper fix (through GitHub):** revert the update's pull request (on GitHub: open the merged pull request → **Revert**), merge it, record approval of the old version in `RELEASE_APPROVAL.json`, and run **Deploy client production** again.

Data is never rolled back by either method: if a new version changed data in the Sheet, restore it from **File → Version history** in the Sheet.

## Common errors

| Message | Meaning | Fix |
|---|---|---|
| `The secret PRODUCTION_CLASPRC_JSON is not set` | The environment has no login | Step 6 of CLIENT_SETUP.md |
| `production deployment refused: … approves version` | The approval record is for another version | Step 4 for this version |
| `confirmation: you typed client …` | Typo, or you are in the wrong client's repository | Check the repository name at the top of the page |
| `Run this from the main branch` | You picked another branch | Re-run, branch `main` |
| `User has not enabled the Apps Script API` | The deploy account's API switch is off | That account: https://script.google.com/home/usersettings → turn on |
| `invalid_grant` / `401` / "not authorized" | The saved login expired or was revoked | Make a new clasp login, replace the secret, update ACCESS_REGISTER.json |
| `Permission denied` / `Requested entity was not found` | The account can't edit this project, or the Script ID is wrong | Ask the client to re-share the Sheet; check the Script ID |
| Deploy succeeded but users see the old version | You pushed without a deployment ID ("pushed-only") | Set `…_DEPLOYMENT_ID` and run again, or Manage deployments → New version |
| Version limit reached | Google keeps at most 200 versions | Editor → **Project history** → delete old versions no deployment uses |
