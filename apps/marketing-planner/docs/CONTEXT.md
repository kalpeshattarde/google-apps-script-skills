# AKcelerateHQ Marketing Planner — Context

**Product #6 — Marketing & Campaign Tracker. PROTOTYPE.** Full reasoning (and why it's deprioritised) in the spec [../../../docs/specs/06-marketing-campaign.md](../../../docs/specs/06-marketing-campaign.md). Factory context: [../../../docs/CONTEXT.md](../../../docs/CONTEXT.md).

## Why this build (and why only a prototype)

Generated from the `crm` blueprint (Tasks board + Customers, Messaging-only). `src/Code.gs` (section `Content.gs`) adds a content status pipeline and a leads-by-source tally over `Customers.source`. It is a **tracker**, not a publisher: Apps Script can't honestly do cross-platform publishing or ad attribution, which are the features a marketing buyer actually wants. So this exists to compare against the others and to feed ideas (e.g. source tracking) into AKcelerateHQ Sales CRM — not to be sold on its own.

## Architecture

Standard kit: `doGet` router + `api()` dispatcher, Sheets-as-DB via `Db`, server-side roles, runtime branding, feature modules via `kitModules_()`. Auth `google`.
