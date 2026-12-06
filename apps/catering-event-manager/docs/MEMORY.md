# Durable Facts — AKcelerateHQ Banquet & Catering Event Manager

- **App ID:** `catering-event-manager`
- **Keyword:** `CATERING`
- **Theme Color:** Royal Saffron Amber (`#ea580c`) & Emerald Parsley (`#10b981`)
- **Storage Prefix:** `CAT_`
- **Database Tables:** `Events`, `MenuItems`, `EventMenu`, `KitchenPrepBOM`, `ServiceStaffRoster`, `EventBilling`, `_Users`
- **Stage Progression Enforced Guard:** Transition to `Settled` requires `balanceDue <= 0`.
- **BOM Ingredient Explosion Ratio:** Uses standard catering coefficients per headcount based on category and dish yield.
- **Scheduled Trigger:** 8 AM daily digest `cateringDailyDigest_` protected by script lock `LEASE_CATERING_DIGEST`.
