#!/usr/bin/env node
// Proves a migrated app still matches what was imported (source integrity, MIGRATION_CHECKLIST.md).
//
//   node tools/migration/verify-provenance.mjs <slug>                  # target files vs recorded hashes
//   node tools/migration/verify-provenance.mjs <slug> --source <clone> # also re-derive every file from the commit
//   … --source <clone> --pseudonymize-map <file>                       # including pseudonymised files
//
// verbatim/rewritten files must hash-match; with --source, source + declared rewrites must reproduce them exactly.
// Files listed as edited are reported for human review. Excluded files must not exist in the target, and every
// file in the target must be either imported or listed under "added". Read-only. Exit 1 on any mismatch.
// Meant for the migration window: once a migration is accepted, normal development changes the files.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT, listFiles } from '../validate/lib/core.mjs';
import { applyPseudonyms, applyRewrites, checkSourceRepo, contentHash, loadPlan, loadPseudonymizeMap, sourceBlob } from './lib.mjs';

export function verify({ root = REPO_ROOT, slug, sourceDir, pseudonymizeMap, log = console.log }) {
  const dir = path.join(root, 'docs', 'migration', 'migrations', slug);
  const provFile = path.join(dir, 'provenance.json');
  if (!fs.existsSync(provFile)) throw new Error(`No provenance for ${slug} (${path.relative(root, provFile)}); run tools/migration/import-app.mjs first`);
  const prov = JSON.parse(fs.readFileSync(provFile, 'utf8'));
  const plan = loadPlan(path.join(dir, 'import-plan.json'));
  const target = path.join(root, prov.target);
  const pmap = pseudonymizeMap ? loadPseudonymizeMap(plan, pseudonymizeMap) : null;
  let underived = 0;
  const errors = [];
  const review = [];
  if (plan.source.commit !== prov.source.commit) errors.push(`plan commit ${plan.source.commit.slice(0, 7)} differs from the provenance commit ${prov.source.commit.slice(0, 7)}; re-run the import`);
  if (sourceDir) {
    const repo = checkSourceRepo(sourceDir, plan);
    if (!repo.originMatches) log(`[warn] ${sourceDir} has origin ${repo.origin}, not ${plan.source.repository}`);
  }

  let ok = 0;
  for (const e of prov.files) {
    const abs = path.join(target, e.target);
    if (!fs.existsSync(abs)) {
      errors.push(`${e.target}: missing`);
      continue;
    }
    const current = contentHash(fs.readFileSync(abs));
    if (e.mode === 'edited') review.push(`${e.target} (from ${e.source}): ${(prov.edited.find((x) => x.path === e.target) || {}).reason || 'edited after import'}`);
    else if (current !== e.targetSha256) errors.push(`${e.target}: changed since import (${e.mode})`);
    else ok++;
    if (sourceDir) {
      const raw = sourceBlob(sourceDir, prov.source.commit, e.source);
      if (contentHash(raw) !== e.sourceSha256) errors.push(`${e.source}: the commit's content differs from the recorded source hash`);
      if (e.mode === 'pseudonymized' && !pmap) underived++;
      else if (e.mode !== 'edited') {
        const rw = applyRewrites(plan, e.target, raw);
        const { buf } = applyPseudonyms(pmap, e.target, rw.buf, new Set());
        const applied = rw.applied;
        if (contentHash(buf) !== e.targetSha256) errors.push(`${e.target}: source + rewrites no longer reproduce the recorded file`);
        if (JSON.stringify(applied) !== JSON.stringify(e.rewrites)) errors.push(`${e.target}: rewrite counts differ from the record`);
      }
    }
  }
  for (const a of prov.added) if (!fs.existsSync(path.join(target, a.path))) errors.push(`${a.path}: listed under added but missing`);
  for (const g of prov.excluded) {
    for (const f of g.files) if (fs.existsSync(path.join(target, f))) errors.push(`${f}: excluded (${g.reason.slice(0, 60)}…) but present in ${prov.target}`);
  }
  const known = new Set([...prov.files.map((e) => e.target), ...prov.added.map((a) => a.path)]);
  const extras = listFiles(root).filter((f) => f.startsWith(prov.target + '/')).map((f) => f.slice(prov.target.length + 1)).filter((f) => !known.has(f));
  for (const f of extras) errors.push(`${f}: in ${prov.target} but neither imported nor listed under "added" in the plan`);

  log(`${slug}: ${prov.files.length} imported file(s) from ${prov.source.commit.slice(0, 7)}${sourceDir ? ' (re-derived from the source commit)' : ''}`);
  if (underived) log(`  [note] ${underived} pseudonymised file(s) hash-checked only; pass --pseudonymize-map to re-derive them from the source`);
  log(`  ${ok} match their recorded hash, ${review.length} edited after import, ${prov.added.length} added, ${prov.excluded.reduce((n, g) => n + g.files.length, 0)} excluded`);
  for (const r of review) log('  [review] ' + r);
  for (const e of errors) log('  [error]  ' + e);
  log(errors.length ? `\nFAILED: ${errors.length} problem(s).` : '\nOK: the target matches the recorded import.');
  return errors.length ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const argv = process.argv.slice(2);
  const val = (name) => {
    const i = argv.indexOf(name);
    return i === -1 ? undefined : path.resolve(argv[i + 1]);
  };
  const values = new Set(['--source', '--pseudonymize-map'].map((n) => argv.indexOf(n) + 1).filter((i) => i > 0));
  const sourceDir = val('--source');
  const pseudonymizeMap = val('--pseudonymize-map');
  const slug = argv.filter((a, j) => !a.startsWith('--') && !values.has(j))[0];
  if (!slug) {
    console.error('Usage: node tools/migration/verify-provenance.mjs <slug> [--source <local clone> [--pseudonymize-map <file>]]');
    process.exit(2);
  }
  try {
    process.exitCode = verify({ slug, sourceDir, pseudonymizeMap });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
