#!/usr/bin/env node
// Checks a client repository. Read-only. Runs in its Check workflow on every push and pull request, and before
// every deployment.
//
//   node tooling/check.mjs                                   # config, core integrity, overrides, secrets, access register
//   node tooling/check.mjs --for production --confirm-client CLIENT-001 --confirm-version 1.3.0
//                                                            # + the release approval record and the typed confirmation
// Exit 1 when anything must be fixed; warnings (e.g. a credential expiring soon) are printed but don't fail.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { allFiles, parseArgs, readJson, runCli } from './lib/common.mjs';
import { FILES, checkAccessRegister, checkCore, validateApproval, validateProjectConfig } from './lib/project.mjs';
import { planBuild } from './lib/build.mjs';
import { CREDENTIAL_RULES, fileRule, scanText } from './lib/scan.mjs';

/** Files that are (or would be) committed: git's view when this is a repository, otherwise every file. */
function committedFiles(root) {
  if (fs.existsSync(path.join(root, '.git'))) {
    const r = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
    if (r.status === 0) return r.stdout.split('\0').filter(Boolean).filter((f) => fs.existsSync(path.join(root, f)));
  }
  return allFiles(root).filter((f) => !f.startsWith('build/') && !f.startsWith('deployments/') || f === 'deployments/example.json');
}

export function checkProject(root, { forEnv, confirmClient, confirmVersion, now } = {}) {
  const errors = [];
  const warnings = [];
  const add = (r) => {
    errors.push(...r.errors);
    warnings.push(...r.warnings);
  };
  const cfgFile = path.join(root, FILES.config);
  const cfg = fs.existsSync(cfgFile) ? readJson(cfgFile, FILES.config) : null;
  if (!cfg) errors.push('project.config.json is missing (copy it from the template: see CLIENT_SETUP.md)');
  else add(validateProjectConfig(cfg));

  const core = checkCore(root);
  add(core);
  if (cfg && core.lock) {
    if (core.lock.app !== cfg.application) errors.push(`core/ holds ${core.lock.app}, but project.config.json says application ${cfg.application}`);
    if (core.lock.version !== cfg.core_version) errors.push(`core/ is release ${core.lock.version}, but project.config.json core_version is ${cfg.core_version}`);
  }
  if (core.lock && !core.errors.length) {
    const plan = planBuild(root);
    errors.push(...plan.errors.filter((e) => !core.errors.includes(e)));
    warnings.push(...plan.warnings);
  }

  // Secrets and files that must never be committed.
  for (const rel of committedFiles(root)) {
    const fr = fileRule(rel);
    if (fr && !(fr.rule === 'deployment-target' && rel.endsWith('/example.json'))) errors.push(`${rel}: ${fr.what} must not be committed`);
    let text;
    try {
      const buf = fs.readFileSync(path.join(root, rel));
      if (buf.subarray(0, 8000).includes(0)) continue;
      text = buf.toString('utf8');
    } catch {
      continue;
    }
    for (const f of scanText(text, CREDENTIAL_RULES)) errors.push(`${rel}:${f.line}: ${f.what} (${f.preview}). Revoke or rotate it, then remove it`);
  }

  const accessFile = path.join(root, FILES.access);
  if (fs.existsSync(accessFile)) add(checkAccessRegister(readJson(accessFile, FILES.access), { now }));
  else warnings.push('ACCESS_REGISTER.json is missing: record every access grant and credential for this client (see docs in the template)');

  if (forEnv === 'production' && cfg) {
    const appFile = path.join(root, FILES.approval);
    add(validateApproval(fs.existsSync(appFile) ? readJson(appFile, FILES.approval) : null, cfg.core_version, { now }));
    if (confirmClient !== cfg.client_id) errors.push(`confirmation: you typed client ${JSON.stringify(confirmClient || '')}, but this repository is ${cfg.client_id}`);
    if (confirmVersion !== cfg.core_version) errors.push(`confirmation: you typed version ${JSON.stringify(confirmVersion || '')}, but core is ${cfg.core_version}`);
  }
  return { errors, warnings, config: cfg, lock: core.lock };
}

export async function main(argv) {
  const a = parseArgs(argv, { root: 'string', for: 'string', 'confirm-client': 'string', 'confirm-version': 'string' });
  const root = path.resolve(a.root || '.');
  const r = checkProject(root, { forEnv: a.for, confirmClient: a['confirm-client'], confirmVersion: a['confirm-version'] });
  const c = r.config || {};
  console.log(`Client project ${c.client_id || '?'} · ${c.application || '?'} ${c.core_version || '?'} · plan ${c.plan || '?'}${a.for ? ' · checking for ' + a.for : ''}`);
  for (const w of r.warnings) console.log('  ⚠ ' + w);
  for (const e of r.errors) console.log('  ✖ ' + e);
  console.log(r.errors.length ? `\n${r.errors.length} problem(s) to fix, ${r.warnings.length} warning(s).` : `\nOK. ${r.warnings.length} warning(s).`);
  return r.errors.length ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) runCli(main);
