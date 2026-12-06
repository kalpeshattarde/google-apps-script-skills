#!/usr/bin/env node
// Deploys this client repository's build/ to its TEST or PRODUCTION Apps Script project.
//
//   node tooling/deploy.mjs --env test --target deployments/test.json            # from a PC (IDs in a git-ignored file)
//   node tooling/deploy.mjs --env production --confirm-client CLIENT-001 --log deployment-log.json
//                                                                                # in CI: IDs from SCRIPT_ID / DEPLOYMENT_ID
//   node tooling/deploy.mjs --env test --dry-run                                  # show what would happen; no clasp call
//   node tooling/deploy.mjs --summary deployment-log.json                         # print a saved log as Markdown
//
// Production also needs: a passing `check --for production` (approval record for this exact version) and
// --confirm-client equal to project.config.json client_id. Run tooling/build.mjs first; a stale build is refused.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { CLIENT_ENVIRONMENTS, fail, parseArgs, readJson, runCli, writeJson } from './lib/common.mjs';
import { FILES } from './lib/project.mjs';
import { deploy, summarize } from './lib/clasp-deploy.mjs';
import { checkProject } from './check.mjs';

function shortCommit(root) {
  const r = spawnSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: root, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'nogit';
}

export function deployProject(root, { env, target, dryRun, confirmClient, logFile, auth, user, claspCmd, environ = process.env }) {
  if (!CLIENT_ENVIRONMENTS.includes(env)) fail(`--env must be one of: ${CLIENT_ENVIRONMENTS.join(', ')}`);
  const cfg = readJson(path.join(root, FILES.config), FILES.config);
  const buildInfo = path.join(root, FILES.build, 'BUILD.json');
  if (!fs.existsSync(buildInfo)) fail('no build/: run node tooling/build.mjs first');
  const built = readJson(buildInfo, 'build/BUILD.json');
  if (built.core_version !== cfg.core_version || built.app !== cfg.application) fail(`build/ is ${built.app} ${built.core_version}, but the project is ${cfg.application} ${cfg.core_version}: run node tooling/build.mjs again`);

  if (env === 'production') {
    const c = checkProject(root, { forEnv: 'production', confirmClient, confirmVersion: cfg.core_version });
    if (c.errors.length) fail('production deployment refused:\n  - ' + c.errors.join('\n  - '));
  }

  let scriptId = environ.SCRIPT_ID;
  let deploymentId = environ.DEPLOYMENT_ID;
  if (target) {
    const t = readJson(path.resolve(root, target), target);
    scriptId = t.scriptId;
    deploymentId = t.webAppDeploymentId;
  }
  const commit = shortCommit(root);
  const label = `${cfg.client_id} ${cfg.application} v${cfg.core_version} ${commit} (${env})`;
  const log = deploy({
    dir: path.join(root, FILES.build), scriptId, deploymentId, label, env, dryRun, auth, user, claspCmd,
    extra: { client_id: cfg.client_id, app: cfg.application, version: cfg.core_version, commit },
  });
  if (logFile) writeJson(path.resolve(logFile), log);
  return log;
}

export async function main(argv) {
  const a = parseArgs(argv, { root: 'string', env: 'string', target: 'string', 'dry-run': 'boolean', 'confirm-client': 'string', log: 'string', summary: 'string', auth: 'string', user: 'string' });
  if (a.summary) {
    process.stdout.write(summarize(readJson(path.resolve(a.summary), 'deployment log')));
    return 0;
  }
  const root = path.resolve(a.root || '.');
  const log = deployProject(root, { env: a.env, target: a.target, dryRun: !!a['dry-run'], confirmClient: a['confirm-client'], logFile: a.log, auth: a.auth, user: a.user });
  process.stdout.write(summarize(log));
  return log.result === 'failed' ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) runCli(main);
