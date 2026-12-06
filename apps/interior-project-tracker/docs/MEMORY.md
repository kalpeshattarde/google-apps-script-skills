# MEMORY — AKcelerateHQ Interior Project & Payment Tracker

## Facts & Decisions
- **Built Date**: 2026-11-13.
- **Niche**: `interiors` (Folder `09 Interior Design, Construction & Architecture`), keyword `PROJECT`.
- **Target Audience**: Interior designers, architects, fit-out contractors, renovation studios.
- **Pain Solved**: Replaces fragmented WhatsApp groups for tracking stage payments, material deliveries from vendors, daily site progress, and punch lists.
- **Financial Model**:
  - `contractValue`: agreed total client project fee.
  - Automatically generates 5 standard stage gates upon project creation (10% advance, 20% approvals/rough-in, 30% carpentry carcass, 25% modular finishes, 15% handover retention).
  - Tracks paid amount, balance due, and generates pre-filled WhatsApp payment request drafts with studio bank transfer details.
  - Compares total contract value against committed vendor orders to compute estimated gross margin.
- **Vendor Procurement**: PO tracking with trade categories (Plywood & Hardware, Laminates & Veneer, Modular Fittings, Marble/Granite, Electrical, Paints, Glass, Labour) and delivery progression (`Ordered` → `Delivered at Site`).
- **Site Progress & Client Communication**: Daily site log entries capturing work done, manpower headcounts, active trades, blockers, and Google Drive photos link, with 1-click WhatsApp daily updates.
- **Pre-handover Punch List**: Categorizes snags by room, severity (`Minor`, `Moderate`, `Critical`), assigned vendor, and resolution verification.
- **Trigger**: `interiorDailyDigest_` scheduled daily at 8 AM with Script Properties lease protection (`LEASE_INTERIOR_DIGEST`).
- **Tests**: 18/18 tests green across smoke, domain logic, local preview, and headless Chrome CDP.
