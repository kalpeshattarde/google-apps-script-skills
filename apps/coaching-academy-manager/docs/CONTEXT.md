# AKcelerateHQ Coaching Academy Manager — Context

**Product #3 — Coaching & Classes Manager.** Currently a **scaffold**; full requirements in the spec [../../../docs/specs/03-coaching-classes.md](../../../docs/specs/03-coaching-classes.md). Factory context: [../../../docs/CONTEXT.md](../../../docs/CONTEXT.md).

## Why this scaffold

Generated on the `starter` base (Messaging-only) with pages **Customers + Payments + admin**. `Customers` stands in for Students and the kit `Payments` module covers fee instalments + reminders — the two things a coaching centre pays for. Batches, class attendance and admissions are the coaching-specific layer, deferred to the "perfect it" phase.

Chosen over the heavier `services` blueprint (which forces Razorpay + WhatsApp required secrets); `starter` + `--pages` keeps the scaffold clean while still pulling the `Payments` module through the dependency graph.

## Architecture

Standard kit: `doGet` router + `api()` dispatcher, Sheets-as-DB via `Db`, server-side roles, runtime branding, feature modules via `kitModules_()`. Auth `google` for v1 (staff manage; a parent/student portal via app accounts is a later option).
