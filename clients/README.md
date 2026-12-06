# clients/

This folder holds **only the template** for client repositories. Real client projects never live here.

| Path | What it is |
|---|---|
| [client-template/](client-template/README.md) | The starting point of every client repository: guides, config example, approval record, access register, workflows |

## How a client project is made

```text
master repository (this one)                     client repository (one per client, private)
──────────────────────────────                   ──────────────────────────────────────────
apps / sales-crm / ...  ──release──> sales-crm-v0.4.0.package.json ──┐
clients/client-template/ ────────────────────────────────────────────┼──> client-007-sales-crm/
deployment/tooling/ (inside every package) ─────────────────────────┘      core/  custom/  tooling/ ...
```

```powershell
node deployment/scripts/create-client-project.mjs --package <file> --client-id CLIENT-007 --client-name "Example Traders" --plan middle --out ..\client-projects\client-007-sales-crm
```

Full steps: [client-template/CLIENT_SETUP.md](client-template/CLIENT_SETUP.md). The whole journey: [docs/collaboration/CLIENT_COLLABORATION_WORKFLOW.md](../docs/collaboration/CLIENT_COLLABORATION_WORKFLOW.md).

## Rules

- Client projects are created **outside** this repository (for example `..\client-projects\`) and pushed to their own **private** GitHub repository. `.gitignore` ignores anything else under `clients/`, and `npm run validate` fails on it.
- No client's code, data, names of people, credentials or Script IDs in this repository. The client list itself is kept in the git-ignored `deployment/manifests/clients.json` (shape: [clients.example.json](../deployment/manifests/clients.example.json)).
- Don't put `core/`, `tooling/` or `build/` in the template: they come from a release package.
