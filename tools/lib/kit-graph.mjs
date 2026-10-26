// What depends on what inside the kit, read from the source files (no Apps Script needed):
// which routes each page calls, which file owns each route, which tables a module declares,
// which integrations and Google services a file uses. Used by tools/create-app.mjs and its tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGE_SPECS } from './pages.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rel = (...p) => path.join(ROOT, ...p);
const read = (p) => fs.readFileSync(rel(p), 'utf8');
const list = (dir, ext) => fs.readdirSync(rel(dir)).filter(f => f.endsWith(ext)).sort().map(f => dir + '/' + f);

export const BACKEND = ['Config', 'Utils', 'Branding', 'Validate', 'Auth', 'Log', 'Db', 'Http', 'Api', 'Jobs', 'Triggers', 'Webhook', 'WebApp']
  .map(n => 'templates/backend/' + n + '.gs');
/** Backend libraries with no routes or triggers of their own: create-app copies them only when asked (--add). */
export const OPTIONAL_BACKEND = ['DbSharding', 'EventBus', 'I18n', 'Migrations', 'SheetsPower', 'WebhooksOut']
  .map(n => 'templates/backend/' + n + '.gs');
export const MODULES = list('templates/modules', '.gs');
export const INTEGRATIONS = list('templates/integrations', '.gs');
export const APP_ROUTES_FILE = 'templates/data/AppRoutes.gs';
export const SCHEMAS_FILE = 'templates/data/Schemas.gs';

/** Icon names of the UI kit (keys of ICONS in mockups/shared/ui.js): what a page's navigation icon may be. */
export const UI_ICONS = (() => {
  const js = read('mockups/shared/ui.js');
  const start = js.indexOf('const ICONS = {');
  const block = js.slice(start, js.indexOf('\n  };', start));
  return [...block.matchAll(/^\s{4}([a-z][A-Za-z0-9]*):/gm)].map(m => m[1]);
})();

/** Server actions a page calls: gasRun('area.action') in the mockup's PAGE LOGIC block. */
export function pageActions(spec) {
  const html = read('mockups/' + spec.mockup);
  const logic = html.slice(Math.max(0, html.indexOf('PAGE LOGIC')));
  return [...new Set([...logic.matchAll(/gasRun\('([a-z][\w]*\.[\w.]+)'/g)].map(m => m[1]))].sort();
}

/** Tables a page names in its payloads ({ table: 'Customers' } for the generic records.* routes). */
export function pageTables(spec) {
  const html = read('mockups/' + spec.mockup);
  const logic = html.slice(Math.max(0, html.indexOf('PAGE LOGIC')));
  return [...new Set([...logic.matchAll(/\b(?:table:|TABLE\s*=)\s*'([A-Z]\w*)'/g)].map(m => m[1]))].sort();
}

/** Kit files a file says it needs in its header ("Needs: core backend, Jobs.gs, WhatsApp.gs; …"). */
export function needs(file) {
  const m = read(file).match(/^ \* Needs:([\s\S]*?)\.(?=\s)/m); // to the end of that sentence (".gs" is not one)
  return m ? [...new Set([...m[1].matchAll(/\b([A-Z]\w*\.gs)\b/g)].map(x => x[1]))] : [];
}

/** route key → owning file, from every route table in the kit. */
export function routeOwners() {
  const owners = {};
  for (const file of [...BACKEND, APP_ROUTES_FILE, ...MODULES]) {
    for (const m of read(file).matchAll(/^\s+'([a-z][\w]*\.[\w.]+)':\s*\{\s*role:/gm)) owners[m[1]] = file;
  }
  return owners;
}

/** The `tables: [...]` a feature module declares. */
export function moduleTables(file) {
  const m = read(file).match(/^\s+tables:\s*\[([^\]]*)\]/m);
  return m ? [...m[1].matchAll(/'(\w+)'/g)].map(x => x[1]) : [];
}

/** SCHEMAS table names a file uses in Db calls (Db.all('X'), Db.create('X', …), requireTableName_ excluded). */
export function dbTables(file) {
  return [...new Set([...read(file).matchAll(/\bDb\.\w+\(\s*'([A-Z]\w*)'/g)].map(m => m[1]))].sort();
}

/** Integration files a source file uses (by the global names they define). */
const INTEGRATION_GLOBALS = {
  'templates/integrations/Messaging.gs': /\bMessaging\./,
  'templates/integrations/WhatsApp.gs': /\bWhatsApp\./,
  'templates/integrations/OpenWA.gs': /\bOpenWA\./,
  'templates/integrations/Razorpay.gs': /\bRazorpay\./,
  'templates/integrations/Reports.gs': /\bReports\./,
  'templates/integrations/DriveFiles.gs': /\bDriveFiles\b|optionalModule_\('DriveFiles'\)/,
  'templates/integrations/AiClient.gs': /\bAi\.\w+\(/,
  'templates/integrations/AiTools.gs': /\bAiTools\b/ // ai.* routes reach it through aiTools_() in AppRoutes.gs
};
export function integrationsUsed(files) {
  const out = new Set();
  const queue = [...files];
  while (queue.length) {
    const src = read(queue.shift());
    for (const [file, re] of Object.entries(INTEGRATION_GLOBALS)) {
      if (!out.has(file) && !files.includes(file) && re.test(src)) { out.add(file); queue.push(file); }
    }
  }
  return [...out].sort();
}

/**
 * OAuth scopes the given files need, from the services they call. Apps Script asks for
 * exactly the scopes in appsscript.json when oauthScopes is set, so a missing one fails at run time.
 */
export const SCOPES = [
  [/\bSpreadsheetApp\./, 'https://www.googleapis.com/auth/spreadsheets.currentonly'],
  [/SpreadsheetApp\.getUi\(\)|\.showSidebar\(|\.showModalDialog\(/, 'https://www.googleapis.com/auth/script.container.ui'],
  [/ScriptApp\.(newTrigger|getProjectTriggers|deleteTrigger)/, 'https://www.googleapis.com/auth/script.scriptapp'],
  [/\bUrlFetchApp\./, 'https://www.googleapis.com/auth/script.external_request'],
  [/\bMailApp\./, 'https://www.googleapis.com/auth/script.send_mail'],
  [/Session\.getActiveUser\(\)/, 'https://www.googleapis.com/auth/userinfo.email'],
  [/\bCalendarApp\./, 'https://www.googleapis.com/auth/calendar'],
  [/\bDriveApp\./, 'https://www.googleapis.com/auth/drive']
];
export function scopesFor(files) {
  const src = files.map(read).join('\n');
  return [...new Set(SCOPES.filter(([re]) => re.test(src)).map(([, scope]) => scope))];
}

/**
 * Splits `const NAME = { … };` in a source file into its top-level entries, each with the
 * comment lines directly above it. `entry` matches the first line of an entry.
 * @return {{ before:string, open:string, entries:Array<{key:string, text:string}>, close:string, after:string }}
 */
function splitObject(src, constName, entry) {
  const open = src.indexOf('const ' + constName + ' = {');
  if (open < 0) throw new Error(constName + ' not found');
  const bodyStart = src.indexOf('\n', open) + 1;
  const closeAt = src.indexOf('\n};', bodyStart);
  const lines = src.slice(bodyStart, closeAt).split(/\r?\n/);
  const starts = [];
  lines.forEach((l, i) => { const m = l.match(entry); if (m) starts.push({ i, key: m[1] }); });
  // An entry owns the comment and blank lines directly above it.
  const owned = starts.map(s => { let i = s.i; while (i > 0 && /^\s*(\/\/.*)?$/.test(lines[i - 1])) i--; return { key: s.key, from: i }; });
  const entries = owned.map((s, n) => {
    const to = n + 1 < owned.length ? owned[n + 1].from : lines.length;
    let text = lines.slice(s.from, to).join('\n').replace(/\s+$/, '');
    if (!text.endsWith(',')) text += ','; // trailing commas are valid, so any order joins safely
    return { key: s.key, text };
  });
  return {
    before: src.slice(0, open),
    open: src.slice(open, bodyStart),
    lead: lines.slice(0, owned.length ? owned[0].from : lines.length).join('\n'),
    entries,
    close: '\n};',
    after: src.slice(closeAt + 3)
  };
}

/** Top-level `function name(` blocks of a source, each with its JSDoc/comment lines. */
function splitFunctions(src) {
  const lines = src.split(/\r?\n/);
  const starts = [];
  lines.forEach((l, i) => { const m = l.match(/^function (\w+)\(/); if (m) starts.push({ i, name: m[1] }); });
  // Each function starts at its comment block; it ends where the next one's comment starts.
  const froms = starts.map(s => { let from = s.i; while (from > 0 && /^(\/\*\*|\s\*|\/\/)/.test(lines[from - 1])) from--; return from; });
  return starts.map((s, n) => ({
    name: s.name,
    text: lines.slice(froms[n], n + 1 < starts.length ? froms[n + 1] : lines.length).join('\n').replace(/\s+$/, '')
  }));
}

/**
 * AppRoutes.gs cut down to the routes in `keys` and the helper functions they call
 * (directly or through other helpers), plus what they need: tables, integrations, scopes.
 */
export function appRoutesSubset(keys) {
  const src = read(APP_ROUTES_FILE);
  const obj = splitObject(src, 'APP_ROUTES', /^  '([a-z][\w]*\.[\w.]+)':/);
  const fns = splitFunctions(obj.after);
  const byName = Object.fromEntries(fns.map(f => [f.name, f]));
  const routes = obj.entries.filter(e => keys.includes(e.key));
  const used = new Set();
  const queue = routes.map(r => r.text);
  while (queue.length) {
    for (const m of queue.shift().matchAll(/\b([A-Za-z]\w*)\(/g)) {
      if (byName[m[1]] && !used.has(m[1])) { used.add(m[1]); queue.push(byName[m[1]].text); }
    }
  }
  const helpers = fns.filter(f => used.has(f.name));
  const code = [obj.before, obj.open + (obj.lead ? obj.lead + '\n' : '') + routes.map(r => r.text).join('\n') + obj.close,
    helpers.length ? '\n\n' + helpers.map(f => f.text).join('\n\n') : '', '\n'].join('');
  const body = routes.map(r => r.text).concat(helpers.map(f => f.text)).join('\n');
  return {
    code,
    routes: routes.map(r => r.key),
    tables: [...new Set([...body.matchAll(/\bDb\.\w+\(\s*'([A-Z]\w*)'/g)].map(m => m[1]))].sort(),
    integrations: Object.entries(INTEGRATION_GLOBALS).filter(([, re]) => re.test(body)).map(([f]) => f),
    scopes: [...new Set(SCOPES.filter(([re]) => re.test(body)).map(([, s]) => s))]
  };
}

/** Schemas.gs with only the tables in `names` (order kept), then `extra` entries (code, e.g. own tables); setupDatabase() and helpers stay. */
export function schemasSubset(names, extra = []) {
  const obj = splitObject(read(SCHEMAS_FILE), 'SCHEMAS', /^  ([A-Z]\w*): \{$/);
  const all = obj.entries.map(e => e.key);
  const missing = names.filter(n => !all.includes(n));
  if (missing.length) throw new Error('Unknown tables: ' + missing.join(', '));
  const kept = obj.entries.filter(e => names.includes(e.key));
  const internal = obj.entries.filter(e => /^\s+internal: true,/m.test(e.text)).map(e => e.key); // not served by records.*
  return { code: obj.before + obj.open + kept.map(e => e.text).concat(extra).join('\n\n') + obj.close + obj.after, tables: kept.map(e => e.key), all, internal };
}

export { PAGE_SPECS, read };
