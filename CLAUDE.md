# Instructions for all AI Agents

Read [AGENTS.md](AGENTS.md) and [CONTINUATION.md](CONTINUATION.md) first. For portfolio apps under `apps/`, also check [docs/RULES.md](docs/RULES.md), [docs/CODE.md](docs/CODE.md), and the app's own `AGENTS.md` / `docs/CONTINUATION.md`.

- **Start:** run `npm run validate`, `node tests/run-all.mjs`, `npm run test:tools`, and `npm run test:apps` as appropriate for the area you change.
- **Shared framework vs kit templates:**
  - `templates/` holds the canonical kit templates and generator inputs (`tools/create-app.mjs`).
  - `shared/kit/` holds the synced framework modules shared across the 30 consolidated apps under `apps/`: edit `shared/`, then run `npm run shared:sync` rather than hand-editing copied module blocks inside `apps/<id>/src/Code.gs`.
- **Open-source hygiene:** never commit secrets, API keys, `.clasprc.json`, live spreadsheet/script/deployment IDs, real personal emails/phone numbers, or local machine paths.
