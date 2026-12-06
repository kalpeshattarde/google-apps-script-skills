# CONTINUATION — AKcelerateHQ Rental Property & Tenant Lease Manager

## Resume Prompt
```text
Continue AKcelerateHQ Rental Property & Tenant Lease Manager (#29). Read docs/CHANGES.md (v0.2.0),
docs/MEMORY.md, docs/PRD.md and this file. Verify with:
node tools/validate/run-app-tests.mjs --app tenant-lease-manager
npm run validate
Expect 0 errors and 29/29 tests (local fakes + headless Chrome; nothing live).
```

## State (2026-11-19, v0.2.0)
- Canonical 2-file architecture: `src/Code.gs` (shared framework + `TenantLeaseModule` + schemas + routes) and `src/Index.html`.
- Tables, all internal (only the module's routes write them): `Properties`, `Leases`, `RentRoll`, `RentPayments` (new in v0.2.0), `Deposits`, `MaintenanceRequests`.
- The rules (see [CHANGES.md](CHANGES.md) v0.2.0 and [MEMORY.md](MEMORY.md)): one tenancy per unit; one demand per lease per month, pro rata, at the escalated rent; payments never more than the balance, a receipt each; the deposit settles after the move-out against the rent still due; renewals continue the tenancy.
- The trade view: **Lease Ends** (renew, notice, move-out, deposit settlement; route `leaseends.board`).
- Tests 29/29: `app.test.mjs`, `lease.test.mjs`, `rentrules.test.mjs` (fixed clock), `localindex.test.mjs`, `index.browser.test.mjs`, `leaseends.browser.test.mjs`.
- Local preview `localindex.html` rebuilt. Screenshots checked (light, dark, 390 px) on 2026-11-19.

## Published template
- Google still holds **v0.1.0** (pushed 2026-11-17 from `a82113c`). Pushing v0.2.0 needs the owner's go-ahead: `node deployment/scripts/publish-template.mjs push tenant-lease-manager --preview`.
- A copy made from v0.1.0 needs no step after updating: the shared automatic setup adds the new sheet and columns on the first request (listed in CHANGES; **Set up database sheets** does the same by hand).

## Not verified
- Live: no real copy, real sheet (where typed dates become date cells: covered here by a test that writes Date cells, not by Google), trigger, e-mail or WhatsApp.
- The renewal and settlement flows with a real tenant's numbers.

## Next
1. Owner: approve pushing v0.2.0 to the Preview template.
2. Possible later: utilities (sub-meter readings) and late fees added to demands; a waiver when a tenant leaves before the notice date; a printable rent receipt.
