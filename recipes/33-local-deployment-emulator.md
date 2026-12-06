# 33 · Rehearse a deployment locally, then check the real one

**Problem.** Node tests on fakes prove the logic, but not how the app behaves as a *deployment*: which URL runs which code, what a webhook provider sees after Google's redirect, who is sent to sign-in, what `Session.getActiveUser()` returns for each visitor, whether a release kept the `/exec` URL. Until now that needed a Google account and a real deploy for every try.

**Solution.** `tools/gas-local.mjs` serves your clasp project like an Apps Script deployment on your own computer, on the kit's in-memory Google service fakes. After a real deploy, `tools/live-check.mjs` checks the real URL from outside. Skill: [gas-deployment-emulator](../skills/gas-deployment-emulator/SKILL.md).

**Prerequisites.** Node.js 22+. A clasp project folder (`src/appsscript.json` + your `.gs`/`.html` files) — any app made with `tools/create-app.mjs` qualifies. No Google account, no network.

> It is an emulator. It reproduces documented behaviour (and a few community-observed details, labelled in the skill), not Google's servers. Passing here is not proof that a deployment works.

## 1. Start the emulator

```powershell
node tools/create-app.mjs --blueprint services --name "Studio Demo" --out ..\studio-demo   # or use your own project
node tools/gas-local.mjs serve --project ..\studio-demo
```

The first start runs `setupDatabase()` as the owner (`owner@example.com`, change it with `--owner`). Open the dashboard at `http://127.0.0.1:8484/__gas/`. Everything the emulator stores — sheets, Script Properties, triggers, the email outbox — is in `..\studio-demo\.gas-local\`, which contains its own `.gitignore`. Use test values for any key.

## 2. Make a deployment, then a release

```powershell
node tools/gas-local.mjs deploy --project ..\studio-demo --description "v1"
# → Version 1 → deployment local-… ; web app /macros/s/local-…/exec
```

Change some code, then compare:

| URL | Runs |
|---|---|
| `/macros/s/<head id>/dev` | the saved code — only the owner and `--editors` may open it |
| `/macros/s/<deployment id>/exec` | the version the deployment points at — still v1 |

Release it the way the kit recommends — a new version on the same deployment, so the URL your users and webhook providers have keeps working:

```powershell
node tools/gas-local.mjs deploy --project ..\studio-demo --deployment <deployment id> --description "v2"
```

## 3. Try every kind of call

| Call | How | What you should see |
|---|---|---|
| A page | Open `…/exec?page=Customers` in the browser (the dashboard signs your browser in as the owner) | The real page, talking to the server through a `google.script.run` stand-in |
| A function from a page | Any button on the page | A `google.script.run /exec` row in **Executions**, with its log |
| A webhook | `curl -s -L "<exec URL>?source=razorpay&key=<test key>" -H "Content-Type: application/json" -d @event.json` | `{"ok":true}` after one redirect; a row in `_Inbox` |
| The Execution API | Add `"executionApi": { "access": "MYSELF" }` to `appsscript.json`, deploy, then `POST /v1/scripts/<deployment id>:run` with `{ "function": "api", "parameters": ["session.get", {}] }` and header `X-Gas-Local-User: owner@example.com` | `{"done":true,"response":{"result":…}}` |
| A trigger | Run `installTriggers()` (dashboard → Run a function), then **Triggers → Run now**; or start with `--clock` | The handler runs as the owner on the saved code |
| A spreadsheet menu, sidebar or dialog | Dashboard → **Spreadsheet → Open spreadsheet (onOpen)**, then pick an item from your menu | `onOpen` ran as a simple trigger; the sidebar (300 px) or dialog opens on the dashboard and its `google.script.run` calls work |
| A cell edit | Click a cell on the dashboard and type a value | The simple `onEdit(e)` (no MailApp/UrlFetchApp — they fail there, like on Google), then installable edit triggers |
| A Form response | Dashboard → **Submit response** with `{"question": "answer"}` | A row in `Form Responses 1`; your form-submit trigger gets `e.namedValues`, `e.values`, `e.range` |
| An hourly or daily trigger | Dashboard → Triggers → **Advance** the clock by 60 (or 1440) minutes | The due time-driven triggers fire with the documented event object (`e['day-of-week']`, `e.hour`, `e.triggerUid` …) |
| Another person | Dashboard → Signed-in account: `staff@example.com`, `outsider@other.example`, anonymous | Sign-in for anonymous callers, "You need access" for other domains, per `appsscript.json` |

`curl` note: `-d` with `-L` makes curl follow Google's redirect with a GET, which is right. `-X POST -L` keeps POSTing to the redirect target and gets 405 — the emulator reproduces this, as do Google's servers by community reports.

## 4. Give outside services an answer

The emulator never calls the internet. Each `UrlFetchApp` call gets the first matching reply from `.gas-local/fetch-fixtures.json`, or `200 {}`:

```json
[
  { "match": "https://api.razorpay.com/v1/payments/", "status": 200, "body": { "id": "pay_test_1", "status": "captured", "amount": 50000 } },
  { "match": "^https://graph\\.facebook\\.com/.*/messages$", "method": "POST", "status": 200, "body": { "messages": [{ "id": "wamid.test" }] } }
]
```

`match` is a URL prefix, or a regular expression when it starts with `^`. Every call is listed under **Outbox and outgoing calls**; emails stay in the outbox.

## 5. Check the real deployment

After `clasp push`, a new version on the existing deployment (recipe 21) and a click-through on `/dev`:

```powershell
node tools/live-check.mjs --url https://script.google.com/macros/s/<id>/exec --page Customers
node tools/live-check.mjs --url https://script.google.com/macros/s/<id>/exec --expect-public     # webhook receivers, public forms
```

It only sends GET requests: the kit's `?health=1` route (through Google's redirect), the home page and the page you name. It reports a redirect to Google sign-in — expected for staff apps, a failure with `--expect-public`. `--post '<json>' --query "source=…&key=…"` also runs `doPost` for real: ask before using it, and use a test key and a payload your handlers ignore.

## Testing

`node --test tests/gas-local.test.mjs` — the event object, one-time redirects, the reserved `c`/`sid` parameters, access and identity per manifest, versions versus saved code, the `google.script.run` and `scripts.run` contracts, the time limit, fresh globals per execution, saved data, triggers, fixtures, a generated app end to end, a real page in headless Chrome, and `live-check` run against the emulator.

## Common failures

| Symptom | Cause | Fix |
|---|---|---|
| `No appsscript.json in …` | Not a clasp folder | Point `--project` at the folder that holds `src/appsscript.json` (or `appsscript.json`) |
| The page asks you to sign in | Your browser has no emulator account yet, or the app's access excludes anonymous visitors | Open `/__gas/` once (signs you in as the owner) or pick an account |
| `Script function not found: x_` from a page | Functions ending in `_` are private | Call `api(action, payload)` and add a route |
| A page shows `null` data | A `Date` in the returned value | Return ISO strings (`toClientSafe_`) |
| Webhook `curl` shows "Sorry, the file you have requested does not exist" | `curl -X POST -L` re-POSTed to the redirect target | Drop `-X POST`; `-d` already makes it a POST |
| `Requested entity was not found` from `scripts.run` | No `executionApi` in the deployed version's manifest | Add it, then deploy a new version |
| Data from an old run is in the way | Saved emulator state | Dashboard → Reset all data, or `serve --fresh` |

## Limits

Not modelled: the real Sheets editor (the dashboard stands in for menus, sidebars and dialogs), OAuth consent and scopes, quotas other than the email counter, simultaneous executions and lock contention between people (use the sandbox in recipe 29), real Google services, the IFRAME sandbox (pages are served top-level, so check `target="_top"` links on `/dev`), latency and cold starts, Google's exact error and sign-in pages, each provider's handling of Google's redirect. The server listens on 127.0.0.1 only; to let a real provider reach a local app you would need a tunnel — test real providers against a real deployment instead.
