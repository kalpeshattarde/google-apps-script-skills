#!/usr/bin/env node
// `npx google-apps-script-skills <command>`: the kit's two main tools, run from the npm package.
//
//   install …   install the skills for AI coding agents   (tools/install-skills.mjs)
//   create …    a new Apps Script app from a blueprint    (tools/create-app.mjs)
//
// From a clone of the repository the same tools are `node tools/install-skills.mjs` and `node tools/create-app.mjs`.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const TOOLS = { install: 'install-skills.mjs', create: 'create-app.mjs' };
const [cmd, ...args] = process.argv.slice(2);

if (!TOOLS[cmd]) {
  if (cmd && !['help', '--help', '-h'].includes(cmd)) console.error(`Unknown command: ${cmd}\n`);
  console.log(`Google Apps Script Visual Skills Kit

  npx google-apps-script-skills install --agent <claude|codex|antigravity|gemini|cursor|copilot|all>
  npx google-apps-script-skills install --list          where each agent loads skills from
  npx google-apps-script-skills create --list           the app blueprints
  npx google-apps-script-skills create --blueprint crm --name "Acme CRM" --out ./acme-crm

Add --help after install or create for every option.
Docs: https://github.com/kalpeshattarde/google-apps-script-skills`);
  process.exit(cmd && !['help', '--help', '-h'].includes(cmd) ? 1 : 0);
}

// npx runs a package from a cache folder that npm may clear, so a link into it would break later.
// Install real copies unless the user chose a mode (or only asked for help or the list).
const infoOnly = !args.length || args.includes('--help') || args.includes('--list');
if (cmd === 'install' && !infoOnly && !args.includes('--mode')) args.push('--mode', 'copy');

const tool = path.join(KIT, 'tools', TOOLS[cmd]);
process.argv = [process.argv[0], tool, ...args];
await import(pathToFileURL(tool).href);
