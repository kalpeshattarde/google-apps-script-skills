# CODE.md Review — AKcelerateHQ Photography & Studio Shoot Manager

**Review Date:** 2026-11-14  
**Product:** `photo-studio-manager`  
**Status:** All Tests Green (16/16)

---

## Targeted CODE.md Checklist

- [x] **A1: Server-side permission gating on every mutating action:** All mutating routes (`shoots.create`, `shoots.update`, `shoots.updateStage`, `gear.add`, `gear.toggle`, `shots.add`, `shots.updateStatus`, `proofing.update`, `proofing.lock`, `payments.record`) require `editor` or higher. Setup functions require owner or admin.
- [x] **A2: Stable sequential IDs:** Shoots use `SHT-YYYY-NNN`, Gear uses `GEAR-NNN`, Shots use `SHOT-NNN`, Proofing uses `GAL-NNN`, Payments use `PMT-YYYY-NNN`.
- [x] **A3: Database writes via Db module:** All mutations execute through `Db.create`, `Db.update` with script locks and schema field validation.
- [x] **A4: No credentials or secrets in code:** Secrets use Script Properties; provider keys remain optional; zero credentials checked into git.
- [x] **A5: Injection safety:** Output values properly escaped; template literals sanitized; HTML rendering uses structured CSS classes.
- [x] **A6: Timezone consistency:** All date strings formatted in script time zone (`Asia/Kolkata`); client pages receive `timeZone` in boot context.
- [x] **A7: Atomic stage progression:** Advancing to `Delivered` checks that `balanceDue === 0` to prevent uncollected studio balances.
- [x] **A8: Daily Digest Lease Control:** `photoDailyDigest_` protected by script lock and daily date-keyed lease property (`LEASE_PHOTO_DIGEST_YYYY-MM-DD`).
