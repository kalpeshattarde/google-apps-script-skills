#!/usr/bin/env node
/**
 * share-link.mjs — Helper Tool to Manage and Publish /copy Template Links
 *
 * Usage:
 *   node sharable-app-templates/tools/share-link.mjs url <sheetId>
 *   node sharable-app-templates/tools/share-link.mjs set-id --dir <path> --id <sheetId>
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REGISTRY_FILE = path.resolve(__dirname, '..', 'registry.json');

const args = process.argv.slice(2);
const command = args[0];

export function toCopyUrl(sheetId) {
  const cleanId = String(sheetId).trim().replace(/.*\/d\/([a-zA-Z0-9-_]+).*/, '$1');
  return `https://docs.google.com/spreadsheets/d/${cleanId}/copy`;
}

const isDirectRun = Boolean(process.argv[1] && path.resolve(process.argv[1]) === __filename);

if (isDirectRun) {
  if (!command || command === '--help' || command === '-h') {
    console.log(`
share-link.mjs
==============
Utility to format and inject 1-click Google Sheets "Make a copy" template links.

Commands:
  url <sheetId|url>               Output canonical /copy link for a Google Sheet ID or URL
  set-id --dir <path> --id <id>   Inject sheetId into the target directory's README.md
  list                            List registered templates in registry.json

Examples:
  node sharable-app-templates/tools/share-link.mjs url 1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY
  node sharable-app-templates/tools/share-link.mjs set-id --dir ./my-app --id 1uzuzKF8qN8monmva_NDiG_m0DKsrD7t9B_5-YX-9BaY
`);
    process.exit(0);
  }

  if (command === 'url') {
    const target = args[1];
    if (!target) {
      console.error('❌ Please provide a Sheet ID or URL.');
      process.exit(1);
    }
    console.log(toCopyUrl(target));
    process.exit(0);
  }

  if (command === 'set-id') {
    const dirIdx = args.indexOf('--dir');
    const idIdx = args.indexOf('--id');
    if (dirIdx === -1 || idIdx === -1 || !args[dirIdx + 1] || !args[idIdx + 1]) {
      console.error('❌ Usage: node share-link.mjs set-id --dir <path> --id <sheetId>');
      process.exit(1);
    }

    const targetDir = path.resolve(process.cwd(), args[dirIdx + 1]);
    const sheetId = args[idIdx + 1].trim();
    const readmePath = path.join(targetDir, 'README.md');

    if (!fs.existsSync(readmePath)) {
      console.error(`❌ README.md not found in: ${targetDir}`);
      process.exit(1);
    }

    let text = fs.readFileSync(readmePath, 'utf8');
    const copyLink = toCopyUrl(sheetId);

    text = text.replace(/https:\/\/docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9-_]+\/copy/g, copyLink);
    text = text.replace(/YOUR_TEMPLATE_SHEET_ID_HERE/g, sheetId);

    fs.writeFileSync(readmePath, text, 'utf8');
    console.log(`✔ Successfully updated copy link in ${readmePath}`);
    console.log(`  Link: ${copyLink}`);
    process.exit(0);
  }

  if (command === 'list') {
    if (!fs.existsSync(REGISTRY_FILE)) {
      console.log('No registered templates yet. Create registry.json to track templates.');
      process.exit(0);
    }
    const reg = JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf8'));
    console.log(JSON.stringify(reg, null, 2));
    process.exit(0);
  }
}
