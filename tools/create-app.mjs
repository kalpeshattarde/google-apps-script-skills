#!/usr/bin/env node
// Creates a new, branded Google Apps Script project from a blueprint.
//
//   node tools/create-app.mjs --list
//   node tools/create-app.mjs --blueprint crm --name "Acme CRM" --company "Acme Ltd" --out ../acme-crm
//   node tools/create-app.mjs --blueprint services --name "Studio Bookings" --auth both --color "#7c3aed" \
//        --locale en-US --currency USD --timezone America/New_York --out ../studio --dry-run
//   node tools/create-app.mjs --answers acme-answers.json --out ../acme      (answers saved by the app maker)
//
// Options: --blueprint <id> --name <app name> --out <folder> [--company <name>] [--color #rrggbb]
//          [--logo https://…] [--locale en-IN] [--currency INR] [--timezone Asia/Kolkata] [--support-email x@y]
//          [--auth google|password|both] [--access DOMAIN|ANYONE|ANYONE_ANONYMOUS|MYSELF]
//          [--execute-as USER_DEPLOYING|USER_ACCESSING] [--pages A,B,C] [--home Page] [--standalone] [--add I18n,Stripe,…]
//          [--answers <file.json|prompt.md>] [--dry-run] [--force]
//          [--brief <file.md|->  [--agent <id>] [--extras chat,studio,…] [--detail full|short]
//           [--mode guided|autonomous] [--goal "…"] [--users "…"] [--data "…"] [--rules "…"] [--automations "…"]
//           [--integrations "…"] [--done "…"] [--non-goals "…"] [--design "…"]]
// Flags win over the answers file. Own tables and page settings come only from the answers file.
// Nothing is sent anywhere: the tool only reads the kit and writes the new folder, with the project
// prompt as BRIEF.md (or, with --brief, only the prompt — the same Markdown as the catalog's app maker,
// previews/brief.js).
import fs from 'node:fs';
import path from 'node:path';
import { BLUEPRINTS, ADDABLE, planApp, writeApp, slug } from './lib/create-app.mjs';
import { projectBrief, briefKit } from './lib/brief.mjs';
import { ROOT } from './lib/kit-graph.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes('--' + name);
const value = (name) => { const i = args.indexOf('--' + name); return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined; };

if (flag('help') || !args.length) {
  console.log(`Create a new Apps Script app from a blueprint.

  node tools/create-app.mjs --list
  node tools/create-app.mjs --blueprint <id> --name "<App name>" --out <folder> [options]
  node tools/create-app.mjs --answers <app-answers.json> --out <folder>

Options
  --company "<legal name>"    on invoices, receipts and emails (default: the app name)
  --color "#rrggbb"           brand colour (readable shades are derived automatically)
  --logo https://…/logo.png   logo URL (or upload one later in Settings → Branding)
  --locale en-IN              number and date format       --currency INR   ISO 4217 code
  --timezone Asia/Kolkata     IANA time zone for appsscript.json
  --support-email help@…      shown to users
  --auth google|password|both how people sign in (default: the blueprint's)
  --access / --execute-as     web app deployment settings (defaults follow --auth)
  --pages A,B,C  --home A     choose pages yourself, in navigation order (names from --list;
                              own tables' pages by table name)
  --add I18n,Stripe           also copy kit files the pages don't need: ${ADDABLE.join(', ')}
  --standalone                not bound to a spreadsheet (set SPREADSHEET_ID later)
  --answers <file>            the app maker's answers (.json, or a project prompt .md); flags win;
                              own tables and page settings come only from here
  --dry-run                   show what would be created; write nothing
  --force                     write into a non-empty folder (overwrites generated files only; keeps BRIEF.md)

The new project gets BRIEF.md: the project prompt for an AI coding agent.
Only the prompt, no project:
  --brief <file.md|->         write it to a file (- = print); nothing else is written
  --agent <id>                first line for: ${briefKit().KB.agents.map(a => a.id).join(', ')}
  --extras a,b                also plan: ${briefKit().KB.extras.map(x => x.id).join(', ')}
  --detail short              leave out table fields and per-page notes
  --mode autonomous           the agent builds every step, stopping only before changes on Google
                              (default guided: it stops after each step)
  --goal, --users, --data, --rules, --automations, --integrations, --done,
  --non-goals, --design "<text>"
                              the brief's parts; left out = the agent proposes them`);
  process.exit(0);
}

if (flag('list')) {
  for (const b of BLUEPRINTS) {
    console.log(`${b.id.padEnd(10)} ${b.name}\n${' '.repeat(11)}${b.summary}\n${' '.repeat(11)}pages: ${b.pages.join(', ')} · sign-in: ${b.auth}\n`);
  }
  process.exit(0);
}

try {
  const { KB } = briefKit();
  let A = {};
  if (args.includes('--answers')) {
    const file = value('answers');
    if (!file) throw new Error('--answers needs a file (saved by the app maker, or a project prompt .md).');
    if (!fs.existsSync(file)) throw new Error('--answers: no file ' + path.resolve(file));
    A = JSON.parse(JSON.stringify(KB.readAnswers(fs.readFileSync(file, 'utf8')))); // plain objects, not the VM's
  }
  const pick = (flagName, key) => (value(flagName) !== undefined ? value(flagName) : A[key]);
  const list = (flagName, key) => (value(flagName) !== undefined ? value(flagName).split(',').map(s => s.trim()).filter(Boolean) : A[key]);
  // One form for the plan, the prompt and BRIEF.md (the same fields as the app maker).
  const form = {
    blueprint: pick('blueprint', 'blueprint'), name: pick('name', 'name'), company: pick('company', 'company'), color: pick('color', 'color'),
    logo: pick('logo', 'logo'), locale: pick('locale', 'locale'), currency: pick('currency', 'currency'), timeZone: pick('timezone', 'timeZone'),
    supportEmail: pick('support-email', 'supportEmail'), auth: pick('auth', 'auth'), access: pick('access', 'access'), executeAs: pick('execute-as', 'executeAs'),
    pages: list('pages', 'pages'), home: pick('home', 'home'), standalone: flag('standalone') || !!A.standalone, tables: A.tables,
    add: list('add', 'add'), pageSettings: A.pageSettings, mode: pick('mode', 'mode'), nonGoals: pick('non-goals', 'nonGoals'), design: pick('design', 'design'),
    out: value('out'), agent: pick('agent', 'agent') || 'claude-plugin', extras: list('extras', 'extras') || [], detail: pick('detail', 'detail') === 'short' ? 'short' : 'full',
    goal: pick('goal', 'goal'), users: pick('users', 'users'), data: pick('data', 'data'), rules: pick('rules', 'rules'),
    automations: pick('automations', 'automations'), integrations: pick('integrations', 'integrations'), done: pick('done', 'done')
  };
  const agents = KB.agents.map(a => a.id), known = KB.extras.map(x => x.id);
  if (!agents.includes(form.agent)) throw new Error('--agent: ' + agents.join(', ') + '.');
  const bad = form.extras.filter(x => !known.includes(x));
  if (bad.length) throw new Error('--extras: unknown ' + bad.join(', ') + ' (known: ' + known.join(', ') + ').');
  if (form.mode && !['guided', 'autonomous'].includes(form.mode)) throw new Error('--mode: guided or autonomous.');

  const plan = planApp(form);
  const o = plan.options;
  const out = form.out || path.join('..', slug(o.name));
  if (args.includes('--brief')) {
    const target = value('brief');
    if (!target) throw new Error('--brief needs a file name, or - to print.');
    const md = projectBrief(form);
    if (target === '-') process.stdout.write(md);
    else { fs.writeFileSync(target, md); console.log('Wrote the project prompt to ' + path.resolve(target) + ' (' + md.split('\n').length + ' lines). Give it to your AI agent in the kit folder.'); }
    process.exit(0);
  }
  const short = (f) => path.basename(f);
  console.log(`${o.name} — blueprint ${o.blueprint.id}, sign-in ${o.auth}, home ${o.home}
  pages        ${plan.nav.map(p => p.name + (p.table ? ' (your table)' : '') + (p.title !== p.name ? ' "' + p.title + '"' : '')).join(', ')}
  modules      ${plan.modules.map(short).join(', ') || '—'}
  integrations ${plan.integrations.map(short).join(', ') || '—'}
  backend      ${plan.backend.map(short).join(', ')}${o.add.length ? '  (added: ' + o.add.join(', ') + ')' : ''}
  tables       ${plan.tables.join(', ')}${o.tables.length ? '  (your own: ' + o.tables.map(t => t.name).join(', ') + ')' : ''}
  routes       AppRoutes: ${plan.appRouteKeys.join(', ') || '—'}
  scopes       ${plan.scopes.map(s => s.replace('https://www.googleapis.com/auth/', '')).join(', ')}
  properties   required: ${plan.properties.required.join(', ') || '—'}; optional: ${plan.properties.optional.join(', ') || '—'}
  web app      execute as ${o.executeAs}, access ${o.access}`);
  if (flag('dry-run')) { console.log('\n(dry run: nothing written; target would be ' + path.resolve(out) + ')'); process.exit(0); }
  const written = writeApp(plan, out, { force: flag('force') });
  // BRIEF.md: the project prompt, in its in-project form. People edit it ("keep it current"), so never overwrite it.
  const brief = path.join(out, 'BRIEF.md');
  const kept = fs.existsSync(brief);
  if (!kept) fs.writeFileSync(brief, projectBrief(form, { inProject: true, kitDir: ROOT.split(path.sep).join('/') }));
  console.log(`\nWrote ${written.length + (kept ? 0 : 1)} files to ${path.resolve(out)}${kept ? ' (kept your BRIEF.md)' : ''}
Next: read BRIEF.md (what to build, step by step) and README.md there (clasp push, setupDatabase, deploy, Settings → Branding).
Test locally: cd "${out}" && node --test "tests/*.test.mjs"`);
} catch (err) {
  console.error('create-app: ' + err.message);
  process.exit(1);
}
