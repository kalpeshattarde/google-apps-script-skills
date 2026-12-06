# MEMORY — AKcelerateHQ Photography & Studio Shoot Manager

Durable facts and architectural decisions for Product #24.

---

## Facts

- **App ID:** `photo-studio-manager`
- **Secret Prefix:** `PHOTO_STUDIO_MANAGER`
- **Storage Prefix:** `PHOTO_`
- **Brand Theme:** Studio Violet (`#7c3aed`) & Aperture Gold (`#f59e0b`)
- **Key Schemas:** `Shoots`, `GearChecklists`, `ShotLists`, `ProofingGalleries`, `MilestonePayments`, `_Users`
- **Milestone Engine:** Automatic generation of 3 milestone slots upon shoot creation (30% advance, 40% midway, 30% delivery).
- **Gate:** Advancing to `Delivered` requires `balanceDue === 0` to prevent uncollected balance fees on album releases.
- **Lease Lock:** Daily digest uses `LEASE_PHOTO_DIGEST_YYYY-MM-DD` to guarantee exactly-once morning delivery.
