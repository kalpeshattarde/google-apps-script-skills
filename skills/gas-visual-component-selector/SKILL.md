---
name: gas-visual-component-selector
description: Find the right UI pattern for a Google Apps Script feature from the visual catalog (80+ components with mockups) - matches a described need to components, checks sidebar/dialog/web app compatibility and implementation type, and outputs a short component brief. Use when deciding what UI to build or whether something is possible in Apps Script.
---

# Pick the component (and say honestly if Apps Script can do it)

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Sources: `catalog/components.json` (machine), `reference/components.md` (readable), `previews/index.html` (visual browser for the user).

## Procedure
1. Extract from the request: **job** (view/edit/approve/book/notify/analyze), **data** (entity, volume), **context** (inside Sheets sidebar, dialog, web app, external site), **users** (internal/external, Google accounts?), **constraints** (mobile, offline, realtime).
2. Search the catalog: match `keywords`, `name`, `summary`, `problem` (grep `catalog/components.json` or read `reference/components.md`). Shortlist ≤3.
3. Filter by `contexts[<context>]`: `yes` > `limited` > `no`. `limited` means it works with compromises (read the component's limitations).
4. Check `implementation`:
   - `native` — Apps Script/Workspace feature (menus, alerts, Google Forms, Sheets charts)
   - `custom` — HTML/CSS/JS in HTML Service (this kit)
   - `library` — needs an external JS library (see `reference/integrations.md`)
   - `backend` — needs a separate service
   - `unsupported` — not possible in Apps Script; give the alternative
5. Read `whenNotToUse` and `limitations`; if they apply, pick the next candidate or recommend a different architecture (`mapping.whenDifferent`).

## Output: component brief

```
Component: <name> (<id>) — <implementation>, <complexity>
Why: <one line tied to the user's need>
Works in: sidebar <yes/limited/no> · dialog … · web app … · external …
Mockup: <mockups/...html> (open "Implementation notes")
Server: <services + main routes>
Files: <files>; in kit: <filesInKit>
Watch out: <top 2 limitations/security notes>
Next: the gas-ui-ux-builder skill with <id> <project>
```

## Quick map of common asks
| Ask | Component id(s) |
|---|---|
| Manage records in a sheet nicely | `crud-data-table`, `advanced-filter-builder` |
| Owner dashboard | `kpi-cards`, `date-range-filter-dashboard`, `line-area-charts` |
| Client sign-up / intake | `multi-step-wizard`, `google-forms-integration` |
| Book sessions | `appointment-scheduler`, `customer-portal` |
| Chase payments | `payment-installment-tracker`, `campaign-messaging` |
| Team tasks | `kanban-board` |
| Sales | `mini-crm`, `sales-pipeline` |
| Tools inside Sheets | `sheets-sidebar`, `custom-menu`, `sheets-modal-dialog` |
| Ops/admin | `background-job-progress`, `execution-logs-viewer`, `user-roles-permissions`, `admin-control-panel` |
| Live collaboration / offline / camera | `realtime-websocket-push`, `offline-pwa`, `camera-qr-scanner` (limits) |
