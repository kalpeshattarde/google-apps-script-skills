# AKcelerateHQ Inventory Manager — Continuation / Hand-off

**Status: CORE + PROCUREMENT UI BUILT.** `inventory` blueprint + `src/Code.gs` (section `Purchasing.gs`) (suppliers, sequential POs, inventory receiving under lock, reorder report) + `src/Index.html` (formerly `PagePurchasing.html`) (PO management, inbound receiving, reorder banner). Tested with 19/19 passing tests (2026-11-07; local + headless Chrome). Returns, multi-line POs and costing remain for future phases. Spec/PRD: [../../../docs/specs/05-purchase-inventory.md](../../../docs/specs/05-purchase-inventory.md). Governance: factory [RULES](../../../docs/RULES.md) / [AGENTS](../../../AGENTS.md) / [CODE](../../../docs/CODE.md).

## Resume prompt

```text
Perfect AKcelerateHQ Inventory Manager (Purchase & Inventory Tracker) in apps/inventory-manager.
Read docs/CONTINUATION.md + the spec docs/specs/05-purchase-inventory.md. Kit read-only.
Verify: node --test "tests/*.test.mjs" (expect 19/19). Build the "to perfect" list with tests.
```

## Current state (2026-11-15; domain elevate & tests updated)

| | |
|---|---|
| Built | Strict 2-file architecture: `Code.gs` (`po.create` sequential `PO-#####`, `po.receive` partial/full with stock increment under Inventory lock, `po.cancel`, `po.list`, `po.reorder`, `po.whatsapp` supplier PO draft, `inventory.whatsappReorder` low-stock restock draft) and 100% standalone single-file `Index.html` SPA (supplier modal, PO creation with 1-click WhatsApp supplier orders, goods receiving drawer, reorder alert strip, and 4 KPI metrics). |
| Reused | kit **Inventory** module (stock adjust under the lock, StockMovements audit, low-stock alert), `Products` |
| Local tests | **28/28 pass** (2026-11-20, v0.5.0; logic on fakes + headless-browser tests; 8 new rule tests in `inventoryrules.test.mjs`) |
| Security | 2026-11-07: set-up functions refuse web-app visitors ([Sales CRM review](../../sales-crm/docs/SECURITY-REVIEW.md), item C; see CHANGES.md) |
| Live | not run |

## To perfect (remaining — from the spec)

- Returns / partial-receipt reversal; receiving against multi-line POs (several products per PO).
- Costing / valuation (FIFO or weighted average); units of measure.
- Supplier reorder suggestions report → draft POs.

**Release blockers (CODE.md):** stock-ledger integrity — every change stays a movement row through the Inventory module; never hand-edit a stock number. Highest hardening-risk area; test partial receipts + concurrency live.

**Local preview:** open `localindex.html` (production code on in-browser fakes, sample data, admin). Rebuild after changing `src/`: `node tools/build-localindex.mjs inventory-manager` (`tests/localindex.test.mjs` fails while it is stale). It is not live verification.
