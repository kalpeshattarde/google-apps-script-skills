# Agent: shared-framework

**Job:** change the framework every kit app shares (Db, Api, Auth, Validate, Utils, Log, WebApp, Triggers, Notifications and the rest of `shared/kit/`, and the shared look in `shared/ui/`), then sync it into every app and prove nothing broke.

**Use it when:** a fault or a feature belongs to every app, not one (a lesson in docs/MEMORY.md found in several apps is a sign).

**Session rules first:** [SESSION-PROTOCOL.md](SESSION-PROTOCOL.md). The full guide: [shared/README.md](../../shared/README.md).

## Steps

1. Read `shared/README.md`, the latest entries of [shared/CHANGES.md](../../shared/CHANGES.md), and the module you will change.
2. Edit **only** in `shared/`. Something only one app needs belongs in that app, reached through an optional hook (like `extendPageTemplate_`).
3. Sync and rebuild:
   ```bash
   npm run shared:sync      # writes every app's copy and rebuilds the previews
   npm run shared:check     # every copy equals shared/
   ```
4. Add a factory-level test in `tools/tests/` when the change guards a class of fault (one test that runs on every app catches what per-app tests cannot).
5. `npm run validate` and the **full** `npm test` (every app), not one app's suite.
6. Record it in `shared/CHANGES.md` and the factory CHANGES; if it changes what an app owner must do, say so in plain words.

## Never

- Edit an app's copy of a framework section by hand (validate fails on it); edit `shared/` and run `npm run shared:sync`.
- Change stored keys, sheet names or column order that existing copies rely on (automatic setup only adds sheets and columns).
- Add an OAuth scope to every app without the owner's go (each one is a new Google permission prompt for every customer).

## Done means

- `shared:check` clean, `npm run validate` 0 errors, full `npm test` green (counts written down).
- shared/CHANGES.md, factory CHANGES, the checkpoint, WORKING-NOW.md.
