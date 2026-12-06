# tooling/

The small programs that check, build, update and publish a client project. They need only Node.js 22+ (nothing to install).

**Where they come from:** this folder is maintained in AKcelerateHQ's master repository (`deployment/tooling/`) and travels inside every release package. In a client repository it is `tooling/`, and it is **replaced with each update**: don't edit it there.

| Command (run from the client repository's folder) | What it does |
|---|---|
| `node tooling/check.mjs` | Checks everything without changing anything: config, that `core/` is untouched, customisations, no committed secrets, access register dates. ✖ = must fix, ⚠ = reminder |
| `node tooling/check.mjs --for production --confirm-client CLIENT-007 --confirm-version 0.5.0` | Also checks the approval record and your typed confirmation (the production workflow runs this) |
| `node tooling/build.mjs` | Puts `core/` + `custom/` together into `build/` (what gets published) |
| `node tooling/build.mjs --record-override Index.html --reason "…"` | Start replacing a core file for this client (see `custom/README.md`) |
| `node tooling/build.mjs --accept-override Index.html` | After reviewing an update to a replaced file |
| `node tooling/update-core.mjs --package <file> --report update-report.md` | Install a new release of the app (replaces `core/` and `tooling/`, never `custom/`) |
| `node tooling/deploy.mjs --env test --target deployments/test.json --dry-run` | Show what a deploy would do, without doing it |
| `node tooling/deploy.mjs --env test --target deployments/test.json` | Publish `build/` to TEST from your PC |
| `node tooling/deploy.mjs --summary deployment-log.json` | Print a saved deployment log |
| `bash tooling/gitleaks.sh git .` | Secret scan of the whole history (Linux CI only; on Windows install gitleaks and run `gitleaks git .`) |

**Files**

| File | Purpose |
|---|---|
| `check.mjs`, `build.mjs`, `update-core.mjs`, `deploy.mjs` | The commands above |
| `lib/common.mjs` | Shared helpers |
| `lib/package.mjs` | Reads and verifies release packages (every file has a SHA-256 fingerprint) |
| `lib/project.mjs` | Rules for `project.config.json`, `core/`, the approval record and the access register |
| `lib/build.mjs` | How `core/` and `custom/` are combined, and the override rules |
| `lib/clasp-deploy.mjs` | The only code that runs clasp: `push --force`, then `update-deployment <id>` |
| `lib/scan.mjs`, `lib/vendor/` | Secret-detection rules (a copy of the master repository's, shipped in the package) |
| `gitleaks.sh` | Downloads gitleaks 8.30.1, checks its SHA-256, runs it |
