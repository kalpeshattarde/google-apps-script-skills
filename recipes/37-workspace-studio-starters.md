# 37 · Start Workspace Studio flows from your app

Let people start their own no-code flows in **Google Workspace Studio** from something that happens in your app: "**Record added** in Customers → send a welcome email → post in the sales space", or "**Record added** in Tasks → create a calendar reminder".

Files: `templates/integrations/StudioStarters.gs`, `templates/studio/starter-manifest-fragment.json`. Tests: `tests/studio-starters.test.mjs`. Skill: `gas-workspace-addons`. The other direction, flows calling your app, is recipe 34 (steps).

> **It is not instant.** Google lets an add-on's time-driven trigger run **at most once an hour**, and an Apps Script starter has to poll from such a trigger. A record therefore starts the flow up to about an hour after it is added. If minutes matter, this is the wrong tool; see [When to use something else](#when-to-use-something-else).

## What you get

| Starter | Input | Outputs (for later steps) |
|---|---|---|
| Record added | `table` (dropdown of `STUDIO_STARTER_TABLES` that have a creation time) | `table`, `recordId`, `recordJson` (the fields the flow's owner may see), `createdAt` (ISO 8601) |

Each new record starts the flow once, oldest first. Records added before the flow was turned on are not sent.

## How Google's model works (documented, checked 2026-10-23)

- A starter is a **`workflowTrigger`** element in `addOns.studio.flows.workflowElements`, with `inputs`, `outputs`, `onConfigFunction` (the configuration card) and `onManageFunction`.
- When someone turns a flow on, Studio calls `onManageFunction` with `event.workflow.triggerCreation` = `{ triggerId, notifyUri, inputs }`. `notifyUri` can be missing; it is then `https://workspacestudio.googleapis.com/v1/triggers/{triggerId}:fire`. When the flow is turned off or deleted, Studio sends `triggerDeletion` = `{ triggerId }`, possibly more than once. A flow that is turned on again gets a **new** triggerId.
- To start the flow, the app sends `POST notifyUri` with `Authorization: Bearer <token>` and `{ name: "triggers/<id>", outputs: { <id>: { stringValues: [...] } }, log: { textFormatElements: [{ text }] }, requestId }`. Success is `{}`. `requestId` (≤ 36 ASCII characters) lets Google ignore duplicates.
- Answers: **404** = the flow is off, so stop for good. **429** = over quota (1,000 per minute per project, 100 per minute per user); back off. **403 `SERVICE_DISABLED`** = the API isn't enabled, the script uses the default Cloud project, or the token lacks the scope.
- Apps Script add-ons poll from a **time-driven trigger** and use `ScriptApp.getOAuthToken()`. A web app that executes as "Me" drops the `workspace.studio.trigger` scope from that token, so you can't fire from your pages for other people.
- Studio has **no test runs** for starters: you test by turning a real flow on.

Sources: [Build a starter](https://developers.google.com/workspace/add-ons/studio/build-a-starter), [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) (an add-on's time-driven trigger runs at most hourly), [Workspace add-on triggers](https://developers.google.com/workspace/add-ons/concepts/workspace-triggers), [Manifest](https://developers.google.com/apps-script/manifest) (`urlFetchWhitelist`), [ScriptApp](https://developers.google.com/apps-script/reference/script/script-app).

## How the template does it

| Moment | What runs | As whom |
|---|---|---|
| A person turns the flow on | `studioStarterManage` checks the table and the person's read access. It stores the subscription in **that person's User Properties** and makes sure they have **one** hourly trigger (`studioStartersPoll`) | The person setting up the flow. It refuses if Studio doesn't name them, if they have no role, or if the active and effective accounts differ |
| Every hour | `studioStartersPoll` reads each subscribed table through `Db.all(table, ctx)`, sends one request per new record, and saves progress | The trigger's owner, who is the same person: their app role, their row rules, their token |
| The flow is turned off | The subscription is deleted; with the last one, the hourly trigger goes too | — |

Rules the template keeps, each covered by a test:

- **Never more rights than the flow's owner.** Records come from `Db` with the owner's role. Row rules apply (a customer's flow sees only their own appointments) and hidden fields are left out. A person who loses their role gets nothing sent.
- **Your token goes only to Google.** `studioStarterManage` is a public function, so a page could call it with a made-up event. It accepts only `https://workspacestudio.googleapis.com/v1/triggers/<that triggerId>:fire`.
- **The hourly function can't be started from a page.** It does nothing unless the event's `triggerUid` is one of the person's own `studioStartersPoll` triggers.
- **Nothing lost, nothing doubled.** `Db` stamps `createdAt` *before* it waits for the lock, so a record can be saved after another one stamped later. The poll looks back 10 minutes (`STUDIO_STARTER_LOOKBACK_MS`) and remembers the ids it has sent. The `requestId` is derived from the trigger and record id, so a resend after a crash carries the same id.
- **Within quota.** At most 50 events per person per run (`STUDIO_STARTER_MAX_PER_RUN`); the rest go an hour later, in order. A 429 stops the run, and 5xx and 403 are retried next hour without skipping anything. A 400 skips only the refused record, and 404 removes the subscription.
- **Bounded storage.** One User Property per flow (9 KB each), at most 20 flows per person.

## Set it up

1. **Cloud project.** Starters need a *standard* Google Cloud project: Apps Script editor → Project Settings → Change project. In that project, enable the **Google Workspace Studio API**, and add the scope `https://www.googleapis.com/auth/workspace.studio.trigger` to the OAuth consent screen.
2. Copy `templates/integrations/StudioStarters.gs` into your project's `src/` (a generated app already has the core backend it needs).
3. Edit `STUDIO_STARTER_TABLES`: the tables whose new records may start flows. A table needs a field with `auto: 'create'` (the kit's tables have `createdAt`).
4. Merge `templates/studio/starter-manifest-fragment.json` into `src/appsscript.json`:
   - **add** its three scopes to your `oauthScopes` and keep your own;
   - **append** its element to `addOns.studio.flows.workflowElements` (next to the steps from recipe 34, if you use them);
   - **`urlFetchWhitelist`:** once it is present, *every* `UrlFetchApp` call must match one of its prefixes. It is optional for test deployments and required for deployments. Add the prefix of every other service your app calls (WhatsApp, Razorpay, AI…) **before** you add this list, or those calls start failing.
5. Run the tests: `node --test "tests/*.test.mjs"` (copy `tests/studio-starters.test.mjs` from the kit if you want these checks in your project).
6. `clasp push`, then **Deploy → Test deployments → Install**. For unpublished elements the Workspace admin needs **Allow unpublished (test) custom steps** (recipe 34).
7. In Workspace Studio: create a flow, choose the starter **Record added**, pick a table, add a step that uses `recordJson` or `recordId`, and **turn the flow on**. Add a record in the app and wait for the next hourly run. Check the flow's **Activity** tab, and **Executions** in the Apps Script editor for `studioStartersPoll`.

## Unverified — check on a real account and record the result

Record each result in `research/sources.md` (Unverified → Kit observation, with the date and Workspace edition), as recipe 35 describes.

- Whether `onManageFunction` runs as the person turning the flow on (so `Session.getActiveUser()` equals `Session.getEffectiveUser()`), and whether it may create a time-driven trigger. The template refuses to subscribe when either fails.
- What Studio shows when `onManageFunction` throws (for example "no role").
- Whether the hourly limit applies when the project is installed as a test deployment, and how close to the hour the runs are.
- Whether "one trigger of each type, per user, per document" conflicts with the app's own `runJobs` trigger when the same person installed both.
- The manifest path question from recipe 34 (`addOns.studio.flows` vs `addOns.flows`).

## Common failures

| Symptom | Fix |
|---|---|
| The flow never starts; `lastError` says `HTTP 403: PERMISSION_DENIED` | Enable the Workspace Studio API in the **standard** Cloud project, check that the consent screen has the scope, then reinstall the test deployment |
| Turning the flow on fails with "did not identify a user" | Add the person in **Users & roles**. If they are already there, Studio didn't reveal the email: record it (section above) |
| WhatsApp, payments or AI calls fail after you added the fragment | `urlFetchWhitelist` now applies to the whole app: add those services' https prefixes |
| Records arrive an hour late | Expected: an add-on's time-driven trigger runs at most once an hour |
| A record never arrives | It was added before the flow was turned on, the owner may not see it (row rules), or it has no `createdAt` (typed straight into the sheet) |

To see a person's subscriptions (as that person, in the editor): `PropertiesService.getUserProperties().getProperties()` and the keys starting with `studioStarter:`. Each has `sent`, `lastSentAt` and `lastError`.

## When to use something else

- **Minutes, not an hour:** have the app call the provider directly from a job (`Jobs.gs`) or send a signed webhook (`EventBus` + `WebhooksOut`, `templates/backend/`) to a tool that starts flows on webhooks.
- **Only you use the flow:** Google's codelab fires from a web app that executes as the user accessing it, with access "Only myself". That is instant, but it works only for flows that belong to the same person who uses the page.
- **Many people, low latency:** an HTTP add-on with its own OAuth flow and stored refresh tokens (documented in the guide). That is outside the kit's Apps Script templates.
