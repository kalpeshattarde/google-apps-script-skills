#!/usr/bin/env node
// Deploys ONE app from the master repository to AKcelerateHQ's own DEV (or DEMO) project. Never all apps, never LIVE,
// never a client: client deployments run from each client's repository (tooling/deploy.mjs).
//
//   node deployment/scripts/deploy-app.mjs --app sales-crm --env dev --plan        # print the secret prefix; check only
//   node deployment/scripts/deploy-app.mjs --app sales-crm --env dev --dry-run     # stage files, show clasp commands
//   node deployment/scripts/deploy-app.mjs --app sales-crm --env dev --log deployment-log.json
//
// IDs: SCRIPT_ID / DEPLOYMENT_ID environment variables (deploy-dev.yml maps them from the app's GitHub secrets), or
// the app's git-ignored local target (manifest environments.<env>.localTarget) when run from a PC.
// Refuses: environments that are not configured, apps whose target is still released from a legacy repository,
// and apps that need their own deploy tool (manifest "deployTool").
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fail, parseArgs, readJson, runCli, writeJson } from '../tooling/lib/common.mjs';
import { deploy, summarize } from '../tooling/lib/clasp-deploy.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MASTER_DEPLOY_ENVS = ['dev', 'demo'];
const READY = ['configured', 'deployed', 'verified'];

export function planAppDeploy({ root = REPO_ROOT, appId, env }) {
  if (!MASTER_DEPLOY_ENVS.includes(env)) fail(`--env ${env} is not deployable from here. DEV and DEMO only; LIVE and TEMPLATE have their own approved process (deployment/RELEASE-PIPELINE.md), and clients deploy from their own repository`);
  const manifest = readJson(path.join(root, 'deployment/manifests/apps.json'), 'apps.json');
  const app = manifest.apps && manifest.apps[appId];
  if (!app) fail(`unknown app "${appId}"`);
  if (!app.enabled) fail(`${appId} is disabled`);
  if (app.deployTool) fail(`${appId} deploys with its own tool: node ${app.deployTool} <target>`);
  const e = app.environments && app.environments[env];
  if (!e || !e.enabled) fail(`${appId} has no ${env.toUpperCase()} environment`);
  if (e.managedFrom === 'legacy-repository') fail(`${appId} ${env.toUpperCase()} is still released from its legacy repository`);
  if (!READY.includes(e.status)) fail(`${appId} ${env.toUpperCase()} is "${e.status}". Create its Apps Script project, add the secrets ${e.scriptIdSecret || '<PREFIX>_' + env.toUpperCase() + '_SCRIPT_ID'} and ${e.deploymentIdSecret || '…_DEPLOYMENT_ID'} to the GitHub Environment "${env}", then set its status to "configured" in deployment/manifests/apps.json`);
  return { app, e, prefix: app.secretPrefix };
}

export function deployApp({ root = REPO_ROOT, appId, env, dryRun = false, logFile, environ = process.env, claspCmd }) {
  const { app, e } = planAppDeploy({ root, appId, env });
  let scriptId = environ.SCRIPT_ID;
  let deploymentId = environ.DEPLOYMENT_ID;
  if (!scriptId && e.localTarget) {
    const file = path.join(root, app.path, e.localTarget);
    if (fs.existsSync(file)) {
      const t = readJson(file, e.localTarget);
      scriptId = t.scriptId;
      deploymentId = t.webAppDeploymentId;
    }
  }
  const sha = spawnSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim() || 'nogit';
  const log = deploy({
    dir: path.join(root, app.path, app.srcDir), scriptId, deploymentId, env, dryRun, claspCmd,
    label: `${appId} v${app.version} ${sha} (${env})`,
    extra: { app: appId, version: app.version, commit: sha },
  });
  if (logFile) writeJson(path.resolve(logFile), log);
  return log;
}

export async function main(argv) {
  const a = parseArgs(argv, { app: 'string', env: 'string', plan: 'boolean', 'dry-run': 'boolean', log: 'string' });
  if (!a.app || !a.env) fail('usage: deploy-app.mjs --app <id> --env dev|demo [--plan | --dry-run] [--log file]');
  if (a.plan) {
    const p = planAppDeploy({ appId: a.app, env: a.env });
    console.log(`prefix=${p.prefix}`); // deploy-dev.yml reads this line into $GITHUB_OUTPUT
    return 0;
  }
  const log = deployApp({ appId: a.app, env: a.env, dryRun: !!a['dry-run'], logFile: a.log });
  process.stdout.write(summarize(log));
  return log.result === 'failed' ? 1 : 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) runCli(main);
