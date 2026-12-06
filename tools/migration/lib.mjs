// Import plans and provenance for clean-import migrations (docs/migration/MIGRATION_GUIDE.md, phase 7).
//
// An import plan (docs/migration/migrations/<slug>/import-plan.json) classifies EVERY file in the source commit:
// either an `include` rule maps it into the app folder, or an `exclude` rule records why it stays behind.
// Content is read from the commit itself (git cat-file), never from the clone's working tree, so local edits,
// ignored files and secrets in the working tree can't leak in. Rewrites are literal, scoped and recorded, so
// verify-provenance.mjs can prove target = source + declared rewrites.
import fs from 'node:fs';
import path from 'node:path';
import { git, isBinary, isPlainObject, matchesGlob, normalizeEol, sha256 } from '../validate/lib/core.mjs';

const SHA_RE = /^[0-9a-f]{40}$/;

export function loadPlan(file) {
  const plan = JSON.parse(fs.readFileSync(file, 'utf8'));
  const problems = [];
  if (!plan.slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(plan.slug)) problems.push('slug must be a lowercase slug');
  if (!isPlainObject(plan.source) || !SHA_RE.test(plan.source.commit || '')) problems.push('source.commit must be a full 40-character SHA');
  if (!plan.source || !/^https:\/\/github\.com\//.test(plan.source.repository || '')) problems.push('source.repository must be the GitHub URL');
  if (plan.target !== 'apps/' + plan.slug) problems.push('target must be apps/' + plan.slug);
  for (const k of ['include', 'exclude', 'rewrites', 'edited', 'added']) if (!Array.isArray(plan[k])) problems.push(k + ' must be an array');
  for (const [i, x] of (plan.include || []).entries()) if (typeof x.from !== 'string' || typeof x.to !== 'string' || x.from.endsWith('/') !== x.to.endsWith('/')) problems.push(`include[${i}]: from/to must both be folders (ending in /) or both files`);
  for (const [i, x] of (plan.exclude || []).entries()) if (typeof x.path !== 'string' || !x.reason) problems.push(`exclude[${i}]: needs a path and a reason`);
  for (const [i, x] of (plan.rewrites || []).entries()) if (!x.id || typeof x.find !== 'string' || typeof x.replace !== 'string' || !Array.isArray(x.files)) problems.push(`rewrites[${i}]: needs id, find, replace and files`);
  for (const [i, x] of [...(plan.edited || []), ...(plan.added || [])].entries()) if (!x.path || !x.reason) problems.push(`edited/added entry ${i}: needs a path and a reason`);
  for (const [i, x] of (plan.reviewedFindings || []).entries()) if (!x.path || !x.rule || !x.reason) problems.push(`reviewedFindings[${i}]: needs path, rule and reason`);
  if (plan.pseudonymize !== undefined) {
    const p = plan.pseudonymize;
    if (!isPlainObject(p) || !/^[0-9a-f]{64}$/.test(p.mapSha256 || '') || !Array.isArray(p.files) || !p.files.length || !p.why) problems.push('pseudonymize must be { why, mapSha256, files[] }');
  }
  if (problems.length) throw new Error('Invalid import plan ' + file + ':\n  - ' + problems.join('\n  - '));
  return plan;
}

/**
 * The pseudonymisation map replaces real values (copied from production data into fixtures or comments) with
 * invented ones. It holds the real values, so it lives OUTSIDE the repository; the plan pins it by SHA-256.
 * Shape: { "replacements": [ { "find": "<real>", "replace": "<invented>", "files": ["<target path>", …] } ] }
 */
export function loadPseudonymizeMap(plan, mapFile) {
  if (!plan.pseudonymize) return null;
  if (!mapFile) throw new Error('This plan pseudonymises real values in ' + plan.pseudonymize.files.length + ' file(s): pass --pseudonymize-map <file> (kept outside the repository; see the app\'s docs/MIGRATION.md)');
  const raw = fs.readFileSync(mapFile);
  if (sha256(normalizeEol(raw)) !== plan.pseudonymize.mapSha256) throw new Error('The pseudonymisation map does not match plan.pseudonymize.mapSha256 (wrong or edited map)');
  const map = JSON.parse(raw.toString('utf8'));
  const bad = (map.replacements || []).filter((r) => typeof r.find !== 'string' || r.find.length < 3 || typeof r.replace !== 'string' || !Array.isArray(r.files) || r.files.some((f) => !plan.pseudonymize.files.includes(f)));
  if (!Array.isArray(map.replacements) || !map.replacements.length || bad.length) throw new Error('Invalid pseudonymisation map: every replacement needs find (3+ chars), replace and files listed in plan.pseudonymize.files');
  return map;
}

/** Apply the map to one target file. Returns the new buffer and how many values were replaced (never which). */
export function applyPseudonyms(map, target, buf, used) {
  if (!map || isBinary(buf)) return { buf, count: 0 };
  let text = buf.toString('utf8');
  let count = 0;
  map.replacements.forEach((r, i) => {
    if (!r.files.includes(target)) return;
    const n = text.split(r.find).length - 1;
    if (!n) return;
    text = text.split(r.find).join(r.replace);
    count += n;
    used.add(i);
  });
  return { buf: count ? Buffer.from(text, 'utf8') : buf, count };
}

const covers = (rule, file) => (rule.endsWith('/') ? file.startsWith(rule) : file === rule || matchesGlob(rule, file));

/** Exclusions win over inclusions; among inclusions the longest `from` wins. */
export function classify(plan, file) {
  const ex = plan.exclude.find((x) => covers(x.path, file));
  if (ex) return { kind: 'exclude', rule: ex.path, reason: ex.reason };
  const inc = plan.include
    .filter((x) => (x.from.endsWith('/') ? file.startsWith(x.from) : file === x.from))
    .sort((a, b) => b.from.length - a.from.length)[0];
  if (!inc) return null;
  return { kind: 'include', target: inc.from.endsWith('/') ? inc.to + file.slice(inc.from.length) : inc.to };
}

/** Apply the rewrites that cover a target path. Literal replace-all; regex rewrites use `regex: true`. */
export function applyRewrites(plan, target, buf) {
  if (isBinary(buf)) return { buf, applied: [] };
  let text = buf.toString('utf8');
  const applied = [];
  for (const rw of plan.rewrites) {
    if (!rw.files.some((g) => g === '**' || covers(g, target))) continue;
    if ((rw.except || []).some((g) => covers(g, target))) continue;
    const re = rw.regex ? new RegExp(rw.find, 'g') : new RegExp(rw.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    const count = (text.match(re) || []).length;
    if (!count) continue;
    text = text.replace(re, rw.replace);
    applied.push({ id: rw.id, count });
  }
  return { buf: applied.length ? Buffer.from(text, 'utf8') : buf, applied };
}

export function sourceFiles(sourceDir, commit) {
  const res = git(sourceDir, ['ls-tree', '-r', '-z', '--name-only', commit]);
  if (res.status !== 0) throw new Error(`Cannot list ${commit} in ${sourceDir}: ${String(res.stderr).trim()}`);
  return res.stdout.split('\0').filter(Boolean).sort();
}

export function sourceBlob(sourceDir, commit, file) {
  const res = git(sourceDir, ['cat-file', 'blob', `${commit}:${file}`], 'buffer');
  if (res.status !== 0) throw new Error(`Cannot read ${file} at ${commit}: ${String(res.stderr).trim()}`);
  return res.stdout;
}

export function checkSourceRepo(sourceDir, plan) {
  if (!fs.existsSync(path.join(sourceDir, '.git'))) throw new Error(sourceDir + ' is not a git clone of the source repository');
  const ok = git(sourceDir, ['cat-file', '-e', plan.source.commit + '^{commit}']);
  if (ok.status !== 0) throw new Error(`Commit ${plan.source.commit} is not in ${sourceDir}; fetch it first`);
  const url = String(git(sourceDir, ['config', '--get', 'remote.origin.url']).stdout).trim();
  const norm = (u) => u.replace(/\.git$/, '').replace(/\/$/, '').toLowerCase();
  return { originMatches: norm(url) === norm(plan.source.repository), origin: url };
}

/** Hash used everywhere for text: line endings normalised, so a CRLF checkout on Windows verifies the same. */
export const contentHash = (buf) => sha256(normalizeEol(buf));

export function provenancePath(root, plan) {
  return path.join(root, 'docs', 'migration', 'migrations', plan.slug, 'provenance.json');
}
