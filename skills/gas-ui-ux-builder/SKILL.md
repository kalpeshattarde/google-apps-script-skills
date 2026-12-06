---
name: gas-ui-ux-builder
description: Visual-first feature building for Google Apps Script - pick a UI pattern or mockup, understand what it needs, map it to Apps Script services, generate client and server code, connect Sheets data, test and deploy. Use when the user shows/names a screen, mockup or component they want in their Apps Script app.
---

# Choose UI → understand → select implementation → generate → connect data → test → deploy

Input: `[component id or mockup path] [project folder]`. Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Reusable prompt: `feature-prompt-template.md` (the visual browser's "Use in my project" button fills it in).

## 1. Choose the UI
- If the user gave an id/mockup: open `catalog/components.json` entry (or `reference/components.md#<id>`) and the mockup HTML.
- If they described it ("a table where I can filter overdue clients"): run the component selector logic (`skills/gas-visual-component-selector/SKILL.md`) and confirm the choice in one line.
- For ready-made themes and standalone starters: see `templates/sharable-app-templates/ui-options/` (10 presets, 8 card styles, live `ThemeStudio.html`, reference in `reference/ui-ux-templates-guide.md`).
- Check `contexts`: sidebar (300 px) / dialog / web app / external. If the requested context is `no`, say so and propose the closest supported option.

## 2. Understand the feature (write this down for the user, ≤10 lines)
Screens and states (loading, empty, error, success) · user actions · data read/written · who may do what · automations triggered · quotas touched.

## 3. Select the implementation
From the component's `mappings` (in `catalog/ui-mapping.json`): preferred vs alternative, services, methods, signatures, files, auth, scopes, limits. If `whenDifferent` applies (volume, realtime, identity), stop and recommend the other architecture.

## 4. Inspect the project, then generate code
- **Server:** add routes to the project's dispatcher (kit: `API_ROUTES`/`APP_ROUTES` object literals — never top-level assignments from other files). Validate with schemas; `Db.withLock_` for writes; return client-safe values (ISO dates).
- **Client:** for web app screens, prefer the pre-generated `templates/frontend/pages/Page<Name>.html` (together with `KitPages.gs` and `AppShell.html`), where mock code is already removed, links are converted to `<?= baseUrl ?>?page=Name`, and navigation is wired to `KitShell.go(...)`. Alternatively, for views embedded into a single-page `App.html`, copy the mockup's PAGE LOGIC block (it already calls `gasRun(action, payload)` with the same contract as `Api.gs`), drop the MOCK ROUTES block and `mock.js`/`shell.js`, and keep `UiKit.html` (`ui.css` + `ui.js` + `charts.js`).
- Keep: textContent rendering, `UI.busy`, stale-response guards, `UI.showFieldErrors`, keyboard handling.

## 5. Connect data
Add/adjust `SCHEMAS` entries (fields, access, ownRows, searchable), run `setupDatabase()`, migrate existing sheets by matching headers (never rename/delete columns silently). For external data, use `Http.gs` and cache.

## 6. Test
- Server logic: Node tests on fakes (`tests/lib/load-gs.mjs`).
- UI: open the page with the mock server first (fast iteration), then the `/dev` deployment. Check 1366 px and 390 px, dark mode, keyboard only, failure paths (the mockups' "Fail next call" shows what each error should look like).
- Every page of the app, as each role: `node tools/page-check.mjs --project <app> --as owner,editor,viewer` (skill `gas-frontend-quality`) — fix every error before you push.

## 7. Deploy
New version on the existing deployment; Script Properties; triggers from the service account; rollback note.

## Mockup → production checklist
- [ ] Remove `mock.js`, `shell.js`, `<meta name="kit-root">`, the dev bar and MOCK ROUTES.
- [ ] Replace demo data generators with `api()` routes; ensure every mock route has a server counterpart with the same name and payload.
- [ ] Server enforces every rule the mock enforced (validation, conflicts, permissions).
- [ ] Links use `target="_top"`/`_blank`; viewport via `addMetaTag`.
- [ ] No `innerHTML` with data; no secrets in HTML.
- [ ] Sidebar version is single-column if used in Sheets.
