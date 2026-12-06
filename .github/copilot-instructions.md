# Instructions for GitHub Copilot

The rules for every AI in this repository are in [AGENTS.md](../AGENTS.md). Read it first, then [docs/agents/SESSION-PROTOCOL.md](../docs/agents/SESSION-PROTOCOL.md): the owner switches between several AI tools and accounts, and any session can stop mid-task.

- **Start:** read [docs/agents/WORKING-NOW.md](../docs/agents/WORKING-NOW.md) (the task in flight), `git status`, then the latest checkpoint at the top of [docs/CONTINUATION.md](../docs/CONTINUATION.md).
- **Before your first edit:** write your task in WORKING-NOW.md; tick its steps as you go.
- **Recurring jobs** have playbooks in [docs/agents/](../docs/agents/README.md).
- **Checks:** `npm run validate` and `npm test` (Node built-ins only, no install).
- **Code layout:** each app is `apps/<id>/src/Code.gs` + `src/Index.html` + `src/appsscript.json` (Google Apps Script). Framework sections in `Code.gs` are copies of `shared/kit/`: change `shared/`, then `npm run shared:sync`. Kit templates live in `templates/` at the repository root.
- **Never** without the owner asking: commit, push, publish, push templates to Google, send messages, change sharing. Never put secrets, Google or Gumroad IDs, copy links or personal data in the repository.
