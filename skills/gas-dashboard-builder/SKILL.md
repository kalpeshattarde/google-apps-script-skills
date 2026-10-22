---
name: gas-dashboard-builder
description: Build Apps Script dashboards and analytics - KPI cards, date-range filters, line/bar/donut/funnel charts (kit charts.js, Google Charts or native Sheets charts), server-side aggregation, caching, accessible chart design and Looker Studio handoff. Use for KPI, report, chart or analytics screens.
---

# Dashboards

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `mockups/shared/charts.js` (inlined in `templates/frontend/UiKit.html`), `templates/data/AppRoutes.gs` (`dashboard.kpis`). Recipe 23. Mockups: `mockups/dashboards/*`, `mockups/charts/chart-gallery.html`.

## Pick the rendering option
| Option | Use when | Notes |
|---|---|---|
| **Kit `charts.js`** (inline SVG) | Sidebar/web app dashboards, no external scripts, dark mode, table view built in | line, bar (click to filter), donut, scatter, funnel, sparkline |
| **Google Charts** (`https://www.gstatic.com/charts/loader.js`) | Many chart types (geo, timeline, treemap) in HTML Service | External script; style it to match; still provide a table view |
| **Native Sheets charts** (`sheet.newChart()…build()`, `insertChart`) | Charts living in the spreadsheet itself, printed/shared as Sheets | `EmbeddedChartBuilder`; limited interactivity |
| **Looker Studio** | BI for many viewers, scheduled email reports, joins across sources | Reads the sheet directly, or through the kit's connector so each person sees only what their app role allows (below) |
| Chart.js / ECharts via CDN | Team already uses them | Pin versions; check licence; HTTPS only |

**Looker Studio connector (template).** `templates/integrations/LookerConnector.gs` + `templates/looker/manifest-fragment.json` (checked 2026-10-22: `lookerConnectors`, `lookerReference`, `lookerSemantics`, `lookerAuth`, `lookerErrors`, `lookerViewerCreds`).
- The person picks a table from `LOOKER_TABLES`. Rows come from `Db.all(table, Auth.context())`, so the active user's role, row rules and hidden fields apply as in `records.list`.
- The callbacks are public, and a web-app page can reach them through `google.script.run`. Never read with a fixed role or `Session.getEffectiveUser()`: in a web app that runs as the developer, that is the developer.
- Responses are the documented JSON. `dataType` is only `STRING`, `NUMBER` or `BOOLEAN`; dates are `semanticType` `YEAR_MONTH_DAY` (`20261101`); errors use `newUserError()`.
- Optional key: Script Property `LOOKER_API_KEY` switches the connector to KEY auth, and each person's key is kept in their user properties.
- Data credentials: with the owner's credentials, viewers see what the owner's role allows. With the viewer's (`forceViewersCredentials`), each viewer's own.
- Unverified: whether `Session.getActiveUser()` names the effective user inside Looker Studio. If it doesn't, the connector answers "no access" (it fails closed). Check with a real data source before rollout.

## Data flow
1. **Aggregate on the server.** Return `{ kpis:[{id,label,value,previous,format}], series:[{name,points:[{x,y}]}], updatedAt }`, not raw rows. Kit `dashboardKpis_` uses `Db.all` (no pagination cap).
2. **Filter on the server**: date range (`from`,`to` ISO, inclusive, script time zone), segment, owner (respect `ownRows`).
3. **Cache** expensive results: `CacheService.getScriptCache()` keyed by filter (≤100 KB, ≤6 h; invalidate on write) or precompute nightly into a `_Stats` sheet with a time trigger.
4. **Client**: skeletons while loading; stale-response guard when filters change quickly; `updatedAt` shown; empty state per chart.

## Chart rules (built into charts.js — keep them if you swap libraries)
- Choose the form by the question: trend → line; compare categories → bar (sorted); part of whole (≤5 parts) → donut or stacked bar; stages → funnel; single number → KPI card, not a chart.
- **One y-axis only.** Two measures with different units → two charts.
- Fixed categorical colour order (validated palette in `ui.css` tokens, separate light/dark steps); colour follows the series, not its rank; status colours (good/warn/critical) only for status, always with icon/label.
- ≥2 series: legend always present; direct labels for ≤4; never a number on every point.
- Thin marks: 2 px lines, bars ≤24 px thick with rounded data end, recessive grid.
- Every chart has a **table view** and keyboard-reachable tooltips; labels via `textContent`.
- Format numbers in the user's locale (`UI.format.money/compact/percent`; INR grouping `₹1,23,456`).

## KPI cards
Value + label + comparison (delta vs previous period with sign and arrow, not colour alone) + optional sparkline. Define the period explicitly ("vs previous 30 days").

## Performance
Dashboards are read-heavy: one aggregate call per filter change (not one per card), cached; avoid `getValues` on several sheets per request when a nightly summary will do. Hide slow sections behind tabs and load them on demand.

## Common failures
| Symptom | Cause | Fix |
|---|---|---|
| Totals wrong / capped | Aggregating a paginated query | Aggregate from `Db.all` / full read |
| Off-by-one-day ranges | UTC vs script time zone | Parse with `parseDateInput_`; compare dates in script TZ |
| Chart unreadable in dark mode | Same colours both modes | Use the dark palette tokens |
| Slow first paint | Rows sent to client | Server aggregates + cache |
