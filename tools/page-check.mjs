#!/usr/bin/env node
// Opens every page of an app project in headless Chrome or Edge through the local deployment emulator
// and reports what would show up as an error (skill gas-frontend-quality):
//
//   node tools/page-check.mjs --project ../my-app
//   node tools/page-check.mjs --project ../my-app --as owner,editor,viewer --pages Customers,Settings
//   node tools/page-check.mjs --project ../my-app --sizes 1366x900:light,390x844:dark --strict --json report.json
//
// --as       people to open the pages as: owner (the first admin), roles (role@example.com) and anonymous
//            (no Google account: the sign-in screen of app accounts is expected then). Default owner,viewer
// --pages    only these pages (default: every page each person sees in the app's navigation)
// --sizes    WIDTHxHEIGHT:theme list (default 1366x900:light,390x844:dark)
// --setup    functions to run once as the owner first (default addSampleRows when the project has it; "none" to skip)
// --prop     NAME=value, repeatable: a Script Property for this run only (a page reports the ones it misses)
// --strict   warnings (labels, names, alt text, duplicate ids) fail too
// --json     also write the full result as JSON
// Exit code: 0 clean, 1 problems, 2 could not run. The project's files are not changed (emulator state is in memory).
import fs from 'node:fs';
import { checkProject, formatReport, projectDirOf } from './lib/page-check.mjs';

const args = process.argv.slice(2);
const value = (name) => { const i = args.indexOf('--' + name); return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined; };
const list = (name) => (value(name) ? value(name).split(',').map(s => s.trim()).filter(Boolean) : undefined);

if (args.includes('--help') || !args.length) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
  process.exit(0);
}

try {
  const dir = projectDirOf(value('project'));
  const sizes = list('sizes') && list('sizes').map(s => {
    const m = /^(\d{3,4})x(\d{3,4})(?::(light|dark))?$/.exec(s);
    if (!m) throw new Error('--sizes: WIDTHxHEIGHT:theme, e.g. 390x844:dark (got "' + s + '")');
    return { width: Number(m[1]), height: Number(m[2]), theme: m[3] || 'light' };
  });
  const setup = list('setup');
  const props = {};
  args.forEach((a, i) => {
    if (a !== '--prop') return;
    const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(args[i + 1] || '');
    if (!m) throw new Error('--prop NAME=value (got "' + (args[i + 1] || '') + '")');
    props[m[1]] = m[2];
  });
  const roles = list('as');
  const bad = (roles || []).filter(r => !/^(owner|admin|editor|viewer|customer|none|anonymous)$/.test(r));
  if (bad.length) throw new Error('--as: owner, admin, editor, viewer, customer, none or anonymous (got ' + bad.join(', ') + ')');
  console.log('Checking pages of ' + dir + ' …');
  const result = await checkProject(dir, {
    roles, pages: list('pages'), sizes, setup: setup && setup[0] === 'none' ? [] : setup, props,
    onLoad: (l) => process.stdout.write(l.problems.some(x => x.level === 'error') ? '✖' : l.problems.length ? '!' : '.')
  });
  process.stdout.write('\n');
  console.log(formatReport(result));
  if (value('json')) fs.writeFileSync(value('json'), JSON.stringify(result, null, 2) + '\n');
  process.exit(result.errors || (args.includes('--strict') && result.warnings) ? 1 : 0);
} catch (err) {
  console.error('page-check: ' + err.message);
  process.exit(2);
}
