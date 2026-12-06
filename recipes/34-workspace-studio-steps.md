# 34 · Your app's actions as Workspace Studio steps

Let people who build no-code flows in **Google Workspace Studio** use your app: "when a form is submitted → **Add a record** to Customers → send a Chat message with the new id", or "**Find a record** by email → if found, …".

Files: `templates/integrations/StudioSteps.gs`, `templates/studio/manifest-fragment.json`. Tests: `tests/studio.test.mjs`. Skill: `gas-workspace-addons`.

## What you get

| Step | Inputs | Outputs |
|---|---|---|
| Add a record | `table` (from a dropdown of allowed tables), `fields` — one `Field: value` per line; flow variables can be inserted | `recordId`, `summary` |
| Find a record | `table`, `field`, `value` (variables allowed) | `found` (true/false), `recordId`, `recordJson` |

Both go through `Db` exactly like the app's own pages: the schema validates values, required fields and unique fields; row rules and roles apply. Only tables in `STUDIO_TABLES` (top of `StudioSteps.gs`) are offered — start with the ones a flow really needs.

## How Google's model works (documented, checked 2026-10-22)

- A step is an add-on **workflow element** in `appsscript.json`: `id`, `state`, `name`, `description`, and a `workflowAction` with `inputs[]`, `outputs[]` (`id`, `description`, `cardinality: SINGLE`, `dataType.basicType` such as `STRING`, `INTEGER`, `BOOLEAN`), `onConfigFunction` and `onExecuteFunction`.
- `onConfigFunction` returns a card; a widget's `name` matches an input `id`; `hostAppDataSource.workflowDataSource.includeVariables` lets people insert values from earlier steps.
- `onExecuteFunction(event)` reads `event.workflow.actionInvocation.inputs[id].stringValues[0]` and **must return every declared output**, as `AddOnsResponseService.newReturnOutputVariablesAction().addVariableData(id, newVariableData().addStringValue(…))` inside a render action.
- Errors are returned, not thrown: `newReturnElementErrorAction()` with a `WorkflowTextFormat` log. `ACTIONABLE` adds a "Fix it" link to the step's configuration; `RETRYABLE` makes the flow retry the step up to 5 times.

Sources: [Workspace Studio](https://developers.google.com/workspace/add-ons/studio), [calculator quickstart](https://developers.google.com/workspace/add-ons/studio/quickstart-calculator), [build a step](https://developers.google.com/workspace/add-ons/studio/build-a-step), [output variables](https://developers.google.com/workspace/add-ons/studio/output-variables), [handle errors](https://developers.google.com/workspace/add-ons/studio/handle-errors), [event objects](https://developers.google.com/workspace/add-ons/studio/event-objects), [AddOnsResponseService](https://developers.google.com/apps-script/reference/add-ons-response-service).

## Set it up

1. Copy `templates/integrations/StudioSteps.gs` into your project's `src/` (a generated app already has the core backend it needs).
2. Edit `STUDIO_TABLES`: the tables flows may read or add to.
3. Merge `addOns` from `templates/studio/manifest-fragment.json` into `src/appsscript.json`; set `common.name` and an https `logoUrl`; delete the `_comment` key. Keep your `webapp` section — one project can be both.
4. Run the tests: `node --test "tests/*.test.mjs"` (copy `tests/studio.test.mjs` from the kit if you want these checks in your project).
5. `clasp push`, then in the editor **Deploy → Test deployments → Install**. People who test it need edit access to the project.
6. Your Workspace admin must allow unpublished steps: **Allow unpublished (test) custom steps** (Admin console; from Google's codelab).
7. In Workspace Studio, create a flow, pick a starter, add **Add a record**, configure it, turn the flow on and trigger it. Check the flow's **Activity** tab, and the app's `Customers` sheet.

## Who the step acts as

Google's pages don't say whose account a step runs under. So the steps act as **the person `Session.getActiveUser()` reports**, with that person's role in **Users & roles** — never a special account. If Studio doesn't reveal the email, or the person has no role, the step stops with "Studio did not identify a user … Add the person in Users & roles" (an actionable error). Calling the step functions some other way (for example from a page with `google.script.run`) gives nobody more rights than they already have in the app.

## Errors people will see

| Cause | Error | Flow behaviour |
|---|---|---|
| Table not in `STUDIO_TABLES`, unknown field, bad line, invalid value, missing required field, no role | Message from `Db`/the step, **Fix it** link | Stops (not retryable) |
| Another write held the lock (`BUSY`) | "busy" message | Retried, up to 5 times |
| Anything unexpected | "The step failed inside <app>. Details are in its execution log." | Stops; the error is in the app's log |

## Testing

- **Locally:** `tests/studio.test.mjs` runs both steps on the kit's fakes: the manifest names real public functions, every card has a widget per input, every declared output is returned, each error class, and that unknown users, viewers and lock waits behave as above.
- **On Google (needs a Workspace account with Studio):** the steps appear after installing the test deployment; a flow adds a row; a wrong field shows the **Fix it** link; record which manifest path worked (next section).

## Unverified — check on a real account and record the result

- **Manifest path.** Google's "Build a step" guide and codelab use `addOns.studio.flows.workflowElements`; the calculator quickstart uses `addOns.flows.workflowElements`. The fragment uses the first. If the steps don't show up after installing, try the other.
- Whose identity a step runs as, and whether `Session.getActiveUser()` returns the email there.
- A time limit for one step (none is documented; keep each run small — one record).
- Which Workspace editions include Workspace Studio.

## Common failures

| Symptom | Fix |
|---|---|
| Steps don't appear in Studio | Install the test deployment; refresh Studio; the admin setting above; try the other manifest path |
| "must return all outputs" style error | Every output `id` in the manifest must be in `addVariableData(…)` — `tests/studio.test.mjs` checks this |
| Every run fails with "did not identify a user" | Add the person in Users & roles, or Studio hides the email in your domain — record it and tell the kit maintainers |
| Values with commas or line breaks | One field per line; a value can't contain a line break in this format |
