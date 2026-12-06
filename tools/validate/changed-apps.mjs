#!/usr/bin/env node
// Which apps a change affects: its own folder, a shared path it declares (sharedPaths), an app it depends on, or
// shared infrastructure (every app). The deploy workflows use this so one app's change never redeploys another.
//
//   node tools/validate/changed-apps.mjs --base origin/develop            # diff base...HEAD
//   node tools/validate/changed-apps.mjs --base main --head feature-x --json
//   node tools/validate/changed-apps.mjs --files apps/sales-crm/src/Code.gs tools/localindex/runtime.js
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PATHS, REPO_ROOT, git, readJson } from './lib/core.mjs';
import { affectedApps } from './lib/schema.mjs';

/** Files changed between the merge base of base and head, and head. */
export function changedFiles(root, base, head = 'HEAD') {
  const res = git(root, ['diff', '--name-only', '-z', `${base}...${head}`]);
  if (res.status !== 0) throw new Error(`git diff ${base}...${head} failed: ${String(res.stderr).trim()} (fetch the base branch, e.g. actions/checkout with fetch-depth: 0)`);
  return res.stdout.split('\0').filter(Boolean);
}

export function main(argv, log = console.log) {
  let base;
  let head = 'HEAD';
  let json = false;
  let files = null;
  let root = REPO_ROOT;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--base') base = argv[++i];
    else if (a === '--head') head = argv[++i];
    else if (a === '--json') json = true;
    else if (a === '--root') root = path.resolve(argv[++i]);
    else if (a === '--files') {
      files = argv.slice(i + 1);
      break;
    } else {
      log('Unknown argument: ' + a);
      return 2;
    }
  }
  if (!files && !base) {
    log('Give --base <ref> (and optionally --head <ref>) or --files <paths…>');
    return 2;
  }
  const mf = readJson(root, PATHS.manifest);
  if (!mf.value) {
    log(`Cannot read ${PATHS.manifest}`);
    return 2;
  }
  const list = files || changedFiles(root, base, head);
  const hit = affectedApps(mf.value, list);
  if (json) log(JSON.stringify({ files: list.length, all: hit.all, apps: hit.apps, reasons: hit.reasons }, null, 2));
  else {
    log(`${list.length} changed file(s); ${hit.all ? 'shared infrastructure changed: every app is affected' : hit.apps.length + ' app(s) affected'}`);
    for (const id of hit.apps) log(`  ${id}: ${hit.reasons[id].slice(0, 3).join('; ')}${hit.reasons[id].length > 3 ? ` (+${hit.reasons[id].length - 3} more)` : ''}`);
  }
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = main(process.argv.slice(2));
}
