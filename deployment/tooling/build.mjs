#!/usr/bin/env node
// Builds build/ = core/src + custom/src, following the rules in lib/build.mjs. build/ is what gets pushed.
//
//   node tooling/build.mjs                                         # check and build
//   node tooling/build.mjs --record-override Index.html --reason "Client header and colours"
//                                                                  # start customising a core file (copies it to custom/src)
//   node tooling/build.mjs --accept-override Index.html            # after reviewing a core change to an overridden file
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fail, parseArgs, runCli } from './lib/common.mjs';
import { acceptOverride, planBuild, recordOverride, writeBuild } from './lib/build.mjs';

export async function main(argv) {
  const a = parseArgs(argv, { root: 'string', 'record-override': 'string', 'accept-override': 'string', reason: 'string' });
  const root = path.resolve(a.root || '.');
  if (a['record-override']) {
    if (!a.reason) fail('--record-override needs --reason "<why this client needs its own version of the file>"');
    const d = recordOverride(root, a['record-override'], a.reason);
    console.log(`Override recorded for ${a['record-override']} (based on core ${d.based_on_version}). Edit custom/src/${a['record-override']}; never core/src/.`);
    return 0;
  }
  if (a['accept-override']) {
    const d = acceptOverride(root, a['accept-override']);
    console.log(`Override for ${a['accept-override']} now based on core ${d.based_on_version}. Commit custom/ together with the core update.`);
    return 0;
  }
  const plan = planBuild(root);
  for (const w of plan.warnings) console.log('  ⚠ ' + w);
  if (plan.errors.length) {
    for (const e of plan.errors) console.log('  ✖ ' + e);
    console.log(`\nBuild stopped: ${plan.errors.length} problem(s). Nothing was written.`);
    return 1;
  }
  const out = writeBuild(root, plan);
  console.log(`Built ${path.relative(root, out) || out}/ from ${plan.lock.app} ${plan.lock.version}: ${plan.files.length} file(s), ${plan.added.length} added and ${plan.replaced.length} replaced by custom/.`);
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) runCli(main);
