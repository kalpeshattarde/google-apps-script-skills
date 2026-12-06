// Client project checks: project.config.json, the core lock (core/RELEASE.json), the release approval record and the
// access register. Every function returns { errors, warnings } (arrays of strings) instead of throwing, so a single
// run can report everything that is wrong at once.
import fs from 'node:fs';
import path from 'node:path';
import { CLIENT_ENVIRONMENTS, CLIENT_ID_RE, CORE_LOCK_FORMAT, DATE_RE, PLANS, SECRET_NAME_RE, SEMVER_RE, SLUG_RE, hashText, pushableFiles } from './common.mjs';
import { findSecretsInJson } from './scan.mjs';

export const FILES = {
  config: 'project.config.json',
  lock: 'core/RELEASE.json',
  coreSrc: 'core/src',
  customSrc: 'custom/src',
  overrides: 'custom/overrides.json',
  approval: 'RELEASE_APPROVAL.json',
  access: 'ACCESS_REGISTER.json',
  build: 'build',
};

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const isReserved = (email) => /@(?:[\w-]+\.)*(?:example\.(?:com|net|org)|example|test|invalid)$/i.test(email);

/** Email addresses that are not on reserved example domains, anywhere in a JSON value. */
function emailsIn(value) {
  const out = [];
  (function walk(v, at) {
    if (typeof v === 'string') {
      const m = EMAIL_RE.exec(v);
      if (m && !isReserved(m[0])) out.push(at);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, at ? at + '.' + k : k);
  })(value, '');
  return out;
}

export const secretNames = (env) => {
  const P = env.toUpperCase();
  return { clasp_login: `${P}_CLASPRC_JSON`, script_id: `${P}_SCRIPT_ID`, deployment_id: `${P}_DEPLOYMENT_ID` };
};

/**
 * project.config.json. `example: true` accepts the blank values of PROJECT_CONFIG.example.json.
 * Fixed rules (business decisions): production Google assets are owned by the client; secrets are referenced by name.
 */
export function validateProjectConfig(cfg, { example = false } = {}) {
  const errors = [];
  const warnings = [];
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return { errors: ['project config must be a JSON object'], warnings };
  if (!CLIENT_ID_RE.test(cfg.client_id || '')) errors.push('client_id must look like CLIENT-001');
  if (typeof cfg.client_name !== 'string' || !cfg.client_name.trim()) errors.push('client_name is required (a company name, not a person)');
  if (!SLUG_RE.test(cfg.application || '')) errors.push('application must be an app ID from the master manifest, e.g. sales-crm');
  if (!PLANS.includes(cfg.plan)) errors.push(`plan must be one of: ${PLANS.join(', ')}`);
  for (const k of ['repository_owner', 'repository_name']) {
    if (typeof cfg[k] !== 'string') errors.push(`${k} must be a string ("" until the repository exists)`);
    else if (!example && !cfg[k]) warnings.push(`${k} is empty: fill it in once the GitHub repository exists`);
  }
  if (cfg.repository_name && !/^[A-Za-z0-9._-]+$/.test(cfg.repository_name)) errors.push('repository_name may only use letters, digits, ".", "_" and "-"');
  if (example) {
    if (cfg.core_version !== '' && !SEMVER_RE.test(cfg.core_version || '')) errors.push('core_version must be "" or x.y.z');
  } else if (!SEMVER_RE.test(cfg.core_version || '')) errors.push('core_version must be x.y.z (written by tooling/update-core.mjs)');

  const envs = cfg.environments;
  if (!envs || typeof envs !== 'object') errors.push(`environments must define ${CLIENT_ENVIRONMENTS.join(' and ')}`);
  else {
    for (const e of CLIENT_ENVIRONMENTS) {
      const env = envs[e];
      if (!env) {
        errors.push(`environments.${e} is missing`);
        continue;
      }
      const at = `environments.${e}`;
      if (env.github_environment !== e) errors.push(`${at}.github_environment must be "${e}" (the workflows use that name)`);
      if (!['client', 'akceleratehq'].includes(env.google_owner)) errors.push(`${at}.google_owner must be "client" or "akceleratehq"`);
      if (e === 'production' && env.google_owner !== 'client') errors.push('environments.production.google_owner must be "client": the client owns their production Google assets');
      if (!['container-bound', 'standalone'].includes(env.project_type)) errors.push(`${at}.project_type must be "container-bound" or "standalone"`);
      const want = secretNames(e);
      const got = env.secrets || {};
      for (const [k, name] of Object.entries(want)) {
        if (got[k] !== name) errors.push(`${at}.secrets.${k} must be "${name}" (the GitHub secret the workflows read)`);
      }
      for (const v of Object.values(got)) if (typeof v !== 'string' || !SECRET_NAME_RE.test(v)) errors.push(`${at}.secrets values are secret NAMES in UPPER_SNAKE_CASE, never the values`);
      if (env.local_target !== undefined && !/^deployments\/[a-z0-9-]+\.json$/.test(env.local_target)) errors.push(`${at}.local_target must be deployments/<name>.json (git-ignored)`);
    }
    for (const k of Object.keys(envs)) if (!CLIENT_ENVIRONMENTS.includes(k) && !k.startsWith('$')) errors.push(`environments.${k} is not supported (use ${CLIENT_ENVIRONMENTS.join(', ')})`);
  }
  const m = cfg.maintenance;
  if (!m || typeof m.agreed !== 'boolean') errors.push('maintenance.agreed must be true or false');
  else if (m.ends_on !== null && !DATE_RE.test(m.ends_on || '')) errors.push('maintenance.ends_on must be YYYY-MM-DD or null');

  for (const f of findSecretsInJson(cfg)) errors.push(`${f.at || '(root)'} holds ${f.what}: IDs and credentials go in GitHub secrets or git-ignored deployments/*.json`);
  for (const at of emailsIn(cfg)) errors.push(`${at} holds an e-mail address: keep contacts in your CRM, not in the repository`);
  return { errors, warnings };
}

/** core/src must be byte-for-byte (line endings aside) what core/RELEASE.json says was installed. */
export function checkCore(root) {
  const errors = [];
  const lockFile = path.join(root, FILES.lock);
  if (!fs.existsSync(lockFile)) return { errors: ['core/RELEASE.json is missing: install a release with tooling/update-core.mjs'], warnings: [], lock: null };
  let lock;
  try {
    lock = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
  } catch (e) {
    return { errors: ['core/RELEASE.json is not valid JSON: ' + e.message], warnings: [], lock: null };
  }
  if (lock.format !== CORE_LOCK_FORMAT) errors.push('core/RELEASE.json has an unknown format');
  const src = path.join(root, FILES.coreSrc);
  const want = new Map((lock.files || []).map((f) => [f.path, f.sha256]));
  const have = pushableFiles(src);
  for (const [p, h] of want) {
    if (!have.includes(p)) errors.push(`core/src/${p} is missing (it is part of release ${lock.version})`);
    else if (hashText(fs.readFileSync(path.join(src, p), 'utf8')) !== h) errors.push(`core/src/${p} was edited by hand. Undo it (git checkout -- core/) and make the change in custom/ instead`);
  }
  for (const p of have) if (!want.has(p)) errors.push(`core/src/${p} is not part of release ${lock.version}: move it to custom/src/`);
  return { errors, warnings: [], lock };
}

const today = () => new Date().toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** RELEASE_APPROVAL.json: the written approval that lets one version reach production. */
export function validateApproval(approval, coreVersion, { now = today() } = {}) {
  const errors = [];
  if (!approval) return { errors: ['RELEASE_APPROVAL.json is missing: record the client\'s approval before deploying to production'], warnings: [] };
  if (approval.version !== coreVersion) errors.push(`RELEASE_APPROVAL.json approves version ${JSON.stringify(approval.version)}, but core is ${coreVersion}. Record the approval for ${coreVersion} (in a pull request to main)`);
  if (typeof approval.approved_by !== 'string' || !approval.approved_by.trim()) errors.push('RELEASE_APPROVAL.json approved_by is empty (who approved, by role or name)');
  if (!DATE_RE.test(approval.approved_on || '')) errors.push('RELEASE_APPROVAL.json approved_on must be YYYY-MM-DD');
  else if (approval.approved_on > now) errors.push('RELEASE_APPROVAL.json approved_on is in the future');
  if (typeof approval.evidence !== 'string' || approval.evidence.trim().length < 5) errors.push('RELEASE_APPROVAL.json evidence is empty (where the approval is written down, e.g. "email of 2026-11-20, subject Approve v1.3.0")');
  for (const at of emailsIn(approval)) errors.push(`RELEASE_APPROVAL.json ${at} holds an e-mail address: name the person or role instead`);
  return { errors, warnings: [] };
}

export const ACCESS_TYPES = ['google-sharing', 'clasp-login', 'api-key', 'oauth-client', 'webhook-secret', 'github-access', 'other'];
export const ACCESS_STATUS = ['requested', 'active', 'revoked', 'expired'];
const FORBIDDEN_KEYS = /^(value|secret|password|passwd|token|api_?key|refresh_token|client_secret|private_key)$/i;

/**
 * ACCESS_REGISTER.json: one line per credential or access grant, with dates, and never the secret itself.
 * Errors: something active has expired, or a value was pasted in. Warnings: due within `warnDays`, review overdue,
 * clasp logins close to Google's six-months-unused expiry.
 */
export function checkAccessRegister(reg, { now = today(), warnDays = 30 } = {}) {
  const errors = [];
  const warnings = [];
  if (!reg || !Array.isArray(reg.items)) return { errors: ['ACCESS_REGISTER.json must have an "items" array'], warnings };
  const review = Number(reg.review_every_days) || 90;
  if (!DATE_RE.test(reg.last_reviewed || '')) errors.push('ACCESS_REGISTER.json last_reviewed must be YYYY-MM-DD');
  else if (daysBetween(reg.last_reviewed, now) > review) warnings.push(`access register review overdue: last reviewed ${reg.last_reviewed} (every ${review} days)`);
  const ids = new Set();
  for (const [i, it] of reg.items.entries()) {
    const at = `ACCESS_REGISTER.json items[${i}]${it && it.id ? ' (' + it.id + ')' : ''}`;
    if (!it || typeof it !== 'object') {
      errors.push(`${at} must be an object`);
      continue;
    }
    for (const k of Object.keys(it)) if (FORBIDDEN_KEYS.test(k)) errors.push(`${at} has a "${k}" field: the register holds where a secret is stored, never the secret. Remove it now and rotate that credential`);
    if (!/^ACC-\d{3,}$/.test(it.id || '')) errors.push(`${at} id must look like ACC-001`);
    else if (ids.has(it.id)) errors.push(`${at} id ${it.id} is used twice`);
    ids.add(it.id);
    if (!ACCESS_TYPES.includes(it.type)) errors.push(`${at} type must be one of: ${ACCESS_TYPES.join(', ')}`);
    if (!ACCESS_STATUS.includes(it.status)) errors.push(`${at} status must be one of: ${ACCESS_STATUS.join(', ')}`);
    if (!['client', 'akceleratehq'].includes(it.owner)) errors.push(`${at} owner must be "client" or "akceleratehq"`);
    for (const k of ['what', 'granted_to', 'stored_in', 'revoke_how']) if (typeof it[k] !== 'string' || !it[k].trim()) errors.push(`${at} ${k} is required`);
    if (!DATE_RE.test(it.created_on || '')) errors.push(`${at} created_on must be YYYY-MM-DD`);
    for (const k of ['expires_on', 'rotate_by', 'last_used_on', 'revoked_on']) if (it[k] !== undefined && it[k] !== null && !DATE_RE.test(it[k])) errors.push(`${at} ${k} must be YYYY-MM-DD or null`);
    if (it.status === 'revoked' && !it.revoked_on) errors.push(`${at} is revoked: record revoked_on`);
    if (it.status !== 'active') continue;
    if (it.expires_on && it.expires_on < now) errors.push(`${at} expired on ${it.expires_on} but is still marked active: renew it or mark it expired`);
    else if (it.expires_on && daysBetween(now, it.expires_on) <= warnDays) warnings.push(`${at} expires on ${it.expires_on}: renew it`);
    if (it.rotate_by && it.rotate_by < now) warnings.push(`${at} was due for rotation on ${it.rotate_by}`);
    else if (it.rotate_by && daysBetween(now, it.rotate_by) <= warnDays) warnings.push(`${at} is due for rotation on ${it.rotate_by}`);
    if (it.type === 'clasp-login') {
      const last = it.last_used_on || it.created_on;
      if (DATE_RE.test(last || '') && daysBetween(last, now) > 150) warnings.push(`${at} unused since ${last}: Google stops a refresh token after six months unused; deploy or log in again`);
    }
  }
  for (const f of findSecretsInJson(reg)) errors.push(`ACCESS_REGISTER.json ${f.at} holds ${f.what}: remove it and rotate that credential`);
  // granted_to may name the account that holds the access (that is its job); anywhere else an address is personal data.
  for (const at of emailsIn(reg).filter((a) => !a.endsWith('.granted_to'))) errors.push(`ACCESS_REGISTER.json ${at} holds an e-mail address: only granted_to may name an account`);
  return { errors, warnings };
}
