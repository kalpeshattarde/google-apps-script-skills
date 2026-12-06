# Product Requirements Document (PRD) — AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager

**Product:** AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager  
**Slug:** `jewellery-order-tracker`  
**Category:** 11 Manufacturing, Craft & Retail Bespoke  
**Keyword:** `JEWELLERY`  
**Status:** MVP Built & Verified Locally

---

## 1. Problem Statement & Market Opportunity

Bespoke jewellery boutiques, bridal ornament ateliers, and made-to-order goldsmith workshops manage high-value inventory under volatile raw material pricing:
1. **Bullion Market Volatility:** Gold and platinum market rates fluctuate daily. Without a contractual locked rate at the time of order booking, studios suffer margin collapse or bitter pricing disagreements at delivery.
2. **Casting & 3D CAD Revision Bottlenecks:** Casting wax trees before securing client approval on 3D design renders leads to scrapped castings, lost artisan hours, and delayed bridal timelines.
3. **Precious Metal Shrinkage & Karigar Leakage:** In custom manufacturing, pure gold and alloys are issued to artisans (karigars). Without granular issuance vs return tracking with tolerance limits on allowed wastage (2-5%), studios bleed valuable precious metal.
4. **Gemstone Custody & Certification Mismatches:** High-value solitaires and colored gemstones (GIA/IGI certified) passed between setter benches risk being misplaced or mixed up without clear lot tracking.
5. **Final Finished Weight Variances & Hallmarking:** Casting always results in slight variations between estimated net gold weight and actual finished weight. Studios need automated recalculation based on actual grams while logging government-mandated BIS Hallmarking HUID numbers.

---

## 2. Core Functional Requirements

### 2.1 Bespoke Order Pipeline & Bullion Rate Lock
- Lifecycle stages: `Order Booked` → `CAD Design Pending` → `CAD Review Requested` → `CAD Approved` → `Wax Casting` → `Stone Setting` → `Polishing & Hallmarking` → `Ready for Delivery` → `Delivered`.
- Captures customer contact details, ornament type (e.g. Bridal Choker, Solitaire Ring, Tennis Bracelet), metal karat (22K Yellow Gold, 18K Rose Gold, 18K White Gold, Platinum 950), locked bullion rate (₹/g), estimated gross & net weights, making charges (Flat or Per-Gram), advance paid, and promised delivery date.
- Strict server-side validation: transitioning to `Delivered` requires `balanceDue <= 0`.

### 2.2 3D CAD Render Approvals
- Versioned digital 3D renders with designer notes and stone layout specs.
- Client review status tracking: `Pending Review`, `Approved for Casting`, `Revision Requested`.
- Client approval automatically advances the order stage from `CAD Review Requested` to `CAD Approved`.

### 2.3 Certified Gemstone Registry
- Detailed tracking of diamonds and precious gemstones associated with custom orders.
- Records carat weight, piece count, cut/shape, lab cert (GIA, IGI, SGL), valuation, and mount status (`In Vault`, `Issued to Setter`, `Mounted on Ornament`).

### 2.4 Karigar Metal Ledger & Wastage Control
- Tracks metal issued to artisans vs weight returned, calculating actual melting and filing wastage against allowable thresholds.
- Audit history of artisan accountability.

### 2.5 Weight Reconciliation & Hallmarking (HUID)
- Final step prior to delivery: records actual finished gross weight, actual net gold weight, and 6-digit alphanumeric BIS Hallmark HUID.
- Automatically recalibrates the final total cost and balance due using the original locked gold rate.

### 2.6 Multi-Channel Payment Receipts & Old Gold Exchange
- Supports cash, UPI, bank transfer, card payments, and old gold exchange credits (with gross weight, melt purity %, and net credit valuation).

### 2.7 Automated 8 AM Daily Atelier Digest
- Time-based scheduled trigger (`jewelleryDailyDigest_`) delivering an executive morning briefing of delivery commitments due this week, pending CAD approvals, karigar workshop bottlenecks, and outstanding collections.
