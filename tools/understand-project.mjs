#!/usr/bin/env node
// tools/understand-project.mjs — a mental model of any Google Apps Script project, built from its source only:
//   • a Markdown report with a Mermaid topology diagram (files, routes, tables, triggers, integrations, hotspots),
//   • a knowledge graph in the shape Understand-Anything uses (project, nodes, edges, layers, tour) as JSON,
//   • a self-contained interactive dashboard (one HTML file, no CDN, no innerHTML): layered graph, search,
//     details per node, neighbours, guided tour,
//   • a comparison of two graphs (what was added or removed, and what still points at a removed part),
//     in the spirit of REA's artifact comparison.
// Inspired by Understand-Anything (Egonex-AI, MIT) and REA (morluto, MIT); nothing is copied from them.
// Node built-ins only; works on multi-file projects and on single-file apps whose Code.gs is split by
// `// MODULE: Name.gs` section markers (the sister repo's generated apps), which become virtual files.
//
// Usage:
//   node tools/understand-project.mjs <folder>                        Markdown report to stdout
//   node tools/understand-project.mjs <folder> --out model.md         Markdown report to a file
//   node tools/understand-project.mjs <folder> --json [graph.json]    knowledge graph (stdout, or a file)
//   node tools/understand-project.mjs <folder> --html dashboard.html  interactive dashboard (open in a browser)
//   node tools/understand-project.mjs <folder> --mermaid              Mermaid flowchart only
//   node tools/understand-project.mjs <folder> --compare old.json     changes since an earlier --json graph
//   --exclude a,b     extra path fragments to skip (dist/, node_modules/, hidden folders and localindex.html are always skipped)

import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git']);
const SKIP_FILES = /(^|\/)localindex\.html$/;
const MAX_BYTES = 1500000;
const ENTRY_FUNCTIONS = new Set(['doGet', 'doPost', 'api', 'include', 'onOpen', 'onEdit', 'onChange', 'onFormSubmit', 'onInstall', 'onSelectionChange']);
const SIMPLE_TRIGGERS = new Set(['onOpen', 'onEdit', 'onInstall', 'onSelectionChange']);
const DB_READS = new Set(['all', 'query', 'get', 'indexBy', 'describe', 'options', 'table_', 'rows_']);
const DB_WRITES = new Set(['create', 'createMany', 'update', 'bulkUpdate', 'bulkRemove', 'importRows', 'remove', 'updateWhere', 'setFields']);

export const LAYERS = [
  { id: 'ui', name: 'UI', description: 'HTML pages, sidebars and dialogs served by HtmlService' },
  { id: 'api', name: 'API', description: 'Entry points (doGet, doPost, api, menu and simple-trigger functions) and the api() routes with their roles' },
  { id: 'service', name: 'Service', description: 'Modules and functions that hold the business logic' },
  { id: 'data', name: 'Data', description: 'Sheet tabs used as tables, Script Properties and the manifest' },
  { id: 'integration', name: 'Integration', description: 'External services reached with UrlFetchApp' },
  { id: 'automation', name: 'Automation', description: 'Installable triggers, simple triggers and background jobs' }
];
const LAYER_OF_TYPE = { page: 'ui', route: 'api', module: 'service', function: 'service', method: 'service', table: 'data', property: 'data', config: 'data', service: 'integration', trigger: 'automation', job: 'automation' };

// ------------------------------------------------------------------ scanning

function walk(dir, exclude, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name.startsWith('.') || SKIP_DIRS.has(ent.name)) continue;
      walk(full, exclude, out);
    } else if (ent.isFile() && /\.(gs|js|html|json)$/i.test(ent.name)) {
      out.push(full);
    }
  }
  return out;
}

/** Splits a source text into virtual units at `// MODULE: Name.gs` markers; one unit when there are none. */
export function splitSections(text) {
  const lines = text.split('\n');
  const marks = [];
  lines.forEach((l, i) => { const m = /^\s*\/\/\s*MODULE:\s*(\S+)/.exec(l); if (m) marks.push({ name: m[1], line: i }); });
  if (!marks.length) return null;
  return marks.map((m, k) => {
    const start = m.line;
    const end = k + 1 < marks.length ? marks[k + 1].line : lines.length;
    return { name: m.name, lineOffset: start, text: lines.slice(start, end).join('\n') };
  });
}

/** Reads the project files into units (a file, or a `// MODULE:` section of a file). */
export function scanProject(projectDir, { exclude = [] } = {}) {
  const absDir = path.resolve(projectDir);
  const units = [];
  const skipped = [];
  for (const full of walk(absDir, exclude)) {
    const relPath = path.relative(absDir, full).split(path.sep).join('/');
    if (SKIP_FILES.test(relPath) || exclude.some(x => x && relPath.includes(x))) { skipped.push(relPath); continue; }
    const size = fs.statSync(full).size;
    if (size > MAX_BYTES) { skipped.push(relPath + ` (${Math.round(size / 1024)} KB)`); continue; }
    const text = fs.readFileSync(full, 'utf8');
    const ext = path.extname(relPath).toLowerCase();
    const sections = ext === '.gs' || ext === '.js' ? splitSections(text) : null;
    if (sections) {
      // Keep executable preamble code as a separate unit, with original line numbers.
      const preamble = text.split('\n').slice(0, sections[0].lineOffset).join('\n');
      if (preamble.trim()) units.push({ path: relPath, file: relPath, section: null, ext, text: preamble, lineOffset: 0 });
      sections.forEach(s => units.push({ path: relPath + ' › ' + s.name, file: relPath, section: s.name, ext, text: s.text, lineOffset: s.lineOffset }));
    } else {
      units.push({ path: relPath, file: relPath, section: null, ext, text, lineOffset: 0 });
    }
  }
  return { projectDir: absDir, projectName: path.basename(absDir), units, skipped };
}

// ------------------------------------------------------------------ analysis helpers

const lineOf = (text, index) => text.slice(0, index).split('\n').length; // 1-based within the unit

// Find a closing delimiter without stopping on nested callbacks or quoted delimiters.
// This is a source-reading heuristic, not a JavaScript parser (e.g. regex literals may be ambiguous).
function closingDelimiter(text, start) {
  const pairs = { '(': ')', '{': '}', '[': ']' };
  const stack = [pairs[text[start]]];
  let quote = null;
  for (let i = start + 1; i < text.length; i++) {
    const c = text[i], next = text[i + 1];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '/' && next === '/') { const end = text.indexOf('\n', i); if (end < 0) return -1; i = end; continue; }
    if (c === '/' && next === '*') { const end = text.indexOf('*/', i + 2); if (end < 0) return -1; i = end + 1; continue; }
    if (pairs[c]) stack.push(pairs[c]);
    else if (c === stack.at(-1)) { stack.pop(); if (!stack.length) return i; }
  }
  return -1;
}

function scriptRunFunctions(text) {
  const names = new Set();
  for (const match of text.matchAll(/google\s*\.\s*script\s*\.\s*run\b/g)) {
    let cursor = match.index + match[0].length;
    while (cursor < text.length) {
      const call = /^\s*\.\s*([\w$]+)\s*\(/.exec(text.slice(cursor));
      if (!call) break;
      if (!['withSuccessHandler', 'withFailureHandler', 'withUserObject'].includes(call[1])) { names.add(call[1]); break; }
      const end = closingDelimiter(text, cursor + call[0].lastIndexOf('('));
      if (end < 0) break;
      cursor = end + 1;
    }
  }
  return [...names];
}

/** Top-level function declarations with their body extents (to the next top-level declaration). */
function topLevelFunctions(text) {
  const out = [];
  const re = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm;
  let m;
  while ((m = re.exec(text))) out.push({ name: m[1], index: m.index });
  const bounds = [...text.matchAll(/^(?:(?:async\s+)?function\s+[A-Za-z_$][\w$]*\s*\(|(?:const|let|var|class)\s+[A-Za-z_$][\w$]*)/gm)].map(x => x.index);
  return out.map(f => {
    const next = bounds.find(b => b > f.index);
    const body = text.slice(f.index, next === undefined ? text.length : next);
    return { name: f.name, index: f.index, line: lineOf(text, f.index), body, lines: body.trimEnd().split('\n').length };
  });
}

/** Object-literal and IIFE modules (`const XModule = {` / `var X = (function () {`) with their methods. */
function modules(text) {
  const out = [];
  const re = /^(?:const|let|var)\s+([A-Z][\w$]*)\s*=\s*(\{|\(function)/gm;
  let m;
  while ((m = re.exec(text))) {
    const start = m.index;
    const endRe = m[2] === '{' ? /^\};?\s*$/m : /^\}\)\(\);?\s*$/m;
    endRe.lastIndex = 0;
    const rest = text.slice(start);
    const endMatch = endRe.exec(rest);
    const body = endMatch ? rest.slice(0, endMatch.index + endMatch[0].length) : rest.slice(0, 20000);
    const methods = [];
    const mre = m[2] === '{'
      ? /^  ([A-Za-z_$][\w$]*)\s*(?::\s*(?:async\s+)?function\s*\(|\()/gm
      : /^  (?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm;
    let mm;
    while ((mm = mre.exec(body))) {
      const name = mm[1];
      if (name === 'if' || name === 'for' || name === 'while' || name === 'switch' || name === 'return') continue;
      const after = body.slice(mm.index);
      const nextMethod = mre.lastIndex && (() => { const r = new RegExp(mre.source, 'gm'); r.lastIndex = mm.index + mm[0].length; const n = r.exec(body); return n ? n.index : body.length; })();
      const mbody = body.slice(mm.index, nextMethod);
      methods.push({ name, line: lineOf(text, start + mm.index), body: mbody, lines: mbody.trimEnd().split('\n').length });
      void after;
    }
    const nameProp = /\bname:\s*['"]([^'"]+)['"]/.exec(body);
    const tables = /\btables:\s*\[([^\]]*)\]/.exec(body);
    out.push({
      name: m[1], index: start, line: lineOf(text, start), body, lines: body.trimEnd().split('\n').length,
      kind: m[2] === '{' ? 'object' : 'iife', methods,
      moduleName: nameProp ? nameProp[1] : null,
      declaredTables: tables ? [...tables[1].matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1]) : []
    });
  }
  return out;
}

/** api()/APP_ROUTES-style routes: `'area.action': { role: 'x', handler: ... }` and `'area.action': (p, ctx) => ...`. */
function routes(text) {
  const out = [];
  const seen = new Set();
  const withRole = /['"]([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)['"]\s*:\s*\{\s*role\s*:\s*['"]?([a-zA-Z_]+)['"]?\s*,\s*handler\s*:\s*/g;
  let m;
  while ((m = withRole.exec(text))) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    const end = closingDelimiter(text, m.index + m[0].indexOf('{'));
    if (end < 0) continue;
    out.push({ action: m[1], role: m[2], handler: text.slice(withRole.lastIndex, end).trim(), line: lineOf(text, m.index) });
    withRole.lastIndex = end + 1;
  }
  const bare = /['"]([a-zA-Z0-9_]+\.[a-zA-Z0-9_.]+)['"]\s*:\s*(?:\(\s*[\w,\s]*\)\s*=>|function\s*\()/g;
  while ((m = bare.exec(text))) {
    if (seen.has(m[1]) || /^https?$/.test(m[1])) continue;
    seen.add(m[1]);
    const tail = text.slice(m.index, m.index + 200).split('\n')[0];
    out.push({ action: m[1], role: null, handler: tail.replace(/^['"][^'"]+['"]\s*:\s*/, '').trim().slice(0, 160), line: lineOf(text, m.index) });
  }
  return out;
}

const identCalls = body => {
  const calls = new Set();
  for (const m of body.matchAll(/\b([A-Z][\w$]*)\.([A-Za-z_$][\w$]*)\s*\(/g)) calls.add(m[1] + '.' + m[2]);
  for (const m of body.matchAll(/(?<![\w$.])([a-z_$][\w$]*)\s*\(/g)) calls.add(m[1]);
  return calls;
};

const tableOps = body => {
  const ops = [];
  for (const m of body.matchAll(/\bDb\.(\w+)\(\s*['"]([A-Za-z0-9_ -]+)['"]/g)) {
    const op = DB_WRITES.has(m[1]) ? 'writes' : DB_READS.has(m[1]) ? 'reads' : 'uses';
    ops.push({ table: m[2], op });
  }
  for (const m of body.matchAll(/getSheetByName\(\s*['"]([^'"]+)['"]/g)) ops.push({ table: m[1], op: 'uses' });
  for (const m of body.matchAll(/ensureSheet_\(\s*['"]([^'"]+)['"]/g)) ops.push({ table: m[1], op: 'writes' });
  return ops;
};

const propertyOps = body => {
  const ops = [];
  for (const m of body.matchAll(/\b(getSecret_|getProperty|setProperty|deleteProperty)\(\s*['"]([A-Z][A-Z0-9_]*)['"]/g)) ops.push({ key: m[2], op: m[1] === 'setProperty' || m[1] === 'deleteProperty' ? 'writes' : 'reads' });
  return ops;
};

const hosts = body => {
  const out = new Set();
  for (const m of body.matchAll(/https?:\/\/([a-z0-9][a-z0-9.-]*\.[a-z]{2,})(?=[/'"`\s:?)]|$)/gi)) out.add(m[1].toLowerCase());
  return [...out];
};

const hasLock = body => /withLock_|LockService\./.test(body);

// ------------------------------------------------------------------ the model

/**
 * Analyzes a project folder. Returns the flat facts (kept from v1) plus `graph` (nodes, edges, layers, tour).
 * @param {string} projectDir
 * @param {{exclude?: string[]}} [options]
 */
export function analyzeProject(projectDir, options = {}) {
  const scan = scanProject(projectDir, options);
  const nodes = new Map();
  const edges = [];
  const addNode = (id, props, referenceOnly = false) => {
    if (!nodes.has(id)) nodes.set(id, { id, filePath: null, line: null, summary: '', layer: LAYER_OF_TYPE[props.type] || 'files', tags: [], ...props });
    else {
      const node = nodes.get(id);
      const tags = [...new Set([...(node.tags || []), ...(props.tags || [])])];
      for (const [key, value] of Object.entries(props)) {
        if (value !== undefined && value !== null && value !== '' && (!referenceOnly || node[key] == null || node[key] === '')) node[key] = value;
      }
      node.tags = tags;
    }
    return nodes.get(id);
  };
  const addEdge = (source, target, type) => {
    const found = edges.find(e => e.source === source && e.target === target && e.type === type);
    if (found) found.weight++; else edges.push({ source, target, type, direction: 'directed', weight: 1 });
  };

  const functionIndex = new Map(); // name → node id (top-level functions)
  const methodIndex = new Map();   // Module.method → node id
  const pendingCalls = [];         // { from, calls:Set }
  const pendingHandlers = [];      // { route, handler }
  const declaredTables = new Set();
  const manifest = {};
  const unitFacts = [];
  const unlockedWrites = [];

  for (const u of scan.units) {
    const fileId = 'file:' + u.path;
    addNode(fileId, { type: 'file', name: u.path, filePath: u.file, summary: '', tags: [u.ext.slice(1)], complexity: 1 });
    const facts = { unit: u.path, file: u.file, functions: [], modules: [], routes: [], tables: new Set(), properties: new Set(), hosts: new Set(), triggers: [] };
    unitFacts.push(facts);

    if (u.ext === '.json') {
      if (/appsscript\.json$/.test(u.file)) {
        try {
          const j = JSON.parse(u.text);
          Object.assign(manifest, { timeZone: j.timeZone, runtimeVersion: j.runtimeVersion, oauthScopes: j.oauthScopes || [], webapp: j.webapp || null, advancedServices: ((j.dependencies || {}).enabledAdvancedServices || []).map(s => s.serviceId || s.userSymbol), addOns: j.addOns ? Object.keys(j.addOns) : [] });
          addNode('config:appsscript.json', { type: 'config', name: 'appsscript.json', filePath: u.file, layer: 'data', summary: `Manifest: runtime ${j.runtimeVersion || '?'}, time zone ${j.timeZone || '?'}, ${(j.oauthScopes || []).length} scopes${j.webapp ? `, web app executes as ${j.webapp.executeAs} for ${j.webapp.access}` : ''}`, complexity: 1 });
          addEdge(fileId, 'config:appsscript.json', 'contains');
        } catch { /* not JSON we can read */ }
      }
      continue;
    }

    if (u.ext === '.html') {
      const pageId = 'page:' + path.basename(u.file);
      const actions = [...new Set([...u.text.matchAll(/gasRun\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]))];
      const fns = scriptRunFunctions(u.text);
      const includes = [...new Set([...u.text.matchAll(/include\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]))];
      const isPartial = !/<html|<body|<main/i.test(u.text) && !actions.length && !fns.length;
      addNode(pageId, { type: 'page', name: path.basename(u.file), filePath: u.file, layer: 'ui', summary: `${isPartial ? 'HTML partial' : 'HTML page'} ${path.basename(u.file)}${actions.length ? '; calls ' + actions.slice(0, 6).join(', ') + (actions.length > 6 ? ', …' : '') : ''}${fns.length ? '; runs ' + fns.join(', ') : ''}${includes.length ? '; includes ' + includes.join(', ') : ''}`, complexity: Math.min(4, 1 + Math.floor(u.text.split('\n').length / 300)), tags: isPartial ? ['partial'] : ['page'] });
      addEdge(fileId, pageId, 'contains');
      actions.forEach(a => { addNode('route:' + a, { type: 'route', name: a, layer: 'api', summary: `Action '${a}' referenced by a page; no declaration found`, complexity: 1, tags: ['called-from-page'] }, true); addEdge(pageId, 'route:' + a, 'calls'); });
      fns.forEach(f => pendingCalls.push({ from: pageId, calls: new Set([f]) }));
      includes.forEach(i => { const inc = 'page:' + i + '.html'; addNode(inc, { type: 'page', name: i + '.html', layer: 'ui', summary: `HTML partial ${i}.html (included)`, complexity: 1, tags: ['partial'] }, true); addEdge(pageId, inc, 'includes'); });
      continue;
    }

    // ---- .gs / .js
    const text = u.text;
    const fns = topLevelFunctions(text);
    const mods = modules(text);
    const rts = routes(text);
    facts.routes = rts;

    // SCHEMAS keys and module tables are declared tables
    const schemas = /\bSCHEMAS\s*=\s*\{/.exec(text);
    if (schemas) {
      const block = text.slice(schemas.index);
      const endIdx = block.search(/^\};/m);
      const inner = endIdx === -1 ? block : block.slice(0, endIdx);
      for (const m of inner.matchAll(/^  ([A-Za-z_][\w]*)\s*:\s*\{/gm)) declaredTables.add(m[1]);
    }
    mods.forEach(md => md.declaredTables.forEach(t => declaredTables.add(t)));

    const unitBodies = []; // for host/property attribution outside functions
    for (const f of fns) {
      const id = `function:${u.path}:${f.name}`;
      const isPrivate = f.name.endsWith('_');
      const entry = ENTRY_FUNCTIONS.has(f.name);
      functionIndex.set(f.name, id);
      const tOps = tableOps(f.body), pOps = propertyOps(f.body), hs = hosts(f.body);
      const writes = tOps.filter(o => o.op === 'writes');
      if (writes.length && !hasLock(f.body)) unlockedWrites.push({ node: id, name: f.name, tables: [...new Set(writes.map(w => w.table))] });
      addNode(id, { type: 'function', name: f.name, filePath: u.file, line: f.line + u.lineOffset, layer: entry ? 'api' : 'service', lines: f.lines, complexity: f.lines <= 20 ? 1 : f.lines <= 60 ? 2 : f.lines <= 150 ? 3 : 4, tags: [isPrivate ? 'private' : 'public'].concat(entry ? ['entry-point'] : []).concat(hasLock(f.body) ? ['lock'] : []), summary: `${isPrivate ? 'Private' : 'Public'} function (${f.lines} lines) in ${u.path}` });
      addEdge(fileId, id, 'contains');
      facts.functions.push({ name: f.name, isPrivate, lines: f.lines });
      tOps.forEach(o => { addNode('table:' + o.table, { type: 'table', name: o.table, layer: 'data', complexity: 1 }); addEdge(id, 'table:' + o.table, o.op); facts.tables.add(o.table); });
      pOps.forEach(o => { addNode('property:' + o.key, { type: 'property', name: o.key, layer: 'data', summary: `Script Property ${o.key}`, complexity: 1 }); addEdge(id, 'property:' + o.key, o.op); facts.properties.add(o.key); });
      if (/UrlFetchApp/.test(f.body)) hs.forEach(h => { addNode('service:' + h, { type: 'service', name: h, layer: 'integration', summary: `External service ${h} (UrlFetchApp)`, complexity: 1 }); addEdge(id, 'service:' + h, 'depends_on'); facts.hosts.add(h); });
      for (const m of f.body.matchAll(/ScriptApp\.newTrigger\(\s*['"]([^'"]+)['"]/g)) facts.triggers.push({ handler: m[1], kind: 'installable', by: f.name });
      pendingCalls.push({ from: id, calls: identCalls(f.body) });
      if (SIMPLE_TRIGGERS.has(f.name)) facts.triggers.push({ handler: f.name, kind: 'simple' });
      unitBodies.push(f.body);
    }
    for (const md of mods) {
      const id = 'module:' + md.name;
      addNode(id, { type: 'module', name: md.name, filePath: u.file, line: md.line + u.lineOffset, layer: 'service', lines: md.lines, complexity: md.lines <= 60 ? 1 : md.lines <= 200 ? 2 : md.lines <= 500 ? 3 : 4, summary: `${md.kind === 'iife' ? 'Module (IIFE)' : 'Module object'} ${md.name}${md.moduleName ? ` (name '${md.moduleName}')` : ''}: ${md.methods.length} methods${md.declaredTables.length ? ', tables ' + md.declaredTables.join(', ') : ''}`, tags: ['module'] });
      addEdge(fileId, id, 'contains');
      facts.modules.push({ name: md.name, methods: md.methods.length });
      for (const me of md.methods) {
        const mid = `method:${md.name}.${me.name}`;
        methodIndex.set(md.name + '.' + me.name, mid);
        const tOps = tableOps(me.body), pOps = propertyOps(me.body), hs = hosts(me.body);
        const writes = tOps.filter(o => o.op === 'writes');
        if (writes.length && !hasLock(me.body)) unlockedWrites.push({ node: mid, name: md.name + '.' + me.name, tables: [...new Set(writes.map(w => w.table))] });
        addNode(mid, { type: 'method', name: md.name + '.' + me.name, filePath: u.file, line: me.line + u.lineOffset, layer: 'service', lines: me.lines, complexity: me.lines <= 20 ? 1 : me.lines <= 60 ? 2 : me.lines <= 150 ? 3 : 4, tags: [me.name.endsWith('_') ? 'private' : 'public'].concat(hasLock(me.body) ? ['lock'] : []), summary: `Method ${md.name}.${me.name} (${me.lines} lines)` });
        addEdge(id, mid, 'contains');
        tOps.forEach(o => { addNode('table:' + o.table, { type: 'table', name: o.table, layer: 'data', complexity: 1 }); addEdge(mid, 'table:' + o.table, o.op); facts.tables.add(o.table); });
        pOps.forEach(o => { addNode('property:' + o.key, { type: 'property', name: o.key, layer: 'data', summary: `Script Property ${o.key}`, complexity: 1 }); addEdge(mid, 'property:' + o.key, o.op); facts.properties.add(o.key); });
        if (/UrlFetchApp/.test(me.body)) hs.forEach(h => { addNode('service:' + h, { type: 'service', name: h, layer: 'integration', summary: `External service ${h} (UrlFetchApp)`, complexity: 1 }); addEdge(mid, 'service:' + h, 'depends_on'); facts.hosts.add(h); });
        for (const m of me.body.matchAll(/ScriptApp\.newTrigger\(\s*['"]([^'"]+)['"]/g)) facts.triggers.push({ handler: m[1], kind: 'installable', by: md.name + '.' + me.name });
        pendingCalls.push({ from: mid, calls: identCalls(me.body) });
        unitBodies.push(me.body);
      }
      // trigger specs inside a module: triggers: [{ handler: 'fn', ... }]
      const trg = /\btriggers\s*:\s*\[([\s\S]*?)\]/.exec(md.body);
      if (trg) for (const m of trg[1].matchAll(/handler\s*:\s*['"]([A-Za-z_]\w*)['"]/g)) facts.triggers.push({ handler: m[1], kind: 'installable', by: md.name });
      // job types inside a module or APP_JOB_HANDLERS
      const jobs = /\bjobs\s*:\s*\{/.exec(md.body);
      if (jobs) for (const m of md.body.slice(jobs.index).matchAll(/^    ['"]?([a-zA-Z0-9_.-]+)['"]?\s*:\s*\{/gm)) { addNode('job:' + m[1], { type: 'job', name: m[1], layer: 'automation', summary: `Background job type '${m[1]}' (${md.name})`, complexity: 1 }); addEdge(id, 'job:' + m[1], 'contains'); }
    }
    const jobsConst = /\bAPP_JOB_HANDLERS\s*=\s*\{/.exec(text);
    if (jobsConst) for (const m of text.slice(jobsConst.index).matchAll(/^  ['"]?([a-zA-Z0-9_.-]+)['"]?\s*:\s*\{/gm)) { addNode('job:' + m[1], { type: 'job', name: m[1], layer: 'automation', summary: `Background job type '${m[1]}' (APP_JOB_HANDLERS)`, complexity: 1 }); addEdge(fileId, 'job:' + m[1], 'contains'); }

    // routes → nodes; handler resolution later
    for (const r of rts) {
      const rid = 'route:' + r.action;
      addNode(rid, { type: 'route', name: r.action, filePath: u.file, line: r.line + u.lineOffset, layer: 'api', role: r.role, declared: true, summary: `api action '${r.action}'${r.role ? ` for role ${r.role}` : ''}`, complexity: 1, tags: r.role ? ['role:' + r.role] : [] });
      addEdge(fileId, rid, 'contains');
      pendingHandlers.push({ route: rid, handler: r.handler });
      const tOps = tableOps(r.handler);
      tOps.forEach(o => { addNode('table:' + o.table, { type: 'table', name: o.table }); addEdge(rid, 'table:' + o.table, o.op); facts.tables.add(o.table); });
      propertyOps(r.handler).forEach(o => { addNode('property:' + o.key, { type: 'property', name: o.key, summary: `Script Property ${o.key}` }); addEdge(rid, 'property:' + o.key, o.op); facts.properties.add(o.key); });
      if (/UrlFetchApp/.test(r.handler)) hosts(r.handler).forEach(h => { addNode('service:' + h, { type: 'service', name: h, summary: `External service ${h} (UrlFetchApp)` }); addEdge(rid, 'service:' + h, 'depends_on'); facts.hosts.add(h); });
      const writes = tOps.filter(o => o.op === 'writes');
      if (writes.length && !hasLock(r.handler)) unlockedWrites.push({ node: rid, name: r.action, tables: [...new Set(writes.map(w => w.table))] });
    }
    // hosts/properties/tables outside any function (top-level constants)
    const outside = text; // coarse: attribute leftovers to the file
    const inBodies = unitBodies.join('\n');
    if (/UrlFetchApp/.test(outside)) hosts(outside).filter(h => !hosts(inBodies).includes(h)).forEach(h => { addNode('service:' + h, { type: 'service', name: h, layer: 'integration', summary: `External service ${h} (UrlFetchApp)`, complexity: 1 }); addEdge(fileId, 'service:' + h, 'depends_on'); facts.hosts.add(h); });
    for (const t of facts.triggers) {
      const tid = 'trigger:' + t.handler;
      addNode(tid, { type: 'trigger', name: t.handler + '()', layer: 'automation', summary: t.kind === 'simple' ? `Simple-trigger function ${t.handler}() found in source` : `Installable trigger specification → ${t.handler}()${t.by ? ` (configured by ${t.by})` : ''}`, complexity: 1, tags: [t.kind] });
      addEdge(fileId, tid, 'contains');
      pendingCalls.push({ from: tid, calls: new Set([t.handler]), type: 'triggers' });
    }
  }

  // Declared tables that nobody touches still exist in the model (they are part of the schema).
  declaredTables.forEach(t => addNode('table:' + t, { type: 'table', name: t, layer: 'data', complexity: 1, tags: ['declared'] }));
  for (const n of nodes.values()) {
    if (n.type === 'table') {
      const writers = edges.filter(e => e.target === n.id && e.type === 'writes').length;
      const readers = edges.filter(e => e.target === n.id && e.type === 'reads').length;
      const others = edges.filter(e => e.target === n.id && e.type === 'uses').length;
      n.summary = `Sheet tab '${n.name}': ${writers} writer${writers === 1 ? '' : 's'}, ${readers} reader${readers === 1 ? '' : 's'}${others ? `, ${others} other use${others === 1 ? '' : 's'}` : ''}${declaredTables.has(n.name) ? '; declared in a schema' : '; not declared in SCHEMAS or a module (ad-hoc tab)'}`;
      if (!declaredTables.has(n.name)) n.tags = (n.tags || []).concat('ad-hoc');
    }
  }

  // Resolve calls and handlers against known functions and methods.
  const resolve = name => methodIndex.get(name) || functionIndex.get(name) || (name.includes('.') ? null : null);
  for (const pc of pendingCalls) {
    for (const c of pc.calls) {
      const target = resolve(c);
      if (target && target !== pc.from) addEdge(pc.from, target, pc.type || 'calls');
    }
  }
  for (const ph of pendingHandlers) {
    const targets = new Set();
    for (const m of ph.handler.matchAll(/\b([A-Z][\w$]*)\.([A-Za-z_$][\w$]*)/g)) { const t = methodIndex.get(m[1] + '.' + m[2]); if (t) targets.add(t); else if (nodes.has('module:' + m[1])) targets.add('module:' + m[1]); }
    for (const m of ph.handler.matchAll(/(?<![\w$.])([a-z_$][\w$]*)\s*\(/g)) { const t = functionIndex.get(m[1]); if (t) targets.add(t); }
    targets.forEach(t => addEdge(ph.route, t, 'handles'));
  }
  // Function summaries: calls and tables
  for (const n of nodes.values()) {
    if (n.type !== 'function' && n.type !== 'method') continue;
    const out = edges.filter(e => e.source === n.id);
    const calls = out.filter(e => e.type === 'calls').map(e => nodes.get(e.target).name);
    const tables = out.filter(e => e.type === 'reads' || e.type === 'writes' || e.type === 'uses').map(e => `${e.type === 'writes' ? 'writes' : e.type === 'reads' ? 'reads' : 'uses'} ${nodes.get(e.target).name}`);
    const parts = [];
    if (calls.length) parts.push('calls ' + calls.slice(0, 5).join(', ') + (calls.length > 5 ? ` and ${calls.length - 5} more` : ''));
    if (tables.length) parts.push([...new Set(tables)].slice(0, 5).join(', '));
    const inbound = edges.filter(e => e.target === n.id && (e.type === 'calls' || e.type === 'handles' || e.type === 'triggers')).length;
    if (inbound) parts.push(`used by ${inbound} caller${inbound === 1 ? '' : 's'}`);
    if (parts.length) n.summary += '; ' + parts.join('; ');
  }

  // Only keep edges whose ends exist (defensive).
  const nodeList = [...nodes.values()];
  const edgeList = edges.filter(e => nodes.has(e.source) && nodes.has(e.target));

  const byType = type => nodeList.filter(n => n.type === type);
  const layers = LAYERS.map(l => ({ id: l.id, name: l.name, description: l.description, nodeIds: nodeList.filter(n => n.layer === l.id).map(n => n.id) }));
  layers.push({ id: 'files', name: 'Files', description: 'Source files (and // MODULE: sections of a single-file app)', nodeIds: byType('file').map(n => n.id) });

  const tour = [];
  const pushStep = (title, description, ids) => { const nodeIds = ids.filter(Boolean); if (nodeIds.length) tour.push({ order: tour.length + 1, title, description, nodeIds }); };
  pushStep('Where requests arrive', 'Entry points: the functions Google calls (doGet, doPost, menu and simple-trigger functions) and the pages they serve. Everything else is reached from here.', byType('function').filter(n => n.tags.includes('entry-point')).map(n => n.id).concat(byType('page').filter(n => !n.tags.includes('partial')).map(n => n.id)));
  pushStep('How actions are routed', 'Every page action goes through api(action, payload) to one of these routes. Each route names the minimum role; the handler is the business logic it calls.', byType('route').map(n => n.id));
  pushStep('What the data is', 'The sheet tabs the server reads and writes (tables), the Script Properties it configures itself with, and the manifest. Tabs tagged ad-hoc are used but not declared in a schema.', byType('table').map(n => n.id).concat(byType('property').map(n => n.id), byType('config').map(n => n.id)));
  pushStep('Where the logic lives', 'Modules group the business logic; the largest functions are the ones to read carefully (complexity is their length).', byType('module').map(n => n.id).concat(byType('function').filter(n => !n.tags.includes('entry-point')).sort((a, b) => b.lines - a.lines).slice(0, 8).map(n => n.id)));
  pushStep('What runs on its own', 'Trigger functions, installation specifications and background job types found in source. Verify installed triggers and execution identity separately.', byType('trigger').map(n => n.id).concat(byType('job').map(n => n.id)));
  pushStep('What it talks to outside', 'External services reached with UrlFetchApp, and the properties that hold their keys. Each is a quota, a secret and a failure mode.', byType('service').map(n => n.id));
  pushStep('Hotspots to check first', unlockedWrites.length ? `${unlockedWrites.length} writers have no nearby lock marker. Inspect callers and helpers to confirm protection; these are review candidates, not proven races.` : 'The longest functions. No writers without a nearby lock marker were detected; this does not prove lock coverage.', unlockedWrites.map(w => w.node).concat(byType('function').concat(byType('method')).sort((a, b) => b.lines - a.lines).slice(0, 5).map(n => n.id)));

  const model = {
    projectDir: scan.projectDir,
    projectName: scan.projectName,
    fileCount: new Set(scan.units.map(u => u.file)).size,
    unitCount: scan.units.length,
    files: [...new Set(scan.units.map(u => u.file))],
    units: scan.units.map(u => u.path),
    skipped: scan.skipped,
    manifest,
    tables: byType('table').map(n => n.name).sort(),
    declaredTables: [...declaredTables].sort(),
    routes: byType('route').map(n => n.name).sort(),
    publicFunctions: byType('function').filter(n => n.tags.includes('public')).map(n => n.name).sort(),
    scriptProperties: byType('property').map(n => n.name).sort(),
    externalApis: byType('service').map(n => n.name).sort(),
    triggers: byType('trigger').map(n => n.name.replace(/\(\)$/, '')).sort(),
    jobs: byType('job').map(n => n.name).sort(),
    htmlTemplates: byType('page').map(n => n.name).sort(),
    modules: byType('module').map(n => n.name).sort(),
    unlockedWrites,
    hasAuth: nodeList.some(n => /^(function|method):.*\b(Auth|auth|requireRole|PBKDF2)/.test(n.id)) || scan.units.some(u => /Auth\.context|AUTH_MODE|PBKDF2/.test(u.text)),
    hasLocks: scan.units.some(u => /LockService\.|Db\.withLock_/.test(u.text)),
    hasJobs: nodeList.some(n => n.type === 'job') || scan.units.some(u => /\bJobs\.|APP_JOB_HANDLERS/.test(u.text)),
    hasRazorpay: scan.units.some(u => /Razorpay|api\.razorpay\.com/.test(u.text)),
    hasWhatsApp: scan.units.some(u => /WhatsApp|graph\.facebook\.com|openwa/i.test(u.text)),
    hasDriveFiles: scan.units.some(u => /DriveApp\.|DriveFiles\./.test(u.text)),
    unitFacts: unitFacts.map(f => ({ unit: f.unit, file: f.file, functions: f.functions, modules: f.modules, routes: f.routes.map(r => r.action), tables: [...f.tables].sort(), properties: [...f.properties].sort(), hosts: [...f.hosts].sort(), triggers: f.triggers }))
  };
  model.graph = {
    project: { name: model.projectName, description: `Google Apps Script project: ${model.fileCount} files, ${model.routes.length} routes, ${model.tables.length} tables, ${model.htmlTemplates.length} pages`, languages: ['Apps Script (V8)', 'HTML'], frameworks: model.units.some(u => /Db\.gs|Api\.gs/.test(u)) ? ['google-apps-script-skills kit'] : [], analyzedAt: new Date().toISOString(), generator: 'tools/understand-project.mjs' },
    nodes: nodeList.map(n => Object.assign({ tags: [] }, n)),
    edges: edgeList,
    layers,
    tour
  };
  return model;
}

/** The graph alone (same object as model.graph). */
export function buildGraph(projectDir, options) { return analyzeProject(projectDir, options).graph; }

// ------------------------------------------------------------------ outputs

const mermaidLabel = s => String(s).replace(/[&<>"\n\r]/g, c => ({ '&': '#38;', '<': '#60;', '>': '#62;', '"': '#34;', '\n': ' ', '\r': ' ' })[c]);

export function generateMermaidDiagram(model) {
  const L = ['flowchart TD'];
  const ids = new Map();
  for (const layer of LAYERS) {
    const all = model.graph.nodes.filter(n => n.layer === layer.id);
    if (!all.length) continue;
    L.push(`  subgraph layer_${layer.id}["${layer.name}"]`);
    for (const n of all.slice(0, 14)) {
      const id = 'N' + ids.size;
      ids.set(n.id, id);
      L.push(`    ${id}["${mermaidLabel(n.name)}"]`);
    }
    if (all.length > 14) L.push(`    more_${layer.id}["${all.length - 14} more nodes in JSON / dashboard"]`);
    L.push('  end');
  }
  // Only draw relationships actually observed, never generic arrows between the first nodes.
  for (const e of model.graph.edges) {
    if (ids.has(e.source) && ids.has(e.target)) L.push(`  ${ids.get(e.source)} -->|${e.type}| ${ids.get(e.target)}`);
  }
  if (!ids.size) L.push('  empty["No recognized source nodes"]');
  return L.join('\n');
}

const code = s => '`' + String(s).replace(/`/g, "'") + '`';

export function generateMarkdownReport(model) {
  const g = model.graph;
  const byId = new Map(g.nodes.map(n => [n.id, n]));
  const name = id => (byId.get(id) || { name: id }).name;
  const routesRows = g.nodes.filter(n => n.type === 'route').sort((a, b) => a.name.localeCompare(b.name)).map(r => {
    const handlers = g.edges.filter(e => e.source === r.id && e.type === 'handles').map(e => name(e.target));
    const pages = g.edges.filter(e => e.target === r.id && e.type === 'calls').map(e => name(e.source));
    return `| ${code(r.name)} | ${r.role || '—'} | ${handlers.map(code).join(', ') || '—'} | ${pages.map(code).join(', ') || '—'} |`;
  });
  const tableRows = g.nodes.filter(n => n.type === 'table').sort((a, b) => a.name.localeCompare(b.name)).map(t => {
    const w = g.edges.filter(e => e.target === t.id && e.type === 'writes').map(e => name(e.source));
    const r = g.edges.filter(e => e.target === t.id && e.type === 'reads').map(e => name(e.source));
    return `| ${code(t.name)} | ${t.tags.includes('declared') || model.declaredTables.includes(t.name) ? 'yes' : '**no** (ad-hoc)'} | ${w.map(code).join(', ') || '—'} | ${r.map(code).join(', ') || '—'} |`;
  });
  const unitRows = model.unitFacts.filter(f => /\.(gs|js)$/.test(f.file)).map(f => `| ${code(f.unit)} | ${f.functions.filter(x => !x.isPrivate).length} public / ${f.functions.filter(x => x.isPrivate).length} private${f.modules.length ? `, modules ${f.modules.map(m => m.name).join(', ')}` : ''} | ${f.routes.length} | ${f.tables.map(code).join(', ') || '—'} | ${f.properties.map(code).join(', ') || '—'} |`);
  const hot = g.nodes.filter(n => n.type === 'function' || n.type === 'method').sort((a, b) => b.lines - a.lines).slice(0, 8);
  const skills = [];
  skills.push('`skills/gas-auth-security/SKILL.md` — verify identity and authorization at the actual entry points; string matches cannot establish access control.');
  skills.push(model.unlockedWrites.length ? '`skills/gas-sheets-database/SKILL.md` and recipe 09 (`recipes/09-locks-concurrency.md`) — inspect lock coverage for the flagged writers, including their callers.' : '`skills/gas-performance-quotas/SKILL.md` — check execution budgets and lock coverage manually.');
  if (model.routes.length) skills.push('`skills/gas-frontend-quality/SKILL.md` — run `tools/page-check.mjs` on the pages that call these routes.');
  if (model.externalApis.length) skills.push('`skills/gas-api-integrations/SKILL.md` — retries, idempotency and secrets for the external services.');
  if (model.triggers.length || model.jobs.length) skills.push('`skills/gas-automation-engine/SKILL.md` — trigger ownership and checkpointed jobs.');
  if (model.tables.some(t => !model.declaredTables.includes(t))) skills.push('`skills/gas-business-data-modeling/SKILL.md` — declare the ad-hoc tabs in `Schemas.gs`.');
  skills.push('`skills/gas-reverse-engineering/SKILL.md` and `skills/gas-blackbox-disassembler/SKILL.md` — for formulas and black-box parts this scan cannot see.');

  return `# Mental model: ${model.projectName}

> Generated by \`tools/understand-project.mjs\` from ${model.fileCount} files (${model.unitCount} units${model.unitCount > model.fileCount ? ', single-file sections split at `// MODULE:` markers' : ''}) in \`${model.projectDir}\`.
> Static reading of the source: it sees what the code names, not what runs. ${model.skipped.length ? `Skipped: ${model.skipped.join(', ')}.` : ''}
> Heuristic scan, not a security audit: comments, dynamic names, aliases, regex literals and unconventional formatting can produce missed or extra matches. Lock markers do not prove acquisition or coverage. Outputs contain source names, paths and summaries; review before sharing.
> Interactive version: \`node tools/understand-project.mjs <folder> --html dashboard.html\`; graph data: \`--json graph.json\`.

## 1. Topology

\`\`\`mermaid
${generateMermaidDiagram(model)}
\`\`\`

${model.manifest.timeZone || model.manifest.oauthScopes ? `Manifest: runtime ${model.manifest.runtimeVersion || '?'}, time zone ${model.manifest.timeZone || '?'}, ${(model.manifest.oauthScopes || []).length} OAuth scopes${model.manifest.webapp ? `, web app executes as ${model.manifest.webapp.executeAs} with access ${model.manifest.webapp.access}` : ''}${(model.manifest.advancedServices || []).length ? `, advanced services ${model.manifest.advancedServices.join(', ')}` : ''}.` : 'No appsscript.json found in the scanned folder.'}

## 2. Files and modules (${unitRows.length})

| Unit | Functions | Routes | Tables touched | Properties |
|---|---|---|---|---|
${unitRows.join('\n') || '| — | — | — | — | — |'}

## 3. Tables (${tableRows.length})

| Table | Declared | Written by | Read by |
|---|---|---|---|
${tableRows.join('\n') || '| — | — | — | — |'}

## 4. Routes (${routesRows.length})

| Action | Role | Handler | Called from |
|---|---|---|---|
${routesRows.join('\n') || '| — | — | — | — |'}

## 5. Entry points and pages

- **Public functions (callable from any page through google.script.run):** ${model.publicFunctions.map(code).join(', ') || '—'}
- **Pages and partials:** ${model.htmlTemplates.map(code).join(', ') || '—'}

## 6. Automation and integrations

- **Triggers:** ${model.triggers.map(t => code(t + '()')).join(', ') || 'none found'}
- **Job types:** ${model.jobs.map(code).join(', ') || 'none found'}
- **External services:** ${model.externalApis.map(code).join(', ') || 'none found'}
- **Script Properties:** ${model.scriptProperties.map(code).join(', ') || 'none found'}

## 7. Boundaries: identity, concurrency, hotspots

- **Roles and identity:** ${model.hasAuth ? 'authentication-related markers found; verify actual authorization paths' : 'no recognized authentication markers found; inspect the entry points'}
- **Locks:** ${model.hasLocks ? 'LockService or Db.withLock_ markers found; verify acquisition and scope' : 'no recognized lock markers found'}
- **Writes without a lock marker (review candidates):** ${model.unlockedWrites.length ? model.unlockedWrites.map(w => `${code(w.name)} → ${w.tables.map(code).join(', ')}`).join('; ') : 'none detected; coverage unverified'}
- **Background jobs:** ${model.hasJobs ? 'job-related markers found; checkpoint behavior unverified' : 'no recognized job markers found'}
- **Largest functions:** ${hot.map(n => `${code(n.name)} (${n.lines} lines)`).join(', ') || '—'}

## 8. Guided tour

${g.tour.map(s => `${s.order}. **${s.title}** — ${s.description} (${s.nodeIds.length} nodes)`).join('\n')}

## 9. Kit skills for what was found

${skills.map(s => '- ' + s).join('\n')}
`;
}

// ------------------------------------------------------------------ compare

/** What changed between two graphs produced by this tool (REA-style artifact comparison, source level). */
export function compareGraphs(oldGraph, newGraph) {
  const oldIds = new Map(oldGraph.nodes.map(n => [n.id, n]));
  const newIds = new Map(newGraph.nodes.map(n => [n.id, n]));
  const added = newGraph.nodes.filter(n => !oldIds.has(n.id)).map(n => ({ id: n.id, type: n.type, name: n.name }));
  const removed = oldGraph.nodes.filter(n => !newIds.has(n.id)).map(n => ({ id: n.id, type: n.type, name: n.name }));
  const removedSet = new Set(removed.map(r => r.id));
  const impacted = [];
  for (const e of oldGraph.edges) {
    if (e.type !== 'contains' && removedSet.has(e.target) && newIds.has(e.source)) impacted.push({ removed: oldIds.get(e.target).name, removedType: oldIds.get(e.target).type, stillReferencedBy: oldIds.get(e.source).name, via: e.type, currentReference: false });
  }
  for (const e of newGraph.edges) {
    const before = oldIds.get(e.target), after = newIds.get(e.target);
    if (e.type === 'calls' && before?.declared && after?.type === 'route' && !after.declared) impacted.push({ removed: after.name, removedType: 'route declaration', stillReferencedBy: newIds.get(e.source).name, via: e.type, currentReference: true });
  }
  const signature = n => JSON.stringify([n.summary, n.lines || 0, n.role || null, !!n.declared, [...(n.tags || [])].sort()]);
  const changed = newGraph.nodes.filter(n => oldIds.has(n.id) && signature(oldIds.get(n.id)) !== signature(n)).map(n => ({ id: n.id, type: n.type, name: n.name, linesBefore: oldIds.get(n.id).lines || 0, linesAfter: n.lines || 0 }));
  const edgeKey = e => JSON.stringify([e.source, e.target, e.type]);
  const oldEdges = new Set(oldGraph.edges.map(edgeKey)), newEdges = new Set(newGraph.edges.map(edgeKey));
  return { added, removed, changed, impacted, addedEdges: newGraph.edges.filter(e => !oldEdges.has(edgeKey(e))), removedEdges: oldGraph.edges.filter(e => !newEdges.has(edgeKey(e))), before: { nodes: oldGraph.nodes.length, edges: oldGraph.edges.length }, after: { nodes: newGraph.nodes.length, edges: newGraph.edges.length } };
}

export function renderComparisonMd(diff) {
  const group = list => { const by = {}; list.forEach(x => { (by[x.type] = by[x.type] || []).push(x.name); }); return Object.entries(by).map(([t, names]) => `- **${t}** (${names.length}): ${names.map(code).join(', ')}`).join('\n') || '- none'; };
  return `# Changes between two mental models

Nodes ${diff.before.nodes} → ${diff.after.nodes}, edges ${diff.before.edges} → ${diff.after.edges}.

## Added
${group(diff.added)}

## Removed
${group(diff.removed)}

## Changed (summary, size, role, declaration or tags)
${diff.changed.length ? diff.changed.map(c => `- ${code(c.name)} (${c.type})${c.linesBefore !== c.linesAfter ? `: ${c.linesBefore} → ${c.linesAfter} lines` : ''}`).join('\n') : '- none'}

## Relationships
${diff.addedEdges.length} added; ${diff.removedEdges.length} removed.

## Impact to review
${diff.impacted.length ? diff.impacted.map(i => `- ${code(i.stillReferencedBy)} ${i.currentReference ? 'still' : 'previously'} ${i.via} ${code(i.removed)} (${i.removedType}) — ${i.currentReference ? 'declaration missing in current source' : 'check whether the old dependency was intentionally removed'}`).join('\n') : '- no affected callers detected'}
`;
}

// ------------------------------------------------------------------ dashboard

/** One self-contained HTML file: the graph as JSON in a data script, drawn with SVG by inline code (no CDN, no innerHTML). */
export function renderDashboardHtml(graph) {
  const data = JSON.stringify(graph).replace(/</g, '\\u003c');
  const title = `Mental model: ${graph.project.name}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>
<style>
  :root { --bg: #f6f7f9; --surface: #ffffff; --border: #d9dee5; --ink: #1b2430; --muted: #5b6676; --primary: #0f766e; --primary-ink: #ffffff; --dim: 0.18;
    --c-ui: #2563eb; --c-api: #0f766e; --c-service: #7c3aed; --c-data: #b45309; --c-integration: #be123c; --c-automation: #4d7c0f; --c-files: #6b7280; --danger: #b91c1c; }
  @media (prefers-color-scheme: dark) { :root { --bg: #0f1419; --surface: #171d25; --border: #2b3542; --ink: #e6e9ee; --muted: #9aa6b5; --primary: #2dd4bf; --primary-ink: #0f1419;
    --c-ui: #60a5fa; --c-api: #2dd4bf; --c-service: #c4b5fd; --c-data: #fbbf24; --c-integration: #fb7185; --c-automation: #a3e635; --c-files: #9ca3af; --danger: #f87171; } }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.45 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: var(--bg); color: var(--ink); }
  header { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; padding: 10px 16px; background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 2; }
  header h1 { font-size: 16px; margin: 0; overflow-wrap: anywhere; }
  header > div { min-width: 0; }
  header .meta { color: var(--muted); font-size: 12px; }
  header input[type=search] { flex: 1 1 220px; min-width: 160px; padding: 6px 10px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg); color: var(--ink); font: inherit; }
  .toggles { display: flex; flex-wrap: wrap; gap: 6px 10px; font-size: 12px; }
  .toggles label { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
  .toggles i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; }
  button { font: inherit; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface); color: var(--ink); cursor: pointer; }
  button.primary { background: var(--primary); color: var(--primary-ink); border-color: var(--primary); }
  button:focus-visible, [tabindex]:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
  .layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 0; min-height: calc(100vh - 56px); }
  .graph { overflow: auto; padding: 12px 16px; max-height: 78vh; min-width: 0; }
  svg { display: block; }
  .node rect { fill: var(--surface); stroke-width: 1.5; rx: 6; }
  .node text { font-size: 11px; fill: var(--ink); pointer-events: none; }
  .node.dim { opacity: var(--dim); }
  .node.selected rect { stroke-width: 3; }
  .node.match rect { stroke-dasharray: 4 2; }
  .edge { fill: none; stroke: var(--muted); stroke-opacity: 0.45; stroke-width: 1.2; }
  .edge.dim { stroke-opacity: 0.06; }
  .edge.hi { stroke: var(--primary); stroke-opacity: 0.95; stroke-width: 2; }
  .edge.writes { stroke: var(--c-data); }
  .layer-title { font-size: 12px; font-weight: 700; fill: var(--muted); letter-spacing: 0.04em; }
  aside { border-left: 1px solid var(--border); background: var(--surface); padding: 14px 16px; overflow: auto; overflow-wrap: anywhere; min-width: 0; }
  aside h2 { font-size: 15px; margin: 0 0 6px; word-break: break-word; }
  aside h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); margin: 14px 0 6px; }
  .badge { display: inline-block; font-size: 11px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--border); color: var(--muted); margin-right: 4px; }
  .chip { display: inline-block; font-size: 11px; padding: 1px 6px; border-radius: 4px; background: var(--bg); border: 1px solid var(--border); margin: 0 4px 4px 0; }
  .list { margin: 0; padding: 0; list-style: none; }
  .list li { margin: 2px 0; }
  .list button { width: 100%; text-align: left; padding: 4px 8px; font-size: 12px; }
  .muted { color: var(--muted); }
  .warn { color: var(--danger); }
  .tour { border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; margin-top: 8px; }
  .tour .nav { display: flex; gap: 6px; margin-top: 8px; }
  .bar { height: 6px; background: var(--bg); border: 1px solid var(--border); border-radius: 3px; overflow: hidden; }
  .bar i { display: block; height: 100%; background: var(--primary); }
  code { font-size: 12px; word-break: break-all; }
  @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } aside { border-left: 0; border-top: 1px solid var(--border); } }
</style>
</head>
<body>
<header>
  <div><h1 id="title"></h1><div class="meta" id="meta"></div></div>
  <input type="search" id="q" placeholder="Search nodes (name, summary, file)…" aria-label="Search nodes">
  <div class="toggles" id="toggles" aria-label="Layers"></div>
  <button type="button" class="primary" id="tourBtn">Start tour</button>
</header>
<div class="layout">
  <div class="graph" id="graph" aria-label="Architecture graph"></div>
  <aside id="side" aria-live="polite"></aside>
</div>
<script id="graph-data" type="application/json">${data}</script>
<script>
(function () {
  'use strict';
  var G = JSON.parse(document.getElementById('graph-data').textContent);
  var byId = {}; G.nodes.forEach(function (n) { byId[n.id] = n; });
  var COLS = ['ui', 'api', 'service', 'data', 'integration', 'automation'];
  var NAMES = { ui: 'UI', api: 'API', service: 'Service', data: 'Data', integration: 'Integration', automation: 'Automation' };
  var hidden = {}; var selected = null; var query = ''; var tourStep = -1; var highlight = {};
  var SVGNS = 'http://www.w3.org/2000/svg';

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'onclick') el.addEventListener('click', attrs[k]); else if (k === 'class') el.className = attrs[k]; else el.setAttribute(k, attrs[k]); });
    (children || []).forEach(function (c) { if (c === null || c === undefined) return; el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function s(tag, attrs) { var el = document.createElementNS(SVGNS, tag); Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); }); return el; }
  function text(el, t) { el.textContent = t; return el; }
  function drawn(n) { return n.type !== 'file' && !hidden[n.layer]; }
  function neighbours(id) { var set = {}; G.edges.forEach(function (e) { if (e.source === id) set[e.target] = true; if (e.target === id) set[e.source] = true; }); return set; }
  function matches(n) { if (!query) return false; var q = query.toLowerCase(); return (n.name + ' ' + (n.summary || '') + ' ' + (n.filePath || '')).toLowerCase().indexOf(q) !== -1; }

  // ---- layout: one column per layer, barycentre ordering against the previous column
  function layout() {
    var cols = {}; COLS.forEach(function (c) { cols[c] = []; });
    G.nodes.forEach(function (n) { if (drawn(n) && cols[n.layer]) cols[n.layer].push(n); });
    var pos = {};
    var colW = 220, rowH = 34, left = 20, top = 40;
    COLS.forEach(function (c, ci) {
      var list = cols[c];
      if (ci > 0) {
        var prev = {}; cols[COLS[ci - 1]].forEach(function (n, i) { prev[n.id] = i; });
        list.forEach(function (n) { var ns = neighbours(n.id); var ks = Object.keys(ns).filter(function (k) { return prev[k] !== undefined; }); n._bary = ks.length ? ks.reduce(function (a, k) { return a + prev[k]; }, 0) / ks.length : 1e9; });
        list.sort(function (a, b) { return a._bary - b._bary || a.name.localeCompare(b.name); });
      } else list.sort(function (a, b) { return a.name.localeCompare(b.name); });
      list.forEach(function (n, i) { pos[n.id] = { x: left + ci * colW, y: top + i * rowH, w: 180, h: 26 }; });
    });
    var maxRows = Math.max.apply(null, COLS.map(function (c) { return cols[c].length; }).concat([1]));
    return { pos: pos, width: left + COLS.length * colW, height: top + maxRows * rowH + 20 };
  }

  function render() {
    var root = document.getElementById('graph'); root.textContent = '';
    var L = layout();
    var svg = s('svg', { width: L.width, height: L.height, viewBox: '0 0 ' + L.width + ' ' + L.height, role: 'group', 'aria-label': 'Nodes by layer with their relations' });
    COLS.forEach(function (c, ci) { if (!hidden[c]) svg.appendChild(text(s('text', { x: 20 + ci * 220, y: 24, 'class': 'layer-title' }), NAMES[c].toUpperCase())); });
    var nb = selected ? neighbours(selected) : null;
    var tourIds = tourStep >= 0 ? G.tour[tourStep].nodeIds : null;
    var focus = {}; if (tourIds) tourIds.forEach(function (id) { focus[id] = true; });
    G.edges.forEach(function (e) {
      var a = L.pos[e.source], b = L.pos[e.target]; if (!a || !b) return;
      var x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2;
      if (b.x <= a.x) { x1 = a.x + a.w / 2; y1 = a.y + a.h; x2 = b.x + b.w / 2; y2 = b.y; }
      var d = 'M' + x1 + ',' + y1 + ' C' + ((x1 + x2) / 2) + ',' + y1 + ' ' + ((x1 + x2) / 2) + ',' + y2 + ' ' + x2 + ',' + y2;
      var cls = 'edge ' + e.type;
      if (selected) cls += (e.source === selected || e.target === selected) ? ' hi' : ' dim';
      else if (tourIds) cls += (focus[e.source] && focus[e.target]) ? ' hi' : ' dim';
      var p = s('path', { d: d, 'class': cls }); p.appendChild(text(s('title', {}), e.type + ': ' + byId[e.source].name + ' → ' + byId[e.target].name));
      svg.appendChild(p);
    });
    G.nodes.forEach(function (n) {
      var p = L.pos[n.id]; if (!p) return;
      var cls = 'node';
      if (selected) cls += (n.id === selected) ? ' selected' : (nb[n.id] ? '' : ' dim');
      else if (tourIds) cls += focus[n.id] ? ' selected' : ' dim';
      if (matches(n)) cls += ' match';
      var g = s('g', { 'class': cls, transform: 'translate(' + p.x + ',' + p.y + ')', tabindex: '0', role: 'button', 'data-node': n.id, 'aria-label': n.type + ' ' + n.name });
      var rect = s('rect', { width: p.w, height: p.h, stroke: 'var(--c-' + n.layer + ')' });
      g.appendChild(rect);
      var label = n.name.length > 26 ? n.name.slice(0, 25) + '…' : n.name;
      g.appendChild(text(s('text', { x: 8, y: 17 }), label));
      g.appendChild(text(s('title', {}), n.type + ': ' + n.name + (n.summary ? ' — ' + n.summary : '')));
      g.addEventListener('click', function () { select(n.id); });
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(n.id); } });
      svg.appendChild(g);
    });
    root.appendChild(svg);
  }

  function select(id) { selected = id; tourStep = -1; if (byId[id]) hidden[byId[id].layer] = false; render(); renderSide(); var el = Array.from(document.querySelectorAll('[data-node]')).find(function (n) { return n.getAttribute('data-node') === id; }); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }

  function nodeButton(id, extra) { var n = byId[id]; if (!n) return null; return h('li', {}, [h('button', { type: 'button', onclick: function () { select(id); } }, [n.type + ' · ' + n.name + (extra ? ' (' + extra + ')' : '')])]); }

  function renderSide() {
    var side = document.getElementById('side'); side.textContent = '';
    if (tourStep >= 0) return renderTour(side);
    if (query) {
      var hits = G.nodes.filter(matches);
      side.appendChild(h('h2', {}, ['Search: ' + hits.length + ' match' + (hits.length === 1 ? '' : 'es')]));
      side.appendChild(h('ul', { 'class': 'list' }, hits.slice(0, 80).map(function (n) { return nodeButton(n.id); })));
      if (!selected) return;
    }
    if (!selected) {
      side.appendChild(h('h2', {}, [G.project.name]));
      side.appendChild(h('p', { 'class': 'muted' }, [G.project.description]));
      side.appendChild(h('h3', {}, ['Layers']));
      side.appendChild(h('ul', { 'class': 'list' }, G.layers.map(function (l) { return h('li', {}, [h('span', { 'class': 'chip' }, [l.name + ' · ' + l.nodeIds.length]), ' ', h('span', { 'class': 'muted' }, [l.description])]); })));
      side.appendChild(h('h3', {}, ['How to read it']));
      side.appendChild(h('p', { 'class': 'muted' }, ['Click a node for its details and neighbours. Search highlights matches; layer toggles hide nodes. Start tour walks the layers. Source paths appear in node details. This heuristic map needs source review; it does not verify runtime behavior or security.']));
      return;
    }
    var n = byId[selected];
    side.appendChild(h('h2', {}, [n.name]));
    side.appendChild(h('div', {}, [h('span', { 'class': 'badge' }, [n.type]), h('span', { 'class': 'badge' }, [NAMES[n.layer] || n.layer]), n.role ? h('span', { 'class': 'badge' }, ['role ' + n.role]) : null]));
    if (n.filePath) side.appendChild(h('p', {}, [h('code', {}, [n.filePath + (n.line ? ':' + n.line : '')])]));
    side.appendChild(h('p', {}, [n.summary || '']));
    if (n.lines) { side.appendChild(h('h3', {}, ['Size · ' + n.lines + ' lines (complexity ' + n.complexity + '/4)'])); var bar = h('div', { 'class': 'bar' }, [h('i', { style: 'width:' + (n.complexity * 25) + '%' })]); side.appendChild(bar); }
    if (n.tags && n.tags.length) side.appendChild(h('div', {}, n.tags.map(function (t) { return h('span', { 'class': 'chip' + (t === 'ad-hoc' ? ' warn' : '') }, [t]); })));
    var out = G.edges.filter(function (e) { return e.source === n.id; }); var inn = G.edges.filter(function (e) { return e.target === n.id; });
    side.appendChild(h('h3', {}, ['Outgoing · ' + out.length]));
    side.appendChild(h('ul', { 'class': 'list' }, out.map(function (e) { return nodeButton(e.target, e.type); })));
    side.appendChild(h('h3', {}, ['Incoming · ' + inn.length]));
    side.appendChild(h('ul', { 'class': 'list' }, inn.map(function (e) { return nodeButton(e.source, e.type); })));
    side.appendChild(h('p', {}, [h('button', { type: 'button', onclick: function () { selected = null; render(); renderSide(); } }, ['Clear selection'])]));
  }

  function renderTour(side) {
    var st = G.tour[tourStep];
    side.appendChild(h('h2', {}, ['Tour ' + st.order + ' of ' + G.tour.length + ': ' + st.title]));
    side.appendChild(h('p', {}, [st.description]));
    side.appendChild(h('ul', { 'class': 'list' }, st.nodeIds.slice(0, 40).map(function (id) { return nodeButton(id); })));
    side.appendChild(h('div', { 'class': 'tour nav' }, [
      h('button', { type: 'button', onclick: function () { tourStep = Math.max(0, tourStep - 1); render(); renderSide(); } }, ['Previous']),
      h('button', { type: 'button', 'class': 'primary', onclick: function () { if (tourStep + 1 < G.tour.length) { tourStep++; } else { tourStep = -1; } render(); renderSide(); } }, [tourStep + 1 < G.tour.length ? 'Next' : 'Finish']),
      h('button', { type: 'button', onclick: function () { tourStep = -1; render(); renderSide(); } }, ['Exit'])
    ]));
  }

  // ---- header
  document.getElementById('title').textContent = 'Mental model: ' + G.project.name;
  document.getElementById('meta').textContent = G.nodes.filter(function (n) { return n.type !== 'file'; }).length + ' nodes · ' + G.edges.length + ' relations · ' + G.layers.filter(function (l) { return l.id === 'files'; }).map(function (l) { return l.nodeIds.length; })[0] + ' files · generated ' + G.project.analyzedAt.slice(0, 10);
  var toggles = document.getElementById('toggles');
  COLS.forEach(function (c) {
    var cb = h('input', { type: 'checkbox', checked: 'checked' }); cb.checked = true;
    cb.addEventListener('change', function () { hidden[c] = !cb.checked; render(); });
    toggles.appendChild(h('label', {}, [cb, h('i', { style: 'background:var(--c-' + c + ')' }), NAMES[c] + ' (' + G.nodes.filter(function (n) { return n.layer === c; }).length + ')']));
  });
  document.getElementById('q').addEventListener('input', function (ev) { query = ev.target.value.trim(); render(); renderSide(); });
  document.getElementById('tourBtn').addEventListener('click', function () { if (!G.tour.length) return; selected = null; tourStep = 0; render(); renderSide(); });
  window.addEventListener('error', function (ev) { var side = document.getElementById('side'); side.appendChild(h('p', { 'class': 'warn' }, ['Dashboard error: ' + (ev.message || 'unknown')])); });
  render(); renderSide();
})();
</script>
</body>
</html>
`;
}

// ------------------------------------------------------------------ CLI

function arg(args, flag) { const i = args.indexOf(flag); return i === -1 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : ''); }

if (process.argv[1] && /understand-project\.mjs$/.test(process.argv[1])) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes('--help')) {
    console.log(`Usage: node tools/understand-project.mjs <folder> [--out report.md] [--json [graph.json]] [--html dashboard.html] [--mermaid] [--compare old.json] [--exclude a,b]`);
    process.exit(0);
  }
  const targetDir = args[0];
  if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) { console.error(`Folder not found: ${targetDir}`); process.exit(1); }
  const exclude = (arg(args, '--exclude') || '').split(',').map(x => x.trim()).filter(Boolean);
  const model = analyzeProject(targetDir, { exclude });
  let did = false;
  const jsonOut = arg(args, '--json');
  if (jsonOut !== null) {
    const text = JSON.stringify(model.graph, null, 2);
    if (jsonOut) { fs.writeFileSync(jsonOut, text); console.log(`Graph written to: ${jsonOut} (${model.graph.nodes.length} nodes, ${model.graph.edges.length} edges)`); } else console.log(text);
    did = true;
  }
  const htmlOut = arg(args, '--html');
  if (htmlOut !== null) {
    if (!htmlOut) { console.error('--html needs a file name, e.g. --html dashboard.html'); process.exit(1); }
    fs.writeFileSync(htmlOut, renderDashboardHtml(model.graph));
    console.log(`Dashboard written to: ${htmlOut} (open it in a browser)`);
    did = true;
  }
  const compareWith = arg(args, '--compare');
  if (compareWith !== null) {
    if (!compareWith || !fs.existsSync(compareWith)) { console.error('--compare needs an earlier --json graph file'); process.exit(1); }
    const oldGraph = JSON.parse(fs.readFileSync(compareWith, 'utf8'));
    console.log(renderComparisonMd(compareGraphs(oldGraph, model.graph)));
    did = true;
  }
  if (args.includes('--mermaid')) { console.log(generateMermaidDiagram(model)); did = true; }
  const out = arg(args, '--out');
  if (out !== null || !did) {
    const report = generateMarkdownReport(model);
    if (out) { fs.writeFileSync(out, report); console.log(`Mental model written to: ${out}`); } else console.log(report);
  }
}
