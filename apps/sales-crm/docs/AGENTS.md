# AKcelerateHQ Sales CRM — notes for AI agents & contributors

How to work on this product without breaking it. Read this, then [RULES.md](RULES.md), [CONTEXT.md](CONTEXT.md) (why it's built this way) and [MEMORY.md](MEMORY.md) (facts & lessons). To resume mid-stream, start from [CONTINUATION.md](CONTINUATION.md).

## What this is

AKcelerateHQ Sales CRM is a Google Apps Script web app generated from the kit (blueprint `crm`, scoped) and extended with a lead follow-up layer. Kit sources live at `../..` (repository root).

## Layout

```
apps/sales-crm/
  src/            # .gs backend + Page*.html frontend (this is what clasp pushes)
    Config.gs       APP block + kitModules_() registration
    Schemas.gs      tables & fields (Deals has nextFollowUp, lostReason)
    AppRoutes.gs    project routes (deals.*, tasks.move, sheet.selection)
    Followups.gs    FollowupsModule + leadFollowupReminders() trigger  ← the product layer
    Notifications.gs Db/Api/Auth/… (kit framework)
    Page*.html      screens (PagePipeline.html carries the follow-up UI)
  tests/          node --test fakes (app.test.mjs, followups.test.mjs)
  docs/           this folder
  app.json        the generator choices
  README.md       setup & deploy (customer-facing)
  CLAUDE.md       per-session rules
```

## Run the tests (do this before and after any change)

```powershell
cd apps/sales-crm
node --test "tests/*.test.mjs"
```

Node 22+ (this machine: Node 24.20.0, on PATH). No Google account needed — tests use in-memory fakes of SpreadsheetApp, LockService, MailApp, ScriptApp, etc. Current state: **29/29 pass** (2026-11-07; logic on fakes + 4 headless-browser tests).

## The four kinds of verification — and where AKcelerateHQ Sales CRM stands

| Kind | How | AKcelerateHQ Sales CRM status |
|---|---|---|
| Static | files load in any order; no unsafe HTML | covered indirectly by the load test |
| Local | logic on fakes (`node --test`) | **9 pass** |
| Browser | UI renders/interacts (CDP → `tests/lib/cdp.mjs`) | **follow-up flow verified** — `tests/localindex.test.mjs` drives create (with a follow-up date) + drawer save in headless Chrome against the real server code, and `tests/index.browser.test.mjs` the SPA's views and navigation; other interactions not exhaustively tested |
| Live | real deployment: auth, triggers, email, quotas | **not run** — needs a Google account |

Never let a green local run imply the browser or live kinds passed.

## How the follow-up feature is wired (so you don't duplicate it)

- `Deals.nextFollowUp` (date) + `Deals.lostReason` — Schemas.gs.
- `FollowupsModule` (Followups.gs) is registered in `kitModules_()` (Config.gs); that alone makes `Api.gs` serve its route (`followups.due`) and `Triggers.gs` install its daily trigger.
- Reminders call `NotificationsModule.notify(owner, 'followup', …)`; the `followup` event is defined in Notifications.gs (in-app + email per the owner's prefs).
- `PagePipeline.html` sets `nextFollowUp` in the new-deal form and the deal drawer, and defaults the owner to the signed-in user.

To change reminder timing, edit the `triggers` spec in Followups.gs (`atHour`) and re-run `installTriggers()`.

## Editing rules (short form — full list in RULES.md)

- Reuse the kit; don't reinvent. Keep the app separate from the kit.
- Server-side permissions and validation always; stable UUID ids; writes via `Db`.
- No fake data in real create/update paths. No secrets in code. New scopes/props → README.
- Ask before anything outward-facing (real email/WhatsApp, sharing, deletes).
- Smallest complete change; explain removals; report what's verified vs not.

## Checkpoints & hand-off

After each finished step update [CONTINUATION.md](CONTINUATION.md) (current state + next step) and note any durable fact/decision/lesson in [MEMORY.md](MEMORY.md) and the change in [CHANGES.md](CHANGES.md). Assume the next session has no memory of this one.

## Don't

- Don't edit kit templates at `../../templates/` while making product-specific changes here.
- Don't rewrite framework modules (Db/Api/Auth/Validate/Utils/WebApp/Triggers) to add a feature — add a module + schema + route instead. They are copies of `shared/kit/` at the repository root: a framework fix is made there and synced to every app (`npm run shared:sync`, [shared/README.md](../../../shared/README.md)).
- Don't mark anything "pilot-ready"/"works" without the matching verification kind.
- Don't add pages, scopes or integrations a user need doesn't demand.
