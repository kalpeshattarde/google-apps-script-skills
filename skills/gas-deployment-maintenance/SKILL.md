---
name: gas-deployment-maintenance
description: Ship and maintain Apps Script projects - clasp v3 workflow with git, versions vs deployments (keep one /exec URL), execute-as/access settings, Script Properties and trigger setup per environment, rollback, ownership and trigger-owner hand-over, monitoring and a maintenance calendar. Use for clasp, deploying, releasing, rollback or long-term upkeep.
---

# Deploy & maintain

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Recipe 21 (full release steps). Release notes and quotas: links in `research/sources.md`.

## Tooling
- `npm install -g @google/clasp` (v3, Node ≥ 22); enable the Apps Script API at script.google.com/home/usersettings; `clasp login`.
- Start: `clasp clone-script <SCRIPT_ID>` or `clasp create-script --type sheets --title "My App"`, in an empty folder — `create-script` writes its own `appsscript.json` and `Code.gs` where it runs. For a project from `create-app`, create the script next to it and copy only the `scriptId` (`gas-clasp` §2).
- `appsscript.json` is committed; `.clasp.json` (`scriptId`, `rootDir`) too when one shared script is the target — projects from `create-app` ignore it and commit `.clasp.json.example`; `.clasprc.json` (credentials) never is.
- clasp itself in detail (sign-in, project files, push semantics, logs, MCP, the 2.x names Google's guide still shows): `gas-clasp`.
- Commands differ between clasp versions — run `clasp --help` and use the names it prints (v3 renamed several, e.g. `create-version`, `update-deployment`, `list-deployments`).
- Automated deployment wizard: `node tools/deploy-app.mjs` (or `node tools/gas-cli.mjs deploy`) automates clasp project creation, container binding, `.claspignore` generation, and code pushing.

## Release flow
Rehearse it first without Google: `node tools/gas-local.mjs deploy --project <app> [--deployment <id>]` reproduces versions, `/dev` vs `/exec` and the same-URL release (skill `gas-deployment-emulator`).
```
git commit → clasp push (updates HEAD = /dev) → test /dev + smoke test
→ clasp create-version "vX.Y description"
→ update the EXISTING deployment to that version (same /exec URL)
→ log it: date, version, deployment id, changes, Script Properties/trigger changes
```
- **Never create a new deployment for a release** of a web app or webhook receiver — a new deployment has a new URL; providers and bookmarks break.
- Deployment settings: see decision table in recipe 21 (Me + Domain for internal tools; User accessing for per-user identity; Me + Anyone for public forms/webhooks). One deployment for many people, a personal @gmail.com owner, or people who see "Sorry, unable to open the file": skill `gas-web-app-access`.
- Embedding on Google Sites (`ALLOW_EMBED` / `XFrameOptionsMode.ALLOWALL`, **Insert > Embed** or **Full page embed**, custom domains, iframe restrictions): skill `gas-google-sites`.
- Libraries: consumers pin a version; publish a new library version for changes; avoid HEAD/dev mode for production consumers.

## Environments
Separate script projects (or copies) for dev and prod, each with its own spreadsheet id, Script Properties and webhook keys. Never point dev at production data or production webhooks. A `ENV` Script Property can switch behaviour (e.g. send messages only in prod).

## After deploy
1. Script Properties present (`getSecret_` throws CONFIG if not).
2. Triggers installed from the **service/owner account** (`installTriggers()`), verified on the Triggers page.
3. Webhook providers point at the `/exec` URL with the correct key.
4. Smoke test; watch Executions for an hour (or the next trigger cycle).
5. From outside: `node tools/live-check.mjs --url <…/exec>` (read-only; add `--expect-public` for webhook receivers and public forms). It names Google's "does not exist" and "unable to open the file" pages.
6. Share the **`/exec`** URL (never `/dev`, which opens only for editors) and open it once: page requests pin `WEB_APP_URL`, and `setupDatabase()` pins `SPREADSHEET_ID` / `APP_SCRIPT_ID` (Config.gs). Test it in a private window as someone who is not the owner.
7. Multi-account resilience: if users have multiple Google accounts in their browser, set the container spreadsheet/folder to `ANYONE_WITH_LINK, VIEW` via `DriveApp` (prevents Drive 404 ACL collisions against browser Account 0). Optionally append `?authuser=0` or launch from the spreadsheet menu as an In-Sheet Panel (`showModalDialog`).

## Rollback
Manage deployments → Edit → select the previous version → Deploy (or the clasp equivalent). Data migrations must be backward compatible (add columns, don't rename/delete) so rolling back code is safe. If a schema change is unavoidable, export a copy of the sheet first.

## Ownership & people changes
- Installable triggers run as their creator and stop working when that account is removed — reinstall from the service account.
- Transfer script and spreadsheet ownership to a shared/service account in the same domain; scripts deployed in one domain stop working when ownership moves to another domain until redeployed there.
- Web app "Execute as me" uses the deploying owner's identity and quotas.

## Data regions (Workspace location policies)
Generally available since 2026-09-14 (`releaseNotes`, `dataRegions`): Apps Script follows the data regions set in the Google Admin console.
- **Stored in the region:** project files, code, manifest, trigger metadata, and Properties/Cache storage. **Processed in the region:** executions, container-bound automations and their runtime operations.
- **Editions:** Enterprise Plus and Frontline Plus (storage and processing); Education Standard and Education Plus (storage only).
- **Rhino:** scripts on the legacy Rhino runtime are not supported under strict data-region policies. The kit is V8 only.
- **Kit note:** the region covers Apps Script's own storage and processing. Data your app sends out with `UrlFetchApp` (messaging, payments, AI providers) goes wherever those services run, so check them against the organisation's policy.

## Maintenance calendar
| When | Do |
|---|---|
| Weekly | Executions failures, `_Logs` errors, job queue health (`_Jobs` FAILED), inbox backlog (`_Inbox` RETRY) |
| Monthly | Quota headroom (mail, UrlFetch), sheet sizes, log pruning, unused triggers |
| Quarterly | Third-party API version expiry (WhatsApp Graph version, payment APIs), Apps Script release notes, scope review, secret rotation, delete old versions (200 max) |
| On staff change | Roles in `_Users`, trigger owners, file ownership, rotate keys they knew |

## Release README template
```
App: … | Script id: … | Spreadsheet: …
Deployment id: … | /exec URL: … | Execute as / Access: …
Script Properties: NAME (purpose) …
Triggers (owner …): runJobs every 5 min; processInbox every 5 min; dailyMaintenance 03:00
Releases: 2026-10-17 v12 "…" (rollback to v11)
```
