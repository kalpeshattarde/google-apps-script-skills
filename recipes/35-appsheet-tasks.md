# 35 · Let AppSheet automations use your app

AppSheet is the kit's answer for offline and mobile data capture. With a **Call a script** task, an AppSheet bot can hand a row to your app: "when a visit is saved in the field app → **add a record** to Customers with the app's validation", or "**find** the customer by email → if found, update the visit".

Files: `templates/integrations/AppSheetTasks.gs`. Tests: `tests/appsheet.test.mjs`. Skill: `gas-workspace-addons` (other Google surfaces).

## What you get

| Function | Function Parameters in AppSheet | Return value (turn on **Return Value**) |
|---|---|---|
| `appsheetAddRecord` | `table` `"Customers"`, `fields` `LIST("name", "email")`, `values` `LIST([Name], [Email])` | `[Step].[ok]`, `[Step].[id]`, `[Step].[error]` |
| `appsheetUpdateRecord` | `table`, `id` (the app's record id), `fields`, `values` | same |
| `appsheetFindRecord` | `table`, `field` `"email"`, `value` `[Email]` | `[Step].[ok]`, `[Step].[found]`, `[Step].[id]`, `[Step].[record.name]` … |

Each call goes through the app's `api()` routes, so the schema validates every value, unknown field names are refused (not silently dropped), and roles and row rules apply. Only tables and operations in `APPSHEET_TABLES` (top of the file) are allowed. Expected problems — a bad value, a missing required field, no permission — come back as `{ ok: false, error }` instead of an exception, so the bot can branch on `[Step].[ok]` and show `[Step].[error]`.

## How AppSheet calls a script (documented, checked 2026-10-22)

- Only **standalone** Apps Script projects; container-bound scripts are not supported.
- AppSheet always runs the **head deployment** — the latest saved code. You can't pin a version: saving the project changes live automations.
- The script **runs as the AppSheet app owner**, whoever triggered the bot.
- Arguments arrive as: Yes/No → boolean; Number, Decimal → number; Date, DateTime → ISO 8601 string; List, EnumList → array; other types → string.
- A returned object becomes columns: `[StepName].[Key]`, nested `[StepName].[a.b]`. Arrays must hold one type. A return value can be used by steps inside a process (actions, conditions), not passed to another task directly.
- Synchronous tasks wait for the result up to the Apps Script execution limit; **Run asynchronously?** answers sooner, but later steps may then see old data.
- Apps Script tasks need the **AppSheet Core** plan or higher, and Apps Script must be turned on for the organisation.

Sources: [Call Apps Script from an automation](https://support.google.com/appsheet/answer/11997142), [data type translation](https://support.google.com/appsheet/answer/12065898), [return values](https://support.google.com/appsheet/answer/12309564), [quick start](https://support.google.com/appsheet/answer/12008053).

## Set it up

1. The project AppSheet calls must be **standalone**. Generated apps are bound to their spreadsheet unless created with `--standalone` (recipe 32). For a bound app, create a standalone project with the same `src/` files for AppSheet. Either way, set `SPREADSHEET_ID` (Script Property or `APP.SPREADSHEET_ID`) so the backend finds its spreadsheet without a container.
2. Copy `templates/integrations/AppSheetTasks.gs` into `src/` and edit `APPSHEET_TABLES`: only the tables and operations the bots need.
3. In **Users & roles**, give the **AppSheet app owner** the role the bots need (`editor` to add and update). The functions act as the active user — inside AppSheet that should be the app owner — and refuse everything when no user is identified.
4. `clasp push`. Remember: this is now live for AppSheet (head deployment).
5. In AppSheet: **Automation → Bots → New bot →** pick the event → **Add a step → Run a task → Call a script**. Choose this project, **Function Name** `appsheetAddRecord`, fill **Function Parameters**, turn on **Return Value** if a later step needs the id. **Authorize** when asked (again whenever the project gains a scope).
6. Trigger the bot, then check the app's sheet, the AppSheet **Automation Monitor**, and the Apps Script **Executions** page.

## Who acts, and why it is safe to have these functions public

- In AppSheet the functions act with the **app owner's** role in your app, limited further by `APPSHEET_TABLES`. Who may trigger the bot is decided in AppSheet (its security filters and who can use the app) — review that like any other admin tool.
- AppSheet lists every function of the project in **Function Name**, and a web page of your app can call any public function through `google.script.run`. Because these functions go through `api()` as the **active user**, a visitor who calls them gets exactly their own role — the same as calling `records.create` from the page. Never give them a fixed role or `Session.getEffectiveUser()`: in a web app that runs as you, that is you.

## Testing

- **Locally:** `tests/appsheet.test.mjs` runs the three functions on the kit's fakes with AppSheet's documented argument types: lists, ISO dates (read in the project time zone even far from the machine's), booleans, numbers, an EnumList into a text field; every refusal returns `{ ok: false }` and writes nothing; strangers, a blank identity and viewers get only their own rights; an unexpected error is logged and answered without details.
- **On Google (needs AppSheet Core):** a bot adds a row; a wrong field shows `[Step].[error]`; record what `Session.getActiveUser()` is inside the call (next section).

## Unverified — check on a real account and record the result

- Whether `Session.getActiveUser()` names the app owner inside an AppSheet call. If it is empty, every call answers "no permission" (fails closed).
- The time zone of AppSheet's ISO dates (they carry no offset). The functions read them in the project's time zone and drop seconds.
- What AppSheet does when a script throws (not stated) — the functions avoid throwing for expected problems.
- Whether a `LIST()` of mixed types (text and numbers) is accepted as a parameter; if AppSheet refuses it, wrap values in `TEXT()` — the schema converts them back.

## Common failures

| Symptom | Fix |
|---|---|
| The project or function isn't offered | It must be standalone; save it; the function must not end with `_` |
| "We are sorry, but you do not have access to Google Apps Script" | Ask the Workspace admin to turn Apps Script on |
| `[Step].[error]`: "has no permission … (Users & roles)" | Give the AppSheet app owner a role in the app; or `Session.getActiveUser()` is empty there — record it |
| `[Step].[error]`: "may not add records in …" | Add the table and operation to `APPSHEET_TABLES` |
| Date one day off | Check the project time zone (`appsscript.json` `timeZone`) against the AppSheet app's |
| A change to the code broke the bot at once | Head deployment: test changes in a copy of the project first |
