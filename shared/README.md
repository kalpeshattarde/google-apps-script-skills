# Shared code (`shared/`)

**For:** anyone who changes the AKcelerateHQ apps, including people new to this repository. Plain words first; details at the end.

## Quick start

**To change shared code** (for example a fix to how apps save to the Google Sheet):

1. Edit the module here, in `shared/kit/core/` or `shared/kit/optional/`. Never in an app's `src/Code.gs`.
2. Copy the change into every app that uses it:
   ```bash
   npm run shared:sync
   ```
   This also rebuilds those apps' local previews (`localindex.html`).
3. Run every app's tests:
   ```bash
   npm run test:apps
   ```
4. Write one line in [CHANGES.md](CHANGES.md): the date, the module and why.

**If you edited a shared module inside an app by mistake, or on purpose to try something:**

```bash
npm run shared:check                        # shows which copies differ from shared/
npm run shared:sync                         # undo: put the shared version back
npm run shared:sync -- --from sales-crm     # keep: make sales-crm's edited copy the shared version for every app
```

## What this is, in plain words

Six of our apps are built on the same foundation:
- AKcelerateHQ Sales CRM
- Appointment Booking
- Invoice Manager
- Coaching Academy Manager
- Inventory Manager
- Marketing Planner

That foundation is the code that saves records in the Google Sheet, checks who is signed in, sends e-mail and writes logs. It used to be copied into each app separately, so every fix had to be made six times, and the copies slowly drifted apart.

Now there is **one copy, here**. The apps still contain the code, because Google Apps Script only runs code that is inside each project. Each app must also be deployable on its own, into a client's Google account. So every app keeps a full copy, and two tools keep the copies identical:

- `npm run shared:sync` writes the shared version into every app.
- `npm run validate` fails if any app's copy differs from the shared version. It also runs on GitHub for every push.

```mermaid
flowchart LR
  S["shared/kit/core/Db.gs<br/>(the one copy you edit)"] -->|npm run shared:sync| A1["apps/sales-crm/src/Code.gs"]
  S -->|npm run shared:sync| A2["apps/invoice-manager/src/Code.gs"]
  S -->|...| A3["the other kit apps"]
  A1 -->|release + clasp push| G1["Sales CRM's Google project"]
  A2 -->|release + clasp push| G2["Invoice Manager's Google project"]
```

**Client projects are not updated automatically.** A shared change reaches a client only when you release a new version of that app and update that client. This is the normal selective-update path in [docs/deployment/](../docs/deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md).

## What is shared

| Module | What it does | Area | Used by |
|---|---|---|---|
| `core/Db.gs` | Saves and reads records in the Google Sheet (tables, locks, safe writes) | Sheets | all six |
| `core/Auth.gs` | Who is signed in and what their role allows | Security | all six |
| `core/Accounts.gs` | Sign-in with a login ID and password, for people without Google sign-in | Security | all six |
| `core/Validate.gs` | Checks every input against the table rules before saving | Security | all six |
| `core/Api.gs` | The single entry point for every request from the app's page | Web app | all six |
| `core/WebApp.gs` | Serves the page; the spreadsheet menu and dialog | Web app | all six |
| `core/Log.gs` | Logging, for finding problems later | Logging | all six |
| `core/Triggers.gs` | Scheduled jobs (daily reminders and the like), installed once | Automation | all six |
| `core/Messaging.gs` | Sends e-mail (through Google's MailApp, with daily-quota limits and safe templates) and WhatsApp messages where that is set up | E-mail | all six |
| `core/Notifications.gs` | The in-app inbox and each person's notification preferences | E-mail | all six |
| `core/Branding.gs` | Company name, logo and colours on pages, e-mails and documents | Utilities | all six |
| `core/People.gs` | Users and roles (the admin screens) | Utilities | all six |
| `core/Settings.gs` | Admin settings and write-only secrets | Utilities | all six |
| `core/Utils.gs` | Small helpers every module uses | Utilities | all six |
| `optional/Jobs.gs` | Long jobs split into parts, so they survive Google's 6-minute limit | Automation | Invoice Manager, Coaching Academy Manager |
| `optional/Payments.gs` | Payment and instalment tracking | Utilities | Invoice Manager, Coaching Academy Manager |
| `ui/theme.css` | **The look**: gradient sidebar, KPI tiles, cards, buttons, hero banner, tables, forms, modals, light and dark. Every colour comes from the app's brand colour | Page | every kit app that lists `shared/ui/` |
| `ui/inbox.js` | **The in-app inbox**: a bell in the page header with the signed-in person's notifications (unread count, unread/all, mark read, follows a notification's link) | Page | every kit app that lists `shared/ui/` |
| `ui/settings.js` | **Business settings** (admins): the business's name as customers see it, address, tax ID, support e-mail, e-mail sender name, reply-to, brand colour | Page | every kit app that lists `shared/ui/`, except pages with their own settings screen |
| `ui/skins/*.css` | **Identities**: one look per kind of business (a dispatch office, a clinic, a law chamber…), on top of the theme. 17 of them; the list is below | Page | every kit app lists exactly one |

**The look (`ui/theme.css`)** is copied into each app's `src/Index.html` as a marked block (`<!-- SHARED: ui/theme.css … -->`), just before the end of the page's head, so it wins over the page's own styles. A page gets the full look by using the class names the theme styles (the Dispatch Tracker and Order Manager pages are good examples): `app-sidebar`, `nav-item`, `top-header`, `kpis` / `kpi` / `kpi-label` / `kpi-value`, `card`, `hero-banner`, `btn` / `btn-primary`, `tabs` / `tab`, `badge`, `notice-info` / `notice-warn`, `modal-backdrop` / `modal`. Mark a warning tile with `kpi alert`; set `data-theme="dark"` on the html element for dark mode. Never write an angle bracket in `theme.css`, not even in a comment (the preview builder looks for tags in the page; a test enforces it).

**The inbox (`ui/inbox.js`)** is copied into each app's `src/Index.html` as a marked `<script id="akc-inbox">` block just before the end of the body (`.js` files in `shared/ui/` are page scripts; the sync and `npm run validate` treat them like the theme). It needs no markup in the page: it joins the first header it finds (`.top-header`, `.app-header`, `.topbar`, `header.top`, `.top`, `header`; inside `.top-right` / `.header-actions` when the header has one), or floats top-right, and opens its panel as a fixed layer attached to the body. It calls only `notifications.list` and `notifications.markRead` through the page's `google.script.run` `api()`, so every call keeps its role check, and stays hidden for a visitor without a role. A notification link `#view` opens that view by clicking the page's own `[data-view]`, `[data-page]` or `[data-tab]` element. The gear in the panel opens each person's delivery preferences (in app / e-mail per event, through `notifications.prefs.get` and `.save`); WhatsApp is not offered because the server does not send by WhatsApp. `window.AKC_INBOX` (`open`, `close`, `refresh`, `status`) is there for tests and pages. Same rule as the theme: no less-than character anywhere in the file, and server text only through `textContent` (tests in `tools/tests/shared.test.mjs` and `tools/tests/inbox.browser.test.mjs`).

**Business settings (`ui/settings.js`)** is a page script like the inbox: a button just before the bell, for admins only (the role comes from the boot data, or `session.get` on a page without it), opening a dialog over the page. It reads and writes the shared Settings module (`settings.get`, `settings.save`: admin-only, validated on the server, stored in Script Properties), shows the server's message under the field it concerns, and sends only the fields the admin changed, so a default from the code (the app's name, the brand colour) is never frozen into a property. Until a business name is saved the server answers with the app's name; the form shows that as empty, so nobody saves the app's name as the business's. `businessName_()` (Branding.gs), the e-mail sender (Messaging.gs) and documents use the values at once; a new brand colour shows after a reload. A page with its own screen for these settings turns the button off with `<body … data-akc-settings="off">` (Agency, Compliance, Enquiry, Dispatch, Order Manager and Property do). Tests: `tools/tests/settings.browser.test.mjs`.

**Identities (`ui/skins/`): each kind of business gets its own look.** The theme gives every app the same quality: contrast, dark mode, spacing, focus rings. On its own it also made every app look the same (the owner asked, on 2026-11-14, "why is every app looking the same as every other app?"). So each kit app also lists one *identity*: a second stylesheet, written into the page right after the theme, that gives it the shapes, lettering and small details of its trade. Colours still come from the app's brand colour (and its second colour, `--accent`, where it has one), so a business that sets its own colour keeps a page that looks like its kind of business.

| Identity | What it looks like | For | Used by |
|---|---|---|---|
| `highway` | Asphalt sidebar with lane markings, a double yellow line under the header, KPI tiles shaped like roadside milestones, signage lettering | Transport, dispatch, fleets | Packers & Movers Dispatch Tracker |
| `clinic` | White sidebar with pill-shaped items, soft pastel "vitals" tiles with a small medical cross, pill buttons, a light banner | Clinics, OPD practices, appointment desks | Clinic & Patient Appointment Manager; Appointment Booking |
| `court` | Parchment page, a dark header ruled in gold, index tabs, docket tiles with a double rule and serif figures, stamp-like status labels | Advocates, law chambers | Legal Practice & Case Hearing Manager |
| `ledger` | Ruled paper, a paper sidebar with a red double margin, the KPI figures joined into one ruled summary strip in fixed-width type, green-bar rows | Accountants, tax practices, invoicing, insurance | Invoice Manager; CA Practice & Compliance Tracker; Insurance Policy & Renewal Manager |
| `workshop` | A carbon-black header with a yellow-and-black hazard stripe, riveted gauge-plate tiles with amber read-outs, steel-edged cards | Garages, hire yards, field staff | Auto Garage & Service Workshop Manager; Equipment & Tool Rental Tracker; Security Guard & Facility Staffing Manager |
| `arena` | Black and one loud colour, slant-cut tiles with heavy slanted figures, speed stripes, skewed buttons | Gyms, fitness studios | Gym & Studio Membership Manager |
| `atelier` | Ivory paper, a velvet sidebar with a gold hairline, tiles like velvet trays in a double gold frame, engraved serif figures, gold buttons | Jewellers, made-to-order luxury | Custom Jewellery & Made-to-Order Studio Manager |
| `festive` | Cream page with a fine dotted pattern, a maroon sidebar with a marigold garland, tiles under scalloped awnings, serif figures | Caterers, banquet halls | Banquet & Catering Event Manager |
| `darkroom` | Film-black bar and tabs, a pale backdrop under one soft light, tiles like 35 mm film frames with sprocket holes | Photographers, studios | Photography & Studio Shoot Manager |
| `blueprint` | Graph-paper page, a blueprint-blue sidebar with a grid, tiles drawn like title-block cells with a hard offset shadow, fixed-width captions | Construction, interiors, solar installers | Construction Measurement & Subcontractor Billing Tracker; Interior Project & Payment Tracker; Solar EPC Installation & AMC Maintenance Tracker |
| `boarding` | A night-sky sidebar with a few stars, tiles cut like boarding passes (colour band, notches, a tear line), gate-display captions | Travel agencies, tour operators | Travel Enquiry & Booking Tracker |
| `rose` | Blush page, frosted-glass cards and tiles with a petal of colour, thin elegant figures, gradient pill buttons | Salons, spas | Salon & Spa Appointment Manager |
| `pipeline` | Clean white sidebar with a coloured rail, KPI tiles shaped as the arrows of a pipeline, each stage a shade deeper | Sales teams, enquiry desks, recruiters | Sales CRM; Enquiry & Quote Tracker; Recruitment Pipeline |
| `estate` | Warm sand page, tiles cut as little gabled houses with a coloured roof, slab-serif titles | Property agents, landlords, workspaces | Property Lead & Site Visit Tracker; Rental Property & Tenant Lease Manager; Coworking Space & Flexible Desk Booking Manager |
| `parcel` | Kraft-paper page, a cardboard sidebar with a black stencil label, tiles printed like shipping labels with a barcode | Online stores, stock rooms | Order Manager; Inventory Manager |
| `campus` | Ruled notebook page, a chalkboard sidebar in a wooden frame, slate tiles with chalk figures, pencil-yellow rules | Coaching centres, tuition classes | Coaching Academy Manager |
| `creative` | A vivid gradient sidebar, KPI cards pinned slightly askew inside a multi-colour border, very heavy figures | Marketing and creative agencies | Agency Client & Retainer Manager; Marketing Planner |

- **Give an app its identity:** list exactly one file in its `sharedPaths`, then run `npm run shared:sync`. A folder entry such as `"shared/ui/"` never includes the `skins/` folder, so the identity is always named on its own: `"shared/ui/", "shared/ui/skins/clinic.css"`. The sync writes it after the theme, whatever the order in the list.
- **Switch:** replace that entry and sync. The old block is removed.
- **Make a new one:** copy the closest identity. Keep the first comment's form, `Identity: NAME (the businesses it is for)` (a test checks it). Change the tokens first (`--ak-font-display`, `--ak-side-fg`, `--ak-tile-ink`, `--ak-tile-label`, `--ak-tile-foot`, `--ak-tile-radius`, `--ak-radius`, `--ak-bg`), then the shapes. The theme's rules apply: no angle bracket anywhere, nothing loaded from outside the page, colours from `--primary` (and `--accent`), white text only on colours dark enough to read. Look at it in light mode, dark mode and at phone width before an app uses it.
- **What `npm run validate` checks:** it fails when an app lists two identities, when an identity sits above the theme, when a page holds a second, hand-pasted copy of a shared block (that copy is never updated), or when a page's own `<style>` comes after the shared look (its rules would win). It notes a kit app that has no identity. Tests: `tools/tests/shared.test.mjs`.

**Each app keeps its own:**
- `Config` section: its name, menu label, its own pages (`PAGES`) and settings;
- `Schemas`: its tables;
- `AppRoutes`: its server actions;
- `KitPages`;
- its feature modules (for example Sales CRM's `Followups`);
- its `Index.html` page.

**Not on this foundation:** AKcelerateHQ Password Locker and Cold Email Engine have their own designs and use nothing from here.

## Automatic setup (every kit app)

**In plain words:** a new copy of an app sets itself up the first time its owner opens it, and after an update the app adds the new sheets and columns it needs by itself. Nobody has to remember "Set up database sheets".

| When | What happens | Who becomes admin |
|---|---|---|
| A copy nobody has set up is opened (web app or "Open app in dialog") | Every sheet and column the app needs is created | The person who opened it, only if they are the account the script runs as (the owner in an "execute as me" web app; the person who clicked, in the spreadsheet). A web-app visitor never does |
| The first request after an update that needs new sheets or columns | They are added (columns at the end of the header row) | Nobody new |
| Menu **⚡ Set up the app** (owner or admin) | The sheets, the first admin, the hourly trigger that runs the automations (below), then the app opens | As above |

- **Only additions:** it never removes, renames, reorders or rewrites a column and never touches a row of data (`Db.ensureSchema_`). New columns get the kit's format for their type (text ids and phones, dates, money, lists, checkboxes).
- **Option:** Script Property `AUTO_SETUP` = `off` (Extensions → Apps Script → Project Settings → Script properties) turns the automatic part off; the menu items still work.
- **Cost:** one Script Property read per request; the work happens once per code version (`AUTO_SETUP_SCHEMA` holds a fingerprint of `SCHEMAS`).
- **Code:** `autoSetup_`, `autoSetupRepair_`, `setupApp` in `core/WebApp.gs`; `Db.ensureSchema_` and the repair in `Db.table_` in `core/Db.gs`. Tests: `tools/tests/autosetup.test.mjs`. The manual items (Set up database sheets, Install triggers) stay on the menu.

## Automations (every kit app)

**In plain words:** each app does some work by itself for its trade: a morning briefing, tomorrow's appointments, leases ending, fees to collect, papers expiring. An admin opens **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations) to turn each one on or off, choose its day and hour, run it now and see its last run. The same window explains Google's limits and how the app stays within them.

**How they run:** all of them inside **one hourly trigger**, `runAutomations`. Google allows 20 triggers per person per app; an app now uses 1 (plus `runJobs`/`processInbox` where those optional modules are in it), however many automations it has. Each hourly check runs what is due:

| Schedule | Due |
|---|---|
| `daily` | once a day, at the first check at or after its hour |
| `weekly` (`day` 1 = Monday … 7 = Sunday) | on its weekday, at or after its hour |
| `monthly` (`day` 1–28) | on its day of the month, at or after its hour |
| `hourly` | at every check |

- **Limits it respects:** no automation starts after 4 of the 6 minutes Google allows a run (the rest run at the next check); when this app's trigger time for the day nears 90 minutes (the free-account allowance, shared with every script of the account), automations wait until tomorrow and housekeeping still runs; a failed run is tried again at the next checks, 3 times in all, then every admin gets a notification (event `jobFailed`). Times are a window: Google picks the minute of each hourly check.
- **Off switches:** each automation (Script Property `AUTOMATION_<id>`: `{on, hour, day}`); all of them but housekeeping (`AUTOMATIONS` = `off`, the panel's **Pause all**; the trigger stays, for housekeeping). Automations that send messages to customers (`audience: 'customers'`) are off until an admin turns them on, except the reminders apps already sent before automations existed (Appointment Booking, Invoice Manager), which stay on.
- **Declaring them:** a product lists its own in `APP_AUTOMATIONS` (its section `AppAutomations.gs`, like `APP_ROUTES`); a feature module may have `automations` too. Each: `{ id, title, description, schedule, hour, day, audience: 'team' | 'customers' | 'data', on, and one of run / handler / watch }`.
  - `run: function () { … return 'what happened' }`: one job (e.g. Tenant Lease's "Raise this month's rent", Logistics' "Vehicle papers and licences expiring").
  - `handler: 'publicFunctionName'`: an existing job (every app's morning briefing).
  - `watch: { table, date, from, to, where, not, filter, line, one, many, kind }`: the records whose date falls in a window around today (`from`/`to` in days, both included), sent to the team as one notification at most once a day (`deliverDailyDigest_`). Values compare as text, ignoring case; dates may be Date cells, `"2026-11-19"` or ISO date-times.
  - Helpers for `line` and `run`: `Automations.dayText_(day, days)` ("25 Nov (in 6 days)"), `niceDay_`, `inDays_`, `timeOf_`, `money_`, `lookup_(table, id, field)`, `dayOf_`, `diffDays_`, `now_()`, `tell_(key, title, lines)`.
  - A module's older daily or weekly `triggers` entry still works: it runs inside `runAutomations` as an automation (unless one names its handler), and `Set up the app` removes the old trigger of its own.
- **Code:** `Automations`, `runAutomations` and `Triggers.triggerSpecs_` in `core/Triggers.gs`; routes `automations.list`, `.save`, `.run`, `.scheduler` (admin) in `core/Api.gs`; the panel `ui/automations.js` (and the `AKC_SETTINGS_LINKS` hook in `ui/settings.js`). Tests: `tools/tests/automations.test.mjs` (every app's automations on its sample data, due times, limits, admin-only routes) and `tools/tests/automations.browser.test.mjs`.

## How an app says what it uses

In [deployment/manifests/apps.json](../deployment/manifests/apps.json), each app's `sharedPaths` lists what it uses:

```json
"sharedPaths": ["tools/build-localindex.mjs", "tools/localindex/", "shared/kit/core/", "shared/ui/", "shared/ui/skins/ledger.css", "shared/kit/optional/Jobs.gs"]
```

- A folder (`shared/kit/core/`) means every module in it.
- The same list tells GitHub which apps to test when a shared file changes ([changed-apps](../tools/validate/changed-apps.mjs)).

Inside an app, each shared module is either:
- a section of `src/Code.gs` between its `// MODULE: Db.gs` banner lines (our two-file apps), or
- a file `src/Db.gs` (apps with one file per module).

The tools handle both.

## Rules

1. **Edit shared modules only in `shared/`.** The check fails on a copy edited inside an app.
2. **Something only one app needs goes in that app,** in its `Config` section or its own module, not in `shared/`. If shared code must call into the app, add a small optional hook. Example: Invoice Manager defines `extendPageTemplate_()`, which `WebApp.gs` calls only if it exists.
3. **After a change:** sync, run every app's tests, write it in [CHANGES.md](CHANGES.md), and update each affected app's own `docs/CHANGES.md` when that app is next released. Each app keeps its own version number.
4. **No client code, client data or secrets** in `shared/`.

## Starting a new app on this foundation

1. Generate it with the kit as usual ([AGENTS.md](../AGENTS.md)).
2. Add `"shared/kit/core/"` to its `sharedPaths`. Add `shared/kit/optional/...` too if it has those modules.
3. Run `npm run shared:sync`. This replaces the kit's framework copies, which lack the fixes made here since (security and date fixes), with the current shared versions.
4. Run its tests.

## Common problems

| Message | What it means | Fix |
|---|---|---|
| `its Db module differs from shared/kit/core/Db.gs` | Someone edited that app's copy | Undo with `npm run shared:sync`, or keep it for everyone with `npm run shared:sync -- --from <app>` |
| `Other apps have edits of their own` | Two apps were edited separately; syncing would lose one | Decide which edit to keep. Promote it with `--from`, then sync |
| `uses shared/... but has neither src/X.gs nor a "// MODULE: X.gs" section` | The app lists a module it does not contain | Remove that entry from its `sharedPaths`, or add the module |
| `has its own X module, but shared/... is a shared module` | The app has a private copy that would miss shared fixes | List it in `sharedPaths` (then sync), or rename the app's module |
| `localindex.html is stale` (a test fails) | The preview was not rebuilt | `node tools/build-localindex.mjs <app>` (the sync does this unless you add `--no-preview`) |

## Where this came from

`shared/` was created on 2026-11-07 from the apps' own copies. They were identical in every app: the kit's v1.5.0 framework plus our fixes since then. `WebApp.gs` and `Notifications.gs` needed small changes first; [CHANGES.md](CHANGES.md) lists them.

The kit templates (`templates/` and `skills/` in this unified repository) are the original source for generated apps. Fixes made in `shared/` apply to all registered apps when synced via `npm run shared:sync`.
