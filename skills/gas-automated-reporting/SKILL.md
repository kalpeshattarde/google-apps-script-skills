---
name: gas-automated-reporting
description: Build repeatable scheduled business reports from Apps Script app data, including deterministic KPIs, period comparisons, Docs/Sheets/PDF output, email delivery, checkpointed jobs and delivery logs. Use for daily, weekly, monthly or event-triggered reporting.
---

# Automated business reporting

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `templates/modules/Analytics.gs`, `templates/integrations/PdfEngine.gs`, `templates/integrations/Reports.gs`, `templates/integrations/LookerConnector.gs`, `templates/backend/Jobs.gs`, `templates/backend/Triggers.gs` and `skills/gas-automated-reporting/reporting-cookbook.md`.
## Design first
Specify owner/audience, timezone, cadence, period boundaries, filters, data access, KPI definitions, output format, delivery channel, retention, retry policy and duplicate-send behavior. The same source data and parameters should produce reproducible metrics.

## Build pipeline
1. Retrieve data through authorized app modules and query helpers; limit records by report owner and approved filters. Never send unbounded raw tables to the browser or AI.
2. Compute sums, counts, rates, aging buckets and comparisons in code. Define denominator, currency, rounding, excluded statuses, partial periods and timezone; guard zero denominators and missing values.
3. Record report ID, period, filters, generation time, source watermark/updatedAt, KPI-definition version and data-quality warnings.
4. Optional AI narrative: pass computed metrics plus bounded evidence; validate structured observations/recommendations and label them AI-generated. AI does not replace calculations.
5. Render using existing Docs/Drive/PDF recipes and `PdfEngine` where suitable. Include readable tables/text equivalents for charts.
6. Schedule through the existing job dispatcher and trigger infrastructure. Do not create one trigger per report. Use stable idempotency keys, checkpoints and a time budget.
7. Before delivery, check recipients and permissions. Preview new recipients/templates; prevent one customer's data leaking to another. Respect mail quotas.
8. Persist queued/running/succeeded/failed state, attempts, idempotency key, output file ID, delivery time and concise error. Retry transient failures only, cap attempts, provide manual retry/dead-letter handling.
9. Validate totals, period boundaries, delivery failures, quota exhaustion, duplicate schedule runs and timezone behavior.

## Required tests
Empty data; zero denominator; same-day/month-end/leap-day; timezone mismatch; partial period; duplicate job; lock contention; resume after execution budget; cross-user permission isolation; rendering failure; email quota/provider failure; retry does not duplicate delivery.

## Constraints
Time-driven trigger start times can be approximate and Apps Script has execution/service quotas. Do not promise exact-to-the-minute delivery. For large analytics, multi-tab Google Docs reports (supported via `Reports.pdfFromDocTemplate`), or self-service BI dashboards over the app's sheet models, use the Looker Studio Community Connector (`templates/integrations/LookerConnector.gs`) or BigQuery.
