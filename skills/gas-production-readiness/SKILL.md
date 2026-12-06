---
name: gas-production-readiness
description: Run an evidence-based release-readiness review of a Google Apps Script app covering security, data integrity, tests, responsive UI, quotas, configuration, deployment, rollback and real-service verification. Use before pilots or production releases.
---

# Production readiness gate

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Files used here: `tests/run-all.mjs`, `tools/security-scan.mjs`, `tools/gas-local.mjs`, `tools/live-check.mjs` and `skills/gas-production-readiness/readiness-checklist.md`.
## Gate 1 — build and static checks
Run documented build --check commands and static/security scans. Verify no secrets, real customer data, unsafe HTML injection, duplicate globals, broken links, stale generated pages or unreviewed broad OAuth scopes. Confirm modules/pages/routes are registered and generator dependencies are complete.

For a security review with findings (OWASP Top 10:2025, Apps Script checklist), run `gas-security-review` and attach its summary to this gate.

For the pages: `node tools/page-check.mjs --project <app> --as <every role that uses it>` (skill `gas-frontend-quality`) must report no errors; attach its last line to this gate.

## Gate 2 — business logic and data
Run unit/integration tests, randomized/load-order tests and edge-case suite. Test server permission boundaries, cross-user/ownRows access, validation, duplicate requests, conflicts, migrations and rollback safety. Financial/state changes must be idempotent and audit logged.

## Gate 3 — UI and accessibility
Run browser tests and screenshot review at relevant viewports. Test loading, empty, error, success, slow response, validation, keyboard access, focus and themes. State browser coverage honestly; headless Chromium is not proof of Safari/Firefox behavior.

## Gate 4 — operations
Check timezone, trigger owner, duplicate triggers, Script Property names, setup instructions, minimum OAuth scopes, retry limits, locks, checkpoints, log redaction, quota behavior and backup plan. Verify deployment URL/version and rollback instructions. Never print secrets or ask the user to paste tokens into chat.

## Gate 5 — real-world verification
For the kit's own templates, recipe 35 (`recipes/35-verify-on-your-account.md`) lists each check that needs a real account, how to run it with `contextProbe_()`, and where to record the result.
Classify every check as: (1) local/unit tests on fakes, (2) browser tests on mock server/emulator, (3) emulator rehearsal, (4) real Google account/service verification, or (5) real provider integration verification. Do not claim the last two passed unless they actually ran with authorization. No production write, external message, sharing change, payment or deployment without explicit authorization.

## Final report
Verdict: Ready for pilot / Ready with blockers / Not ready. Include passed checks with command/evidence, failed checks/reproduction/severity, live tests still unverified, risks, rollback and next steps. A gate reduces avoidable defects; it cannot guarantee zero issues or replace monitoring.
