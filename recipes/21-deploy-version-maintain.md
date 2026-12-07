# 21 · Deploy, version and maintain web apps

**Problem.** "I changed the code but users still see the old version", webhooks break after edits, nobody knows which version is live, rollback means panic.

**Recommended solution.** Source in git, pushed with clasp; one long-lived web app deployment updated to **new versions**; a deployment log; a smoke test after each release; rollback by pointing the deployment back to the previous version.

**Prerequisites.** Node 22+, `npm install -g @google/clasp` (v3), Apps Script API enabled for your account (script.google.com/home/usersettings).

## First time

```bash
clasp login
clasp clone-script <SCRIPT_ID>          # or: clasp create-script --type sheets --title "My App"
# copy kit files in (templates/backend/*.gs, templates/data/*.gs, templates/frontend/*.html, appsscript.json)
clasp push
```
In the editor: Deploy → New deployment → Web app → Execute as / Who has access → Deploy. Save the **deployment id** and `/exec` URL in your README.

## Every release

```bash
git commit -am "feat: …"
clasp push                                   # updates HEAD (the /dev URL)
# test on /dev as an editor
clasp create-version "v1.4.0 reminders"      # immutable snapshot
clasp update-deployment <DEPLOYMENT_ID>      # or editor: Manage deployments → Edit → Version: New → Deploy
```
The `/exec` URL stays the same; webhook providers keep working. **Creating a new deployment changes the URL** — avoid it for webhooks.

## Rollback
Manage deployments → Edit → choose the previous version → Deploy (or `clasp update-deployment <ID> --versionNumber <n>` — clasp 3; the short form is `-V <n>`; more in the `gas-clasp` skill).

## Execute as / access — decision table

| Need | Execute as | Who has access |
|---|---|---|
| Internal tool, shared data, users in your Workspace | Me | Anyone in domain |
| Each user acts with their own Google permissions / reliable identity | User accessing | Domain or Anyone with Google account |
| Public form or webhook receiver | Me | Anyone |
| Many people with personal Google accounts (one @gmail.com owner) | Me | Anyone, with app accounts ([recipe 31](31-password-sign-in.md)) — "Anyone within domain" does not exist for a personal account |

One deployment for many people, and every "cannot open it" case: skill [gas-web-app-access](../skills/gas-web-app-access/SKILL.md). Deploying or embedding a web app inside Google Sites (`ALLOW_EMBED`, **Insert > Embed** or **Full page embed**, custom domains): skill [gas-google-sites](../skills/gas-google-sites/SKILL.md). Share the `/exec` URL, never `/dev`.

"Execute as me": the owner's quotas and 30 simultaneous executions apply to everyone; `Session.getActiveUser()` is blank for most outside visitors. "User accessing": each user authorizes the app (granular consent: they may grant only some scopes).

## Maintenance calendar
- Monthly: review Executions for failures; trigger owner's failure emails; `_Logs` errors.
- Quarterly: Graph API / third-party API version expiry dates; Apps Script release notes (e.g. Rhino shut down after 2026-01-31; Vertex AI service GA 2026-01-12; data regions 2026-09-14).
- When people leave: installable triggers run as their creator — reinstall from the service account; transfer script/sheet ownership. Apps deployed in one domain stop working if ownership moves to another domain (redeploy there).

## Versions limit
200 versions per script — delete old versions you will never roll back to.

## Common failures
| Symptom | Likely cause | Fix |
|---|---|---|
| Users see old behaviour | Deployment still pinned to an older version | Edit deployment → select latest version |
| Webhook URL changed | Created a new deployment instead of editing existing | Update webhook provider with new URL; always edit existing deployment in future |
| `/dev` works, `/exec` fails for others | Access setting, or code relies on the editor's identity | Set Execute as: Me + Anyone; verify Script Properties are set |
| "Script function not found: doGet" | File not pushed / renamed | Ensure public `doGet(e)` is pushed |
| Google page "Sorry, unable to open the file at this time" ("…at present") | Several Google accounts in browser (Drive checks container ACL against Account 0 instead of Account 1); "Who has access" excludes person; `/dev` link; archived deployment | Set container Sheet/folder to `ANYONE_WITH_LINK, VIEW`, append `?authuser=0`, or launch via In-Sheet Panel (`showModalDialog`); see [gas-web-app-access](../skills/gas-web-app-access/SKILL.md); `node tools/live-check.mjs --url …` |
| Google page "Sorry, the file you have requested does not exist" | Wrong or deleted deployment id; parameter `c` or `sid` | Copy the URL from Manage deployments; rename the parameter |

Docs: [Web apps & deployments](https://developers.google.com/apps-script/guides/web) · [XFrameOptionsMode](https://developers.google.com/apps-script/reference/html/x-frame-options-mode) · [Google Sites embed help](https://support.google.com/sites/answer/90569) · [Troubleshooting (multiple accounts)](https://developers.google.com/apps-script/guides/support/troubleshooting) · [clasp](https://github.com/google/clasp) · [Release notes](https://developers.google.com/apps-script/release-notes) · [Quotas (versions)](https://developers.google.com/apps-script/guides/services/quotas)
