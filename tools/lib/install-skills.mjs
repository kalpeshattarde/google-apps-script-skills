// Installs the kit's skills into the folders AI agents load Agent Skills from
// (tools/lib/agent-targets.mjs). Used by tools/install-skills.mjs and tests/install-skills.test.mjs.
//
// Installed layout:
//   <skills folder>/google-apps-script   the kit root (master skill + templates, recipes, catalog…)
//   <skills folder>/gas-*                 the kit's skills/gas-*
// Each gas-* skill finds the kit at ../google-apps-script/ (installed) or ../../ (inside the kit).
// A folder used only by agents that find nested skills (agent-targets.mjs `nested`, e.g. Codex)
// gets the master alone: they discover google-apps-script/skills/gas-* themselves.
//
// mode "link" makes symlinks (junctions on Windows — no admin rights needed), so kit updates apply
// at once. mode "copy" copies files (for sandboxes and agents that don't follow links) and leaves a
// marker file, so --check can tell when a copy is out of date. The tool only ever replaces or
// removes entries it made itself: a link into this kit, or a copy carrying this kit's marker.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { AGENTS } from './agent-targets.mjs';

export const KIT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const MASTER = 'google-apps-script';
export const MARKER = '.gas-kit-install.json';
// Left out of a copied kit root: version control, editor and agent folders, the offline HTML
// bundles (people open those from the kit) and the untouched original playbook.
const COPY_SKIP = new Set(['.git', 'node_modules', 'dist', 'backup', '.gas-sync', '.vscode', '.github', '.claude-plugin', '.agents', '.claude', '.cursor', '.codex']);

const fail = (msg) => { throw new Error(msg); };
const norm = (p) => { const r = path.resolve(p); return process.platform === 'win32' ? r.toLowerCase() : r; };
const samePath = (a, b) => norm(a) === norm(b);
const isInside = (child, parent) => { const r = path.relative(norm(parent), norm(child)); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };

/** Kit version from the plugin manifest. */
export function kitVersion(kit = KIT) {
  try { return JSON.parse(fs.readFileSync(path.join(kit, '.claude-plugin', 'plugin.json'), 'utf8')).version || '0'; }
  catch { return '0'; }
}

/** The master skill (the kit root) followed by every skills/<name> folder that has a SKILL.md. */
export function kitSkills(kit = KIT) {
  const dir = path.join(kit, 'skills');
  const names = fs.readdirSync(dir).filter(d => fs.existsSync(path.join(dir, d, 'SKILL.md'))).sort();
  return [{ name: MASTER, source: kit }, ...names.map(name => ({ name, source: path.join(dir, name) }))];
}

/** Skills folders for the chosen agents and scope, one entry per distinct folder. */
export function targetsFor({ agents, scope = 'user', project, home } = {}) {
  if (!['user', 'project'].includes(scope)) fail('--scope must be user or project');
  const root = scope === 'user' ? path.resolve(home || os.homedir()) : path.resolve(project || process.cwd());
  const byDir = new Map();
  for (const id of agents) {
    for (const rel of AGENTS[id][scope]) {
      const dir = path.join(root, ...rel.split('/'));
      const key = norm(dir);
      if (!byDir.has(key)) byDir.set(key, { dir, agents: [], ids: [] });
      byDir.get(key).agents.push(AGENTS[id].label);
      byDir.get(key).ids.push(id);
    }
  }
  // Only agents that find nested skills use this folder → the master alone (see agent-targets.mjs).
  for (const t of byDir.values()) t.masterOnly = t.ids.every(id => AGENTS[id].nested);
  return [...byDir.values()];
}

/** The entries one folder gets: the master alone where every agent finds the nested skills itself. */
export function entriesFor(p, t) { return t.masterOnly ? p.entries.filter(e => e.name === MASTER) : p.entries; }

/** Everything an install, check or uninstall acts on; throws on unsafe or invalid options. */
export function plan({ agents, scope = 'user', project, home, mode = 'link', skills, kit = KIT } = {}) {
  if (!['link', 'copy'].includes(mode)) fail('--mode must be link or copy');
  if (scope === 'project') {
    const p = path.resolve(project || process.cwd());
    if (!fs.existsSync(p) || !fs.statSync(p).isDirectory()) fail('--project folder not found: ' + p);
    if (isInside(p, kit)) fail('install into your app project, not into the kit itself (a link back to the kit would loop): ' + p);
  }
  const all = kitSkills(kit);
  let entries = all;
  if (skills && skills.length) {
    const unknown = skills.filter(n => !all.some(e => e.name === n));
    if (unknown.length) fail('unknown skill ' + unknown.join(', ') + '; skills: ' + all.map(e => e.name).join(', '));
    entries = all.filter(e => e.name === MASTER || skills.includes(e.name)); // every skill needs the master next to it
  }
  const targets = targetsFor({ agents, scope, project, home });
  for (const t of targets) if (isInside(t.dir, kit)) fail('target folder is inside the kit: ' + t.dir);
  return { kit, version: kitVersion(kit), mode, scope, agents, targets, entries };
}

// ------------------------------------------------------------ copies
function copyFilter(source, kit) {
  return (src) => {
    if (!samePath(source, kit)) return true;
    const rel = path.relative(kit, src);
    return !(rel && COPY_SKIP.has(rel.split(path.sep)[0]));
  };
}

/** Fingerprint of what a copy of `source` contains (paths and contents, kit-root skips applied). */
export function fingerprint(source, kit = KIT) {
  const keep = copyFilter(source, kit);
  const hash = crypto.createHash('sha256');
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = path.join(dir, f.name);
      if (!keep(p) || f.name === MARKER) continue;
      if (f.isDirectory()) walk(p);
      else if (f.isFile()) hash.update(path.relative(source, p).split(path.sep).join('/') + '\0').update(fs.readFileSync(p));
    }
  };
  walk(source);
  return hash.digest('hex');
}

function readMarker(dest) {
  try { return JSON.parse(fs.readFileSync(path.join(dest, MARKER), 'utf8')); } catch { return null; }
}

// ------------------------------------------------------------ state of one installed entry
/**
 * missing · linked (link into this kit) · broken-link · foreign-link (points elsewhere) ·
 * copied (current copy of this kit) · stale-copy (the kit changed since the copy) ·
 * modified-copy (someone edited the installed copy — never overwritten or removed) · foreign (not ours)
 */
export function inspect(dest, source, kit = KIT) {
  let st;
  try { st = fs.lstatSync(dest); } catch { return 'missing'; }
  if (st.isSymbolicLink()) {
    let real;
    try { real = fs.realpathSync(dest); } catch { return 'broken-link'; }
    return samePath(real, fs.realpathSync(source)) ? 'linked' : 'foreign-link';
  }
  const marker = st.isDirectory() ? readMarker(dest) : null;
  if (!marker || !samePath(marker.kit || '', kit)) return 'foreign';
  if (fingerprint(dest, kit) !== marker.fingerprint) return 'modified-copy';
  return marker.fingerprint === fingerprint(source, kit) ? 'copied' : 'stale-copy';
}

const OURS = new Set(['linked', 'broken-link', 'copied', 'stale-copy']);

function remove(dest, state) {
  if (state === 'linked' || state === 'broken-link') fs.unlinkSync(dest); // removes the link, never its target
  else if (state === 'copied' || state === 'stale-copy') fs.rmSync(dest, { recursive: true, force: true });
}

function place(p, entry, dest) {
  if (p.mode === 'link') {
    fs.symlinkSync(entry.source, dest, process.platform === 'win32' ? 'junction' : 'dir');
    return;
  }
  fs.cpSync(entry.source, dest, { recursive: true, filter: copyFilter(entry.source, p.kit) });
  fs.writeFileSync(path.join(dest, MARKER), JSON.stringify({
    kit: p.kit, version: p.version, skill: entry.name, mode: 'copy',
    fingerprint: fingerprint(entry.source, p.kit), installed: new Date().toISOString()
  }, null, 2) + '\n');
}

// ------------------------------------------------------------ actions
/** Creates or refreshes every entry; leaves anything that is not ours alone and reports it. */
export function install(p, { dryRun = false } = {}) {
  const out = { done: [], conflicts: [] };
  for (const t of p.targets) {
    if (!dryRun) fs.mkdirSync(t.dir, { recursive: true });
    if (t.masterOnly) { // gas-* entries this kit made earlier would make these agents list every skill twice
      for (const e of p.entries.filter(x => x.name !== MASTER)) {
        const dest = path.join(t.dir, e.name);
        const state = inspect(dest, e.source, p.kit);
        if (!OURS.has(state)) continue;
        if (!dryRun) remove(dest, state);
        out.done.push({ dest, target: t.dir, action: 'removed', from: state });
      }
    }
    for (const e of entriesFor(p, t)) {
      const dest = path.join(t.dir, e.name);
      const state = inspect(dest, e.source, p.kit);
      if (!OURS.has(state) && state !== 'missing') { out.conflicts.push({ dest, state }); continue; }
      const current = (p.mode === 'link' && state === 'linked') || (p.mode === 'copy' && state === 'copied');
      if (!dryRun && !current) { remove(dest, state); place(p, e, dest); }
      out.done.push({ dest, target: t.dir, action: current ? 'kept' : state === 'missing' ? 'added' : 'replaced', from: state });
    }
  }
  return out;
}

/** Lists entries that are missing, broken, stale or not from this kit. */
export function check(p) {
  const out = { ok: [], problems: [] };
  for (const t of p.targets) {
    for (const e of entriesFor(p, t)) {
      const dest = path.join(t.dir, e.name);
      const state = inspect(dest, e.source, p.kit);
      (state === 'linked' || state === 'copied' ? out.ok : out.problems).push({ dest, target: t.dir, state });
    }
    if (t.masterOnly) { // left-over gas-* entries from an older install: duplicates for these agents
      for (const e of p.entries.filter(x => x.name !== MASTER)) {
        const dest = path.join(t.dir, e.name);
        const state = inspect(dest, e.source, p.kit);
        if (OURS.has(state)) out.problems.push({ dest, target: t.dir, state: 'duplicate' });
      }
    }
  }
  return out;
}

/** Removes the entries this kit made (links and marked copies); never touches anything else. */
export function uninstall(p, { dryRun = false } = {}) {
  const out = { removed: [], left: [] };
  for (const t of p.targets) {
    for (const e of p.entries) {
      const dest = path.join(t.dir, e.name);
      const state = inspect(dest, e.source, p.kit);
      if (state === 'missing') continue;
      if (!OURS.has(state)) { out.left.push({ dest, target: t.dir, state }); continue; }
      if (!dryRun) remove(dest, state);
      out.removed.push({ dest, target: t.dir, state });
    }
  }
  return out;
}
