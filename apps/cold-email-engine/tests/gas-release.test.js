/**
 * Tests for scripts/gas-release.js (run: npm test): it releases only a validated target, never mixes Apps Script
 * projects, and guards LIVE (main only, clean, --confirm-live, and not before the migration is accepted).
 * Nothing here runs clasp.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { planRelease } = require('../scripts/gas-release');

const SCRIPT = '1' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8s9T0';
const OTHER = '1' + 'z9Y8x7W6v5U4t3S2r1Q0p9O8n7M6l5K4j3I2h1G0';
const DEPLOY = 'AKfyc' + 'bTestDeploymentId0123456789abcdefABCDEF';

function appDir(targets, claspScriptId = SCRIPT) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gas-release-'));
  fs.mkdirSync(path.join(dir, 'deployments'));
  for (const [name, t] of Object.entries(targets)) fs.writeFileSync(path.join(dir, 'deployments', name + '.json'), JSON.stringify(t));
  if (claspScriptId) fs.writeFileSync(path.join(dir, '.clasp.json'), JSON.stringify({ scriptId: claspScriptId, rootDir: 'src' }));
  return dir;
}
const env = (appRoot, over = {}) => ({ appRoot, branch: 'develop', dirty: false, migrationStatus: 'imported', ...over });

test('a DEV target pushes, then updates its own deployment (the old gas:release commands, without a hardcoded ID)', () => {
  const dir = appDir({ dev: { environment: 'dev', scriptId: SCRIPT, webAppDeploymentId: DEPLOY } });
  const plan = planRelease('dev', [], env(dir));
  assert.deepStrictEqual(plan.commands, ['push --force', `update-deployment ${DEPLOY} --description "AKcelerateHQ Outreach OS"`]);
});

test('targets are validated before anything runs', () => {
  const dir = appDir({
    noenv: { scriptId: SCRIPT, webAppDeploymentId: DEPLOY },
    badid: { environment: 'dev', scriptId: 'short', webAppDeploymentId: DEPLOY },
    nodeploy: { environment: 'demo', scriptId: SCRIPT },
  });
  assert.throws(() => planRelease(undefined, [], env(dir)), /Name a deployment target/);
  assert.throws(() => planRelease('../etc', [], env(dir)), /Name a deployment target/);
  assert.throws(() => planRelease('missing', [], env(dir)), /No deployment target "missing"/);
  assert.throws(() => planRelease('noenv', [], env(dir)), /"environment" must be one of/);
  assert.throws(() => planRelease('badid', [], env(dir)), /scriptId is missing/);
  assert.throws(() => planRelease('nodeploy', [], env(dir)), /webAppDeploymentId is missing/);
});

test('code is never pushed to one project while another project\'s deployment is updated', () => {
  const dir = appDir({ demo: { environment: 'demo', scriptId: SCRIPT, webAppDeploymentId: DEPLOY } }, OTHER);
  assert.throws(() => planRelease('demo', [], env(dir)), /points at another Apps Script project/);
  const none = appDir({ demo: { environment: 'demo', scriptId: SCRIPT, webAppDeploymentId: DEPLOY } }, null);
  assert.throws(() => planRelease('demo', [], env(none)), /\.clasp\.json is missing/);
});

test('LIVE: refused during the migration, then only from a clean main with --confirm-live', () => {
  const dir = appDir({ live: { environment: 'live', scriptId: SCRIPT, webAppDeploymentId: DEPLOY } });
  assert.throws(() => planRelease('live', ['--confirm-live'], env(dir, { branch: 'main' })), /released from the legacy repository until this migration is accepted/);
  const accepted = { migrationStatus: 'accepted' };
  assert.throws(() => planRelease('live', ['--confirm-live'], env(dir, accepted)), /come from main only/);
  assert.throws(() => planRelease('live', ['--confirm-live'], env(dir, { ...accepted, branch: 'main', dirty: true })), /clean checkout/);
  assert.throws(() => planRelease('live', [], env(dir, { ...accepted, branch: 'main' })), /--confirm-live/);
  assert.strictEqual(planRelease('live', ['--confirm-live'], env(dir, { ...accepted, branch: 'main' })).commands.length, 2);
});

test('TEMPLATE releases come from a clean main too', () => {
  const dir = appDir({ template: { environment: 'template', scriptId: SCRIPT, webAppDeploymentId: DEPLOY } });
  assert.throws(() => planRelease('template', [], env(dir)), /TEMPLATE releases come from main only/);
  assert.strictEqual(planRelease('template', [], env(dir, { branch: 'main' })).commands[0], 'push --force');
});
