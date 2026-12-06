/**
 * Deployment targets: deployments/<target>.json holds one deployment's script ID and (for a standalone
 * script) its database spreadsheet ID. These files stay out of git. Used by tools/deploy.mjs and the tests.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const ID_RE = /^[A-Za-z0-9_-]{20,}$/;

function readTarget(name) {
  if (!/^[a-z0-9][a-z0-9_-]*$/i.test(String(name || ''))) {
    throw new Error('Name a deployment target, e.g. node tools/deploy.mjs my-company (reads deployments/my-company.json)');
  }
  const file = path.join(ROOT, 'deployments', name + '.json');
  if (!fs.existsSync(file)) throw new Error('No deployment target ' + name + ': create ' + path.relative(ROOT, file) + ' (see deployments/example.json)');
  const target = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!ID_RE.test(target.scriptId || '')) throw new Error(name + '.json: scriptId is missing or not an Apps Script ID');
  if (target.spreadsheetId && !ID_RE.test(target.spreadsheetId)) throw new Error(name + '.json: spreadsheetId is not a spreadsheet ID');
  if (target.webAppDeploymentId && !/^AKfyc[A-Za-z0-9_-]{20,}$/.test(target.webAppDeploymentId)) throw new Error(name + '.json: webAppDeploymentId is not a deployment ID');
  return { name, file, scriptId: target.scriptId, spreadsheetId: target.spreadsheetId || '', webAppDeploymentId: target.webAppDeploymentId || '' };
}

/** src/Deployment.gs with this deployment's values filled in (the source keeps them blank). */
function deploymentSource(template, target) {
  const re = /SPREADSHEET_ID:\s*''/;
  if (!re.test(template)) throw new Error("src/Deployment.gs must contain SPREADSHEET_ID: '' for the deploy tool to fill in");
  return template.replace(re, 'SPREADSHEET_ID: ' + JSON.stringify(target.spreadsheetId || ''));
}

module.exports = { ROOT, readTarget, deploymentSource };
