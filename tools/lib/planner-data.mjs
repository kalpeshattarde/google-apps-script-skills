// Facts the browser's project wizard (previews/planner.js) needs to work out the same plan as
// planApp() in tools/lib/create-app.mjs — without Node or the kit's source files.
// Used by tools/build-catalog.mjs (→ GAS_CATALOG.planner in previews/catalog-data.js).
//
// planApp() reads whole files; every part of its result is a union over pages, route keys and
// files, so storing the per-page / per-route / per-file pieces is enough to rebuild it exactly.
// tests/planner.test.mjs checks that the two agree for every blueprint and sign-in mode.
//
// The page notes and table fields are for the project prompt (previews/brief.js): what each page
// is for and must do in production (the mockup's implementation notes), and each table's columns.
import vm from 'node:vm';
import * as G from './kit-graph.mjs';
import { BLUEPRINTS } from './blueprints.mjs';
import { CORE, MOCK_ONLY, SIDEBAR_ACTIONS, ADDABLE } from './create-app.mjs';

const uniq = (a) => [...new Set(a)].sort();
const secrets = (src) => uniq([...src.matchAll(/getSecret_\('([A-Z][A-Z0-9_]*)'\)/g)].map(m => m[1]));
const settings = (src) => uniq([...src.matchAll(/getSetting_\('([A-Z][A-Z0-9_]*)'\s*[,)]/g)].map(m => m[1]));

function fileFacts(file) {
  const src = G.read(file);
  const isModule = G.MODULES.includes(file);
  return {
    scopes: G.scopesFor([file]),
    secrets: secrets(src),
    settings: settings(src),
    needs: G.needs(file),
    tables: isModule ? uniq([...G.moduleTables(file), ...G.dbTables(file)]) : [],
    jobs: isModule && /^\s+jobs:\s*\{/m.test(src),
    triggers: isModule && /^\s+triggers:\s*\[/m.test(src),
    handlers: isModule ? uniq([...src.matchAll(/handler:\s*'(\w+)'/g)].map(m => m[1])) : [],
    http: /\bHttp\.\w+\(/.test(src)
  };
}

// The mockup's implementation notes (<script id="gas-notes">): the parts a project prompt uses.
function pageNotes(mockup) {
  const m = G.read('mockups/' + mockup).match(/<script type="application\/json" id="gas-notes">([\s\S]*?)<\/script>/);
  const n = m ? JSON.parse(m[1]) : {};
  return { summary: n.summary || '', catalogId: n.catalogId || '', production: n.production || [], limits: n.limits || [] };
}

// SCHEMAS evaluated on its own (Schemas.gs reads no other file at load time — kit rule), reduced to
// what a person or an agent needs to know about each table. Function defaults are reported as "computed".
function tableFacts() {
  const S = vm.runInNewContext(G.read(G.SCHEMAS_FILE) + '\n;SCHEMAS', {});
  const out = {};
  Object.keys(S).forEach(name => {
    const t = S[name];
    out[name] = {
      sheet: t.sheet || name,
      key: t.key,
      access: t.access ? { read: t.access.read, write: t.access.write, delete: t.access.delete } : null,
      ownRows: t.access && t.access.ownRows ? { field: t.access.ownRows.field, role: t.access.ownRows.role, ops: t.access.ownRows.ops } : null,
      fields: Object.keys(t.fields).map(f => {
        const d = t.fields[f], x = { name: f, type: d.type };
        ['required', 'unique', 'readOnly', 'hidden'].forEach(k => { if (d[k]) x[k] = true; });
        if (d.values) x.values = d.values.slice();
        if (d.auto) x.auto = d.auto;
        if (d.computed || d.formula) x.computed = true;
        return x;
      })
    };
  });
  return out;
}

function routeFacts(keys) {
  const ar = G.appRoutesSubset(keys);
  return { tables: ar.tables, integrations: ar.integrations, scopes: ar.scopes, secrets: secrets(ar.code), settings: settings(ar.code) };
}

/** Plain JSON for GAS_CATALOG.planner. */
export function plannerData() {
  const owners = G.routeOwners();
  const appKeys = Object.keys(owners).filter(k => owners[k] === G.APP_ROUTES_FILE).sort();
  const files = {};
  [...G.BACKEND, ...G.OPTIONAL_BACKEND, ...G.MODULES, ...G.INTEGRATIONS].forEach(f => { files[f] = fileFacts(f); });
  const appRoutes = {};
  appKeys.forEach(k => { appRoutes[k] = routeFacts([k]); });
  return {
    core: CORE,
    backend: G.BACKEND,
    optionalBackend: G.OPTIONAL_BACKEND,
    addable: ADDABLE,
    modules: G.MODULES,
    integrations: G.INTEGRATIONS,
    appRoutesFile: G.APP_ROUTES_FILE,
    schemaTables: G.schemasSubset([]).all,
    schemaInternal: G.schemasSubset([]).internal,
    icons: G.UI_ICONS,
    scopeOrder: G.SCOPES.map(([, s]) => s),
    sidebarActions: SIDEBAR_ACTIONS,
    mockOnly: MOCK_ONLY,
    owners,
    files,
    appRoutesBase: routeFacts([]),
    appRoutes,
    pages: G.PAGE_SPECS.map(s => Object.assign({ name: s.name, title: s.title, section: s.section, icon: s.icon, mockup: 'mockups/' + s.mockup, minRole: s.minRole, actions: G.pageActions(s), tables: G.pageTables(s) }, pageNotes(s.mockup))),
    schemas: tableFacts(),
    blueprints: BLUEPRINTS.map(b => ({ id: b.id, name: b.name, summary: b.summary, home: b.home, pages: b.pages, auth: b.auth, integrations: b.integrations || [], tables: b.tables || [], toBuild: b.toBuild || [], rename: b.rename || {}, prompts: b.prompts || [] }))
  };
}
