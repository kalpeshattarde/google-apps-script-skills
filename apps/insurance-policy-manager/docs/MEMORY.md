# MEMORY — AKcelerateHQ Insurance Policy & Renewal Manager

Key operational considerations for insurance agency workflows:

1. **GST Calculation:** General insurance premiums in India attract 18% GST on net premium. Life insurance has tiered GST (e.g. 4.5% first year, 2.25% renewal). The system defaults to standard 18% general insurance calculation with manual gross override.
2. **No Claim Bonus (NCB):** Motor insurance policies accrue NCB discounts from 20% up to 50% for claim-free years. Lapsing coverage past the 90-day grace period forfeits the entire NCB benefit, which makes the 7-day urgent alert high priority.
3. **Claims Status Progression:** A claim must transition through `Intimated` → `Surveyor Appointed` → `Documents Submitted` → `Approved / Cashless` → `Settled` or `Repudiated`. Repudiation requires documented surveyor rationale.
4. **Days Remaining Math:** Renewal countdown must calculate difference between current local date and policy expiration date without UTC day-shift distortions.
