# CONTINUATION — AKcelerateHQ Packers & Movers Dispatch Tracker

**State (2026-11-19):** v0.3.0: v0.2.0 plus the road board, quiet-truck alerts and the highway identity ([CHANGES.md](CHANGES.md)). Tested locally (27/27 on fakes and headless Chrome). Not live-verified. The public Preview template on Drive was updated with the other kit templates from `main` at `a82113c` on 2026-11-17 (v0.3.0, before the shared date fix of 2026-11-17/18, which reaches it with the next push).

## What changed and why

v0.1.0 was rebuilt: every table is now protected, the daily summary really runs, customer messages use the office's own name, sample data cannot reach real people, and the money and fleet rules are enforced on the server. Findings and evidence: [REVIEW.md](REVIEW.md). Requirements: [PRD.md](PRD.md).

## Next steps

1. **Owner:** approve re-pushing the template, so copies made from now on get v0.2.0:
   `node deployment/scripts/publish-template.mjs push logistics-dispatch-tracker --preview`
   Copies already made keep v0.1.0 (a copy keeps the code it was made with). Their sheets have different tables, so a v0.1 copy cannot be upgraded in place: start a new copy.
2. **Owner:** real-copy check on a second Google account (5 minutes, [docs/templates/README.md](../../../docs/templates/README.md)): set up, load sample data, book, assign, deliver with driver cash, hand over, print the LR, install triggers.
3. Refresh the marketing pack in `../AKcelerateHQ-Template-Apps/Apps/11 Packers & Movers Dispatch Tracker/` and the catalog text: the v0.1 screenshots, reel scripts and setup checklist show screens and features that changed (for example "CON-" numbers and the old menu).
4. Product ideas for after a real user: trip expenses and driver advance; payments to attached vehicle owners; GST invoice from a delivered consignment ([PRD.md](PRD.md)).

## Open risks

- Live behaviour unverified (trigger, e-mail, print, sign-in on a Gmail-owned web app: factory decision A11).
- `tests/index.browser.test.mjs` failed twice under the full repository run (2026-11-17, 2026-11-19: "the assigned truck has a lane on the road board", 0 lanes) and passed alone every time. The test now waits for the board to reload before checking (2026-11-19). If it fails again, look at what runs between the assignment and the board's reload.
- Dashboard and insights read whole tables: revisit beyond ~10,000 consignments.
