# Something went wrong: where is the fix?

**For:** anyone on the AKcelerateHQ team who hits an error and isn't sure which guide covers it.

## Quick start

1. Find **what you were doing** in the list below.
2. Find the message or symptom closest to yours, then follow the link. The fix is in that guide's problems section.
3. Not listed? Copy the **first** red line of the error into a search of this repository's `docs/` folder. Still stuck: ask the AKcelerateHQ owner, and include the full message.

**Never** paste a password, key or clasp login (`.clasprc.json`) into chat, an issue or a document while asking for help. If one has leaked, go straight to [A secret may have leaked](#a-secret-may-have-leaked).

## Setting up your computer

| You see | Fix |
|---|---|
| `'node' is not recognized` (or git, gh, clasp) | [Setup: common problems](../getting-started/SETUP_YOUR_COMPUTER.md#common-problems) |
| `running scripts is disabled on this system` | Same place |
| `clasp login` opens the wrong Google account | Same place |
| `npm test` says browser tests were **skipped** | Same place (install Chrome or Edge) |

## Saving work to GitHub

| You see | Fix |
|---|---|
| `git push` was **rejected** / "fetch first" | [GitHub guide: common mistakes](../github-guide/GITHUB_COLLABORATION_GUIDE.md#common-mistakes-and-how-to-fix-them) |
| **Merge conflict** (`<<<<<<<` marks in a file) | Same place |
| Worked on `main` by accident | Same place |
| A pull request's checks are red ❌ | Same place. Then see [The repository checks fail](#the-repository-checks-fail) |
| The client can't see their repository | Same place |

## Connecting to Google with clasp

| You see | Fix |
|---|---|
| "User has not enabled the Apps Script API" | [clasp guide: common errors](../clasp-guide/CLASP_GETTING_STARTED.md#g-common-errors) |
| Not authorized / `401` / `invalid_grant` | Same place |
| Script ID not found / "Requested entity was not found" | Same place |
| Permission denied / "The caller does not have permission" | Same place |
| "Authorization is required" (an OAuth scope problem) | Same place |
| Pushed with the wrong Google account | Same place |
| Users still see the old version after a push | Same place: a push is not a deployment |
| Can't see or clone a script that lives inside a Sheet | Same place ("Container-bound script") |

## The repository checks fail

`npm run validate` or `npm test` on your computer, or the **Validate** check on GitHub.

| You see | Fix |
|---|---|
| `its Db module differs from shared/kit/core/Db.gs` (any module name) | [Shared code: common problems](../../shared/README.md#common-problems) |
| `localindex.html is stale` | Rebuild the preview: `node tools/build-localindex.mjs <app>` (Password Locker: `node apps/password-locker/tools/build-localindex.mjs`) |
| A **secrets** finding (a key, token or ID in a file) | Remove it. If it was ever real, rotate it first ([SECURITY.md](../../SECURITY.md)). Only a false alarm may go in `tools/validate/allowlist.json`, with a reason |
| An app's tests fail | Run that app alone: `npm run test:apps -- --app <app>`. Read the first ✖ line; it names the test and the expected value |

## Releasing, and deploying to DEV

| You see | Fix |
|---|---|
| Release app: "is already released" | [Release guide: common problems](../deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md#common-problems) |
| Release app: "Run Release app from the main branch" | Same place |
| Deploy to DEV: `"not-configured"` | Same place |
| `update-core`: "core/ does not match the installed release" | Same place |

## A client project

| You see | Fix |
|---|---|
| The create script refuses the folder, or `check` fails on `core/` | [Client setup: common mistakes](../../clients/client-template/CLIENT_SETUP.md#common-mistakes) |
| `The secret PRODUCTION_CLASPRC_JSON is not set` | [Client deployment guide: common errors](../../clients/client-template/DEPLOYMENT_GUIDE.md#common-errors) |
| `production deployment refused: … approves version` | Same place: the approval record is for another version |
| Deploy succeeded but users see the old version | Same place |
| Version limit reached | Same place |

## An app misbehaves after it is deployed

| You see | Fix |
|---|---|
| Permission errors inside the app | [Setup guide: when something doesn't work](../SETUP-GUIDE.md#when-something-doesnt-work) |
| "Only the app owner or an admin can run this" | Same place |
| Staff see nothing although they are on the Users page (Gmail-owned app) | Same place |
| Reminders or other scheduled jobs never run | Same place (triggers) |
| "Service invoked too many times" | A daily Google quota was used up: [clasp guide](../clasp-guide/CLASP_GETTING_STARTED.md#g-common-errors) |

## A secret may have leaked

A password, API key, token or clasp login was committed, pasted or shared:

1. **Change (rotate) it first** at its provider, before anything else ([credentials guide, section 8](../client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md#8-rotating-replacing-a-credential)).
2. Then remove it from the files, and tell the AKcelerateHQ owner directly ([SECURITY.md](../../SECURITY.md#report-a-problem)).

Removing it from the latest commit is not enough: Git keeps it in the history.
