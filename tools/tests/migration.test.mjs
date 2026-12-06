// Tests for tools/migration: the clean import classifies every file, refuses unsafe content before writing,
// is idempotent, and verify-provenance detects any drift. The "legacy repository" is a throwaway git repo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { importApp } from '../migration/import-app.mjs';
import { verify } from '../migration/verify-provenance.mjs';
import { normalizeEol, sha256 } from '../validate/lib/core.mjs';

const quiet = () => {};
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

function git(dir, ...args) {
  const res = spawnSync('git', ['-c', 'user.email=tests@example.com', '-c', 'user.name=tests', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
  return res.stdout.trim();
}

/** A legacy repository with an Apps Script folder, tests, a data export and a stray file; returns { dir, sha }. */
function legacy(extra = {}) {
  const dir = tmp('legacy-');
  const files = {
    'gas/Code.gs': 'function hello() { return "hi"; } // see test/\n',
    'gas/appsscript.json': '{ "timeZone": "Asia/Kolkata", "runtimeVersion": "V8" }\n',
    'test/a.test.js': "const src = '../gas/Code.gs'; // phone 9123456780\n",
    'data/leads.csv': 'name,email\n',
    'README.md': 'Code lives in gas/ and tests in test/.\n',
    'notes.txt': 'scratch\n',
    ...extra,
  };
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), content);
  }
  git(dir, 'init', '-q');
  git(dir, 'remote', 'add', 'origin', 'https://github.com/example-owner/legacy-app.git');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'legacy');
  return { dir, sha: git(dir, 'rev-parse', 'HEAD') };
}

/** A master repository with an import plan for apps/demo-app. */
function master(sha, edit = (p) => p) {
  const root = tmp('master-');
  const plan = edit({
    slug: 'demo-app',
    source: { repository: 'https://github.com/example-owner/legacy-app', branch: 'main', commit: sha },
    target: 'apps/demo-app',
    include: [{ from: 'gas/', to: 'src/' }, { from: 'test/', to: 'tests/' }, { from: 'README.md', to: 'README.md' }],
    exclude: [{ path: 'data/', reason: 'lead export (personal data)' }, { path: 'notes.txt', reason: 'scratch file' }],
    rewrites: [{ id: 'src-path', find: 'gas/', replace: 'src/', files: ['**'], except: ['src/*.gs', 'src/*.json'] }],
    edited: [],
    added: [],
  });
  const dir = path.join(root, 'docs/migration/migrations/demo-app');
  fs.mkdirSync(dir, { recursive: true });
  const planFile = path.join(dir, 'import-plan.json');
  fs.writeFileSync(planFile, JSON.stringify(plan, null, 2));
  return { root, planFile, target: path.join(root, 'apps/demo-app') };
}

test('every source file must be included or excluded with a reason', () => {
  const src = legacy();
  const m = master(src.sha, (p) => ((p.exclude = p.exclude.filter((x) => x.path !== 'notes.txt')), p));
  assert.throws(() => importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, log: quiet }), /neither included nor excluded[\s\S]*notes\.txt/);
  assert.equal(fs.existsSync(m.target), false, 'nothing written');
});

test('import: files come from the commit, rewrites are scoped, pushed files stay identical, provenance is recorded', () => {
  const src = legacy();
  fs.writeFileSync(path.join(src.dir, 'gas/Code.gs'), 'uncommitted working-tree edit\n'); // must not leak in
  const m = master(src.sha);
  const res = importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, log: quiet });
  assert.equal(fs.readFileSync(path.join(m.target, 'src/Code.gs'), 'utf8'), 'function hello() { return "hi"; } // see test/\n');
  assert.equal(fs.readFileSync(path.join(m.target, 'tests/a.test.js'), 'utf8'), "const src = '../src/Code.gs'; // phone 9123456780\n");
  assert.equal(fs.existsSync(path.join(m.target, 'data')), false);
  const prov = JSON.parse(fs.readFileSync(path.join(m.root, 'docs/migration/migrations/demo-app/provenance.json'), 'utf8'));
  assert.equal(prov.source.commit, src.sha);
  assert.deepEqual(Object.fromEntries(prov.files.map((f) => [f.target, f.mode])), { 'README.md': 'rewritten', 'src/Code.gs': 'verbatim', 'src/appsscript.json': 'verbatim', 'tests/a.test.js': 'rewritten' });
  assert.deepEqual(prov.excluded.map((g) => [g.path, g.files]), [['data/', ['data/leads.csv']], ['notes.txt', ['notes.txt']]]);
  assert.equal(res.tally.write, 4);

  const again = importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, log: quiet });
  assert.equal(again.tally.unchanged, 4, 'idempotent');
  assert.equal(verify({ root: m.root, slug: 'demo-app', sourceDir: src.dir, log: quiet }), 0);
});

test('verify: a changed file, an excluded file in the target and an unrecorded file all fail', () => {
  const src = legacy();
  const m = master(src.sha);
  importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, log: quiet });
  const code = path.join(m.target, 'src/Code.gs');
  fs.writeFileSync(code, 'tampered\n');
  assert.equal(verify({ root: m.root, slug: 'demo-app', log: quiet }), 1);
  assert.throws(() => importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, log: quiet }), /differ from the source \+ rewrites; nothing was written/);
  importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, force: true, log: quiet });
  assert.equal(verify({ root: m.root, slug: 'demo-app', log: quiet }), 0);
  // CRLF checkouts verify the same.
  fs.writeFileSync(code, fs.readFileSync(code, 'utf8').replace(/\n/g, '\r\n'));
  assert.equal(verify({ root: m.root, slug: 'demo-app', log: quiet }), 0);

  fs.mkdirSync(path.join(m.target, 'data'));
  fs.writeFileSync(path.join(m.target, 'data/leads.csv'), 'copied by hand\n');
  const lines = [];
  assert.equal(verify({ root: m.root, slug: 'demo-app', log: (l) => lines.push(l) }), 1);
  assert.match(lines.join('\n'), /data\/leads\.csv: excluded/);
  fs.rmSync(path.join(m.target, 'data'), { recursive: true });
  fs.writeFileSync(path.join(m.target, 'extra.md'), 'not in the plan\n');
  lines.length = 0;
  assert.equal(verify({ root: m.root, slug: 'demo-app', log: (l) => lines.push(l) }), 1);
  assert.match(lines.join('\n'), /extra\.md: in apps\/demo-app but neither imported nor listed under "added"/);
});

test('credentials, data files and personal-data datasets stop the import before anything is written', () => {
  const key = '-----BEGIN ' + 'PRIVATE KEY-----\n';
  const withKey = legacy({ 'gas/Secret.gs': key });
  const m1 = master(withKey.sha);
  assert.throws(() => importApp({ root: m1.root, planFile: m1.planFile, sourceDir: withKey.dir, log: quiet }), /stopped before writing anything[\s\S]*a private key/);
  assert.equal(fs.existsSync(m1.target), false);

  const withData = legacy({ 'test/fixtures.csv': 'a,b\n' });
  const m2 = master(withData.sha);
  assert.throws(() => importApp({ root: m2.root, planFile: m2.planFile, sourceDir: withData.dir, log: quiet }), /a data file/);

  const people = Array.from({ length: 30 }, (_, i) => `p${i}@firm${i}.co.in`).join('\n');
  const withPeople = legacy({ 'test/people.txt': people });
  const m3 = master(withPeople.sha);
  assert.throws(() => importApp({ root: m3.root, planFile: m3.planFile, sourceDir: withPeople.dir, log: quiet }), /30 distinct real-looking e-mail addresses/);
  const m4 = master(withPeople.sha, (p) => ((p.reviewedFindings = [{ path: 'tests/people.txt', rule: 'personal-data', reason: 'invented, cross-checked' }]), p));
  assert.doesNotThrow(() => importApp({ root: m4.root, planFile: m4.planFile, sourceDir: withPeople.dir, log: quiet }));
});

test('pseudonymisation: the map is pinned by hash, applied per file, and re-derivable only with the map', () => {
  const src = legacy();
  const mapDir = tmp('private-');
  const mapFile = path.join(mapDir, 'map.json');
  fs.writeFileSync(mapFile, JSON.stringify({ replacements: [{ find: '9123456780', replace: '9800000001', files: ['tests/a.test.js'] }] }));
  const hash = sha256(normalizeEol(fs.readFileSync(mapFile)));
  const m = master(src.sha, (p) => ((p.pseudonymize = { why: 'real number in a fixture', mapSha256: hash, files: ['tests/a.test.js'] }), p));

  assert.throws(() => importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, log: quiet }), /pass --pseudonymize-map/);
  const wrong = path.join(mapDir, 'wrong.json');
  fs.writeFileSync(wrong, JSON.stringify({ replacements: [{ find: 'abc', replace: 'xyz', files: ['tests/a.test.js'] }] }));
  assert.throws(() => importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, pseudonymizeMap: wrong, log: quiet }), /does not match plan\.pseudonymize\.mapSha256/);

  importApp({ root: m.root, planFile: m.planFile, sourceDir: src.dir, pseudonymizeMap: mapFile, log: quiet });
  assert.equal(fs.readFileSync(path.join(m.target, 'tests/a.test.js'), 'utf8'), "const src = '../src/Code.gs'; // phone 9800000001\n");
  const prov = fs.readFileSync(path.join(m.root, 'docs/migration/migrations/demo-app/provenance.json'), 'utf8');
  assert.ok(!prov.includes('9123456780'), 'the real value is never recorded');
  assert.match(prov, /"mode": "pseudonymized"/);
  assert.equal(verify({ root: m.root, slug: 'demo-app', sourceDir: src.dir, pseudonymizeMap: mapFile, log: quiet }), 0);
  const lines = [];
  assert.equal(verify({ root: m.root, slug: 'demo-app', sourceDir: src.dir, log: (l) => lines.push(l) }), 0);
  assert.match(lines.join('\n'), /1 pseudonymised file\(s\) hash-checked only/);
});
