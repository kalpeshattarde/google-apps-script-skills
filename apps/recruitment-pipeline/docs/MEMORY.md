# MEMORY — AKcelerateHQ Recruitment Pipeline

## Facts
- **Product #14 AKcelerateHQ Recruitment Pipeline** (`apps/recruitment-pipeline/`): template category recruitment (folder `08 Recruitment & HR`), keyword HIRING.
- Core entities: `Clients`, `Openings`, `Candidates`, `Applications`, `Interviews`, `Placements`.
- Automatic Placement generation: when application stage transitions to `Joined`, fee amount is calculated as `offeredCtc * (feePercent / 100)` and guarantee expiry date as `joiningDate + guaranteeDays`.
- Daily recruiter digest: `recruitmentDailyDigest_` scheduled daily at 8 AM, guarded by script properties lease `LEASE_recruitmentDailyDigest_<date>`.
- Strict 2-file architecture with `shared/kit/core/` sync.
- 13/13 tests passing (backend logic, security, browser integration, local preview).
