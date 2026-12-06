# AKcelerateHQ Password Locker — instructions for Claude

Generic, white-label company password vault (Google Apps Script + Google Sheets). Code to push lives in `src/`; tests in `tests/` (`node --test "tests/*.test.*"`).

Read [AGENTS.md](AGENTS.md) (product rules) and [docs/CONTINUATION.md](docs/CONTINUATION.md) (current state) first, plus the workspace [../../AGENTS.md](../../AGENTS.md).

Rules
- Inspect before editing; keep working behaviour; smallest change; explain removals.
- Server actions are `case` routes in `apiDispatch` (src/Code.gs); permission checks live in the services. Tables are `SCHEMAS` in src/Database.gs.
- Company name, logo, colour and contact details come from Company profile (SettingsService); never hard-code them in pages, emails, seeds or tests.
- No secrets in code. New Script Properties (prefix `PASSLOCKER_`) and scopes must be listed in README.md.
- Ask before sending messages, changing sharing, deleting data or adding broad scopes.
- After changes to `src/`: rebuild the local preview (`node tools/build-localindex.mjs`), run the tests and both PowerShell checks, then list what to deploy (`node tools/deploy.mjs <target>`, then a new version on the existing deployment) and how to roll back.
