// Assembles what gets pushed to the client's Apps Script project: the released core (core/src) plus the client's own
// files (custom/src). Rules, so a core update can never silently overwrite or break a customisation:
//
//  1. A custom file with a new name is ADDED.
//  2. A custom file with the same name as a core file REPLACES it only if custom/overrides.json declares it, with the
//     SHA-256 of the core file it was based on. If a later core release changes that file, the build stops until a
//     person has reviewed the change and accepted it (--accept-override).
//  3. All .gs files share one global scope in Apps Script, and the file loaded last wins. So a custom .gs file may not
//     define a top-level function or variable that core already defines: that would be a hidden override.
import fs from 'node:fs';
import path from 'node:path';
import { hashText, pushableFiles, readJson, writeJson } from './common.mjs';
import { FILES, checkCore } from './project.mjs';

const DECL_RE = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^(?:var|let|const|class)\s+([A-Za-z_$][\w$]*)/gm;

/** Top-level names a .gs/.js file declares (declarations that start at column 0). */
export function topLevelNames(text) {
  const names = new Set();
  DECL_RE.lastIndex = 0;
  let m;
  while ((m = DECL_RE.exec(text))) names.add(m[1] || m[2]);
  return names;
}

export function readOverrides(root) {
  const file = path.join(root, FILES.overrides);
  if (!fs.existsSync(file)) return { overrides: {} };
  const o = readJson(file, FILES.overrides);
  if (!o.overrides || typeof o.overrides !== 'object' || Array.isArray(o.overrides)) return { overrides: {}, error: 'custom/overrides.json must have an "overrides" object' };
  return o;
}

/**
 * Works out the build without writing anything. Returns
 * { errors, warnings, lock, files: [{ path, from: 'core'|'custom', abs }], added, replaced }.
 */
export function planBuild(root) {
  const core = checkCore(root);
  const errors = [...core.errors];
  const warnings = [];
  const coreDir = path.join(root, FILES.coreSrc);
  const customDir = path.join(root, FILES.customSrc);
  const coreFiles = pushableFiles(coreDir);
  const customFiles = pushableFiles(customDir);
  const ov = readOverrides(root);
  if (ov.error) errors.push(ov.error);
  const overrides = ov.overrides || {};

  const files = new Map(coreFiles.map((p) => [p, { path: p, from: 'core', abs: path.join(coreDir, p) }]));
  const added = [];
  const replaced = [];
  for (const p of customFiles) {
    const abs = path.join(customDir, p);
    if (files.has(p)) {
      const decl = overrides[p];
      if (!decl) {
        errors.push(`custom/src/${p} has the same name as a core file. Rename it, or declare it as an override: node tooling/build.mjs --record-override ${p} --reason "<why>"`);
        continue;
      }
      const coreHash = hashText(fs.readFileSync(path.join(coreDir, p), 'utf8'));
      if (decl.core_sha256 !== coreHash) {
        errors.push(`core changed ${p} since it was overridden. Review what changed (git diff of core/src/${p} in the update pull request), bring the changes you need into custom/src/${p}, then run: node tooling/build.mjs --accept-override ${p}`);
        continue;
      }
      replaced.push(p);
    } else added.push(p);
    files.set(p, { path: p, from: 'custom', abs });
  }
  for (const [p, decl] of Object.entries(overrides)) {
    if (!customFiles.includes(p)) errors.push(`custom/overrides.json declares ${p}, but custom/src/${p} does not exist`);
    else if (!coreFiles.includes(p)) errors.push(`custom/overrides.json declares ${p}, but core no longer has that file (removed in release ${core.lock && core.lock.version}). Review it, then remove the declaration and keep it as an added file or delete it`);
    if (!decl || typeof decl.reason !== 'string' || !decl.reason.trim()) errors.push(`custom/overrides.json: ${p} needs a "reason"`);
  }
  if (replaced.includes('appsscript.json')) warnings.push('custom/src/appsscript.json replaces the core manifest: scopes and web-app settings now come from the custom copy. Re-check them after every core update');

  // Rule 3: no hidden overrides through the shared global scope.
  const owner = new Map();
  for (const f of files.values()) {
    if (!/\.(gs|js)$/.test(f.path)) continue;
    for (const name of topLevelNames(fs.readFileSync(f.abs, 'utf8'))) {
      const prev = owner.get(name);
      if (prev && (prev.from === 'custom' || f.from === 'custom')) {
        errors.push(`${f.from}/src/${f.path} and ${prev.from}/src/${prev.path} both define "${name}". In Apps Script the file loaded last wins, so this is a hidden override: rename it in the custom file, or override the whole core file instead`);
      } else owner.set(name, f);
    }
  }
  if (!files.has('appsscript.json')) errors.push('the build has no appsscript.json');
  return { errors, warnings, lock: core.lock, files: [...files.values()].sort((a, b) => a.path.localeCompare(b.path)), added, replaced };
}

/** Writes build/ from a plan (the plan must have no errors). */
export function writeBuild(root, plan) {
  const out = path.join(root, FILES.build);
  fs.rmSync(out, { recursive: true, force: true });
  for (const f of plan.files) {
    fs.mkdirSync(path.dirname(path.join(out, f.path)), { recursive: true });
    fs.copyFileSync(f.abs, path.join(out, f.path));
  }
  writeJson(path.join(out, 'BUILD.json'), {
    $comment: 'Written by tooling/build.mjs. Not pushed to Apps Script (clasp pushes only .gs, .js, .html and appsscript.json).',
    app: plan.lock.app,
    core_version: plan.lock.version,
    core_commit: plan.lock.commit,
    custom_added: plan.added,
    custom_replaced: plan.replaced,
    files: plan.files.map((f) => ({ path: f.path, from: f.from, sha256: hashText(fs.readFileSync(f.abs, 'utf8')) })),
  });
  return out;
}

/** --record-override: copy the core file into custom/src (if not there yet) and record the core version it is based on. */
export function recordOverride(root, file, reason) {
  const coreAbs = path.join(root, FILES.coreSrc, file);
  if (!fs.existsSync(coreAbs)) throw new Error(`core/src/${file} does not exist`);
  const customAbs = path.join(root, FILES.customSrc, file);
  if (!fs.existsSync(customAbs)) {
    fs.mkdirSync(path.dirname(customAbs), { recursive: true });
    fs.copyFileSync(coreAbs, customAbs);
  }
  return setOverride(root, file, { reason });
}

/** --accept-override: after reviewing a core change, base the override on the current core file. */
export function acceptOverride(root, file) {
  const o = readOverrides(root);
  if (!o.overrides[file]) throw new Error(`${file} is not declared in custom/overrides.json`);
  return setOverride(root, file, {});
}

function setOverride(root, file, { reason }) {
  const o = readOverrides(root);
  const coreText = fs.readFileSync(path.join(root, FILES.coreSrc, file), 'utf8');
  const lock = readJson(path.join(root, FILES.lock), FILES.lock);
  const prev = o.overrides[file] || {};
  o.overrides[file] = { core_sha256: hashText(coreText), based_on_version: lock.version, reason: reason || prev.reason || '' };
  writeJson(path.join(root, FILES.overrides), { $comment: o.$comment || 'Core files this client replaces. Managed with tooling/build.mjs --record-override / --accept-override; see custom/README.md.', overrides: o.overrides });
  return o.overrides[file];
}
