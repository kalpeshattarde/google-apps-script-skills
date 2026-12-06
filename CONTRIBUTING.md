# Contributing

**For:** open-source contributors working in this repository. New here? Start with [README.md](README.md), [AGENT-SETUP.md](AGENT-SETUP.md), and [docs/getting-started/START_HERE.md](docs/getting-started/START_HERE.md).

## Quick start

```powershell
git switch main ; git pull
git switch -c <short-task-name>
#   ... make the change ...
npm run build:check       # check catalog & standalone bundles
npm run validate          # must end with 0 error(s)
npm test                  # runs kit, tools, and apps test suites
```

## The rules

1. **Read before you change.** [AGENTS.md](AGENTS.md), [docs/RULES.md](docs/RULES.md), and the `docs/` of the app you're touching.
2. **Branches:**
   - work on a branch from `develop`;
   - open a pull request into `develop`;
   - `main` changes only through an approved release pull request from `develop`.
3. **Keep the checks green:** `npm run validate` and `npm test`, locally and in CI (**Validate**). A failing check is fixed, not skipped.
4. **Security findings are fixed,** or allowlisted in `tools/validate/allowlist.json` **with a reason and a date**. Never allowlist a real credential: rotate it ([SECURITY.md](SECURITY.md)).
5. **No secrets, no client data, no client projects in this repository.** Client work lives in each client's own repository ([clients/README.md](clients/README.md)).
6. **One app per change where possible.** Each app has its own version and releases. A change to shared tooling re-tests every app; a change to a shared module re-tests the apps that use it.
7. **Product code** goes in the product-specific parts of an app (AGENTS.md lists them). **Framework code** (Db, Auth, Api, WebApp and the rest) is changed only in [shared/](shared/README.md):
   - run `npm run shared:sync` to copy it into every app;
   - run every app's tests;
   - add a line to [shared/CHANGES.md](shared/CHANGES.md).

   `npm run validate` fails if an app's copy was edited by hand.
8. **After changing an app's `src/`,** rebuild its preview: `node tools/build-localindex.mjs <app>` (Password Locker: `node apps/password-locker/tools/build-localindex.mjs`).
9. **Releasing:** raise `version` in `deployment/manifests/apps.json` (and `app.config.json` for apps under `apps/`), note it in the app's `docs/CHANGES.md`, then use **Actions → Release app** from `main` ([release guide](docs/deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md)).
10. **Say exactly what you verified.** "Tests pass" means local tests on fake Google services. Say separately what you checked in a browser, on DEV, or live, and what you didn't.

## Commit messages and pull requests

- Commit message: what the change does, in the present tense ("Add GST line to receipts"). Optional prefix: `feat(app):`, `fix(app):`, `docs:`, `chore:`.
- Pull request description:
  - what changed and why;
  - how you tested it (commands run, pass/fail);
  - what is **not** verified;
  - any new Google permission (scope) or Script Property.

## Reviewing a pull request

- [ ] Does it do what the task asked, and nothing unrelated?
- [ ] No password, key, token, Script ID or client data anywhere in the diff
- [ ] New Google permissions are justified and the narrowest possible
- [ ] Checks green; tests added or updated for new behaviour
- [ ] Docs updated (the app's `CHANGES.md`; guides if a process changed)
