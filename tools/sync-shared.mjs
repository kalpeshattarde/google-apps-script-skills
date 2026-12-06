#!/usr/bin/env node
// Copies the shared modules (.gs) and the shared look (.css) in shared/ into every app that uses them (manifest
// sharedPaths), then rebuilds those apps' local previews. Apps Script needs each project's code inside the project,
// so every app keeps a full copy; this keeps the copies identical. Modules go into src/Code.gs (or src/<Name>.gs),
// stylesheets into a marked block in src/Index.html. Guide: shared/README.md
//
//   node tools/sync-shared.mjs                  # update every app's copies from shared/ (npm run shared:sync)
//   node tools/sync-shared.mjs --check          # list differences only; exit 1 if any (npm run shared:check)
//   node tools/sync-shared.mjs --from sales-crm # make sales-crm's edited copies the shared version, then update the rest
//   node tools/sync-shared.mjs --no-preview     # skip rebuilding localindex.html
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { PATHS, REPO_ROOT, readJson } from './validate/lib/core.mjs';
import { checkShared, syncShared } from './validate/lib/shared.mjs';

export function main(argv, log = console.log, root = REPO_ROOT) {
  const check = argv.includes('--check');
  const preview = !argv.includes('--no-preview');
  const fromAt = argv.indexOf('--from');
  const from = fromAt > -1 ? argv[fromAt + 1] : null;
  if (fromAt > -1 && !from) {
    log('Give the app whose copies become the shared version: --from <app-id>');
    return 2;
  }
  const mf = readJson(root, PATHS.manifest);
  if (!mf.value) {
    log(`Cannot read ${PATHS.manifest}`);
    return 2;
  }

  const { problems, drift } = checkShared(root, mf.value);
  for (const p of problems) log(`  problem: ${p.where}: ${p.message}`);
  if (problems.length) {
    log(`${problems.length} problem(s) to fix first (nothing was changed).`);
    return 1;
  }
  if (check) {
    for (const d of drift) log(`  differs: ${d.file} (${d.name}) vs ${d.rel}`);
    log(drift.length ? `${drift.length} copy(ies) differ from shared/. Run: npm run shared:sync` : 'Every app matches shared/.');
    return drift.length ? 1 : 0;
  }
  if (from) {
    // Normally only the "from" app differs; any other difference is someone's edit that syncing would overwrite.
    const others = drift.filter((d) => d.app !== from);
    if (others.length) {
      // Another app has its own unsaved edits: syncing would overwrite them.
      for (const d of others) log(`  also differs: ${d.file} (${d.name}) vs ${d.rel}`);
      log('Other apps have edits of their own. Promote them first (--from <that app>) or discard them, then run this again. Nothing was changed.');
      return 1;
    }
  }

  let res;
  try {
    res = syncShared(root, mf.value, { from });
  } catch (e) {
    log(e.message);
    return 2;
  }
  for (const rel of res.promoted) log(`  shared/ updated from ${from}: ${rel}`);
  for (const w of res.written) log(`  updated ${w.file}: ${w.modules.join(', ')}`);
  if (!res.written.length && !res.promoted.length) log('Every app already matches shared/.');

  const apps = [...new Set(res.written.map((w) => w.app))];
  const withPreview = apps.filter((id) => fs.existsSync(path.join(root, mf.value.apps[id].path, 'localindex.html')));
  if (preview && withPreview.length && root === REPO_ROOT) {
    execFileSync(process.execPath, [path.join(root, 'tools', 'build-localindex.mjs'), ...withPreview], { stdio: 'inherit' });
  }
  if (apps.length) log(`Next: run the tests of ${apps.join(', ')} (npm run test:apps), and record the change in each app's docs/CHANGES.md.`);
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = main(process.argv.slice(2));
}
