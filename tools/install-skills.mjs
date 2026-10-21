#!/usr/bin/env node
// Installs the kit's skills for AI coding agents — Claude Code, OpenAI Codex, Google Antigravity,
// Gemini CLI, Cursor, GitHub Copilot — in the folders each one loads Agent Skills from.
//
//   node tools/install-skills.mjs --agent all                          every agent, for your user (all projects)
//   node tools/install-skills.mjs --agent codex,antigravity --dry-run  show what would change
//   node tools/install-skills.mjs --agent all --scope project --project ../my-app
//   node tools/install-skills.mjs --agent claude --mode copy           copies instead of links
//   node tools/install-skills.mjs --agent all --check                  verify an install (exit 1 on problems)
//   node tools/install-skills.mjs --agent all --uninstall              remove what this tool installed
//   node tools/install-skills.mjs --list                               agents and their folders
//
// Nothing is downloaded or sent anywhere; the tool only creates links or copies on this machine,
// and only ever replaces or removes entries it made itself. Details: AGENT-SETUP.md.
import path from 'node:path';
import { AGENTS, AGENT_IDS, parseAgents } from './lib/agent-targets.mjs';
import { KIT, plan, install, check, uninstall, entriesFor } from './lib/install-skills.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes('--' + name);
const value = (name) => { const i = args.indexOf('--' + name); return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined; };

if (flag('help') || !args.length) {
  console.log(`Install the kit's skills for AI coding agents.

  node tools/install-skills.mjs --agent <${AGENT_IDS.join('|')}|all> [options]
  node tools/install-skills.mjs --list

Options
  --scope user|project   user: every project on this computer (default); project: one project folder
  --project <folder>     the project for --scope project (default: the current folder)
  --mode link|copy       link (default): kit updates apply at once; copy: for sandboxes and agents
                         that don't follow links (re-run after updating the kit)
  --skills a,b           only these skills (the master skill google-apps-script is always added)
  --dry-run              show what would change; change nothing
  --check                report missing, broken, stale or foreign entries (exit 1 if any)
  --uninstall            remove what this tool installed (links into this kit, marked copies)`);
  process.exit(0);
}

if (flag('list')) {
  for (const [id, a] of Object.entries(AGENTS)) {
    console.log(`${id.padEnd(12)} ${a.label}\n${' '.repeat(13)}project: ${a.project.join(', ')}   user: ${a.user.map(d => '~/' + d).join(', ')}\n${' '.repeat(13)}use: ${a.use}\n`);
  }
  process.exit(0);
}

try {
  const p = plan({
    agents: parseAgents(value('agent')),
    scope: value('scope') || 'user',
    project: value('project'),
    home: value('home'), // tests point this at a temporary folder
    mode: value('mode') || 'link',
    skills: value('skills') ? value('skills').split(',').map(s => s.trim()).filter(Boolean) : undefined
  });
  const dry = flag('dry-run');
  const where = (t) => `  ${t.dir}  (${t.agents.join(', ')})`;
  console.log(`Google Apps Script kit ${p.version} at ${KIT}\n${p.entries.length} skills, ${p.mode} mode, ${p.scope} scope${dry ? ' — dry run, nothing changes' : ''}`);

  if (flag('check')) {
    const r = check(p);
    for (const t of p.targets) {
      const bad = r.problems.filter(x => x.target === t.dir);
      console.log(`${where(t)}: ${bad.length ? bad.length + ' problem(s)' : 'all ' + entriesFor(p, t).length + ' ok'}${t.masterOnly ? ' (master only: these agents find the gas-* skills inside it)' : ''}`);
      for (const x of bad) console.log(`    ${x.state.padEnd(12)} ${path.basename(x.dest)}${x.state === 'duplicate' ? ' (left from an older install; listed twice)' : ''}`);
    }
    if (r.problems.length) { console.log('\nFix: run the same command without --check (foreign entries: remove or rename them first).'); process.exit(1); }
    process.exit(0);
  }

  if (flag('uninstall')) {
    const r = uninstall(p, { dryRun: dry });
    for (const t of p.targets) console.log(`${where(t)}: ${dry ? 'would remove' : 'removed'} ${r.removed.filter(x => x.target === t.dir).length}`);
    for (const x of r.left) console.log(`  left alone (not from this kit, ${x.state}): ${x.dest}`);
    process.exit(0);
  }

  const r = install(p, { dryRun: dry });
  for (const t of p.targets) {
    const mine = r.done.filter(x => x.target === t.dir);
    const count = (a) => mine.filter(x => x.action === a).length;
    console.log(`${where(t)}: ${dry ? 'would add' : 'added'} ${count('added')}, ${dry ? 'would replace' : 'replaced'} ${count('replaced')}, unchanged ${count('kept')}` +
      (count('removed') ? `, ${dry ? 'would remove' : 'removed'} ${count('removed')} duplicate(s)` : ''));
    if (t.masterOnly) console.log('    master skill only — ' + t.agents.join(', ') + ' also finds the gas-* skills inside it (installing them next to it would list each twice)');
    else if (t.ids.some(id => AGENTS[id].nested)) console.log('    note: this folder is shared, so ' + t.ids.filter(id => AGENTS[id].nested).map(id => AGENTS[id].label).join(', ') + ' will list each gas-* skill twice (harmless; install for it alone to avoid it)');
  }
  for (const x of r.conflicts) {
    console.log(x.state === 'modified-copy'
      ? `  ! ${x.dest} was edited after it was installed — left as is (move the edits into the kit, delete the folder, re-run)`
      : `  ! ${x.dest} exists and is not from this kit (${x.state}) — left as is`);
  }
  console.log('\nHow to use them:');
  for (const id of p.agents) console.log(`  ${AGENTS[id].label}: ${AGENTS[id].use}`);
  console.log('Start a new agent session so it sees the skills. Each skill finds the kit at ../google-apps-script/.');
  if (p.scope === 'project' && p.mode === 'link') console.log('These links point at this computer\'s kit folder. Keep them out of git (ignore google-apps-script/ and gas-*/ inside the skills folders above) or use --mode copy.');
  if (r.conflicts.length) process.exit(1);
} catch (err) {
  console.error('install-skills: ' + err.message);
  process.exit(1);
}
