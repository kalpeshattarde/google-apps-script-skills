# AKcelerateHQ Inventory Manager — Context

**Product #5 — Purchase & Inventory Tracker.** Full requirements in the spec [../../../docs/specs/05-purchase-inventory.md](../../../docs/specs/05-purchase-inventory.md). Factory context: [../../../docs/CONTEXT.md](../../../docs/CONTEXT.md).

## Why this build

Generated from the `inventory` blueprint (Products, stock movements, low-stock alerts, orders, advanced search — all Messaging-only, no payment/WhatsApp scopes). The procurement layer (`src/Code.gs` (section `Purchasing.gs`)) adds suppliers + purchase orders + **receiving**, and crucially **reuses the kit Inventory module** (`InventoryModule.adjust_`) to bump stock — so the write lock, the `StockMovements` audit row and the low-stock notification are all shared, not duplicated. A wrong stock number destroys trust, so there is exactly one path that changes stock.

`PurchaseOrders` is `internal` (created/received only via `po.*`) so the PO number and received quantities stay authoritative.

## Architecture

Standard kit: `doGet` router + `api()` dispatcher, Sheets-as-DB via `Db` (lock/validation/UUID ids), server-side roles, runtime branding, feature modules via `kitModules_()`. Auth `google`.
