# 35 · Check the unverified parts on your account

The kit tests everything it can on fakes and in the local emulator (recipe 33). Some facts can only be learned on a real Google account: who a Chat command runs as, whether Docs accepts a link pattern, what a cell shows on an error. Each template lists these under "Unverified". This recipe is the order to check them in, the exact steps, and where to write down what you saw.

Files: `templates/diagnostics/ContextProbe.gs` (tests: `tests/diagnostics.test.mjs`). Skills: `gas-testing-debugging`, `gas-production-readiness`.

## Before you start

- **A test project and a test spreadsheet**, not production data: Apps Script runs the head deployment for test installs, and some checks write rows.
- **Your edition**: write it next to every result (for example *Workspace Business Standard*, *personal Gmail*). Several answers differ by edition.
- **Copy `ContextProbe.gs` into the project.** To check an execution, add this as the first line of the function and trigger it for real:
  ```js
  contextProbe_('chat.onAppCommand');
  ```
  It logs one line: `activeUser`, `effectiveUser` (emails masked), the script and spreadsheet time zones, whether it sees **the app's** spreadsheet or **another file**, and the app role. Read it on **Executions** in the editor, or in the app's `_Logs`. A reading that Apps Script refuses shows `refused: …` — that is a result too. **Remove the line afterwards.**

## The checks

### Google Chat app — `ChatAddOn.gs` (`gas-chat-apps`)

| Check | How | Record |
|---|---|---|
| Who commands run as | Probe in `onAppCommand`; run `/find` as yourself and as a colleague | `activeUser` filled for each person? `appRole` right? If `activeUser` is empty, every command answers "no access" |
| Whose authorization | Same probe: `effectiveUser` | The colleague, or the deployer? If the colleague, they also need access to the app's spreadsheet |
| Slash-command text | Temporarily `Log.info('chat', 'args', { argumentText: payload.message && payload.message.argumentText, text: payload.message && payload.message.text })` in `onAppCommand`; send `/find Asha Rao` | What each field holds (does `argumentText` drop the command?) |
| Message size | `/find` on a table with many long names, or lower `CHAT_MAX_TEXT` and raise it until Chat refuses | The largest text that posts |

### Workspace Studio steps — `StudioSteps.gs` (recipe 34)

| Check | How | Record |
|---|---|---|
| Manifest path | Install the test deployment; do the steps appear in Studio? If not, move `workflowElements` from `addOns.studio.flows` to `addOns.flows` | Which path worked |
| Who a step runs as | Probe in `studioExecuteAddRecord`; run a flow as yourself and as a colleague | `activeUser`, `appRole` per person |
| Editions | Whether Studio is offered on your edition at all | Edition: yes / no |

### Link previews — `LinkPreviews.gs`

| Check | How | Record |
|---|---|---|
| `script.google.com` patterns | Install the test deployment; paste `<your /exec URL>?page=Customers&id=<an id>` into a Doc | Chip shown? If not, nothing else below can be checked |
| Card vs `LinkPreview` | If no chip but the function ran (Executions), return `CardService.newLinkPreview().setPreviewCard(card).setTitle(title)` instead | Which return type renders |
| Who it runs as | Probe in `linkPreviewRecord`; paste the link as two people | `activeUser`, `appRole` |
| Sheets context | Paste the link into a Sheet; probe | `activeSpreadsheet`: "another file" confirms why `SPREADSHEET_ID` is required |

### Looker Studio connector — `LookerConnector.gs` (`gas-dashboard-builder`)

| Check | How | Record |
|---|---|---|
| Identity, owner's credentials | Create a data source (default credentials); probe in `getData`; view the report as a colleague | `activeUser` = the owner? rows the owner's role allows? |
| Identity, viewer's credentials | Switch the data source to viewer's credentials | `activeUser` = each viewer? empty → "no access" |
| Empty numbers | A row with an empty `amount` | Shown as blank, 0, or an error |

### Sheet formulas and macros — `templates/sheets/` (`gas-sheets-power`)

| Check | How | Record |
|---|---|---|
| A thrown error | `=DAYS_OVERDUE(A2:A5, "x")` | What the cell and its note show |
| "As of" a `=TODAY()` cell | Z1: `=TODAY()`; `=DAYS_OVERDUE(D2:D20, Z1)`; open the sheet the next day | Did the numbers move without editing? |
| Macro menu | After merging `sheets.macros` | Extensions › Macros or Tools › Macros |

### Pictures — `Images.gs` (`gas-image-urls`, recipe 36)

| Check | How | Record |
|---|---|---|
| Public link | Upload a picture, **Make public**, open its `src` (`drive.google.com/thumbnail?id=…&sz=w1600`) in a signed-out (incognito) window and inside an `<img>` on a test page | Does it show? At which `sz` values? |
| Private again | **Make private**, reload the incognito window | Is the picture gone? (`Images.gs` already checks `getSharingAccess()`) |
| Link sharing blocked | In a Workspace domain that disallows "anyone with the link" | The `CONFIG` message appears and the picture stays private |
| Private pictures on the page | Open the Images page on `/exec` as a viewer | Pictures show (data: URIs in HtmlService) |

### Brand pictures — `CompanySetup.gs` (sharable templates, `gas-company-setup-wizard`)

| Check | How | Record |
|---|---|---|
| lh3 link | Upload a logo in Company Setup; open the returned `https://lh3.googleusercontent.com/d/…` link in a signed-out (incognito) window, in an `<img>` on a test page, in an email, and in a PDF made from HTML | Where does it show? Still showing a week later? |
| `uc?export=view` link | Open the returned `viewUrl` the same ways | Does it show, or open a Drive page? |
| Link sharing blocked | In a Workspace domain that disallows "anyone with the link", upload a picture | The "Link sharing is turned off" message appears; the field keeps its value; the file is in the trash |

### Old data migration — `LegacyMigration.gs` (`gas-data-migration`, recipe 39)

Use a test project and a **made-up** old sheet (e.g. `sheet-intake fake` output imported with File → Import), never real data.

| Check | How | Record |
|---|---|---|
| Cell values | `legacyDryRun` on a sheet with real date cells, number cells with currency formats, checkboxes and dates typed as text | Date cells convert as dates without a `dates` format; formatted numbers keep their value; the log's displayed values match the sheet |
| Time budget | A sheet of ~20,000 rows; `legacyMigrate` | How many rows per run before it stops; does a second run continue to "Done."? |
| Lock contention | Save a record in the app while `legacyMigrate` runs | `BUSY` or success; nothing created twice after re-running |
| Rollback | `legacyRollback` after editing one migrated record | Unchanged records gone, the edited one kept and listed |
| Access to the source | `LEGACY_SOURCE_ID` of a sheet the running account can't open | The `CONFIG` message names the property |

### Web app basics

Run `node tools/live-check.mjs --url <…/exec>` (recipe 33) against the deployment; it reports redirects, access and the health endpoint without changing anything.

### Web app access and the app's ids (`gas-web-app-access`)

| Check | How | Record |
|---|---|---|
| Ids pinned | Run `setupDatabase()` in the bound project, open the `/exec` URL once, then Project Settings → Script properties | `SPREADSHEET_ID`, `APP_SCRIPT_ID`, `WEB_APP_URL` present? `WEB_APP_URL` ends in `/exec`? |
| The URL Google reports | Probe in `doGet`, open `/dev` and then `/exec` | `webAppUrl` = "dev (editors only)", then "exec"; `WEB_APP_URL` unchanged by the `/dev` visit |
| A copied project | File → Make a copy of the spreadsheet, open its script's Script properties, then run `setupDatabase()` there | Were the Script Properties copied at all? After setup: the copy's own `SPREADSHEET_ID` and `APP_SCRIPT_ID` (the report says "This project is a copy" if they were copied) |
| Several accounts | Open the `/exec` URL in a window signed in to two accounts, the one with access second | Which page appears; the same link in a private window |
| Signed-out visit | `node tools/live-check.mjs --url <…/exec>` for each "Who has access" value you use | Sign-in redirect or "unable to open the file" page? (Kit observation 2026-10-25: a 404 "unable to open" page for one deployment whose setting was not known) |

### Questions only Google can answer

From `skills/gas-workspace-addons/publishing.md`: does a **private** add-on need OAuth verification; is a code-only update to a **public** add-on reviewed again? Ask Google support. The publishing guide links the official pages. Record the answer with its date.

## Recording a result

For each check:

1. In `research/sources.md`, change the row from **Unverified** to **Kit observation (YYYY-MM-DD, your edition)** and write what you saw.
2. In the template's header comment, move the item from "Unverified" to the documented list (or note the different behaviour).
3. In `MEMORY.md` → Open items, remove the check.

Or paste the probe lines and your notes into an assistant session in this repository and ask it to record them; it follows these three steps.

## If a result contradicts the kit

That is the useful outcome. Typical fixes: a different manifest path (Studio), a `LinkPreview` return (link previews), reading identity differently (Chat, Looker) — make the change in the template, add a test for the new behaviour on fakes, and say in `CHANGES.md` which account and date showed it.
