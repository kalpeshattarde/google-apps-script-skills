// Repository checks: app structure, environment configuration, secrets & personal data, template safety, dependencies.
// Each check takes a context ({ root, manifest, registry, allowlist, files() }) and a Report.
import fs from 'node:fs';
import path from 'node:path';
import { ENVIRONMENTS, isBinary, isIgnored, isPlainObject, matchesGlob, readJson } from './core.mjs';
import { CREDENTIAL_RULES, ENV_ID_RULES, PERSONAL_DATA_THRESHOLD, SUSPECT_RULES, fileRule, looksLikeGoogleId, realEmailCount, scanText } from './rules.mjs';

const appEntries = (ctx) => (ctx.manifest && isPlainObject(ctx.manifest.apps) ? Object.entries(ctx.manifest.apps) : []);
const exists = (ctx, rel) => fs.existsSync(path.join(ctx.root, rel));
const filesUnder = (ctx, dir) => ctx.files().filter((f) => f.startsWith(dir + '/'));

/** Folder part of a test argv glob, e.g. ["node","--test","tests/*.test.mjs"] → tests. */
function testGlobs(app) {
  return (app.tests && Array.isArray(app.tests.run) ? app.tests.run : []).filter((a) => !a.startsWith('-') && a !== 'node');
}

// ---------------------------------------------------------------- structure

export function checkApps(ctx, r, check = 'apps') {
  const apps = appEntries(ctx);
  const legacy = [];
  for (const [id, a] of apps) {
    if (!a || typeof a.path !== 'string' || !exists(ctx, a.path)) continue; // reported by the manifest check
    const at = a.path;
    const src = a.path + '/' + (a.srcDir || 'src');
    const mf = readJson(ctx.root, src + '/appsscript.json');
    if (mf.missing) r.error(check, at, `${src}/appsscript.json is missing`);
    else if (mf.error) r.error(check, at, `${src}/appsscript.json is not valid JSON: ${mf.error}`);
    else {
      if (mf.value.runtimeVersion !== 'V8') r.error(check, at, 'appsscript.json runtimeVersion must be V8');
      if (typeof mf.value.timeZone !== 'string') r.error(check, at, 'appsscript.json has no timeZone');
      if (mf.value.webapp && mf.value.webapp.access === 'ANYONE_ANONYMOUS') r.notice(check, at, 'web app access is ANYONE_ANONYMOUS: the app itself must check who is calling (documented in its README)');
    }
    if (!exists(ctx, a.path + '/README.md')) r.error(check, at, 'README.md is missing');
    if (!exists(ctx, a.path + '/docs')) r.warn(check, at, 'docs/ is missing');
    if (a.tests && typeof a.tests.none === 'string') r.warn(check, at, 'no automated tests: ' + a.tests.none);
    for (const g of testGlobs(a)) {
      const hits = filesUnder(ctx, a.path).map((f) => f.slice(a.path.length + 1)).filter((f) => matchesGlob(g, f));
      if (!hits.length) r.error(check, at, `test pattern ${g} matches no files`);
    }
    for (const f of filesUnder(ctx, a.path)) {
      const base = path.posix.basename(f);
      if (base === '.clasp.json' || base === '.clasprc.json') r.error(check, f, `${base} must not be committed (it is git-ignored for a reason)`);
    }
    // A page that takes "today" from toISOString() gets the UTC day: in India that is still yesterday until 05:30,
    // so default dates (attendance, follow-ups) land on the wrong day (fixed 2026-11-07; this keeps it fixed).
    for (const f of filesUnder(ctx, src).filter((x) => x.endsWith('.html'))) {
      const text = fs.readFileSync(path.join(ctx.root, f), 'utf8');
      const m = /toISOString\(\)\.(?:slice|substring|substr)\(0,\s*10\)/.exec(text);
      if (m) r.error(check, `${f}:${text.slice(0, m.index).split('\n').length}`, 'a calendar date taken from toISOString() is the UTC day, not the user\'s; build YYYY-MM-DD from getFullYear/getMonth/getDate (see localDate() in apps/sales-crm/src/Index.html)');
    }
    if (a.layout === 'standard') {
      const cfg = readJson(ctx.root, a.path + '/app.config.json');
      if (cfg.missing) r.error(check, at, 'app.config.json is missing');
      else if (cfg.error) r.error(check, at, 'app.config.json is not valid JSON: ' + cfg.error);
      else {
        if (cfg.value.id !== id) r.error(check, at, `app.config.json id "${cfg.value.id}" must be "${id}"`);
        if (cfg.value.version !== a.version) r.error(check, at, `app.config.json version ${cfg.value.version} differs from the manifest (${a.version})`);
        if (cfg.value.srcDir !== a.srcDir) r.error(check, at, `app.config.json srcDir ${cfg.value.srcDir} differs from the manifest (${a.srcDir})`);
      }
      for (const f of ['defaults', 'dev', 'demo', 'live']) if (!exists(ctx, `${a.path}/config/${f}.json`)) r.error(check, at, `config/${f}.json is missing`);
      if (!exists(ctx, a.path + '/tests')) r.error(check, at, 'tests/ is missing');
    } else legacy.push(id);
  }
  if (legacy.length) r.notice(check, '', `${legacy.length} app(s) keep the pre-migration root layout (${legacy.join(', ')}); moving them under apps/ is a separate, move-only change`);

  // Every Apps Script project and every apps/ folder must be registered (skip kit template examples and tests).
  const paths = apps.map(([, a]) => a && a.path).filter(Boolean);
  const owner = (f) => paths.find((p) => f.startsWith(p + '/'));
  const isKitTemplate = (f) => f.startsWith('templates/') || f.startsWith('sharable-app-templates/') || f.startsWith('tests/');
  for (const f of ctx.files().filter((x) => path.posix.basename(x) === 'appsscript.json' && !isKitTemplate(x))) {
    if (!owner(f)) r.error(check, f, 'Apps Script project not registered in deployment/manifests/apps.json');
  }
  if (exists(ctx, 'apps')) {
    for (const d of fs.readdirSync(path.join(ctx.root, 'apps'), { withFileTypes: true })) {
      if (d.isDirectory() && !paths.includes('apps/' + d.name)) r.error(check, 'apps/' + d.name, 'folder under apps/ is not in the manifest');
    }
  }
}

// ---------------------------------------------------------------- environment configuration

const SECRETISH_KEY = /(KEY|TOKEN|SECRET|PASSWORD|PASSWD)$/i;

function scanConfigValues(obj, file, r, check) {
  (function walk(v, at) {
    if (typeof v === 'string') {
      for (const f of scanText(v, CREDENTIAL_RULES)) r.error(check, file, `${at} holds ${f.what} (${f.preview})`);
      for (const f of scanText(v, ENV_ID_RULES)) r.error(check, file, `${at} holds ${f.what} (${f.preview}); IDs go in deployment targets or GitHub secrets`);
      if (looksLikeGoogleId(v)) r.error(check, file, `${at} holds what looks like a Script/Drive ID (${v.slice(0, 6)}…); IDs go in deployment targets or GitHub secrets`);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (isPlainObject(v)) for (const [k, x] of Object.entries(v)) walk(x, at ? at + '.' + k : k);
  })(obj, '');
}

export function checkEnv(ctx, r, check = 'env') {
  for (const [id, a] of appEntries(ctx)) {
    if (!a || typeof a.path !== 'string' || !exists(ctx, a.path)) continue;
    // Local deployment targets named in the manifest must stay out of git.
    for (const e of ENVIRONMENTS) {
      const env = a.environments && a.environments[e];
      if (env && env.localTarget) {
        const rel = a.path + '/' + env.localTarget;
        if (isIgnored(ctx.root, rel) === false) r.error(check, rel, `local ${e} target must be git-ignored (it holds real IDs)`);
        if (ctx.files().includes(rel)) r.error(check, rel, 'local deployment target is tracked or about to be committed');
      }
    }
    if (a.layout !== 'standard') {
      r.notice(check, a.path, 'no config/ (pre-migration layout); environment settings are documented in its README');
      continue;
    }
    const base = a.path + '/config/';
    const defaults = readJson(ctx.root, base + 'defaults.json');
    if (defaults.missing || defaults.error) {
      if (defaults.error) r.error(check, base + 'defaults.json', 'not valid JSON: ' + defaults.error);
      continue; // missing is reported by the apps check
    }
    const d = defaults.value;
    if (!isPlainObject(d) || d.app !== id) r.error(check, base + 'defaults.json', `"app" must be "${id}"`);
    const known = isPlainObject(d.settings) ? Object.keys(d.settings) : [];
    if (d.settings !== undefined && !isPlainObject(d.settings)) r.error(check, base + 'defaults.json', 'settings must be an object');
    for (const k of known) if (SECRETISH_KEY.test(k)) r.error(check, base + 'defaults.json', `settings.${k} looks like a secret; secrets live in Script Properties, never in config`);
    if (d.scriptProperties !== undefined) {
      const sp = d.scriptProperties;
      if (!isPlainObject(sp) || Object.values(sp).some((v) => !Array.isArray(v) || v.some((x) => typeof x !== 'string'))) r.error(check, base + 'defaults.json', 'scriptProperties must map groups to arrays of property names (names only, never values)');
    }
    scanConfigValues(d, base + 'defaults.json', r, check);

    for (const e of ['dev', 'demo', 'live', 'template']) {
      const file = base + e + '.json';
      const j = readJson(ctx.root, file);
      if (j.missing) continue;
      if (j.error) {
        r.error(check, file, 'not valid JSON: ' + j.error);
        continue;
      }
      const c = j.value;
      if (!isPlainObject(c)) {
        r.error(check, file, 'must be a JSON object');
        continue;
      }
      if (c.environment !== e) r.error(check, file, `"environment" must be "${e}"`);
      const wantData = { dev: 'synthetic', demo: 'synthetic', live: 'production', template: 'none' }[e];
      if (c.data !== wantData) r.error(check, file, `"data" must be "${wantData}"`);
      if ((e === 'dev' || e === 'demo' || e === 'template') && c.allowRealSends !== false) r.error(check, file, '"allowRealSends" must be false outside LIVE');
      if (c.settings !== undefined) {
        if (!isPlainObject(c.settings)) r.error(check, file, 'settings must be an object');
        else {
          for (const [k, v] of Object.entries(c.settings)) {
            if (!known.includes(k)) r.error(check, file, `settings.${k} is not a key in defaults.json`);
            if (SECRETISH_KEY.test(k)) r.error(check, file, `settings.${k} looks like a secret`);
            if (v !== null && typeof v === 'object') r.error(check, file, `settings.${k} must be a plain value`);
          }
          if (e === 'live' && Object.keys(c.settings).length) r.warn(check, file, 'LIVE settings are owned by the operator in the LIVE spreadsheet; overriding them from git is a production change');
        }
      }
      scanConfigValues(c, file, r, check);
    }
  }
}

// ---------------------------------------------------------------- secrets & personal data

function allowEntry(ctx, rule, rel) {
  for (const entry of (ctx.allowlist && ctx.allowlist.entries) || []) {
    if ((entry.rules || []).some((x) => x === rule || x === '*') && matchesGlob(entry.path, rel)) {
      entry.__used = true;
      return entry;
    }
  }
  return null;
}

export function checkSecrets(ctx, r, check = 'secrets') {
  const allow = ctx.allowlist || { entries: [] };
  for (const [i, e] of (allow.entries || []).entries()) {
    if (!e.path || !Array.isArray(e.rules) || !e.rules.length || !e.reason || !/^\d{4}-\d{2}-\d{2}$/.test(e.reviewed || '')) r.error(check, 'tools/validate/allowlist.json', `entry ${i} needs path, rules, reason and a reviewed date`);
    delete e.__used;
  }
  const domains = allow.emailDomains || [];
  let scanned = 0;
  let allowed = 0;
  for (const rel of ctx.files()) {
    const fr = fileRule(rel);
    if (fr) {
      if (allowEntry(ctx, fr.rule, rel)) allowed++;
      else r.error(check, rel, `${fr.what} [${fr.rule}]`);
    }
    let buf;
    try {
      buf = fs.readFileSync(path.join(ctx.root, rel));
    } catch {
      continue;
    }
    if (buf.length > 5 * 1024 * 1024) r.warn(check, rel, `${(buf.length / 1048576).toFixed(1)} MB: large files are usually data exports or build output; confirm it belongs in git`);
    if (isBinary(buf)) continue;
    scanned++;
    const text = buf.toString('utf8');
    for (const [rules, level] of [[CREDENTIAL_RULES, 'error'], [SUSPECT_RULES, 'warn'], [ENV_ID_RULES, 'warn']]) {
      for (const f of scanText(text, rules)) {
        if (allowEntry(ctx, f.rule, rel)) {
          allowed++;
          continue;
        }
        const hint = level === 'error' ? 'rotate/revoke it, then remove it (docs/migration/SECURITY_AUDIT.md)' : f.rule === 'environment-id' ? 'move it to a git-ignored target or a GitHub secret, or allowlist it with a reason if it is published on purpose' : 'check it is a fake fixture and allowlist it with a reason';
        r.add(level, check, `${rel}:${f.line}`, `${f.what} (${f.preview}) [${f.rule}]; ${hint}`);
      }
    }
    const emails = realEmailCount(text, domains);
    if (emails >= PERSONAL_DATA_THRESHOLD) {
      if (allowEntry(ctx, 'personal-data', rel)) allowed++;
      else r.error(check, rel, `${emails} distinct real-looking e-mail addresses: possible personal-data dataset [personal-data]`);
    }
  }
  for (const e of allow.entries || []) if (!e.__used) r.warn(check, 'tools/validate/allowlist.json', `entry for ${e.path} (${e.rules.join(', ')}) matched nothing; remove it`);
  r.notice(check, '', `${ctx.files().length} files checked (${scanned} text), ${allowed} allowlisted finding(s)`);
}

// ---------------------------------------------------------------- template safety

/**
 * A TEMPLATE package carries code only. Its source must not point at one environment's resources, ship lead/customer
 * data, or carry known blockers. Blockers are notes by default and errors with --publish <app>.
 */
export function checkTemplates(ctx, r, { publish = [] } = {}, check = 'templates') {
  const apps = appEntries(ctx);
  for (const want of publish) if (!apps.some(([id]) => id === want)) r.error(check, want, 'unknown app for --publish');
  for (const [id, a] of apps) {
    if (!a || !a.template || !a.template.enabled || typeof a.path !== 'string' || !exists(ctx, a.path)) continue;
    const src = a.path + '/' + (a.srcDir || 'src');
    for (const rel of filesUnder(ctx, src)) {
      const fr = fileRule(rel);
      if (fr && ['data-file', 'generated-seed-data'].includes(fr.rule)) r.error(check, rel, `template source must not contain ${fr.what}`);
      const buf = fs.readFileSync(path.join(ctx.root, rel));
      if (isBinary(buf)) continue;
      for (const f of scanText(buf.toString('utf8'), ENV_ID_RULES)) {
        if (allowEntry(ctx, 'template-environment-id', rel)) continue;
        r.error(check, `${rel}:${f.line}`, `template source holds ${f.what} (${f.preview}); a copy would point at that environment`);
      }
    }
    for (const rel of filesUnder(ctx, a.path)) {
      const fr = fileRule(rel);
      if (fr && fr.rule === 'data-file' && !allowEntry(ctx, 'data-file', rel)) r.error(check, rel, 'data file inside a template-enabled app');
    }
    const blockers = a.template.blockers || [];
    const isPublish = publish.includes(id);
    for (const b of blockers) r.add(isPublish ? 'error' : 'notice', check, id, 'template not publishable: ' + b);
    if (isPublish) {
      const env = a.environments && a.environments.template;
      if (!env || !env.enabled) r.error(check, id, 'environments.template is not enabled');
      else if (!['configured', 'pre-existing', 'deployed', 'verified'].includes(env.status)) r.error(check, id, `environments.template status is ${env.status}; configure the TEMPLATE project first`);
    }
  }
}

// ---------------------------------------------------------------- dependencies

function lockSpecs(lock) {
  const root = lock && lock.packages && lock.packages[''];
  return root ? { ...(root.dependencies || {}), ...(root.devDependencies || {}) } : null;
}

export function checkDeps(ctx, r, check = 'deps') {
  const tracked = ctx.files();
  const nm = tracked.filter((f) => f.split('/').includes('node_modules'));
  if (nm.length) r.error(check, nm[0], `${nm.length} file(s) under node_modules are tracked or committable`);

  const rootPkg = readJson(ctx.root, 'package.json');
  if (rootPkg.value) {
    const deps = { ...(rootPkg.value.dependencies || {}), ...(rootPkg.value.devDependencies || {}) };
    if (Object.keys(deps).length) r.warn(check, 'package.json', 'the root package declares dependencies; repo tools are meant to run on Node built-ins only');
    if (rootPkg.value.type === 'module') r.error(check, 'package.json', '"type": "module" at the root would turn every app\'s CommonJS .js files into ES modules');
    for (const [name, cmd] of Object.entries(rootPkg.value.scripts || {})) {
      for (const m of String(cmd).matchAll(/\bnode\s+([\w./-]+\.(?:mjs|cjs|js))/g)) if (!exists(ctx, m[1])) r.error(check, 'package.json', `script "${name}" runs ${m[1]}, which does not exist`);
    }
  }

  for (const [id, a] of appEntries(ctx)) {
    if (!a || typeof a.path !== 'string' || !exists(ctx, a.path)) continue;
    const pkg = readJson(ctx.root, a.path + '/package.json');
    if (pkg.error) r.error(check, a.path + '/package.json', 'not valid JSON: ' + pkg.error);
    if (pkg.value) {
      const p = pkg.value;
      const specs = { ...(p.dependencies || {}), ...(p.devDependencies || {}) };
      for (const [name, spec] of Object.entries(specs)) {
        if (/^(git|git\+|https?:|file:|link:|github:)/.test(String(spec)) || /^[\w-]+\/[\w.-]+(#.*)?$/.test(String(spec))) r.warn(check, a.path + '/package.json', `${name} comes from "${spec}", not the npm registry; pin and review it`);
      }
      if (Object.keys(specs).length) {
        const lock = readJson(ctx.root, a.path + '/package-lock.json');
        if (lock.missing) r.error(check, a.path, 'package.json declares dependencies but there is no package-lock.json (installs would not be reproducible)');
        else if (lock.error) r.error(check, a.path + '/package-lock.json', 'not valid JSON');
        else {
          const ls = lockSpecs(lock.value);
          if (!ls) r.error(check, a.path + '/package-lock.json', 'lockfileVersion 2 or 3 expected (packages[""] missing)');
          else {
            for (const [name, spec] of Object.entries(specs)) if (ls[name] !== spec) r.error(check, a.path + '/package-lock.json', `out of sync with package.json for ${name} (${ls[name] || 'missing'} vs ${spec}); run npm install in ${a.path}`);
            for (const name of Object.keys(ls)) if (!(name in specs)) r.error(check, a.path + '/package-lock.json', `lists ${name}, which package.json no longer declares`);
          }
        }
        if (p.type === 'module') r.notice(check, a.path, 'package is ESM ("type": "module")');
      }
      for (const [name, cmd] of Object.entries(p.scripts || {})) {
        for (const m of String(cmd).matchAll(/\bnode\s+(?:--test\s+)?([\w./-]+\.(?:mjs|cjs|js))(?=\s|$)/g)) {
          if (!m[1].includes('*') && !exists(ctx, a.path + '/' + m[1])) r.error(check, a.path + '/package.json', `script "${name}" runs ${m[1]}, which does not exist`);
        }
      }
    }
    const mf = readJson(ctx.root, a.path + '/' + (a.srcDir || 'src') + '/appsscript.json');
    if (mf.value) {
      const libs = (mf.value.dependencies && mf.value.dependencies.libraries) || [];
      const declared = (a.gasLibraries || []).map((l) => l.userSymbol);
      for (const l of libs) if (!declared.includes(l.userSymbol)) r.error(check, a.path, `uses Apps Script library ${l.userSymbol}; declare it in the manifest's gasLibraries so releases pin it`);
      const adv = ((mf.value.dependencies && mf.value.dependencies.enabledAdvancedServices) || []).map((s) => `${s.userSymbol} ${s.version}`);
      if (adv.length) r.notice(check, a.path, 'advanced services: ' + adv.join(', ') + ' (enable them in every environment\'s project)');
    }
  }
}
