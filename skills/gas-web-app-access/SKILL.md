---
name: gas-web-app-access
description: Make one Apps Script deployment, owned by one Google account, usable by many people, and fix "Sorry, unable to open the file at this time" and other access errors - execute-as and who-has-access per audience, /exec vs /dev links, several Google accounts in one browser, copied projects, and the app's ids pinned in Script Properties. Use when people cannot open a web app.
---

# One web app, many people — and "Sorry, unable to open the file"

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/backend/Config.gs` (`appIds_`, `pinAppIds_`, `getSpreadsheet_`, `appSpreadsheetId_`), `WebApp.gs` (`doGet` pins the ids, `publicAppUrl_`), `templates/diagnostics/ContextProbe.gs`, `tools/live-check.mjs`. Facts and their status: `research/sources.md`, section "Added 2026-10-25". Related: `gas-user-accounts` (sign-in modes), `gas-deployment-maintenance` (releases), `gas-deployment-emulator` (rehearse access rules locally).

## 1. Read the error page first
Both pages come from Google (the Google Drive look) **before `doGet` runs** — no code in the project can show, hide or change them.

| Page | What it means (kit observation, 2026-10-25) |
|---|---|
| "Sorry, the file you have requested does not exist." | No deployment with that id: a typo, a deleted or replaced deployment, or a reserved parameter `c` / `sid` in the URL (documented: HTTP 405 with this text) |
| "Sorry, unable to open the file at this time." (US English) / "…at present." (other English locales) | The deployment exists, but Google will not serve it to the account the browser used — or to a signed-out visitor |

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
Documented: "Multi-login, or being logged into multiple Google Accounts at once, isn't supported for Apps Script, add-ons, or web apps." Google's fixes are the first two rows.

| Do | Why |
|---|---|
| Sign out of every account except the one that has access | Google's workaround |
| Open the link in a private (incognito) window, or a Chrome profile per account | Google's workaround; only one account is signed in there |
| Sign in with the account that has access **first** (it becomes the default account) | Community: the link opens with the default account |
| Remove `/u/N/` from a `…/macros/u/N/s/…/exec` link | Community report: such links failed; `publicAppUrl_()` and `live-check` drop / flag it |
| Workspace apps: share the domain form `https://script.google.com/a/macros/<domain>/s/<id>/exec` | Community: helps the right account open it |
| Deploy so the account does not matter: Execute as me + Anyone, with app accounts | Nothing for the browser to choose |

Sidebars and dialogs in a spreadsheet follow the same rule: `google.script.run` calls fail with permission or authorization messages (e.g. "…reading from storage. Error code PERMISSION_DENIED" — widely reported with several accounts, unverified). `gasRun` adds Google's fix to such messages.

What the developer cannot do: choose the account for the visitor, or see the attempt in `doGet` — Google answers first.

## 5. The app's ids, pinned in Script Properties (kit)
Script Properties are shared by every user of a script and never between scripts (documented), so every run — the owner, a visitor, a trigger's creator, an add-on — reads the same values.

| Property | Filled in by | Used for |
|---|---|---|
| `SPREADSHEET_ID` | `setupDatabase()` or the first page request, from the spreadsheet the script is bound to; set by hand for a standalone script | `getSpreadsheet_()` opens the same file in every context (add-on, Chat and API runs have no container) |
| `APP_SCRIPT_ID` | the same moment: `ScriptApp.getScriptId()` | Recognising a **copy**: ids inherited from another project are ignored, re-pinned from the copy's own spreadsheet, or removed — never the original owner's file |
| `WEB_APP_URL` | the first page request through `/exec` (never `/dev`); a newer `/exec` deployment replaces it; a non-Apps Script URL set by hand (a site that embeds the app) is kept | `publicAppUrl_()`: links in emails, messages and the "Open app" dialog |

Rules in code:
- Open data with `getSpreadsheet_()`; never an id written in code, never `SpreadsheetApp.getActiveSpreadsheet()` in add-on code (it can be the user's own file — check `appSpreadsheetId_()` first, as `LinkPreviews.gs` does).
- Links that leave the page: `publicAppUrl_()`. Never `ScriptApp.getService().getUrl()` from a trigger or an editor run — in the test deployment it "returns the development mode url" (documented).
- `APP.SPREADSHEET_ID` in `Config.gs` still wins, but it is copied with the code: a copy in another account would point at your file. Prefer the Script Property.
- Check: Project Settings → Script properties; `setupDatabase()` lists what it pinned; `contextProbe_()` reports `scriptId`, `appIds` (pinned / inherited / not yet), `webAppUrl` (exec / dev) and `publicLink`.
- Reset: delete the three properties; the next page request (or `setupDatabase()`) pins them again.
- Tested on fakes only so far: confirm on a real account with recipe 35, "Web app access and the app's ids" (including whether a copied spreadsheet carries Script Properties at all).

## 6. Every access error: cause and fix
| What people see | Cause | Fix |
|---|---|---|
| "Sorry, unable to open the file…" | Signed in to several Google accounts; the link opened with one that has no access | §4: private window, sign out of the others, or settings that accept any account (§3) |
| "Sorry, unable to open the file…" | "Who has access" excludes them (Only myself; another domain; a personal owner with `DOMAIN`) | §3; edit the existing deployment |
| "Sorry, unable to open the file…" | They have the `/dev` link | Share the `/exec` URL; the app's own links come from `publicAppUrl_()` |
| "Sorry, unable to open the file…" | Archived deployment, or an old URL after a new deployment | Copy the URL from Manage deployments; release by editing the deployment |
| "Sorry, unable to open the file…" | `/u/N/` in the link | Remove it |
| "Sorry, unable to open the file…" | Ownership moved to another domain or a shared drive ("web apps … cease to function", documented); owner account deleted | Move ownership back, or deploy again from the new owner |
| "Sorry, the file you have requested does not exist." | Typo, deleted deployment, parameter `c` or `sid` | Correct the URL; rename the parameter |
| Google's sign-in page | Access is not "Anyone"; normal for staff apps | Public forms and webhooks need `ANYONE_ANONYMOUS` |
| "Google hasn't verified this app" | "User accessing" with sensitive scopes, people outside your domain | Execute as me, verify the OAuth client, or fewer scopes |
| "You do not have permission to access the requested document" / CONFIG "The app cannot open its spreadsheet" | The account the code runs as cannot open the file: a "user accessing" visitor the file isn't shared with, or an id from another account (a copy, or an id in code) | Execute as me; share the file with that account; let a copy re-pin (`setupDatabase()`) or set `SPREADSHEET_ID` |
| The kit's "You do not have access to this page." | Signed in, but the app role is too low — or the email is blank (execute as me, outside the domain) | Add them on Users; app accounts for outsiders |
| Sign-in screen loops (app accounts) | Access is not `ANYONE_ANONYMOUS` | `gas-user-accounts` |
| No "Anyone" choice when deploying (Workspace) | Admin turned off external sharing | Admin console → Drive and Docs → Sharing settings, or stay in the domain |
| Works for the owner only | Only myself, a `/dev` link, or the page depends on the owner's identity | §3, §2 step 1 |
| Links in emails or messages open the error page | The link was captured in a `/dev` run, or points at a replaced deployment | `publicAppUrl_()` (pinned `/exec`); check `WEB_APP_URL` |
| A copy shows or changes the original's data | An id copied in code or Script Properties | Copy detection (§5); remove ids from code |
| `google.script.run` fails: "PERMISSION_DENIED" / "Authorization is required" in a sidebar or page | Several accounts (widely reported), or new scopes waiting for approval | §4; run any function once in the editor to approve new scopes |

## 7. What to tell the people who use the app
```text
Open the app: <the /exec URL>
If you see "Sorry, unable to open the file", your browser is signed in to more than one Google account.
Open the link in a private (incognito) window and sign in with <the account that has access>,
or use a browser profile that has only that account.
```

## 8. Checklist
- [ ] The link people get ends in `/exec`, has no `/u/N/`, and is the active deployment's URL.
- [ ] Execute as / Who has access match §3 — chosen in the deploy dialog, not left to the default `DOMAIN` on a personal account.
- [ ] Tested in a private window as someone who is not the owner (and signed out, for public apps).
- [ ] `setupDatabase()` run; Script Properties show `SPREADSHEET_ID` and `APP_SCRIPT_ID`, and `WEB_APP_URL` after the first `/exec` visit.
- [ ] No spreadsheet ids or `/exec` URLs written in code; emailed links come from `publicAppUrl_()`.
- [ ] `node tools/live-check.mjs --url <…/exec>` passes (`--expect-public` for public apps).
- [ ] Releases edit the existing deployment (`gas-deployment-maintenance`).
