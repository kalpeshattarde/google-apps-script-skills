#!/usr/bin/env node
// Clean import (Option A) of a legacy app into apps/<slug>/, from a local clone at the commit named in its plan.
//
//   node tools/migration/import-app.mjs --plan docs/migration/migrations/<slug>/import-plan.json --source <clone> --dry-run
//   node tools/migration/import-app.mjs --plan docs/migration/migrations/<slug>/import-plan.json --source <clone>
//
// Safety:
// - every file in the commit must be included or excluded with a reason; an unclassified file stops the import;
// - content comes from the commit (git cat-file), not the clone's working tree (no .env, no local edits);
// - anything that looks like a credential, a data file or a personal-data dataset stops the import before a write;
// - real values copied from production data into fixtures/comments are replaced via a map kept OUTSIDE the repo
//   (--pseudonymize-map), pinned in the plan by SHA-256;
// - it never deletes, and never overwrites a differing file without --force (files listed under "edited" never);
// - re-running with the same plan changes nothing (idempotent);
// - it writes docs/migration/migrations/<slug>/provenance.json (per-file source/target SHA-256 + exclusions).
// It does not touch Google, clasp, git history or the source repository.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT, isBinary } from '../validate/lib/core.mjs';
import { CREDENTIAL_RULES, ENV_ID_RULES, PERSONAL_DATA_THRESHOLD, fileRule, realEmailCount, scanText } from '../validate/lib/rules.mjs';
import { applyPseudonyms, applyRewrites, checkSourceRepo, classify, contentHash, loadPlan, loadPseudonymizeMap, provenancePath, sourceBlob, sourceFiles } from './lib.mjs';

export function importApp({ root = REPO_ROOT, planFile, sourceDir, pseudonymizeMap, dryRun = false, force = false, today = new Date().toISOString().slice(0, 10), log = console.log }) {
  const plan = loadPlan(planFile);
  const pmap = loadPseudonymizeMap(plan, pseudonymizeMap);
  const usedPseudonyms = new Set();
  const reviewedPersonalData = new Set((plan.reviewedFindings || []).filter((x) => x.rule === 'personal-data').map((x) => x.path));
  const repo = checkSourceRepo(sourceDir, plan);
  if (!repo.originMatches) log(`[warn] ${sourceDir} has origin ${repo.origin || '(none)'}, the plan names ${plan.source.repository}`);

  const files = sourceFiles(sourceDir, plan.source.commit);
  const unclassified = [];
  const mapped = [];
  const excluded = new Map();
  for (const f of files) {
    const c = classify(plan, f);
    if (!c) unclassified.push(f);
    else if (c.kind === 'exclude') {
      if (!excluded.has(c.rule)) excluded.set(c.rule, { path: c.rule, reason: c.reason, files: [] });
      excluded.get(c.rule).files.push(f);
    } else mapped.push({ source: f, target: c.target });
  }
  if (unclassified.length) throw new Error(`${unclassified.length} file(s) in ${plan.source.commit.slice(0, 7)} are neither included nor excluded; decide each one in the plan:\n  ${unclassified.join('\n  ')}`);
  const byTarget = new Map();
  for (const m of mapped) {
    if (byTarget.has(m.target)) throw new Error(`${m.source} and ${byTarget.get(m.target)} both map to ${m.target}`);
    byTarget.set(m.target, m.source);
  }
  for (const rule of plan.exclude) if (!excluded.has(rule.path)) log(`[warn] exclude rule ${rule.path} matches no file in the commit`);

  const edited = new Set(plan.edited.map((e) => e.path));
  const entries = [];
  const blocking = [];
  const envIds = [];
  for (const m of mapped) {
    const raw = sourceBlob(sourceDir, plan.source.commit, m.source);
    const rw = applyRewrites(plan, m.target, raw);
    const { buf, count: pseudonymized } = applyPseudonyms(pmap, m.target, rw.buf, usedPseudonyms);
    const applied = rw.applied;
    const fr = fileRule(m.target);
    if (fr && fr.rule !== 'clasp-project-file') blocking.push(`${m.source}: ${fr.what}`);
    if (fr && fr.rule === 'clasp-project-file') blocking.push(`${m.source}: a .clasp.json (Script ID) must not be imported; exclude it`);
    if (!isBinary(buf)) {
      const text = buf.toString('utf8');
      for (const f of scanText(text, CREDENTIAL_RULES)) blocking.push(`${m.source}:${f.line}: ${f.what} (${f.preview})`);
      const emails = realEmailCount(text);
      if (emails >= PERSONAL_DATA_THRESHOLD && !reviewedPersonalData.has(m.target)) blocking.push(`${m.source}: ${emails} distinct real-looking e-mail addresses (personal data?)`);
      for (const f of scanText(text, ENV_ID_RULES)) envIds.push(`${m.target}:${f.line}: ${f.what} (${f.preview})`);
    }
    const mode = edited.has(m.target) ? 'edited' : pseudonymized ? 'pseudonymized' : applied.length ? 'rewritten' : 'verbatim';
    entries.push({ target: m.target, source: m.source, mode, rewrites: applied, ...(pseudonymized ? { pseudonymized } : {}), sourceSha256: contentHash(raw), targetSha256: mode === 'edited' ? null : contentHash(buf), buf });
  }
  for (const e of plan.edited) if (!byTarget.has(e.path)) blocking.push(`edited entry ${e.path} is not a target of any included file`);
  if (pmap) {
    for (const f of plan.pseudonymize.files) if (!byTarget.has(f)) blocking.push(`pseudonymize file ${f} is not a target of any included file`);
    pmap.replacements.forEach((r, i) => { if (!usedPseudonyms.has(i)) blocking.push(`pseudonymisation replacement #${i + 1} matched nothing in its files (stale map?)`); });
    for (const f of plan.pseudonymize.files) if (edited.has(f)) blocking.push(`${f} is both edited and pseudonymised; pick one`);
  }
  if (blocking.length) throw new Error('Import stopped before writing anything:\n  - ' + blocking.join('\n  - '));

  const targetRoot = path.join(root, plan.target);
  const conflicts = [];
  const actions = entries.map((e) => {
    const abs = path.join(targetRoot, e.target);
    if (!fs.existsSync(abs)) return 'write';
    if (e.mode === 'edited') return 'keep-edited';
    if (contentHash(fs.readFileSync(abs)) === e.targetSha256) return 'unchanged';
    if (!force) conflicts.push(e.target);
    return 'overwrite';
  });
  if (conflicts.length) throw new Error(`${conflicts.length} file(s) in ${plan.target} differ from the source + rewrites; nothing was written. Record intended edits under "edited" in the plan, or re-run with --force:\n  ${conflicts.join('\n  ')}`);

  const tally = { write: 0, overwrite: 0, unchanged: 0, 'keep-edited': 0 };
  entries.forEach((e, i) => {
    tally[actions[i]]++;
    if (dryRun || (actions[i] !== 'write' && actions[i] !== 'overwrite')) return;
    const abs = path.join(targetRoot, e.target);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, e.buf);
  });

  const provFile = provenancePath(root, plan);
  const previous = fs.existsSync(provFile) ? JSON.parse(fs.readFileSync(provFile, 'utf8')) : null;
  const modes = entries.reduce((t, e) => ({ ...t, [e.mode]: (t[e.mode] || 0) + 1 }), {});
  const provenance = {
    $comment: 'Written by tools/migration/import-app.mjs. Verify with: node tools/migration/verify-provenance.mjs ' + plan.slug + ' [--source <clone>]. Hashes are SHA-256 of the content with CRLF normalised to LF.',
    slug: plan.slug,
    source: plan.source,
    target: plan.target,
    importedAt: previous && previous.source && previous.source.commit === plan.source.commit ? previous.importedAt : today,
    counts: { sourceFiles: files.length, included: entries.length, ...modes, excluded: files.length - entries.length, added: plan.added.length },
    files: entries.map(({ buf, ...e }) => e),
    edited: plan.edited,
    added: plan.added,
    excluded: [...excluded.values()],
  };
  const json = JSON.stringify(provenance, null, 2) + '\n';
  const provChanged = !fs.existsSync(provFile) || fs.readFileSync(provFile, 'utf8') !== json;
  if (!dryRun && provChanged) {
    fs.mkdirSync(path.dirname(provFile), { recursive: true });
    fs.writeFileSync(provFile, json);
  }

  const rewriteTotals = {};
  for (const e of entries) for (const a of e.rewrites) rewriteTotals[a.id] = (rewriteTotals[a.id] || 0) + a.count;
  log(`${dryRun ? 'Dry run: nothing written.\n' : ''}Source   ${plan.source.repository} @ ${plan.source.commit.slice(0, 7)} (${files.length} files)`);
  log(`Target   ${plan.target}`);
  log(`Included ${entries.length}: ${modes.verbatim || 0} verbatim, ${modes.rewritten || 0} rewritten, ${modes.pseudonymized || 0} pseudonymised, ${modes.edited || 0} edited after import`);
  if (pmap) log(`Pseudonymised ${entries.reduce((n, e) => n + (e.pseudonymized || 0), 0)} real value occurrence(s) in ${modes.pseudonymized || 0} file(s) (map pinned by SHA-256; values not logged)`);
  log(`Excluded ${files.length - entries.length} in ${excluded.size} group(s):`);
  for (const g of excluded.values()) log(`  - ${g.path} (${g.files.length}): ${g.reason}`);
  log(`Rewrites ${Object.entries(rewriteTotals).map(([k, v]) => `${k} ×${v}`).join(', ') || 'none'}`);
  log(`Files    ${tally.write} new, ${tally.overwrite} overwritten, ${tally.unchanged} unchanged, ${tally['keep-edited']} edited (kept)`);
  log(`Record   ${path.relative(root, provFile).split(path.sep).join('/')} ${dryRun ? '(not written)' : provChanged ? '(written)' : '(unchanged)'}`);
  if (envIds.length) log(`[warn] environment IDs in included files (move them out before committing):\n  ${envIds.join('\n  ')}`);
  return { plan, entries, excluded: [...excluded.values()], tally, envIds };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const argv = process.argv.slice(2);
  const val = (name) => {
    const i = argv.indexOf(name);
    return i === -1 ? undefined : argv[i + 1];
  };
  const planFile = val('--plan');
  const sourceDir = val('--source');
  if (!planFile || !sourceDir) {
    console.error('Usage: node tools/migration/import-app.mjs --plan <import-plan.json> --source <local clone> [--pseudonymize-map <file outside the repo>] [--dry-run] [--force]');
    process.exit(2);
  }
  try {
    importApp({ planFile: path.resolve(planFile), sourceDir: path.resolve(sourceDir), pseudonymizeMap: val('--pseudonymize-map') && path.resolve(val('--pseudonymize-map')), dryRun: argv.includes('--dry-run'), force: argv.includes('--force') });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
