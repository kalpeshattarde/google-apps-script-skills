# Your AKcelerateHQ application

This repository is the home of **one application built for one client** by AKcelerateHQ. It holds the application's code, its full history of changes, and the instructions for testing and publishing it.

> **New to GitHub?** A *repository* (or "repo") is a project folder stored on GitHub.com that remembers every change ever made to it, who made it and why. You can browse it in your web browser. You don't need to install anything to look around.

## Quick facts

| | |
|---|---|
| Client and application | See `project.config.json` (template: [PROJECT_CONFIG.example.json](PROJECT_CONFIG.example.json)) (`client_id`, `client_name`, `application`) |
| Version running now | `core_version` in `project.config.json` |
| Who owns your Google files and data | **You, the client.** The spreadsheet, the Apps Script project and all data stay in your Google account |
| Who maintains this code | AKcelerateHQ (as agreed in your plan) |
| Your plan | `plan` in `project.config.json`: **master** (this repository moves to your GitHub account after acceptance) or **middle** (AKcelerateHQ keeps the repository and manages updates for you) |

## What is in this repository

Think of it as three boxes: the ready-made product, your own changes, and the tools that put the two together.

| Folder or file | In plain words | Who changes it |
|---|---|---|
| `core/` | The **standard application**, exactly as AKcelerateHQ released it. Never edited here by hand | Replaced only by an update from AKcelerateHQ |
| `custom/` | **Your changes**: extra features or replacement screens made only for you | AKcelerateHQ, on your request |
| `tooling/` | Small programs that check, build and publish the application | Replaced with each update |
| `project.config.json` | The project's ID card: client, application, plan, version | AKcelerateHQ |
| `RELEASE_APPROVAL.json` | Your **written approval** of a version. Nothing reaches your live system without it | AKcelerateHQ records it after you approve |
| `ACCESS_REGISTER.json` | A list of every access you gave AKcelerateHQ, where it is kept, when it expires and how to remove it. **Never passwords or keys themselves** | AKcelerateHQ, reviewed with you |
| `.github/workflows/` | The automatic checks and the "publish" buttons (GitHub Actions) | Comes with each update |
| `build/`, `deployments/*.json` | Temporary or private files; never stored in the repository | Nobody (ignored) |

Why `core/` and `custom/` are separate: when AKcelerateHQ improves the standard application, the update replaces `core/` only. **Your customisations in `custom/` are never overwritten.** If an update changes something you customised, the build stops and a person reviews it before anything is published.

## How a change reaches your live system

```mermaid
flowchart LR
  A[Change requested] --> B[AKcelerateHQ makes it<br/>on a branch]
  B --> C[Pull request<br/>automatic checks run]
  C --> D[Published to your<br/>TEST copy]
  D --> E{You try it.<br/>Happy?}
  E -- No --> B
  E -- Yes, in writing --> F[Approval recorded<br/>in RELEASE_APPROVAL.json]
  F --> G[Published to<br/>PRODUCTION]
```

1. Nothing goes live automatically. Every production update is started by a person, on purpose.
2. You always see it first on a **TEST** copy that has no real customer data.
3. Production needs your written approval (an email is enough), recorded in this repository.

## What you can do here (clients)

- **See the history:** click **Commits** to see every change, with a date and a description.
- **See what is being worked on:** the **Pull requests** tab shows proposed changes and their checks (green tick = all checks passed).
- **See releases and publishing:** the **Actions** tab shows every check and every publish, with a log.
- **Ask for something:** use the **Issues** tab, or email AKcelerateHQ as usual.

You don't need to run any commands, install anything, or manage the code yourself.

## For the AKcelerateHQ team

- New project setup: [CLIENT_SETUP.md](CLIENT_SETUP.md)
- Testing, approval, production, updates and rollback: [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)
- Customising safely: [custom/README.md](custom/README.md)
- End of project or transfer to the client: [HANDOVER_CHECKLIST.md](HANDOVER_CHECKLIST.md)
- The full guides (GitHub, clasp, credentials, client workflow) live in AKcelerateHQ's master repository under `docs/`.

## Security in one paragraph

No passwords, API keys, login tokens or Google project IDs are ever stored in this repository. Logins used for publishing are stored as encrypted **GitHub secrets**, one set for this client only. The automatic **Check** stops the project if anyone commits one by mistake. When the relationship ends, every AKcelerateHQ access is removed and recorded ([HANDOVER_CHECKLIST.md](HANDOVER_CHECKLIST.md)).
