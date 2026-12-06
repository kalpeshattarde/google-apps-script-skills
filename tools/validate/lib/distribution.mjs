// Client distribution checks: the client registry (deployment/manifests/clients*.json), the client template, the rule
// that real client projects never live in this repository, and the app lists in the workflow files.
import fs from 'node:fs';
import path from 'node:path';
import { isIgnored, isPlainObject, readJson } from './core.mjs';
import { CREDENTIAL_RULES, ENV_ID_RULES, looksLikeGoogleId, scanText } from './rules.mjs';
import { CLIENT_ID_RE, DATE_RE, PLANS, SEMVER_RE } from '../../../deployment/tooling/lib/common.mjs';
import { checkAccessRegister, validateProjectConfig } from '../../../deployment/tooling/lib/project.mjs';

export const CLIENT_FILES = { example: 'deployment/manifests/clients.example.json', real: 'deployment/manifests/clients.json' };
export const TEMPLATE_DIR = 'clients/client-template';
export const TEMPLATE_REQUIRED = [
  'README.md', 'CLIENT_SETUP.md', 'PROJECT_CONFIG.example.json', 'DEPLOYMENT_GUIDE.md', 'HANDOVER_CHECKLIST.md',
  'RELEASE_APPROVAL.json', 'ACCESS_REGISTER.json', 'custom/README.md', 'custom/overrides.json', '.gitignore',
  'deployments/example.json', '.github/workflows/check.yml', '.github/workflows/deploy-client-test.yml', '.github/workflows/deploy-client-production.yml',
];

const ENV_STATUS = ['not-configured', 'configured', 'deployed', 'verified', 'disabled'];
const RELEASE_STATUS = ['none', 'deployed-test', 'approved', 'deployed-production', 'rolled-back', 'failed'];
const RELATIONSHIP = ['active', 'maintenance-ended', 'ended'];
const NAME_RE = /^[A-Za-z0-9._-]+$/;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/;

function scanStrings(doc, file, r, check) {
  (function walk(v, at) {
    if (typeof v === 'string') {
      for (const f of scanText(v, CREDENTIAL_RULES)) r.error(check, `${file} ${at}`, `holds ${f.what}: rotate it; the registry holds facts, never credentials`);
      for (const f of scanText(v, ENV_ID_RULES)) r.error(check, `${file} ${at}`, `holds ${f.what}: IDs live in the client repository's GitHub secrets`);
      if (looksLikeGoogleId(v)) r.error(check, `${file} ${at}`, 'holds what looks like a Script/Drive ID');
      const m = EMAIL_RE.exec(v);
      if (m && !/(^|\.)(example\.(com|net|org)|example|test|invalid)$/i.test(m[1])) r.error(check, `${file} ${at}`, 'holds an e-mail address: no personal data in the registry');
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (isPlainObject(v)) for (const [k, x] of Object.entries(v)) walk(x, at ? at + '.' + k : k);
  })(doc, '');
}

export function validateClientRegistry(doc, file, manifest, r, check = 'clients') {
  if (!isPlainObject(doc)) return r.error(check, file, 'must be a JSON object');
  if (doc.schemaVersion !== 1) r.error(check, file, 'schemaVersion must be 1');
  scanStrings(doc, file, r, check);
  if (!Array.isArray(doc.clients)) return r.error(check, file, '"clients" must be an array');
  const apps = (manifest && manifest.apps) || {};
  const seen = new Set();
  for (const [i, c] of doc.clients.entries()) {
    const at = `${file} clients[${i}]${c && c.client_id ? ' (' + c.client_id + ')' : ''}`;
    if (!isPlainObject(c)) {
      r.error(check, at, 'must be an object');
      continue;
    }
    if (!CLIENT_ID_RE.test(c.client_id || '')) r.error(check, at, 'client_id must look like CLIENT-001');
    else if (seen.has(c.client_id)) r.error(check, at, `${c.client_id} appears twice`);
    seen.add(c.client_id);
    const app = apps[c.application];
    if (!app) r.error(check, at, `application "${c.application}" is not in deployment/manifests/apps.json`);
    else if (['prototype', 'retired'].includes(app.status)) r.error(check, at, `${c.application} is ${app.status}: not for sale`);
    if (!PLANS.includes(c.plan)) r.error(check, at, `plan must be one of: ${PLANS.join(', ')}`);

    const repo = c.repository;
    if (!isPlainObject(repo)) r.error(check, at, 'repository must be { ownership, owner, name, transfer }');
    else {
      if (!['akceleratehq', 'client'].includes(repo.ownership)) r.error(check, at, 'repository.ownership must be "akceleratehq" or "client"');
      if (!['after-acceptance', 'never', 'done'].includes(repo.transfer)) r.error(check, at, 'repository.transfer must be "after-acceptance", "never" or "done"');
      for (const k of ['owner', 'name']) if (typeof repo[k] !== 'string' || !NAME_RE.test(repo[k])) r.error(check, at, `repository.${k} must be a GitHub account or repository name`);
      if (c.plan === 'middle' && (repo.ownership !== 'akceleratehq' || repo.transfer !== 'never')) r.error(check, at, 'Middle Plan: AKcelerateHQ keeps the repository (ownership "akceleratehq", transfer "never")');
      if (c.plan === 'master' && repo.transfer === 'never') r.error(check, at, 'Master Plan: the repository is transferred to the client after acceptance (transfer "after-acceptance" or "done")');
      if ((repo.ownership === 'client') !== (repo.transfer === 'done')) r.error(check, at, 'ownership "client" and transfer "done" go together');
    }

    const envs = c.environments;
    if (!isPlainObject(envs)) r.error(check, at, 'environments must have test and production');
    else {
      for (const e of ['test', 'production']) {
        const env = envs[e];
        if (!isPlainObject(env)) {
          r.error(check, at, `environments.${e} is missing`);
          continue;
        }
        if (env.github_environment !== e) r.error(check, at, `environments.${e}.github_environment must be "${e}"`);
        if (env.secret_prefix !== e.toUpperCase()) r.error(check, at, `environments.${e}.secret_prefix must be "${e.toUpperCase()}"`);
        if (!['client', 'akceleratehq'].includes(env.google_owner)) r.error(check, at, `environments.${e}.google_owner must be "client" or "akceleratehq"`);
        if (e === 'production' && env.google_owner !== 'client') r.error(check, at, 'production Google assets are owned by the client');
        if (!ENV_STATUS.includes(env.status)) r.error(check, at, `environments.${e}.status must be one of: ${ENV_STATUS.join(', ')}`);
      }
    }
    const dv = c.deployed_version;
    if (!isPlainObject(dv)) r.error(check, at, 'deployed_version must be { test, production } (x.y.z or null)');
    else for (const e of ['test', 'production']) if (dv[e] !== null && !SEMVER_RE.test(dv[e] || '')) r.error(check, at, `deployed_version.${e} must be x.y.z or null`);
    const lr = c.last_release;
    if (!isPlainObject(lr)) r.error(check, at, 'last_release must be { version, status, date }');
    else {
      if (lr.version !== null && !SEMVER_RE.test(lr.version || '')) r.error(check, at, 'last_release.version must be x.y.z or null');
      if (!RELEASE_STATUS.includes(lr.status)) r.error(check, at, `last_release.status must be one of: ${RELEASE_STATUS.join(', ')}`);
      if (lr.date !== null && !DATE_RE.test(lr.date || '')) r.error(check, at, 'last_release.date must be YYYY-MM-DD or null');
    }
    const rel = c.relationship;
    if (!isPlainObject(rel)) r.error(check, at, 'relationship must be { status, maintenance, access_revoked_on }');
    else {
      if (!RELATIONSHIP.includes(rel.status)) r.error(check, at, `relationship.status must be one of: ${RELATIONSHIP.join(', ')}`);
      if (typeof rel.maintenance !== 'boolean') r.error(check, at, 'relationship.maintenance must be true or false');
      if (rel.status === 'ended' && !DATE_RE.test(rel.access_revoked_on || '')) r.error(check, at, 'an ended relationship records access_revoked_on (SECURITY.md: revoking access)');
    }
  }
}

export function checkClients(ctx, r, check = 'clients') {
  const exists = (rel) => fs.existsSync(path.join(ctx.root, rel));
  const files = ctx.files();
  if (!exists(CLIENT_FILES.example) && !exists('clients')) {
    r.notice(check, '', 'no client distribution set up (clients/ and deployment/manifests/clients.example.json are absent)');
    return;
  }
  const ex = readJson(ctx.root, CLIENT_FILES.example);
  if (ex.missing) r.error(check, CLIENT_FILES.example, 'is missing');
  else if (ex.error) r.error(check, CLIENT_FILES.example, 'not valid JSON: ' + ex.error);
  else validateClientRegistry(ex.value, CLIENT_FILES.example, ctx.manifest, r, check);

  // The real registry is optional and must stay out of git.
  if (exists(CLIENT_FILES.real)) {
    if (files.includes(CLIENT_FILES.real) || isIgnored(ctx.root, CLIENT_FILES.real) === false) r.error(check, CLIENT_FILES.real, 'the real client registry must be git-ignored');
    const real = readJson(ctx.root, CLIENT_FILES.real);
    if (real.error) r.error(check, CLIENT_FILES.real, 'not valid JSON: ' + real.error);
    else validateClientRegistry(real.value, CLIENT_FILES.real, ctx.manifest, r, check);
  }

  // Only the README and the template live under clients/: real client projects are separate repositories.
  for (const f of files.filter((x) => x.startsWith('clients/'))) {
    if (f !== 'clients/README.md' && !f.startsWith(TEMPLATE_DIR + '/')) r.error(check, f, 'only clients/README.md and clients/client-template/ belong here; a real client project is its own private repository, outside this one');
  }
  for (const f of TEMPLATE_REQUIRED) if (!exists(`${TEMPLATE_DIR}/${f}`)) r.error(check, `${TEMPLATE_DIR}/${f}`, 'template file is missing');
  for (const f of files.filter((x) => x.startsWith(TEMPLATE_DIR + '/'))) {
    if (/(^|\/)(core|tooling|build)\//.test(f.slice(TEMPLATE_DIR.length + 1))) r.error(check, f, 'core/, tooling/ and build/ are written into a client project from a release package; they must not be in the template');
  }
  const cfg = readJson(ctx.root, `${TEMPLATE_DIR}/PROJECT_CONFIG.example.json`);
  if (cfg.value) {
    const v = validateProjectConfig(cfg.value, { example: true });
    for (const e of v.errors) r.error(check, `${TEMPLATE_DIR}/PROJECT_CONFIG.example.json`, e);
    if (ctx.manifest && ctx.manifest.apps && !ctx.manifest.apps[cfg.value.application]) r.error(check, `${TEMPLATE_DIR}/PROJECT_CONFIG.example.json`, `application "${cfg.value.application}" is not in the manifest`);
  } else if (cfg.error) r.error(check, `${TEMPLATE_DIR}/PROJECT_CONFIG.example.json`, 'not valid JSON: ' + cfg.error);
  const reg = readJson(ctx.root, `${TEMPLATE_DIR}/ACCESS_REGISTER.json`);
  if (reg.value) for (const e of checkAccessRegister(reg.value).errors) r.error(check, `${TEMPLATE_DIR}/ACCESS_REGISTER.json`, e);
  else if (reg.error) r.error(check, `${TEMPLATE_DIR}/ACCESS_REGISTER.json`, 'not valid JSON: ' + reg.error);
}

/** Workflows offer apps as a pick-list (`options: [a, b]` on one line). It must equal the manifest's enabled apps. */
export function checkWorkflows(ctx, r, check = 'workflows') {
  const dir = path.join(ctx.root, '.github/workflows');
  if (!fs.existsSync(dir)) return;
  const want = Object.entries((ctx.manifest && ctx.manifest.apps) || {}).filter(([, a]) => a && a.enabled).map(([id]) => id);
  for (const name of fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort()) {
    const rel = `.github/workflows/${name}`;
    const text = fs.readFileSync(path.join(dir, name), 'utf8');
    if (/\$\{\{\s*secrets\.[A-Z0-9_]+\s*\}\}[^\n]*>/.test(text) && /echo\s+['"]?\$\{\{\s*secrets\./.test(text)) r.error(check, rel, 'a secret is pasted straight into a shell command; pass it through env: and write it with printf');
    for (const m of text.matchAll(/^\s*options:\s*\[([^\]]*)\]/gm)) {
      const got = m[1].split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
      const missing = want.filter((x) => !got.includes(x));
      const extra = got.filter((x) => !want.includes(x));
      if (missing.length || extra.length) r.error(check, rel, `app list differs from the manifest${missing.length ? '; add: ' + missing.join(', ') : ''}${extra.length ? '; remove: ' + extra.join(', ') : ''}`);
    }
  }
}
