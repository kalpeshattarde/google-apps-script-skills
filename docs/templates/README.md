# Template apps: build, publish and share copyable business apps

**For:** anyone (person or AI model) who builds or publishes AKcelerateHQ template apps. It is written so that a session can start cold, do **one app**, and hand over.

A **template** is one of our apps published as a Google Sheet with the app's script bound to it, holding code only. Anyone with its link can **Make a copy** and get their own independent app, with their own data in their own Google account. Templates are free lead magnets for the business categories our leads are in. Each one is promoted with a keyword ("comment ORDERS") that is answered with its copy link.

## Where things live

| What | Where | In git? |
|---|---|---|
| App code | `apps/<app-id>/` (standard layout) | yes |
| Category folders, app → category, guide text, DM keyword, backlog | [deployment/templates/catalog.json](../../deployment/templates/catalog.json) | yes (no IDs) |
| Publish tool | [deployment/scripts/publish-template.mjs](../../deployment/scripts/publish-template.mjs); tests in `tools/tests/publish-template.test.mjs` | yes |
| Drive folder, Sheet, script and guide IDs | `deployment/templates/deployments/registry.json` | **no** (git-ignored; the repository is public) |
| Published templates | Drive of the TEMPLATE account (`templates@example.com`): `AKcelerateHQ Workspace/04 Template/<NN category>/<app title>/`. "04 Template" is public (anyone with the link can view); the other environment folders are private ([deployment/README.md](../../deployment/README.md#google-drive-folders-by-environment-template-account)) | — |
| Copy links, posts, reel scripts, screenshots | `../AKcelerateHQ-Template-Apps/` (optional external export folder, outside this repository) | no |
| Product tour videos and plans | `../AKcelerateHQ-Content/07 Product Tours/<NN App Name>/` (optional external media folder, excluded from this open-source repo) | no |

If the registry is lost (new PC), `push` finds the folders again by a private marker. Sheets that are not in the registry are re-created, though, and those get new links. Keep a copy of `registry.json` with the other private files, and regenerate the link list with `links --out`.

## The owner's decision (2026-11-12): publish as Preview before live verification

The architecture says templates come from approved releases (decision #12, enforced by `npm run validate`, and blockers stop `--publish`). The owner asked to start publishing templates now. So:

- `push <id> --preview` publishes an app whose `template.blockers` are not cleared. The registry records it as `channel: preview`, its setup guide says "Preview", and its manifest TEMPLATE entry is `deployed` with a note.
- A template is promoted when someone makes a real copy and its setup works once (the 5-minute check in "Promote a preview" below). Then its "never deployed" blocker is removed and it is pushed again without `--preview`.
- Code-only rules still hold: never run setup or write data in a template; `validate templates secrets` must pass before any push.

## Publish an app (one command each)

From the repository root, with clasp logged in as the template publishing account (`npx -y @google/clasp@3.4.1 login`):

```bash
node deployment/scripts/publish-template.mjs plan  <id> --preview   # checks only: blockers, files, folder path
node deployment/scripts/publish-template.mjs push  <id> --preview   # create/update the Sheet, script, guide (private)
node deployment/scripts/publish-template.mjs share <id>             # Sheet + app folder: anyone with the link can view/copy
node deployment/scripts/publish-template.mjs status                 # signed-out check of every copy link
node deployment/scripts/publish-template.mjs root --share           # the whole "04 Template" folder: anyone with the link can view (--off: private)
node deployment/scripts/publish-template.mjs links --out ../AKcelerateHQ-Template-Apps   # TEMPLATE-LINKS.md + .csv
node tools/build-template-showcase.mjs                             # responsive SPA showcase with search, copy links & reels at ../AKcelerateHQ-Template-Apps/index.html
```

- `push` refuses: an app not in the catalog; an app with an open blocker (unless `--preview`); a repository that fails `validate templates secrets`; uncommitted changes in the app folder (unless `--allow-dirty`, which records `<sha>+dirty`); a clasp login that is not the template account.
- `push` again = update. It uses the same Sheet, the same script and the same link, and refreshes the "Start here" tab and the guide. Copies made earlier keep their old code.
- An app built elsewhere, or one with its own deploy tool (Password Locker): `adopt <id> --sheet <spreadsheetId>` moves its template into the folders. Its links don't change. Its code is updated by its own tool.
- Then set the app's `environments.template` in [apps.json](../../deployment/manifests/apps.json) to `"status": "deployed"` with a note. The tool does not rewrite the hand-formatted manifest.

**How it works:**
- It uses clasp's saved login (scopes `drive.file`, `script.projects`), so it can only touch files it created.
- It creates folders with a private marker, the Sheet by importing a "Start here" CSV, the script with the Apps Script API (`parentId` = the Sheet), and the guide as a Google Doc imported from HTML.
- An app listed in more than one category gets a shortcut to its folder in the other category folders.
- Checked on Google on 2026-11-12:
  - re-importing the "Start here" tab keeps the bound script and the sharing;
  - the signed-out check tells shared templates from private ones.

## Promote a preview (5 minutes, needs a second Google account)

1. Open the copy link → Make a copy.
2. Reload the copy → the app's menu → **⚡ Set up the app** → allow access (*Advanced → Go to … (unsafe)*). It sets up the sheets, makes you admin, turns on the app's automations (one hourly trigger) and opens the app (since 2026-11-19; a copy also sets itself up when first opened, see [shared/README.md](../../shared/README.md#automatic-setup-every-kit-app)). Choose which automations run, and when, under **⚡** at the top of the app; the same window explains Google's daily limits.
3. Menu → **Open app in dialog**. Load sample data, do one main action.
4. If it works: remove the app's "never deployed" blocker in `apps.json`, set `environments.template.status` to `verified`, then `push <id>` without `--preview`, and record it in the app's `docs/CHANGES.md`. If it fails, note what failed in the app's `docs/CONTINUATION.md` and fix it first.

## Business Edition: the paid copy sold on Gumroad (since 2026-11-19)

A second, private copy of an app, sold through Gumroad ([docs/gumroad/GUMROAD_PLAN.md](../gumroad/GUMROAD_PLAN.md)). It holds the version that passed the check on a real copy, and its copy link is the product. The free template of the same app stays as it is.

```bash
node deployment/scripts/publish-template.mjs plan  <id> --edition        # checks only
node deployment/scripts/publish-template.mjs push  <id> --edition        # its Sheet, script and guide (private)
node deployment/scripts/publish-template.mjs share <id> --edition        # its Sheet and guide: anyone with the link (--off: private)
node deployment/scripts/publish-template.mjs links --edition             # prints the paid links (private)
```

- **The gate:** the product is in [deployment/gumroad/products.json](../../deployment/gumroad/products.json) and its `checked` is `{ "date", "version" }` for the app's current version: the record of the 5-minute check above ("Promote a preview"), written when the owner says "promote `<app>` to verified". `push --edition` refuses anything else, and `--allow-dirty` (buyers get committed code only). The free template's blockers are not the gate. After a release, the edition keeps the checked version until the new one is checked (validate warns meanwhile).
- **Where:** its own root folder `catalog.json` → `edition.driveRoot` ("08 Business Edition"), private, then `<app title>/` with the Sheet `<app title> (Business Edition)` and its setup guide. Never put it inside "04 Template": anything there becomes public when the root is shared. `push --edition` and `root --share` refuse while it is there (they follow the folders this tool made; a folder you made yourself between them hides the link, so keep it simply outside).
- **Sharing:** `share --edition` opens the Sheet and the guide (the buyer's two links), never a folder.
- **The words** the buyer reads (licence, support, updates) are in `catalog.json` → `edition`. They are the plan's ideas until the owner decides the terms.
- **Links:** `links --out <folder>` writes the paid links to their own file, `BUSINESS-EDITION-LINKS (PRIVATE).md`, never into TEMPLATE-LINKS. Put each one only in its Gumroad product's content: never in a post, a DM, a template or a repository.
- Tests: `tools/tests/publish-template.test.mjs` (the Business Edition tests). Not yet run against Google.

## Build the next template app (all 29 kit apps published as Preview)

**2026-11-15:** all 29 kit apps that are templates are published as Preview on the template account (19 updated to new versions with the 2026-11-15 fixes and features, 10 published for the first time: #23–#32), plus the three adopted templates (Password Locker, Invoice Generator, Expense Tracker): 32 copy links, every one checked signed out (`node deployment/scripts/publish-template.mjs status`). Each pushed script was read back and is identical to its `src/`. All 2026-11-15 work was committed in `e81847d` and the deployment registry records the clean commit (`commit: 'e81847d'`). **2026-11-16:** all 29 updated again from the clean commit `ab58e02` (the trade rules and boards of 2026-11-15/16), with the same links; each read back identical, and all 32 links checked signed out. Password Locker's template code is v1.3.2 (its own `tools/deploy.mjs template`). The Drive itself is **not** organised yet: the "AKcelerateHQ Drive Organiser" was pushed on 2026-11-12 but never run (see [deployment/README.md](../../deployment/README.md#google-drive-folders-by-environment-template-account)); its plan still matches the Drive and its simulation passes, and the owner runs it (`step1_preview`, then `step2_move`). Earlier: all 22 portfolio apps were published as Preview on 2026-11-13. Optional marketing content packs can be generated to an external folder `../AKcelerateHQ-Template-Apps/Apps/`. The active focus is now real-copy verification testing on a clean Google account before promoting templates to verified releases.

**Audit 2026-11-14 (read before building or fixing one):** apps #14–#26 were built quickly and repeated the same faults. The framework-level ones are fixed in every app and now checked by `tools/tests/kit-apps.test.mjs` (missing framework tables, a `kitModules_()` that did not return modules, sample phones and e-mails that could reach real people, unprotected tables). What is left is listed per app under "Known issues" in each app's `docs/CONTINUATION.md`: product copies of framework functions (`installTriggers`, `onOpen`…), daily digests that are not scheduled or only write a log line, and an "AKcelerateHQ …" business name hard-coded in customer messages. Each published Preview needs a push after its fixes (owner's go-ahead): done 2026-11-15 for every kit template, after the 2026-11-15 fixes (sign-in, settings, digests, white-label names) and features (in-app inbox, business settings). **AKcelerateHQ Packers & Movers Dispatch Tracker** (`apps/logistics-dispatch-tracker/`, v0.2.0) was rebuilt as the reference for a fixed app: rules in one module, every table internal, a scheduled digest that notifies people, the office name from settings, and a page built on the shared theme.

AKcelerateHQ Order Manager (`apps/order-manager/`) is the worked example. Copy its shape, not its business logic:

1. **Generate** with the kit: `node tools/create-app.mjs --blueprint <bp> --name "<Brand> <Name>" --currency INR --locale en-IN --timezone Asia/Kolkata --out apps/<id>`.
2. **Consolidate** into the repository's 2-file layout: `src/Code.gs` (one `// MODULE: X.gs` section per module) + `src/Index.html` (single-page app) + `src/appsscript.json`.
   - The framework sections come from `shared/kit/core/`. The generator's copies come from a different kit version: its `setupDatabase` calls `pinAppIds_()`, which `shared/` does not have.
   - Base the Config, Schemas and AppRoutes sections on a consolidated sibling app (Order Manager), then add `"shared/kit/core/"` and `"shared/ui/"` to `sharedPaths` and run `npm run shared:sync`.
   - Keep from the sibling, unchanged: `kitModules_()` (it must return the module **objects**: Api.gs serves `settings.*`, `users.*`, `notifications.*` from them), and the five framework tables `Users`, `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`.
   - Never declare a framework function again in product code (`installTriggers`, `onOpen`, `requireOwnerOrAdmin_`…): the last declaration wins and replaces the shared one. Schedule a job by giving the feature module `triggers: [{ handler: 'xDailyDigest', type: 'daily', atHour: 8 }]` and a public `function xDailyDigest()`; the shared `installTriggers` installs it.
   - Build the page on the shared theme's class names (see [shared/README.md](../../shared/README.md)); the Dispatch Tracker page is the full example.
   - Give it the identity of its kind of business (one `shared/ui/skins/<name>.css` in `sharedPaths`) and one view that only this kind of business has, built from its own data (the Dispatch Tracker's road board: a lane per truck, flagged when the driver has gone quiet). The same skeleton with a new colour is not a new app.
3. **Build the product layer** as one feature module (like `Orders.gs`), with these rules:
   - business rules on the server;
   - internal tables for anything that must stay consistent;
   - stock and money changes inside `Db.withLock_`;
   - `requireOwnerOrAdmin_()` on the menu and editor functions;
   - store or business name from Store settings (never hard-coded: many businesses copy the template);
   - sample data that cannot reach a real person (Order Manager uses +91 55… phones and @example.com; never a real-format mobile number or a real company or webmail domain);
   - a daily digest only if it really notifies someone (`NotificationsModule.notify`), and a claim in the docs only for what a test shows.
4. **Test:**
   - the kit smoke tests (`app.test.mjs`);
   - feature tests on the fakes;
   - a headless-Chrome test of the real `Index.html`;
   - `localindex.test.mjs` (run `node tools/build-localindex.mjs <id>` first).
   - Then register the app in `apps.json` (all four environments, secret names only) and in the three workflow app lists. Then `npm run validate` and `npm test` must be green.
5. **Publish:** add the app to `catalog.json` → `templates` (move it out of `backlog`), then plan → push --preview → share → manifest note → links.
6. **Content:** in `../AKcelerateHQ-Template-Apps/Apps/NN <Name>/`, write `REEL_SCRIPTS.md` (3 × 60 s, English and Hinglish), `SOCIAL_MEDIA_KIT.md` (captions, LinkedIn, X, YouTube, carousel, DM reply with the menu steps), and `screenshots/` from the app's `localindex.html` (desktop + mobile).
7. **Hand over:**
   - update the app's `docs/` (PRD, CHANGES, CONTEXT, CONTINUATION, MEMORY) and [docs/CONTINUATION.md](../CONTINUATION.md);
   - update `../AKcelerateHQ-Template-Apps/README.md` (status table) and `HANDOFF.md`.

**Definition of done for one app:**
- tests green, including `tools/tests/kit-apps.test.mjs` and `tools/tests/injection.browser.test.mjs` (typed text never runs as code; `npm run test:tools`);
- `validate` 0 errors;
- the template pushed and shared, its signed-out status ✓;
- the links file regenerated;
- the content pack written;
- hand-off docs updated.

Report what was **not** verified: a live copy, real e-mail, real WhatsApp.

## Working with several AI models

Sessions may run on different models (Claude, Gemini, Codex and others) to spread the cost. To keep them from colliding:

- **One app per session**, end to end, using the steps above. Do not start a second app while the first has failing tests.
- **Read before writing:**
  - [AGENTS.md](../../AGENTS.md), [docs/RULES.md](../RULES.md), [docs/CODE.md](../CODE.md);
  - this file;
  - the app's own `AGENTS.md` and `docs/CONTINUATION.md`.
- **Keep kit templates vs shared framework cleanly separated:** do not bypass `shared/` when editing consolidated apps (`npm run shared:sync`).
- **Never commit:** IDs, links, `registry.json` or lead data. Copy links go only to `../AKcelerateHQ-Template-Apps/`.
- **Commit only when the owner asks.** Work on `develop`.
- **Escaping:** Bash heredocs and `node -e` strings eat backslashes in regexes. Write regex-heavy code with a file-writing tool and re-read the line.
- **Report honestly:** which commands ran and their results, and which of static/local/browser/live was verified.
