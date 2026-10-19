#!/usr/bin/env node
// Creates a new, branded Google Apps Script project from a blueprint.
//
//   node tools/create-app.mjs --list
//   node tools/create-app.mjs --blueprint crm --name "Acme CRM" --company "Acme Ltd" --out ../acme-crm
//   node tools/create-app.mjs --blueprint services --name "Studio Bookings" --auth both --color "#7c3aed" \
//        --locale en-US --currency USD --timezone America/New_York --out ../studio --dry-run
//
// Options: --blueprint <id> --name <app name> --out <folder> [--company <name>] [--color #rrggbb]
//          [--logo https://…] [--locale en-IN] [--currency INR] [--timezone Asia/Kolkata] [--support-email x@y]
//          [--auth google|password|both] [--access DOMAIN|ANYONE|ANYONE_ANONYMOUS|MYSELF]
//          [--execute-as USER_DEPLOYING|USER_ACCESSING] [--pages A,B,C] [--home Page] [--standalone]
//          [--dry-run] [--force]
// Nothing is sent anywhere: the tool only reads the kit and writes the new folder.
import path from 'node:path';
import { BLUEPRINTS, planApp, writeApp, slug } from './lib/create-app.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes('--' + name);
const value = (name) => { const i = args.indexOf('--' + name); return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined; };

if (flag('help') || !args.length) {
  console.log(`Create a new Apps Script app from a blueprint.

  node tools/create-app.mjs --list
  node tools/create-app.mjs --blueprint <id> --name "<App name>" --out <folder> [options]

Options
  --company "<legal name>"    on invoices, receipts and emails (default: the app name)
  --color "#rrggbb"           brand colour (readable shades are derived automatically)
  --logo https://…/logo.png   logo URL (or upload one later in Settings → Branding)
  --locale en-IN              number and date format       --currency INR   ISO 4217 code
  --timezone Asia/Kolkata     IANA time zone for appsscript.json
  --support-email help@…      shown to users
  --auth google|password|both how people sign in (default: the blueprint's)
  --access / --execute-as     web app deployment settings (defaults follow --auth)
  --pages A,B,C  --home A     choose pages yourself (names from --list)
  --standalone                not bound to a spreadsheet (set SPREADSHEET_ID later)
  --dry-run                   show what would be created; write nothing
  --force                     write into a non-empty folder (overwrites generated files only)`);
  process.exit(0);
}

if (flag('list')) {
  for (const b of BLUEPRINTS) {
    console.log(`${b.id.padEnd(10)} ${b.name}\n${' '.repeat(11)}${b.summary}\n${' '.repeat(11)}pages: ${b.pages.join(', ')} · sign-in: ${b.auth}\n`);
  }
  process.exit(0);
}

try {
  const plan = planApp({
    blueprint: value('blueprint'), name: value('name'), company: value('company'), color: value('color'), logo: value('logo'),
    locale: value('locale'), currency: value('currency'), timeZone: value('timezone'), supportEmail: value('support-email'),
    auth: value('auth'), access: value('access'), executeAs: value('execute-as'),
    pages: value('pages') ? value('pages').split(',').map(s => s.trim()).filter(Boolean) : undefined, home: value('home'),
    standalone: flag('standalone')
  });
  const o = plan.options;
  const out = value('out') || path.join('..', slug(o.name));
  const short = (f) => path.basename(f);
  console.log(`${o.name} — blueprint ${o.blueprint.id}, sign-in ${o.auth}, home ${o.home}
  pages        ${o.pages.join(', ')}
  modules      ${plan.modules.map(short).join(', ') || '—'}
  integrations ${plan.integrations.map(short).join(', ') || '—'}
  backend      ${plan.backend.map(short).join(', ')}
  tables       ${plan.tables.join(', ')}
  routes       AppRoutes: ${plan.appRouteKeys.join(', ') || '—'}
  scopes       ${plan.scopes.map(s => s.replace('https://www.googleapis.com/auth/', '')).join(', ')}
  properties   required: ${plan.properties.required.join(', ') || '—'}; optional: ${plan.properties.optional.join(', ') || '—'}
  web app      execute as ${o.executeAs}, access ${o.access}`);
  if (flag('dry-run')) { console.log('\n(dry run: nothing written; target would be ' + path.resolve(out) + ')'); process.exit(0); }
  const written = writeApp(plan, out, { force: flag('force') });
  console.log(`\nWrote ${written.length} files to ${path.resolve(out)}\nNext: read README.md there (clasp push, setupDatabase, deploy, Settings → Branding). Test locally: cd "${out}" && node --test "tests/*.test.mjs"`);
} catch (err) {
  console.error('create-app: ' + err.message);
  process.exit(1);
}
