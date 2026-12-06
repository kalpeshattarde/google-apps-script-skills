// tools/install-skills.mjs: installs the kit's skills where each AI agent loads them, as links or
// marked copies, and never replaces or removes anything it did not make.
// Every test works in a temporary "home" or project folder — never the real one.
// Run: node --test tests/install-skills.test.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './lib/load-gs.mjs';
import { AGENT_IDS, parseAgents } from '../tools/lib/agent-targets.mjs';
import { KIT, MASTER, MARKER, kitSkills, targetsFor, plan, inspect } from '../tools/lib/install-skills.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-skills-'));
const cli = (...args) => spawnSync(process.execPath, ['tools/install-skills.mjs', ...args], { cwd: ROOT, encoding: 'utf8' });
const fresh = (name) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); return d; };
const NAMES = kitSkills().map(s => s.name);
const USER_DIRS = ['.claude/skills', '.agents/skills', '.gemini/config/skills'];

after(() => {
  // Links first (belt and braces: fs.rmSync does not follow links), then the folders.
  for (const home of fs.readdirSync(tmp)) cli('--agent', 'all', '--home', path.join(tmp, home), '--uninstall');
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows file locks */ }
});

test('agent registry: every agent has user and project folders; shared folders are written once', () => {
  assert.equal(KIT, ROOT);
  for (const id of AGENT_IDS) assert.ok(parseAgents(id).length === 1);
  assert.deepEqual(parseAgents('all'), AGENT_IDS);
  assert.throws(() => parseAgents('codex,nope'), /unknown agent nope/);
  assert.throws(() => parseAgents(''), /--agent is required/);
  const home = path.join(tmp, 'unused');
  assert.equal(targetsFor({ agents: ['codex', 'gemini', 'cursor', 'copilot'], scope: 'user', home }).length, 1, '.agents/skills shared');
  assert.deepEqual(targetsFor({ agents: AGENT_IDS, scope: 'user', home }).map(t => path.relative(home, t.dir).split(path.sep).join('/')), USER_DIRS);
  assert.deepEqual(targetsFor({ agents: AGENT_IDS, scope: 'project', project: home }).map(t => path.relative(home, t.dir).split(path.sep).join('/')), ['.claude/skills', '.agents/skills']);
  assert.equal(NAMES[0], MASTER);
  assert.ok(NAMES.length >= 28, 'master + 27 skills');
  const list = cli('--list');
  assert.equal(list.status, 0, list.stderr);
  for (const id of AGENT_IDS) assert.match(list.stdout, new RegExp('^' + id + '\\s', 'm'));
});

test('link install for every agent: dry run writes nothing; each skill finds the kit at ../google-apps-script/', () => {
  const home = fresh('home-link');
  const dry = cli('--agent', 'all', '--home', home, '--dry-run');
  assert.equal(dry.status, 0, dry.stderr);
  assert.deepEqual(fs.readdirSync(home), [], 'dry run created files');

  const r = cli('--agent', 'all', '--home', home);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const rel of USER_DIRS) {
    const dir = path.join(home, ...rel.split('/'));
    assert.deepEqual(fs.readdirSync(dir).sort(), [...NAMES].sort(), rel);
    for (const name of NAMES) assert.ok(fs.lstatSync(path.join(dir, name)).isSymbolicLink(), `${rel}/${name} is a link`);
    // The portable kit-root rule from every SKILL.md, followed exactly as an agent would read it.
    for (const name of NAMES.filter(n => n !== MASTER)) {
      assert.match(fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8'), new RegExp('^name: ' + name + '$', 'm'));
      assert.ok(fs.existsSync(path.join(dir, name, '..', MASTER, 'templates', 'backend', 'Api.gs')), `${rel}/${name}: kit not at ../${MASTER}/`);
    }
    assert.ok(fs.existsSync(path.join(dir, MASTER, 'skills', 'gas-sheets-database', 'SKILL.md')), 'master routes to skills/<name>/SKILL.md');
  }
  const again = cli('--agent', 'all', '--home', home);
  assert.match(again.stdout, new RegExp(`unchanged ${NAMES.length}`));
  const check = cli('--agent', 'all', '--home', home, '--check');
  assert.equal(check.status, 0, check.stdout);
  assert.equal((check.stdout.match(/all \d+ ok/g) || []).length, 3);

  const un = cli('--agent', 'all', '--home', home, '--uninstall');
  assert.equal(un.status, 0, un.stderr);
  for (const rel of USER_DIRS) assert.deepEqual(fs.readdirSync(path.join(home, ...rel.split('/'))), []);
  assert.ok(fs.existsSync(path.join(ROOT, 'templates', 'backend', 'Api.gs')), 'uninstall never touches the kit');
});

// These two use Gemini CLI: it shares .agents/skills with Codex but is not known to find nested
// skills, so it gets the per-skill layout (a Codex-only folder gets the master alone — test below).
test('never replaces or removes what it did not install', () => {
  const home = fresh('home-foreign');
  const mine = path.join(home, '.agents', 'skills', 'gas-html-service');
  fs.mkdirSync(mine, { recursive: true });
  fs.writeFileSync(path.join(mine, 'SKILL.md'), '---\nname: gas-html-service\ndescription: my own\n---\n');
  const other = path.join(home, 'elsewhere');
  fs.mkdirSync(other);
  fs.symlinkSync(other, path.join(home, '.agents', 'skills', 'gas-migration'), process.platform === 'win32' ? 'junction' : 'dir');

  const r = cli('--agent', 'gemini', '--home', home);
  assert.equal(r.status, 1, 'conflicts make the run fail');
  assert.match(r.stdout, /gas-html-service exists and is not from this kit \(foreign\)/);
  assert.match(r.stdout, /gas-migration exists and is not from this kit \(foreign-link\)/);
  assert.match(fs.readFileSync(path.join(mine, 'SKILL.md'), 'utf8'), /my own/);
  assert.equal(inspect(path.join(home, '.agents', 'skills', 'gas-sheets-database'), path.join(KIT, 'skills', 'gas-sheets-database')), 'linked');

  const check = cli('--agent', 'gemini', '--home', home, '--check');
  assert.equal(check.status, 1);
  const un = cli('--agent', 'gemini', '--home', home, '--uninstall');
  assert.match(un.stdout, /left alone \(not from this kit, foreign\)/);
  assert.ok(fs.existsSync(path.join(mine, 'SKILL.md')) && fs.existsSync(other), 'foreign entries survive uninstall');
});

test('copy mode: marked copies that --check compares with the kit; edited copies are left alone', () => {
  const home = fresh('home-copy');
  const r = cli('--agent', 'gemini', '--mode', 'copy', '--skills', 'gas-sheets-database', '--home', home);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const dir = path.join(home, '.agents', 'skills');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['gas-sheets-database', MASTER], 'the master skill always comes along');
  const copy = path.join(dir, 'gas-sheets-database');
  assert.ok(!fs.lstatSync(copy).isSymbolicLink());
  const marker = JSON.parse(fs.readFileSync(path.join(copy, MARKER), 'utf8'));
  assert.equal(marker.skill, 'gas-sheets-database');
  assert.ok(fs.existsSync(path.join(copy, '..', MASTER, 'templates', 'backend', 'Db.gs')), 'kit reachable from the copy');
  for (const skipped of ['.git', 'dist', 'backup', 'node_modules']) assert.ok(!fs.existsSync(path.join(dir, MASTER, skipped)), skipped + ' not copied');
  assert.equal(cli('--agent', 'gemini', '--mode', 'copy', '--skills', 'gas-sheets-database', '--home', home, '--check').status, 0);

  // The kit changed since the copy: compare the copy with a changed source folder.
  const changed = fresh('changed-source');
  fs.cpSync(path.join(KIT, 'skills', 'gas-sheets-database'), changed, { recursive: true });
  fs.appendFileSync(path.join(changed, 'SKILL.md'), '\nNew line in the kit.\n');
  assert.equal(inspect(copy, changed), 'stale-copy');

  // Someone edited the installed copy: reported, never overwritten or deleted.
  fs.appendFileSync(path.join(copy, 'SKILL.md'), '\nLocal edit.\n');
  const check = cli('--agent', 'gemini', '--mode', 'copy', '--skills', 'gas-sheets-database', '--home', home, '--check');
  assert.equal(check.status, 1);
  assert.match(check.stdout, /modified-copy\s+gas-sheets-database/);
  const again = cli('--agent', 'gemini', '--mode', 'copy', '--skills', 'gas-sheets-database', '--home', home);
  assert.equal(again.status, 1);
  assert.match(again.stdout, /was edited after it was installed/);
  assert.match(fs.readFileSync(path.join(copy, 'SKILL.md'), 'utf8'), /Local edit\./);
  cli('--agent', 'gemini', '--skills', 'gas-sheets-database', '--home', home, '--uninstall');
  assert.ok(fs.existsSync(copy), 'edited copy kept by uninstall');
  assert.ok(!fs.existsSync(path.join(dir, MASTER)), 'unedited master copy removed');
});

test('project scope: writes .agents/skills and .claude/skills in the project; refuses the kit and missing folders', () => {
  const project = fresh('my-app');
  const r = cli('--agent', 'all', '--scope', 'project', '--project', project);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const rel of ['.agents/skills', '.claude/skills']) assert.equal(fs.readdirSync(path.join(project, ...rel.split('/'))).length, NAMES.length);
  assert.match(r.stdout, /Keep them out of git/);
  cli('--agent', 'all', '--scope', 'project', '--project', project, '--uninstall');

  const inKit = cli('--agent', 'all', '--scope', 'project', '--project', ROOT);
  assert.equal(inKit.status, 1);
  assert.match(inKit.stderr, /not into the kit itself/);
  assert.throws(() => plan({ agents: ['claude'], scope: 'project', project: path.join(tmp, 'missing') }), /--project folder not found/);
  assert.throws(() => plan({ agents: ['claude'], skills: ['gas-nope'] }), /unknown skill gas-nope/);
  assert.throws(() => plan({ agents: ['claude'], mode: 'zip' }), /--mode must be link or copy/);
});

test('a folder only Codex uses gets the master alone (Codex finds the nested gas-* skills); old gas-* entries are removed', () => {
  const home = fresh('codex-only');
  assert.equal(targetsFor({ agents: ['codex'], scope: 'user', home })[0].masterOnly, true);
  assert.equal(targetsFor({ agents: ['codex', 'gemini'], scope: 'user', home })[0].masterOnly, false, 'shared with an agent not known to recurse');
  const skills = path.join(home, '.agents', 'skills');
  // An older install put every skill next to the master.
  const shared = cli('--agent', 'codex,gemini', '--home', home);
  assert.equal(shared.status, 0, shared.stderr);
  assert.match(shared.stdout, /OpenAI Codex will list each gas-\* skill twice/);
  assert.equal(fs.readdirSync(skills).length, NAMES.length);
  const codex = cli('--agent', 'codex', '--home', home, '--check');
  assert.equal(codex.status, 1, 'left-over gas-* entries are reported as duplicates');
  assert.match(codex.stdout, /duplicate/);
  const fix = cli('--agent', 'codex', '--home', home);
  assert.equal(fix.status, 0, fix.stderr);
  assert.match(fix.stdout, new RegExp('removed ' + (NAMES.length - 1) + ' duplicate'));
  assert.deepEqual(fs.readdirSync(skills), [MASTER]);
  assert.ok(fs.existsSync(path.join(skills, MASTER, 'skills', 'gas-chat-apps', 'SKILL.md')), 'nested skills reachable through the master');
  const ok = cli('--agent', 'codex', '--home', home, '--check');
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /all 1 ok \(master only/);
});
