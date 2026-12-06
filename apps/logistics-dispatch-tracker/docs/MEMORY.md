# MEMORY — AKcelerateHQ Packers & Movers Dispatch Tracker

Durable facts and lessons for this product.

- **One module holds every rule** (`DispatchModule`, section `Dispatch` of `src/Code.gs`), wired through `kitModules_()`: its `routes` are served by `Api.gs` and its `triggers` installed by `Triggers.gs`. A module without a `triggers` entry never gets a trigger, whatever its function names say (v0.1's digest never ran for that reason).
- **"On trip" / "Available" are derived**, never typed: `syncFleet_` sets them from the consignments that are Assigned…Out for delivery. Saving a vehicle or driver with "Available" while it is on a trip keeps "On trip"; only a hold (Maintenance, Off duty, Inactive) conflicts with a trip.
- **A busy vehicle needs consent:** `dispatch.assign` answers `CONFLICT` (not `VALIDATION`) when the truck already carries a consignment; the page then asks "add to the same trip?" and resends with `allowShared: true`.
- **Money is re-added, never adjusted:** `retotal_` sums the receipts that are not void. Receipts take a `requestKey`; booking does too, and its advance receipt uses `<key>:advance`.
- **Numbers after checks:** `book_` validates every field before `Db.nextNumber_('LR')`, so a refused form leaves no gap.
- **Registration numbers** are stored as capitals and digits only (`MH00SM0101`) and shown as painted (`MH 00 SM 0101`); `number` is unique, so a removed vehicle added again comes back as the same row.
- **Dates:** the server stores Date cells and hands the page `pickupDay`, `expectedDay`, `deliveredDay`… as `YYYY-MM-DD` in the business zone; the page shows them without any time-zone conversion.
- **The look** is `shared/ui/theme.css`; this page only adds layout and a few product styles (route arrows, yellow number plates, status tones with dark-mode variants, the progress stepper, the printed LR).
- **Browser test tip:** the board's default tab is "Needs action"; a consignment that is loaded or on the road is under "On the road".
