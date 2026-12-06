# AKcelerateHQ Interior Project & Payment Tracker — instructions for AI coding agents

Google Apps Script project from the kit at the repository root (`../..`; blueprint services; choices in `app.json`).
Code to push lives in `src/`; tests in `tests/` (`node --test "tests/*.test.mjs"`).
`BRIEF.md` (written by create-app, when present) is the brief for this app: what it must do, its plan and the build steps. Read it before any change; ask about parts marked _Not given_; keep it current.
Use the kit's skills (`google-apps-script`, `gas-app-blueprints`, `gas-ui-ux-builder`, `gas-user-accounts`, `gas-app-branding`) and its templates and recipes instead of inventing patterns.
Install them for your agent once: `node "../../tools/install-skills.mjs" --agent <claude|codex|antigravity|gemini|cursor|copilot|all>` (kit file `AGENT-SETUP.md`). Without skills support, read `../../SKILL.md` first; it routes to the right skill file.

Rules
- Inspect before editing; keep working behaviour; smallest change; explain removals.
- Server actions are routes in `APP_ROUTES` (src/AppRoutes.gs); tables in `SCHEMAS` (src/Schemas.gs). No new public functions, no top-level cross-file references.
- Kit files in src/ (everything except Config.gs's APP block, Schemas.gs, AppRoutes.gs) are not edited unless noted in README.md.
- Company name, logo and colours come from Settings → Branding (Branding.gs); never hard-code them in pages or emails.
- No secrets in code. New Script Properties and scopes must be listed in README.md.
- Ask before sending messages, changing sharing, deleting data or adding broad scopes.
- After changes: run the tests, then list what to deploy (new version on the existing deployment) and how to roll back.
