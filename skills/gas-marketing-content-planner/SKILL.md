---
name: gas-marketing-content-planner
description: Marketing content planner in Google Apps Script - a content calendar with statuses (Idea, Draft, Approved, Published), a leads-by-source rollup and campaign budget with cost per lead, all tracked in Sheets. Use for editorial calendars, channel planning and spend-versus-leads views; it tracks, it does not publish to social platforms or attribute conversions.
---

# Marketing content planner (`gas-marketing-content-planner`)

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file.

A small team wants one place to plan posts and emails, get them approved, mark them published and see which source brings leads next to what each campaign cost. This skill builds that in Apps Script on top of the kit's Campaigns, Analytics and approvals pieces. It is modelled on the sister portfolio's Marketing Planner (AKcelerateHQ product #6), whose spec is honest about the limits below; keep that honesty in anything you build.

## 1. What this is, and what it is not

| Builds | Does not build, and says so in the UI |
|---|---|
| A content calendar: items with channel, owner, publish date and a status pipeline Idea → Draft → Approved → Published | Publishing to Instagram, Facebook, LinkedIn, X or any ad platform. Each needs that platform's API, app review and tokens; Apps Script cannot keep the long-lived sessions some of them need. Publishing is a manual step the planner records. |
| A leads-by-source rollup from the `source` field on `Customers` (or `Deals`) | Attribution. A source tag is what the lead or the form said; it is **correlation, labelled as such**, not a pixel, not a conversion path. |
| Campaign budget and spend by month with **cost per lead** = spend ÷ leads tagged with that campaign's source | Ad-platform spend sync. Spend is typed in or imported from a CSV export. |
| An approval step before "Published" (reuse the kit's approvals) | Scheduling posts to go out by themselves. |

If the buyer needs publishing or attribution, say so early: the honest answer is a CRM with a source field plus an export to their real marketing tools (the sister spec reached the same conclusion).

## 2. Data model

Add to `templates/data/Schemas.gs` (keep the kit's field conventions: UUID `id`, `createdAt`/`updatedAt` auto fields, enum statuses, `access` per role):

| Table | Fields | Notes |
|---|---|---|
| `ContentItems` | `id`, `title` (required, ≤ 200), `channel` (enum: Instagram, Facebook, LinkedIn, Blog, Email, WhatsApp, Other), `status` (enum: Idea, Draft, Approved, Published; default Idea), `owner` (email), `publishDate` (date), `campaignId` (ref Campaigns), `sourceTag` (≤ 40), `notes` (text) | `searchable: ['title', 'channel', 'sourceTag']`. `publishedAt` set by the server when status becomes Published. |
| `Campaigns` | `id`, `name`, `channel`, `month` (yyyy-MM), `budget` (number), `spend` (number), `sourceTag` (≤ 40), `status` (Planned, Running, Closed) | One row per campaign per month keeps the cost-per-lead math simple. If the project already has the kit's `Campaigns` table for blasts (`templates/modules/Campaigns.gs`), name this one `MarketingCampaigns` instead of overloading it. |
| `Customers` (existing) | reuse `source` (≤ 40) | The join key is the free-text `source` / `sourceTag`. Validate it against a fixed list (Settings) so "Instagram" and "insta" do not split the rollup. |

Keep the source list in one place (`Settings.gs`, key `marketing.sources`) and offer it as a dropdown everywhere a source is typed: content items, campaigns, the lead form and the Customers page.

## 3. Routes (module `MarketingModule`, a new `Marketing.gs` next to the kit modules you copied from `templates/modules/`)

Add them to the module's `routes` (never as public functions):

| Route | Role | Does |
|---|---|---|
| `content.list` | viewer | `Db.query('ContentItems', p.query)` with filters by status, channel, owner, month |
| `content.save` | editor | Create or update an item; validates `channel`, `status`, `publishDate` (`parseDateInput_`) |
| `content.setStatus` | editor | Transition with the allowed moves only: Idea→Draft→Approved→Published, any→Idea (reopen). Approved requires an approval record when approvals are on; Published stamps `publishedAt`. Pass `expectedUpdatedAt` for optimistic concurrency. |
| `content.calendar` | viewer | Items of a month grouped by `publishDate`, for the calendar page |
| `leads.bySource` | viewer | Count of `Customers` by `source` for a date range, plus the share of each source |
| `campaigns.costPerLead` | viewer | For each campaign: `spend`, leads = customers with `source === campaign.sourceTag` created in the campaign month, `costPerLead = leads ? spend / leads : null` (never divide by zero; show "no leads yet") |

All writes go through `Db.withLock_`; the status transition reads the row inside the lock (recipe 09). Return ISO strings, never Dates.

## 4. Pages

Reuse, do not redesign:

| Page | Start from | What changes |
|---|---|---|
| Calendar | `mockups/calendars/calendar-scheduler.html` (production page `Calendar`) | Events are content items; colour by channel; click opens the item editor; a status chip on each event |
| Board | `mockups/kanban/kanban-board.html` (page `Tasks`) | Columns are the four statuses; moving a card calls `content.setStatus`; a refused transition snaps the card back with the server's message |
| Campaigns | `mockups/automation/campaign-manager.html` (page `Campaigns`) | Only if the project also sends email or WhatsApp blasts; otherwise a records page over `Campaigns` with budget, spend and the cost-per-lead column |
| Dashboard | `mockups/dashboards/dashboard-analytics.html` (page `Analytics`) | KPI cards: items published this month, leads this month, cost per lead per campaign; a bar chart of leads by source with the table view; the caption says "sources as reported, not attribution" |

Keep every page working at 390 px (the board scrolls horizontally inside its own container, never the page).

## 5. Approvals and automation

- **Approval before publishing:** reuse the kit's requests (`requests.submit` / `requests.decide` in `templates/data/AppRoutes.gs`) or `templates/sharable-app-templates/core/ApprovalEngine.gs` for one-click email approval links. `content.setStatus` to Approved checks the approval exists.
- **Reminders:** a daily trigger (`templates/backend/Triggers.gs`) lists items due in the next 3 days that are not Approved and notifies the owner through `Notifications.gs`; items past their date still in Draft go to the admin digest.
- **Lead capture with a source:** a public form (recipe 27) with a hidden or pre-filled source field, or a UTM-style parameter the form page stores into `Customers.source`. Say in the UI that this is the source **the visitor arrived with**, nothing more.

## 6. Demo data

Seed 25–40 `ContentItems` across three months and all four statuses, 4–6 campaigns with budget and spend, and 60–100 `Customers` spread over 5 sources, with the kit's fake people (`example.com` emails, placeholder phones from `MockData` in `mockups/shared/mock.js`). The seeder is an admin-only action that refuses to run when real rows exist (count the table first).

## 7. Procedure

1. Confirm the scope with the owner using the table in section 1; write the two "does not" lines into the project README.
2. Add the tables (section 2) and a `Migrations.gs` step; run `setupDatabase()` and the tests on fakes.
3. Add `Marketing.gs` with the routes (section 3), register it in `kitModules_()`, test each route through `api()` as viewer, editor and admin (`tests/modules.test.mjs` pattern).
4. Wire the pages (section 4) from the mockups; check every page with `tools/page-check.mjs` at 1366 and 390 px.
5. Add approvals, reminders and the lead form (section 5); install triggers from the owner's account.
6. Seed demo data (section 6) in the DEMO deployment only; keep the LIVE seeder disabled.
7. Before a pilot, run the `gas-production-readiness` checklist and `gas-security-review` (the public form is the exposed surface).

## 8. Checklist

- [ ] UI and README say "tracking, not publishing or attribution"; cost per lead shows "no leads yet" instead of dividing by zero.
- [ ] One source list, validated everywhere a source is typed.
- [ ] Status transitions enforced on the server; Published stamps `publishedAt`; optimistic concurrency on `setStatus`.
- [ ] Writes under `Db.withLock_`; dates parsed in the project time zone; ISO strings to the client.
- [ ] Pages work at 390 px; charts keep a table view; roles tested as viewer, editor and admin.
- [ ] Demo seeder admin-only and refuses to run over real data.

Related: `gas-dashboard-builder` (rollups and charts), `gas-business-workflow-engine` (status machine), `gas-forms-workflows` (lead capture), `gas-sales-crm-templates` (the CRM side of the same source field), recipes 23, 26, 27.
