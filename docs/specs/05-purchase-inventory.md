# Spec — Purchase & Inventory Tracker (#5)

**Status:** Idea/Spec — not built, not validated. · **Closest blueprint:** `inventory`. · **Build-order:** 5th (build when a specific buyer asks). · **Date:** 2026-10-20

## Problem & buyer

Small manufacturers, distributors, workshops and trading businesses lose track of stock and reorders: stockouts on fast movers, cash tied up in slow ones, no reliable "what do we have" number. **Buyer:** owner/stores-manager of a 2–20 person goods business. Narrower reach than #1–#4, but larger implementation contracts.

## Primary outcome

A **trustworthy stock number** per product, with reorder alerts and a purchase flow that keeps the ledger honest — so buying decisions use real data, not guesswork.

## Core workflow (smallest complete)

Add products with reorder levels → record stock movements (in/out/adjust) → raise a purchase request to a supplier → receive stock (full or partial) → get low-stock alerts → see current stock + movement history.

## Blueprint mapping

Start from `inventory`, pages `Inventory, Search, Customers` + admin (Customers doubles as Suppliers, or add a Suppliers table). Home `Inventory`.

## Reuse from the kit

- **Inventory** module: `inventory.adjust`, `inventory.movements`, `Products` + `StockMovements` tables — **stock adjusted under a lock, no negatives, low-stock alerts** (tested on fakes per VALIDATION-REPORT).
- **Advanced search** (`records.list` server-side filter/sort, recipe 17).
- **Notifications/reminder pattern** for low-stock + reorder alerts.
- **Reports/PDF** for purchase orders.

## Product-specific build (the `toBuild`)

- **Suppliers** entity; **Purchase Requests / Purchase Orders**.
- **Receiving** that increments stock — including **partial receipts** and **returns** (the hard part).
- Reorder report (products below reorder level → suggested PO).
- Stock-ledger integrity: every change is a movement row; current stock = opening + Σ movements (never a hand-edited number).

## Schema deltas

New: `Suppliers`, `PurchaseOrders`, `POLineItems`, `Receipts`. Reuse: `Products`, `StockMovements`.

## Shared with other products

Search/records patterns → all. PDF (PO) → #2. Alerts → all.

## Riskiest assumption

That the business will **record every movement** faithfully — an inventory app is only as good as its data discipline, and that's the usual reason these fail. The buyer must feel the stockout pain enough to maintain it.

## Effort & hardening risk

**Effort: Medium–High.** **Hardening risk: HIGH** for the ledger — partial receipts, returns, adjustments and concurrent movements must reconcile exactly; a wrong stock number erodes trust fast. Needs thorough local + live testing. Units-of-measure and batch/expiry (if added) multiply complexity.

## Commercial (hypothesis)

Level 3 (₹25,000–₹1,00,000+) as a configured implementation; higher-touch delivery and support. Best pursued **reactively** when a concrete buyer with a real stock problem appears, not speculatively.

## Out of scope (v1)

Barcode/scanner hardware, multi-warehouse, batch/expiry/serial tracking, costing/valuation (FIFO/weighted avg), manufacturing BOM, accounting integration.
