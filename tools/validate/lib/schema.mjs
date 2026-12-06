// Schema and consistency rules for deployment/manifests/apps.json and docs/migration/migration-registry.json.
// The architecture decisions that can be checked mechanically are enforced here (see DECISIONS).
import fs from 'node:fs';
import path from 'node:path';
import { ENVIRONMENTS, isPlainObject } from './core.mjs';
import { CREDENTIAL_RULES, ENV_ID_RULES, looksLikeGoogleId, scanText } from './rules.mjs';

/** Architecture decisions 8–12 (docs/migration/README.md). Changing one is an architecture change, not a config edit. */
export const DECISIONS = {
  liveAccount: 'live@example.com',
  templateAccount: 'templates@example.com',
  stableBranch: 'main',
  developBranch: 'develop',
};

export const APP_STATUS = ['active', 'prototype', 'migrating', 'retired'];
export const APP_LAYOUTS = ['standard', 'legacy-root'];
export const ENV_STATUS = ['not-configured', 'configured', 'pre-existing', 'deployed', 'verified', 'blocked', 'disabled'];
export const ENV_MANAGED_FROM = ['master', 'legacy-repository', 'manual'];
export const DATA_KINDS = ['synthetic', 'production', 'none'];

/** Allowed values for every status field in the migration registry. The registry repeats this block verbatim. */
export const REGISTRY_STATUS = {
  migrationStatus: ['pending', 'auditing', 'approved-for-import', 'imported', 'validating', 'dev-verified', 'demo-verified', 'accepted', 'archived', 'blocked', 'cancelled'],
  migrationMethod: ['undecided', 'clean-import', 'subtree', 'filtered-history'],
  securityAuditStatus: ['not-started', 'in-progress', 'findings-open', 'passed'],
  testStatus: ['not-run', 'no-tests', 'failing', 'partial', 'passing'],
  devStatus: ['not-configured', 'configured', 'deployed', 'verified', 'failed'],
  demoStatus: ['not-configured', 'configured', 'deployed', 'verified', 'failed'],
  liveCompatibilityStatus: ['not-assessed', 'assessed', 'compatible', 'incompatible', 'verified'],
  rollbackStatus: ['not-prepared', 'documented', 'verified'],
  legacyRepositoryStatus: ['active', 'frozen', 'archived'],
  approvalStatus: ['not-requested', 'requested', 'approved', 'rejected'],
  sourceVisibility: ['public', 'private', 'unknown'],
};

/** Migration states in which the source has been copied into the master repository. */
export const IMPORTED_STATES = ['imported', 'validating', 'dev-verified', 'demo-verified', 'accepted', 'archived'];

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SECRET_NAME_RE = /^[A-Z][A-Z0-9_]*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHA_RE = /^[0-9a-f]{40}$/;

const APP_KEYS = ['name', 'path', 'srcDir', 'enabled', 'version', 'status', 'layout', 'secretPrefix', 'tests', 'dependencies', 'sharedPaths', 'environments', 'template', 'gasLibraries', 'deployTool', 'description', 'notes'];
const ENV_ENTRY_KEYS = ['enabled', 'status', 'scriptIdSecret', 'deploymentIdSecret', 'spreadsheetIdSecret', 'account', 'managedFrom', 'localTarget', 'notes'];
const TEMPLATE_KEYS = ['enabled', 'standalone', 'library', 'sheetCopy', 'blockers', 'notes'];
const SECRET_FIELDS = { scriptIdSecret: '_SCRIPT_ID', deploymentIdSecret: '_DEPLOYMENT_ID', spreadsheetIdSecret: '_SPREADSHEET_ID' };

const isRelPath = (p) => typeof p === 'string' && p.length > 0 && !p.startsWith('/') && !/^[A-Za-z]:/.test(p) && !p.split('/').includes('..') && !p.includes('\\');

function unknownKeys(obj, allowed, where, r, check) {
  for (const k of Object.keys(obj)) if (!allowed.includes(k) && !k.startsWith('$')) r.warn(check, where, `unknown key "${k}" (typo?)`);
}

/** Any string value anywhere in the document that is a real ID or credential. Manifests hold secret *names* only. */
function scanValues(doc, file, r, check) {
  const strings = [];
  (function walk(v, at) {
    if (typeof v === 'string') strings.push([at, v]);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, at + '[' + i + ']'));
    else if (isPlainObject(v)) for (const [k, x] of Object.entries(v)) walk(x, at ? at + '.' + k : k);
  })(doc, '');
  for (const [at, s] of strings) {
    for (const f of scanText(s, CREDENTIAL_RULES)) r.error(check, file + ' ' + at, `holds ${f.what} (${f.preview}); rotate it and store only a secret name`);
    for (const f of scanText(s, ENV_ID_RULES)) r.error(check, file + ' ' + at, `holds ${f.what} (${f.preview}); store it in a GitHub secret and reference the secret's name`);
    if (looksLikeGoogleId(s)) r.error(check, file + ' ' + at, 'holds what looks like a Script/Drive ID; manifests hold secret names, never IDs');
  }
}

export function validateManifest(manifest, root, r, check = 'manifest') {
  const F = 'deployment/manifests/apps.json';
  if (!isPlainObject(manifest)) return r.error(check, F, 'must be a JSON object');
  if (manifest.schemaVersion !== 1) r.error(check, F, 'schemaVersion must be 1');
  scanValues(manifest, F, r, check);

  // Environment definitions and the decisions they encode.
  const envs = manifest.environments;
  if (!isPlainObject(envs)) r.error(check, F, '"environments" must define dev, demo, live and template');
  else {
    const keys = Object.keys(envs).filter((k) => !k.startsWith('$'));
    for (const e of ENVIRONMENTS) if (!envs[e]) r.error(check, F, `environments.${e} is missing (every app supports DEV, DEMO, LIVE and TEMPLATE)`);
    for (const k of keys) if (!ENVIRONMENTS.includes(k)) r.error(check, F, `environments.${k} is not a release target (${ENVIRONMENTS.join(', ')})`);
    for (const e of ENVIRONMENTS.filter((x) => envs[x])) {
      const d = envs[e];
      const at = F + ' environments.' + e;
      if (typeof d.githubEnvironment !== 'string' || !d.githubEnvironment) r.error(check, at, 'githubEnvironment is required (the protected GitHub Environment that holds its secrets)');
      if (!DATA_KINDS.includes(d.data)) r.error(check, at, `data must be one of ${DATA_KINDS.join(', ')}`);
      if (typeof d.requiresApproval !== 'boolean') r.error(check, at, 'requiresApproval must be true or false');
      if (!Array.isArray(d.branches) || !d.branches.length) r.error(check, at, 'branches must list the branches allowed to deploy here');
      if (d.account !== null && typeof d.account !== 'string') r.error(check, at, 'account must be an e-mail address or null (not decided yet)');
    }
    if (envs.live) {
      if (envs.live.account !== DECISIONS.liveAccount) r.error(check, F + ' environments.live', `account must be ${DECISIONS.liveAccount} (decision #9)`);
      if (envs.live.requiresApproval !== true) r.error(check, F + ' environments.live', 'requiresApproval must be true (decision #11)');
      if (envs.live.data !== 'production') r.error(check, F + ' environments.live', 'data must be "production"');
      if (JSON.stringify(envs.live.branches) !== JSON.stringify([DECISIONS.stableBranch])) r.error(check, F + ' environments.live', `branches must be ["${DECISIONS.stableBranch}"]: LIVE ships approved releases from main only`);
    }
    if (envs.template) {
      if (envs.template.account !== DECISIONS.templateAccount) r.error(check, F + ' environments.template', `account must be ${DECISIONS.templateAccount} (decision #10)`);
      if (envs.template.requiresApproval !== true) r.error(check, F + ' environments.template', 'requiresApproval must be true (templates come from approved releases, decision #12)');
      if (envs.template.source !== 'approved-release') r.error(check, F + ' environments.template', 'source must be "approved-release" (decision #12)');
      if (envs.template.data !== 'none') r.error(check, F + ' environments.template', 'data must be "none": a template carries code only');
      if (JSON.stringify(envs.template.branches) !== JSON.stringify([DECISIONS.stableBranch])) r.error(check, F + ' environments.template', `branches must be ["${DECISIONS.stableBranch}"]`);
    }
    if (envs.demo && envs.demo.data !== 'synthetic') r.error(check, F + ' environments.demo', 'data must be "synthetic" (decision #8)');
    if (envs.dev && envs.dev.data === 'production') r.error(check, F + ' environments.dev', 'DEV must never use production data');
  }

  if (!Array.isArray(manifest.sharedInfrastructure)) r.error(check, F, '"sharedInfrastructure" must list the repo paths whose change affects every app');
  else for (const p of manifest.sharedInfrastructure) if (!isRelPath(p) || !fs.existsSync(path.join(root, p))) r.error(check, F, `sharedInfrastructure path "${p}" does not exist`);

  const apps = manifest.apps;
  if (!isPlainObject(apps) || !Object.keys(apps).length) return r.error(check, F, '"apps" must describe at least one app');
  const ids = Object.keys(apps);
  const seen = { path: new Map(), secret: new Map(), prefix: new Map() };

  for (const id of ids) {
    const a = apps[id];
    const at = F + ' apps.' + id;
    if (!SLUG_RE.test(id)) r.error(check, at, 'app ID must be a lowercase slug (letters, digits, single hyphens)');
    if (!isPlainObject(a)) {
      r.error(check, at, 'must be an object');
      continue;
    }
    unknownKeys(a, APP_KEYS, at, r, check);
    for (const k of ['name', 'path', 'srcDir', 'version', 'status', 'layout', 'secretPrefix']) if (typeof a[k] !== 'string' || !a[k]) r.error(check, at, `"${k}" is required`);
    if (typeof a.enabled !== 'boolean') r.error(check, at, '"enabled" must be true or false');
    if (a.version && !SEMVER_RE.test(a.version)) r.error(check, at, `version "${a.version}" is not semver (x.y.z)`);
    if (a.status && !APP_STATUS.includes(a.status)) r.error(check, at, `status must be one of ${APP_STATUS.join(', ')}`);
    if (a.layout && !APP_LAYOUTS.includes(a.layout)) r.error(check, at, `layout must be one of ${APP_LAYOUTS.join(', ')}`);
    if (a.path) {
      if (!isRelPath(a.path)) r.error(check, at, 'path must be repo-relative with forward slashes');
      else if (!fs.existsSync(path.join(root, a.path))) r.error(check, at, `path ${a.path} does not exist`);
      if (a.layout === 'standard' && !/^apps\/[a-z0-9-]+$/.test(a.path)) r.error(check, at, 'standard-layout apps live at apps/<app-id>');
      if (a.layout === 'standard' && a.path !== 'apps/' + id) r.error(check, at, `path must be apps/${id} (folder name = app ID)`);
      if (a.layout === 'legacy-root' && a.path.includes('/')) r.error(check, at, 'legacy-root apps are top-level folders');
      if (seen.path.has(a.path)) r.error(check, at, `path ${a.path} is also used by ${seen.path.get(a.path)}`);
      seen.path.set(a.path, id);
    }
    if (a.srcDir && !isRelPath(a.srcDir)) r.error(check, at, 'srcDir must be relative to the app folder');
    if (a.secretPrefix) {
      if (!SECRET_NAME_RE.test(a.secretPrefix)) r.error(check, at, 'secretPrefix must be UPPER_SNAKE_CASE');
      if (seen.prefix.has(a.secretPrefix)) r.error(check, at, `secretPrefix ${a.secretPrefix} is also used by ${seen.prefix.get(a.secretPrefix)}`);
      seen.prefix.set(a.secretPrefix, id);
    }

    // Tests: an argv starting with node, or an explicit statement that there are none.
    const t = a.tests;
    if (!isPlainObject(t) || (!Array.isArray(t.run) && typeof t.none !== 'string')) r.error(check, at, 'tests must be { "run": ["node", "--test", ...] } or { "none": "<why there are no tests>" }');
    else if (Array.isArray(t.run) && (t.run[0] !== 'node' || t.run.some((x) => typeof x !== 'string'))) r.error(check, at, 'tests.run must be an argv array that starts with "node" (it runs without a shell)');

    if (!Array.isArray(a.dependencies)) r.error(check, at, 'dependencies must be an array of app IDs ([] for none)');
    else for (const d of a.dependencies) if (!apps[d] || d === id) r.error(check, at, `dependency "${d}" is not another app in the manifest`);
    if (!Array.isArray(a.sharedPaths)) r.error(check, at, 'sharedPaths must be an array of repo paths outside the app that it depends on ([] for none)');
    else for (const p of a.sharedPaths) if (!isRelPath(p) || !fs.existsSync(path.join(root, p))) r.error(check, at, `sharedPaths entry "${p}" does not exist`);

    // Per-environment entries.
    if (!isPlainObject(a.environments)) r.error(check, at, 'environments must have dev, demo, live and template entries');
    else {
      for (const e of ENVIRONMENTS) if (!a.environments[e]) r.error(check, at, `environments.${e} is missing`);
      for (const e of Object.keys(a.environments)) if (!ENVIRONMENTS.includes(e)) r.error(check, at, `environments.${e} is not a release target`);
      for (const e of ENVIRONMENTS.filter((x) => isPlainObject(a.environments[x]))) {
        const env = a.environments[e];
        const eat = at + '.environments.' + e;
        unknownKeys(env, ENV_ENTRY_KEYS, eat, r, check);
        if (typeof env.enabled !== 'boolean') r.error(check, eat, 'enabled must be true or false');
        if (!ENV_STATUS.includes(env.status)) r.error(check, eat, `status must be one of ${ENV_STATUS.join(', ')}`);
        if (env.managedFrom && !ENV_MANAGED_FROM.includes(env.managedFrom)) r.error(check, eat, `managedFrom must be one of ${ENV_MANAGED_FROM.join(', ')}`);
        if (env.account !== undefined && (e === 'live' || e === 'template')) r.error(check, eat, `the ${e.toUpperCase()} account is fixed by the architecture; remove the per-app override`);
        for (const [field, suffix] of Object.entries(SECRET_FIELDS)) {
          if (env[field] === undefined) continue;
          const want = `${a.secretPrefix}_${e.toUpperCase()}${suffix}`;
          if (env[field] !== want) r.error(check, eat, `${field} must be named ${want}`);
          if (seen.secret.has(env[field])) r.error(check, eat, `${env[field]} is also used by ${seen.secret.get(env[field])}`);
          seen.secret.set(env[field], id + '.' + e);
        }
        if (env.enabled && ['configured', 'pre-existing', 'deployed', 'verified'].includes(env.status) && !env.scriptIdSecret) r.error(check, eat, 'an environment with a Script project needs scriptIdSecret');
        if (env.localTarget !== undefined && !isRelPath(env.localTarget)) r.error(check, eat, 'localTarget must be relative to the app folder');
      }
    }

    // Template distribution options.
    const tp = a.template;
    if (!isPlainObject(tp)) r.error(check, at, 'template must be { enabled, standalone, library, sheetCopy, blockers }');
    else {
      unknownKeys(tp, TEMPLATE_KEYS, at + '.template', r, check);
      for (const k of ['enabled', 'standalone', 'library', 'sheetCopy']) if (typeof tp[k] !== 'boolean') r.error(check, at + '.template', `${k} must be true or false`);
      if (!Array.isArray(tp.blockers)) r.error(check, at + '.template', 'blockers must be an array ([] when publishable)');
      if (tp.enabled && !tp.standalone && !tp.library && !tp.sheetCopy) r.error(check, at + '.template', 'an enabled template needs a distribution: standalone, library or sheetCopy');
      if (isPlainObject(a.environments) && isPlainObject(a.environments.template) && !tp.enabled && a.environments.template.enabled) r.error(check, at, 'environments.template is enabled but template.enabled is false');
    }
    if (a.gasLibraries !== undefined && !Array.isArray(a.gasLibraries)) r.error(check, at, 'gasLibraries must be an array of { userSymbol, libraryId }');
    // An app that needs its own build step before clasp (e.g. filling in deployment values) names its deploy tool;
    // the generic deploy and client tooling then refuse it instead of pushing an incomplete build.
    if (a.deployTool !== undefined && (!isRelPath(a.deployTool) || !fs.existsSync(path.join(root, a.deployTool)))) r.error(check, at, `deployTool "${a.deployTool}" must be a repo path to an existing script`);
  }

  // Dependency cycles.
  const state = {};
  const visit = (id, trail) => {
    if (state[id] === 'done') return;
    if (state[id] === 'active') return r.error(check, F, 'dependency cycle: ' + [...trail, id].join(' → '));
    state[id] = 'active';
    for (const d of (apps[id] && Array.isArray(apps[id].dependencies) ? apps[id].dependencies : [])) if (apps[d]) visit(d, [...trail, id]);
    state[id] = 'done';
  };
  ids.forEach((id) => visit(id, []));

  // Nested app folders.
  const paths = ids.map((id) => apps[id].path).filter((p) => typeof p === 'string');
  for (const p of paths) for (const q of paths) if (p !== q && q.startsWith(p + '/')) r.error(check, F, `app folder ${q} is inside app folder ${p}`);
}

export function validateRegistry(registry, root, manifest, r, check = 'registry') {
  const F = 'docs/migration/migration-registry.json';
  if (!isPlainObject(registry)) return r.error(check, F, 'must be a JSON object');
  if (registry.schemaVersion !== 1) r.error(check, F, 'schemaVersion must be 1');
  if (typeof registry.updated !== 'string' || !DATE_RE.test(registry.updated)) r.error(check, F, 'updated must be a YYYY-MM-DD date');
  if (JSON.stringify(registry.statusValues) !== JSON.stringify(REGISTRY_STATUS)) r.error(check, F, 'statusValues must equal REGISTRY_STATUS in tools/validate/lib/schema.mjs (change both, and docs/migration/README.md, together)');
  scanValues(registry, F, r, check);
  if (!Array.isArray(registry.migrations)) return r.error(check, F, '"migrations" must be an array');

  const slugs = new Set();
  const targets = new Set();
  for (const [i, m] of registry.migrations.entries()) {
    const at = `${F} migrations[${i}]${m && m.slug ? ' (' + m.slug + ')' : ''}`;
    if (!isPlainObject(m)) {
      r.error(check, at, 'must be an object');
      continue;
    }
    for (const k of ['application', 'slug', 'sourceRepository', 'sourceBranch', 'targetDirectory', 'notes']) if (typeof m[k] !== 'string' || !m[k]) r.error(check, at, `"${k}" is required`);
    if (m.slug && !SLUG_RE.test(m.slug)) r.error(check, at, 'slug must be a lowercase slug');
    if (slugs.has(m.slug)) r.error(check, at, `slug ${m.slug} appears twice`);
    slugs.add(m.slug);
    if (targets.has(m.targetDirectory)) r.error(check, at, `targetDirectory ${m.targetDirectory} is used twice`);
    targets.add(m.targetDirectory);
    if (m.targetDirectory && m.slug && m.targetDirectory !== 'apps/' + m.slug) r.error(check, at, `targetDirectory must be apps/${m.slug}`);
    if (m.sourceRepository && !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(m.sourceRepository)) r.error(check, at, 'sourceRepository must be an https://github.com/<owner>/<repo> URL');
    for (const [field, allowed] of Object.entries(REGISTRY_STATUS)) if (!allowed.includes(m[field])) r.error(check, at, `${field} "${m[field]}" is not one of: ${allowed.join(', ')}`);
    if (m.sourceCommit !== null && !SHA_RE.test(m.sourceCommit || '')) r.error(check, at, 'sourceCommit must be a full 40-character SHA, or null before the freeze');
    for (const k of ['migrationDate', 'importDate']) if (m[k] !== null && !DATE_RE.test(m[k] || '')) r.error(check, at, `${k} must be YYYY-MM-DD or null`);
    if (m.sourcePath !== null && typeof m.sourcePath !== 'string') r.error(check, at, 'sourcePath must be a string or null');
    if (m.records !== null && typeof m.records !== 'string') r.error(check, at, 'records must be a repo path or null');
    if (!Array.isArray(m.blockers)) r.error(check, at, 'blockers must be an array ([] when none)');

    // Lifecycle consistency.
    const imported = IMPORTED_STATES.includes(m.migrationStatus);
    if (imported) {
      if (!m.sourceCommit) r.error(check, at, 'an imported migration records the exact source commit');
      if (m.migrationMethod === 'undecided') r.error(check, at, 'an imported migration records its method');
      if (!m.importDate) r.error(check, at, 'an imported migration records importDate');
      if (!m.targetDirectory || !fs.existsSync(path.join(root, m.targetDirectory))) r.error(check, at, `targetDirectory ${m.targetDirectory} does not exist`);
      const app = manifest && isPlainObject(manifest.apps) ? manifest.apps[m.slug] : null;
      if (!app) r.error(check, at, `app ${m.slug} is not in deployment/manifests/apps.json`);
      else if (app.path !== m.targetDirectory) r.error(check, at, `manifest path ${app.path} differs from targetDirectory ${m.targetDirectory}`);
      if (!m.records || !fs.existsSync(path.join(root, m.records, 'provenance.json'))) r.error(check, at, 'records must point at a folder with provenance.json (tools/migration/import-app.mjs writes it)');
    }
    if (['accepted', 'archived'].includes(m.migrationStatus)) {
      const need = { approvalStatus: 'approved', securityAuditStatus: 'passed', testStatus: 'passing', devStatus: 'verified', demoStatus: 'verified', liveCompatibilityStatus: 'verified', rollbackStatus: 'verified' };
      for (const [k, v] of Object.entries(need)) if (m[k] !== v) r.error(check, at, `an accepted migration needs ${k} = ${v} (now ${m[k]})`);
      if (!m.migrationDate) r.error(check, at, 'an accepted migration records migrationDate');
      if (m.blockers && m.blockers.length) r.error(check, at, 'an accepted migration has no open blockers');
    }
    if (m.legacyRepositoryStatus === 'archived' && !['accepted', 'archived'].includes(m.migrationStatus)) r.error(check, at, 'the legacy repository must not be archived before the migration is accepted (safety rule 8)');
    if (m.migrationStatus === 'archived' && m.legacyRepositoryStatus !== 'archived') r.error(check, at, 'migrationStatus "archived" means the legacy repository is archived');
    if (m.sourceVisibility === 'public' && m.securityAuditStatus === 'passed' && imported) r.warn(check, at, 'the source repository is still public; confirm the audit covered its history');
  }
}

/**
 * Which apps a set of changed files affects. Shared infrastructure affects every app; an app's own folder or one of
 * its sharedPaths affects that app; dependents of an affected app are affected too.
 */
export function affectedApps(manifest, changedFiles) {
  const apps = manifest.apps || {};
  const ids = Object.keys(apps);
  const reasons = {};
  const add = (id, why) => {
    (reasons[id] = reasons[id] || []).push(why);
  };
  const under = (file, p) => file === p || file.startsWith(p.endsWith('/') ? p : p + '/');
  let all = false;
  for (const f of changedFiles) {
    if ((manifest.sharedInfrastructure || []).some((p) => under(f, p))) {
      all = true;
      ids.forEach((id) => add(id, 'shared infrastructure: ' + f));
      continue;
    }
    for (const id of ids) {
      if (under(f, apps[id].path)) add(id, f);
      else if ((apps[id].sharedPaths || []).some((p) => under(f, p))) add(id, 'shared path: ' + f);
    }
  }
  let grew = true;
  while (grew) {
    grew = false;
    for (const id of ids) {
      if (reasons[id]) continue;
      const dep = (apps[id].dependencies || []).find((d) => reasons[d]);
      if (dep) {
        add(id, 'depends on ' + dep);
        grew = true;
      }
    }
  }
  return { all, apps: ids.filter((id) => reasons[id]), reasons };
}
