---
name: gas-clasp
description: Work on Apps Script locally with clasp 3 - install and sign in (own OAuth client, several accounts), create or clone without overwriting a kit project's manifest, .clasp.json and .claspignore, push/pull (push replaces the whole project), versions and deployments, Cloud logs, run-function, MCP mode and the Claude Code plugin, CI, 2.x vs 3.x command names. Use for any clasp setup or error.
---

# clasp: Apps Script from your computer

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Docs: `clasp` (the README is the reference for clasp 3), `claspGuide` (Google's guide — still shows 2.x names and Node 20, see §7), `executionApi`, `webApps`, `logging`. Facts with dates: `research/sources.md` ("clasp 3 and OWASP Top 10:2025"). Related skills: `gas-deployment-maintenance` (release process, one `/exec` URL), `gas-deployment-emulator` (rehearse locally before pushing), `gas-app-blueprints` (projects from `create-app`), `gas-migration` (editor → clasp + git).

Facts below are for **clasp 3.4.1** (2026-08-28). Run `clasp --version`; on an older 2.x, see §7.

## 1. Set up once

1. Node.js **22 or later** (`node -v`), then `npm install -g @google/clasp`.
2. Turn on the **Apps Script API** for your account: script.google.com/home/usersettings. Without it every command fails with "Script API not enabled".
3. `clasp login` (opens a browser; `--no-localhost` prints a code instead, `--redirect-port <port>` fixes the port). Credentials go to `.clasprc.json` in your home folder — a secret: never copy it into a project, a prompt or CI logs.
4. Several Google accounts: `clasp login --user work`, then add `--user work` to any command. `clasp show-authorized-user` says who is signed in and whether clasp's own OAuth client or yours is used.
5. An organization that blocks third-party apps: ask the admin to allow clasp's client (the README names its client id), or use your own Cloud project — an OAuth client of type **Desktop app**, Apps Script API enabled — and `clasp login --user <name> --creds client_secret.json`. Keep `client_secret.json` out of git.

## 2. Start a project — without overwriting a kit project

| Situation | Do |
|---|---|
| New project from `create-app` (it already has `src/appsscript.json`) | **Create the script from an empty folder**, then copy only its id — see below |
| An existing script you want locally | `clasp clone-script <scriptId or script URL> --rootDir src` in an empty folder; commit right away (the baseline, `gas-migration`) |
| A brand-new empty project | `clasp create-script --type sheets --title "<App>" --rootDir src` in an empty folder |

`clasp create-script` creates the project and then **pulls its default files (`appsscript.json`, `Code.gs`) into the root folder, replacing files with the same name** (clasp 3.4.1 source). Inside a generated project that would swap the generated manifest — time zone, the minimal OAuth scopes, web app access — for Google's default. So, for a generated project (shell-neutral, one command per line):

```text
mkdir ../my-app-script
cd ../my-app-script
clasp create-script --type sheets --title "My App"
```

Open `../my-app-script/.clasp.json`, copy its `scriptId`, then in the app folder copy `.clasp.json.example` to `.clasp.json` and paste it (it already says `"rootDir": "src"`). Delete the helper folder. `--type`: `standalone` (default), `sheets`, `docs`, `slides`, `forms` (bound to a new file), `webapp`, `api`; `--parentId <fileId>` binds to an existing file.

Already ran it inside the project? Restore `src/appsscript.json` (`git checkout -- src/appsscript.json`, or make the project again with the same `create-app` command plus `--force`, which rewrites only generated files) and delete `src/Code.gs` before you push.

## 3. Project files

| File | What it holds | In git? |
|---|---|---|
| `.clasp.json` | `scriptId` (required), `rootDir` (kit: `src`), optional `projectId` (Cloud project, for logs), `filePushOrder`, `scriptExtensions` (default `.js`, `.gs`), `htmlExtensions` (`.html`), `skipSubdirectories` | Projects from `create-app` ignore it and commit `.clasp.json.example` (each developer may point at their own copy of the script); commit it when one shared script is the target |
| `.claspignore` | multimatch patterns, **relative to `rootDir`** (`**/node_modules/**` for folders, not `.gitignore` style). Without one, clasp sends only `appsscript.json`, `.gs`/`.js`/`.ts` and `.html` files and skips `.git` and `node_modules` | Yes |
| `src/appsscript.json` | Time zone, runtime V8, OAuth scopes, web app / API settings | Yes |
| `~/.clasprc.json` | Your tokens | **Never** |

The kit's `.gs` files load correctly in any order (no top-level cross-file references — `AGENTS.md`), so `filePushOrder` is not needed; never rely on it to paper over a load-order bug. Several targets (test and live scripts): one settings file per target and `--project <file>` on each command.

## 4. Daily commands

| Task | clasp 3 | Notes |
|---|---|---|
| What would be sent | `clasp show-file-status` | Check before the first push of a project |
| Send local files | `clasp push` (`--watch` repeats it) | **Replaces the whole online project** with what you push: files you didn't push are gone from the editor. Someone edited in the browser? `clasp pull` first. `-f` overwrites the manifest without asking |
| Fetch online files | `clasp pull` (`--versionNumber <n>`) | `--deleteUnusedFiles` removes local files the server no longer has (asks first) |
| Open the editor | `clasp open-script` | `open-web-app`, `open-container`, `open-credentials-setup` |
| Freeze a version | `clasp create-version "v1.4 reminders"` | Versions are immutable |
| Release on the same `/exec` URL | `clasp update-deployment <deploymentId> -V <version> -d "<what changed>"` | Keeps the URL; `gas-deployment-maintenance`. Without `-V` it makes a new version |
| New deployment (new URL) | `clasp create-deployment -d "<description>"` | Only for a new channel — users bookmark `/exec` |
| List / roll back | `clasp list-deployments`, `clasp list-versions`, then `update-deployment <id> -V <older version>` | |
| Remove a deployment | `clasp delete-deployment <id>` | `--all` removes every one — ask first |

Before every `clasp push` of a kit project: `node --test "tests/*.test.mjs"` in the project, and optionally a rehearsal with `node <kit>/tools/gas-local.mjs serve --project .` (`gas-deployment-emulator`).

## 5. Logs, running functions, APIs

- `clasp tail-logs` (`--watch`, `--json`, `--simplified`) prints **Cloud Logging** entries from `console.log` — not `Logger.log`. It needs the script's Cloud project: `clasp setup-logs` (sets `projectId`). The kit's `Log.gs` also writes `_Logs` in the spreadsheet.
- `clasp run-function <name> [-p '["arg"]']` runs a function through the Apps Script API: the script must be deployed as an **API executable** (`executionApi` in the manifest), and you need your own OAuth client (`login --creds … --use-project-scopes`). Prefer running setup functions (`setupDatabase`, `installTriggers`) once in the editor; every public function is reachable this way, so they all check the caller (`AGENTS.md` §4).
- `clasp list-apis`, `enable-api <api>`, `disable-api <api>`: advanced services and their Cloud APIs (`gas-advanced-services`).

## 6. Agents, MCP and CI

| Use | How | Limits |
|---|---|---|
| Claude Code plugin | `/plugin install @google/clasp` (from clasp's README) | Third-party code with your Google tokens: install only on a machine you trust |
| MCP server | `claude mcp add clasp -- npx -y @google/clasp mcp`; Gemini CLI: `gemini extensions install https://github.com/google/clasp` | **Experimental**; tools: push, pull, create project, clone project, list projects — no versions or deployments; uses the same `clasp login` credentials |
| Agent rules | Agents may run `clasp show-file-status`, `push` to a **test** script, `pull`; ask the person before `push` to a live script, any `create-deployment`/`update-deployment`/`delete-*`, or `run-function` | Same rule as `gas-deployment-maintenance`: changes on Google are the person's call |
| CI | `--adc` reads application-default credentials, but clasp's README marks service accounts **experimental / not working** (and a service account can't own scripts). Today: run releases from a person's machine | Never put `.clasprc.json` into CI secrets you can't rotate |

## 7. 2.x names, Google's guide, and errors

clasp 3 keeps most 2.x names as aliases (`clasp --help` lists both): `create`, `clone`, `push`, `pull`, `deploy` (= `create-deployment`), `redeploy` (= `update-deployment`), `version`, `versions`, `deployments`, `undeploy`, `status`, `logs`, `run`, `list`, `apis`, `mcp`. Renamed without an alias: `open --web` → `open-web-app`, `open --addon` → `open-container`, `open --creds` → `open-credentials-setup`, `logs --open` → `open-logs`, `apis enable|disable <api>` → `enable-api|disable-api <api>`, `deploy -i <id>` → `update-deployment <id>`; `settings` is gone. **Google's clasp guide** (updated 2026-09-03) still writes `clasp redeploy <id> <version> <description>` with positional arguments and Node 20 — in clasp 3 use `clasp update-deployment <id> -V <version> -d "<description>"` and Node 22. clasp 3 no longer compiles TypeScript: build with a bundler first, push the output folder as `rootDir`.

| Error or symptom | Fix |
|---|---|
| "Script API not enabled" on every command | §1 step 2 (the setting is per account: check `show-authorized-user`) |
| "Project file already exists." | `create-script` in a folder with `.clasp.json`: use an empty folder (§2) |
| Editor shows `Code.gs` and a default manifest after the first push | `create-script` ran inside the project: restore `src/appsscript.json`, delete `src/Code.gs`, push again |
| Files missing online after a push | `push` replaces everything: they weren't in `rootDir`, were ignored by `.claspignore`, or start with `.` — check `show-file-status` |
| Someone's browser edits vanished | A push without a pull replaced them: if a version holds them, `clasp clone-script <scriptId> <n>` in an empty folder and copy them back; then agree that changes go through git and clasp only |
| `tail-logs` shows nothing | `console.log` only, and `setup-logs` first |
| `run-function` refuses | Not deployed as API executable, or not your own OAuth client |
| Anything else | `DEBUG=clasp:*` before the command (PowerShell: `$env:DEBUG='clasp:*'`) for a detailed log |

## 8. Checklist

- [ ] Node 22+, clasp 3 (`clasp --version`), Apps Script API on, signed in as the right account (`show-authorized-user`).
- [ ] Kit projects: script created in an empty folder, only `scriptId` copied; `src/appsscript.json` is the generated one.
- [ ] `.clasprc.json` and any `client_secret.json` are outside git; `.claspignore` reviewed; `show-file-status` lists only `src` files.
- [ ] Tests pass before every push; releases use `update-deployment` on the existing deployment.
- [ ] The person approved every push to a live script and every deployment change.
