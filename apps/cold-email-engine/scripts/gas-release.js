/**
 * gas-release.js: push the code and point a web-app deployment at a new version, for one deployment target.
 *
 *   npm run gas:release -- <target> [--dry-run]
 *   npm run gas:release -- live --confirm-live          (LIVE only: see the guard below)
 *
 * It replaces the old gas:release script, which had the LIVE deployment ID written into package.json.
 * The ID now lives in a git-ignored deployments/<target>.json (shape: deployments/example.json):
 *   { "environment": "dev" | "demo" | "live" | "template", "scriptId": "…", "webAppDeploymentId": "AKfyc…" }
 * and the commands are the same as before: clasp push --force, then clasp update-deployment <id>.
 *
 * Guards:
 * - .clasp.json must point at the target's scriptId, so code never goes to one project while another's
 *   deployment is updated;
 * - LIVE and TEMPLATE release only from a clean `main` checkout (approved releases, decisions #5 and #12);
 * - LIVE also needs --confirm-live (manual approval, decision #11), and while this app's migration into
 *   google-apps-script-skills is not accepted, LIVE is released from the legacy repository only, so this
 *   script refuses (docs/MIGRATION.md).
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const APP_ROOT = path.join(__dirname, '..');
const SLUG = 'cold-email-engine';
const ENVIRONMENTS = ['dev', 'demo', 'live', 'template'];
const ID_RE = /^[A-Za-z0-9_-]{20,}$/;
const DEPLOYMENT_RE = /^AKfyc[A-Za-z0-9_-]{20,}$/;
const DESCRIPTION = 'AKcelerateHQ Outreach OS';

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Where the migration stands, from the master repository's registry (null when this copy is outside it). */
function migrationStatus(appRoot) {
  const file = path.join(appRoot, '..', '..', 'docs', 'migration', 'migration-registry.json');
  if (!fs.existsSync(file)) return null;
  const entry = (readJson(file).migrations || []).find((m) => m.slug === SLUG);
  return entry ? entry.migrationStatus : null;
}

function git(appRoot, args) {
  const res = spawnSync('git', args, { cwd: appRoot, encoding: 'utf8' });
  return res.status === 0 ? String(res.stdout).trim() : null;
}

/**
 * Checks everything and returns the clasp commands to run. Throws with a reason when the release must not go ahead.
 * `env` lets the tests replace git, the registry lookup and the file system root.
 */
function planRelease(target, flags, env = {}) {
  const appRoot = env.appRoot || APP_ROOT;
  const branch = env.branch !== undefined ? env.branch : git(appRoot, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const dirty = env.dirty !== undefined ? env.dirty : git(appRoot, ['status', '--porcelain', '--', '.']) !== '';
  const status = env.migrationStatus !== undefined ? env.migrationStatus : migrationStatus(appRoot);

  if (!/^[a-z0-9][a-z0-9_-]*$/i.test(String(target || ''))) throw new Error('Name a deployment target: npm run gas:release -- <target> (reads deployments/<target>.json)');
  const file = path.join(appRoot, 'deployments', target + '.json');
  if (!fs.existsSync(file)) throw new Error(`No deployment target "${target}": create deployments/${target}.json (see deployments/example.json). It is git-ignored.`);
  const t = readJson(file);
  if (!ENVIRONMENTS.includes(t.environment)) throw new Error(`${target}.json: "environment" must be one of ${ENVIRONMENTS.join(', ')}`);
  if (!ID_RE.test(t.scriptId || '')) throw new Error(`${target}.json: scriptId is missing or not an Apps Script ID`);
  if (!DEPLOYMENT_RE.test(t.webAppDeploymentId || '')) throw new Error(`${target}.json: webAppDeploymentId is missing or not a deployment ID (AKfyc…)`);

  const claspFile = path.join(appRoot, '.clasp.json');
  if (!fs.existsSync(claspFile)) throw new Error('.clasp.json is missing: copy .clasp.json.example and set scriptId to this target\'s project');
  const clasp = readJson(claspFile);
  if (clasp.scriptId !== t.scriptId) throw new Error(`.clasp.json points at another Apps Script project than deployments/${target}.json; pushing there and releasing here would mix projects`);
  if (clasp.rootDir && path.resolve(appRoot, clasp.rootDir) !== path.resolve(appRoot, 'src')) throw new Error('.clasp.json rootDir must be "src"');

  if (t.environment === 'live' || t.environment === 'template') {
    if (branch !== 'main') throw new Error(`${t.environment.toUpperCase()} releases come from main only (now on ${branch || 'an unknown branch'})`);
    if (dirty) throw new Error(`${t.environment.toUpperCase()} releases need a clean checkout of this app (commit or stash your changes)`);
  }
  if (t.environment === 'live') {
    if (status && !['accepted', 'archived'].includes(status)) {
      throw new Error(`LIVE is released from the legacy repository until this migration is accepted (registry status: ${status}). See docs/MIGRATION.md.`);
    }
    if (!flags.includes('--confirm-live')) throw new Error('LIVE needs manual approval: re-run with --confirm-live once the release is approved');
  }

  return {
    target: t,
    commands: ['push --force', `update-deployment ${t.webAppDeploymentId} --description "${DESCRIPTION}"`],
  };
}

function main(argv) {
  const flags = argv.filter((a) => a.startsWith('--'));
  const target = argv.find((a) => !a.startsWith('--'));
  let plan;
  try {
    plan = planRelease(target, flags);
  } catch (e) {
    console.error(e.message);
    return 2;
  }
  console.log(`Target ${target} (${plan.target.environment}) · script ${plan.target.scriptId.slice(0, 6)}… · deployment ${plan.target.webAppDeploymentId.slice(0, 8)}…`);
  for (const c of plan.commands) {
    console.log('clasp ' + c.replace(plan.target.webAppDeploymentId, plan.target.webAppDeploymentId.slice(0, 8) + '…'));
    if (flags.includes('--dry-run')) continue;
    // Constant commands with validated IDs; npx is a .cmd file on Windows, which needs a shell.
    const res = spawnSync('npx --no-install @google/clasp ' + c, { cwd: APP_ROOT, shell: true, stdio: 'inherit' });
    if (res.status !== 0) {
      console.error(`clasp failed (exit ${res.status}). Check npx @google/clasp show-authorized-user and that this account can edit the script.`);
      return res.status || 1;
    }
  }
  console.log(flags.includes('--dry-run') ? 'Dry run: nothing was pushed or released.' : 'Released. The web-app URL is unchanged.');
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { planRelease };
