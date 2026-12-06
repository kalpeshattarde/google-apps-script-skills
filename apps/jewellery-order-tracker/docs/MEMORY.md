# Durable Facts — AKcelerateHQ Custom Jewellery & Made-to-Order Studio Manager

- **App ID:** `jewellery-order-tracker`
- **Keyword:** `JEWELLERY`
- **Theme Color:** Imperial Gold (`#b45309`) & Deep Velvet Onyx (`#1e293b`)
- **Storage Prefix:** `JWL_`
- **Database Tables:** `Orders`, `CADApprovals`, `Gemstones`, `MetalLedger`, `Payments`, `_Users`
- **Stage Progression Enforced Guard:** Transition to `Delivered` requires `balanceDue <= 0`.
- **Weight Reconciliation:** Recalculates final invoice total based on actual finished net gold weight × locked gold rate + making charges + gemstones.
- **Scheduled Trigger:** 8 AM daily digest `jewelleryDailyDigest_` protected by script lock `LEASE_JEWELLERY_DIGEST`.
