#!/usr/bin/env node
// Repository validation. Read-only: it never changes a file, calls Google, or needs credentials.
//
//   node tools/validate/cli.mjs                 # all checks (same as: all)
//   node tools/validate/cli.mjs manifest registry
//   node tools/validate/cli.mjs secrets templates
//   node tools/validate/cli.mjs templates --publish cold-email-engine   # blockers become errors
//   node tools/validate/cli.mjs all --strict    # warnings fail too
//   node tools/validate/cli.mjs all --root <dir> # validate another checkout (used by the tests)
//
// Checks: manifest (deployment/manifests/apps.json), registry (docs/migration/migration-registry.json),
// apps (structure), env (environments + config/), secrets (credentials, data files, personal data, IDs),
// templates (template safety), deps (package locks, Apps Script libraries), clients (client registry, client template,
// no client projects inside this repository), workflows (app lists in the workflow files), shared (every app's copy of a
// shared module in shared/ is identical to it), gumroad (deployment/gumroad/products.json against the manifest and
// the apps; listings without dashes; no Gumroad links, licence keys or copy links). Exit 1 on any error.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PATHS, REPO_ROOT, Report, listFiles, readJson } from './lib/core.mjs';
import { validateManifest, validateRegistry } from './lib/schema.mjs';
import { checkApps, checkDeps, checkEnv, checkSecrets, checkTemplates } from './lib/checks.mjs';
import { checkClients, checkWorkflows } from './lib/distribution.mjs';
import { checkSharedModules } from './lib/shared.mjs';
import { checkGumroad } from './lib/gumroad.mjs';

const ALL = ['manifest', 'registry', 'apps', 'env', 'secrets', 'templates', 'deps', 'clients', 'workflows', 'shared', 'gumroad'];

export function run(argv, log = console.log) {
  const args = [...argv];
  const opt = (name) => {
    const i = args.indexOf(name);
    if (i === -1) return undefined;
    const v = args[i + 1];
    args.splice(i, 2);
    return v;
  };
  const root = path.resolve(opt('--root') || REPO_ROOT);
  const publish = [];
  for (let v; (v = opt('--publish')) !== undefined; ) publish.push(v);
  const strict = args.includes('--strict');
  const names = args.filter((a) => !a.startsWith('--'));
  const checks = !names.length || names.includes('all') ? ALL : names;
  const unknown = checks.filter((c) => !ALL.includes(c));
  if (unknown.length) {
    log(`Unknown check(s): ${unknown.join(', ')}. Known: ${ALL.join(', ')}, all`);
    return 2;
  }

  const r = new Report();
  const load = (rel, check) => {
    const j = readJson(root, rel);
    if (j.missing) r.error(check, rel, 'file is missing');
    else if (j.error) r.error(check, rel, 'not valid JSON: ' + j.error);
    return j.value;
  };
  let files;
  const ctx = {
    root,
    manifest: load(PATHS.manifest, 'manifest'),
    registry: checks.includes('registry') ? load(PATHS.registry, 'registry') : undefined,
    allowlist: readJson(root, PATHS.allowlist).value || { entries: [] },
    files: () => (files = files || listFiles(root)),
  };

  for (const c of checks) {
    if (c === 'manifest' && ctx.manifest) validateManifest(ctx.manifest, root, r);
    if (c === 'registry' && ctx.registry) validateRegistry(ctx.registry, root, ctx.manifest, r);
    if (c === 'apps') checkApps(ctx, r);
    if (c === 'env') checkEnv(ctx, r);
    if (c === 'secrets') checkSecrets(ctx, r);
    if (c === 'templates') checkTemplates(ctx, r, { publish });
    if (c === 'deps') checkDeps(ctx, r);
    if (c === 'clients') checkClients(ctx, r);
    if (c === 'workflows') checkWorkflows(ctx, r);
    if (c === 'shared') checkSharedModules(ctx, r);
    if (c === 'gumroad') checkGumroad(ctx, r);
  }
  // Every check needs the manifest, so a missing or broken one is shown even when only other checks were asked for.
  const shown = checks.includes('manifest') || !r.for('manifest').length ? checks : ['manifest', ...checks];
  r.print(shown, log);
  return r.count('error') || (strict && r.count('warn')) ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = run(process.argv.slice(2));
}
