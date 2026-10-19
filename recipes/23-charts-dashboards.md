# 23 · Dashboards and charts in HTML Service

**Problem.** Dashboards that load 10,000 rows into the browser, charts whose numbers disagree with each other, rainbow colors, dual axes, and charts unreadable to keyboard or color-blind users.

**Recommended solution.** One server route returns every aggregate for the selected slice; the page renders KPI tiles and charts from that payload with `charts.js` (in UiKit): validated palette, legend for 2+ series, table view on every chart, keyboard/tooltip support, refetch keeps the frame.

**Prerequisites.** UiKit (includes charts.js). Data in sheets via Db.

## Server — aggregate once (`AppRoutes.gs` → `dashboardKpis_` in templates)

```javascript
APP_ROUTES['analytics.summary'] = {        // add inside the APP_ROUTES literal
  role: 'viewer',
  handler: (p) => {
    const days = Math.min(Math.max(Number(p.days) || 30, 7), 366);
    const cacheKey = ('analytics:' + days + ':' + (p.plan || '')).slice(0, 250);
    const cache = CacheService.getScriptCache();
    const hit = cache.get(cacheKey);
    if (hit) return JSON.parse(hit);
    const since = Date.now() - days * 86400000;
    const rows = Db.all('Payments').filter(r => r.status === 'Paid' && r.paidAt && new Date(r.paidAt).getTime() >= since && (!p.plan || r.plan === p.plan));
    const byWeek = {}; // YYYY = week-year, so the last days of December land in week 1 of the next year correctly
    rows.forEach(r => { const wk = formatDate_(new Date(r.paidAt), "YYYY-'W'ww"); byWeek[wk] = (byWeek[wk] || 0) + Number(r.amount || 0); });
    const weeks = Object.keys(byWeek).sort();
    const result = { total: rows.reduce((s, r) => s + Number(r.amount || 0), 0), count: rows.length, weeks: weeks, revenue: weeks.map(w => byWeek[w]) };
    const json = JSON.stringify(result);
    if (json.length < 90000) cache.put(cacheKey, json, 600);   // 100 KB per value max
    return result;
  }
};
```
`Db.all` (not `Db.query`) — aggregates must never be cut off by pagination.

## Client

```javascript
let chart;
async function load(days) {
  if (chart) chart.setLoading(true);                         // keep the frame while refetching
  try {
    const d = await gasRun('analytics.summary', { days });
    document.getElementById('total').textContent = UI.format.money(d.total);
    const opts = { categories: d.weeks, series: [{ name: 'Revenue', values: d.revenue }], title: 'Revenue by week' };
    chart = chart ? chart.update(opts) : Charts.bar(document.getElementById('chart'), opts);
  } catch (err) { UI.toast(err.message, { type: 'danger' }); }
  finally { if (chart) chart.setLoading(false); }
}
```
APIs: `Charts.line(el, { x, series, area, format, xFormat })`, `Charts.bar(el, { categories, series, stacked, horizontal, onSelect })`, `Charts.donut(el, { items })`, `Charts.scatter(el, { series: [{ name, points: [{ x, y, label }] }] })`, `Charts.funnel(el, { stages })`, `Charts.sparkline(el, values)`.

## Chart rules (built into charts.js)
One y-axis per chart · ≤8 categorical series (scatter ≤3) · legend whenever 2+ series · table view always available · labels via textContent · status colors reserved for status · colors from CSS tokens so dark mode is automatic.

## Alternatives
- Google Charts: load `https://www.gstatic.com/charts/loader.js` (cannot be self-hosted per its terms).
- Native Sheets charts: `sheet.newChart().setChartType(Charts.ChartType.COLUMN).addRange(range).setPosition(2, 6, 0, 0).build()` then `sheet.insertChart(chart)`.
- Looker Studio for self-serve read-only BI.

## Example
`gasRun('analytics.summary', { days: 90 })` → `{ total: 2614400, count: 503, weeks: ['2026-W30', …], revenue: [184000, …] }` → bar chart + KPI tile.

## Test
Mockups: dashboard-kpi, dashboard-analytics, chart-gallery (table view toggle, tooltips with keyboard). Backend: "dashboard KPIs are not truncated by pagination".

## Common failures
- Paginating aggregates (totals wrong above 500 rows).
- Sending Date objects (google.script.run fails) — send ISO strings or labels.
- Dual-axis charts — split into two charts.

Docs: [CacheService](https://developers.google.com/apps-script/reference/cache/cache) · [EmbeddedChartBuilder](https://developers.google.com/apps-script/reference/spreadsheet/embedded-chart-builder) · [Google Charts FAQ](https://developers.google.com/chart/interactive/faq)
