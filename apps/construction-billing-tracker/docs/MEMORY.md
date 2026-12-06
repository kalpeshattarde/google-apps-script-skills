# Durable Facts — AKcelerateHQ Construction Measurement & Subcontractor Billing Tracker

- **App ID:** `construction-billing-tracker`
- **Keyword:** `MEASURE`
- **Theme Color:** Steel Blue (`#0369a1`), Safety Amber (`#f59e0b`), and Charcoal Slate (`#0f172a`)
- **Storage Prefix:** `CBL_`
- **Database Tables:** `SiteContracts`, `MeasurementBook`, `RunningAccountBills`, `Subcontractors`, `SafetyQualityLogs`, `_Users`
- **Volumetric Formula:** $\text{Quantity} = N \times L \times B \times D$
- **RA Bill Deduction Logic:** 5% Retention Money + 10% Mobilization Advance Recovery + 18% GST on taxable base.
- **Scheduled Trigger:** 8 AM daily operations digest `civilDailyDigest_` protected by script lock `LEASE_CIVIL_DIGEST`.
