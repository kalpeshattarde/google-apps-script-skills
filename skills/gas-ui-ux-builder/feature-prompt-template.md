Implement the "{{componentName}}" pattern ({{componentId}}) in my Google Apps Script project.

Project: {{projectPath}}
Where it runs: {{context}}
Data source: {{dataSource}}
Users and identity: {{identity}}
Extra requirements: {{notes}}

Use the Google Apps Script kit's gas-ui-ux-builder skill (kit folder "google-apps-script-skills"; any agent — see AGENT-SETUP.md in the kit):
- Visual reference: {{mockup}} — open it, use "Implementation notes", and copy its page logic (the part after "PAGE LOGIC").
- Implementation mapping: {{mappings}} (reference/ui-mapping.md)
- Recipes: {{recipes}}
- Code to reuse: templates/backend (Api.gs, Db.gs, Validate.gs, Auth.gs, Log.gs …), templates/data/Schemas.gs, templates/frontend/UiKit.html

Work in this order and keep me informed:
1. Inspect my project first: appsscript.json (runtime, timeZone, oauthScopes, webapp), every .gs/.html file, existing helpers, naming, how the UI calls the server, and the sheets involved. Reuse what exists; do not duplicate a working helper with a kit module unless you explain why.
2. Tell me in a few lines: the screens/states you will build, the server routes and their roles, the sheet schema (columns + types), and any change to deployment settings or scopes. Point out anything that needs a different architecture (see the component's limitations).
3. Implement the smallest complete version:
   - Server: routes in the single api() dispatcher (or my existing equivalent), validation on the server, LockService around writes, ISO strings instead of Date objects in responses, helpers named with a trailing underscore.
   - Client: loading, empty, success and error states; data rendered with textContent (never innerHTML from data); keyboard access; works at 390 px width.
   - No secrets in code: Script Properties only.
4. Test: run any existing tests; add focused tests if the project has a harness (or adapt tests/lib/load-gs.mjs); verify the UI in the browser or with the /dev deployment.
5. Finish with: files changed, Script Properties to set, triggers to install, deployment steps (new version on the existing deployment), how to roll back, and what remains unverified.
