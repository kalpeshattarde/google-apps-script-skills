#!/usr/bin/env node
/**
 * create-sharable-app.mjs — Scaffold a New Shareable Google Apps Script Business App
 *
 * Usage:
 *   node sharable-app-templates/tools/create-sharable-app.mjs --name "Leave Manager" --category "HR"
 *   node sharable-app-templates/tools/create-sharable-app.mjs --name "Inventory Tracker" --out ./my-inventory-app
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const BOILERPLATE_DIR = path.resolve(__dirname, '..', 'boilerplate');

// 1. Parse Arguments
let parsed;
try {
  parsed = parseArgs({
    options: {
      name: { type: 'string', short: 'n' },
      category: { type: 'string', short: 'c' },
      out: { type: 'string', short: 'o' },
      force: { type: 'boolean', short: 'f' },
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' }
    },
    allowPositionals: false
  });
} catch (err) {
  console.error(`❌ Argument error: ${err.message}`);
  printUsage();
  process.exit(1);
}

if (parsed.values.help || !parsed.values.name) {
  printUsage();
  process.exit(parsed.values.help ? 0 : 1);
}

function printUsage() {
  console.log(`
create-sharable-app
===================
Scaffold a complete, production-grade Google Apps Script business application
template ready to be published and shared as a 1-click "Make a copy" link.

Usage:
  node sharable-app-templates/tools/create-sharable-app.mjs --name "<App Name>" [options]

Options:
  -n, --name <name>        Application display name (required, e.g. "Expense Tracker")
  -c, --category <cat>     Category (default: "Operations")
  -o, --out <path>         Output directory path
  -f, --force              Overwrite destination files if directory exists
      --dry-run            Print generated file plan without writing to disk
  -h, --help               Show this help message

Examples:
  node sharable-app-templates/tools/create-sharable-app.mjs --name "Vendor Portal"
  node sharable-app-templates/tools/create-sharable-app.mjs --name "Task Board" --category "Productivity" --out ../task-board
`);
}

// 2. Normalize Names
const appName = parsed.values.name.trim();
const category = (parsed.values.category || 'Operations').trim();
const slug = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const outDir = parsed.values.out
  ? path.resolve(process.cwd(), parsed.values.out)
  : path.resolve(__dirname, '..', 'templates', slug);

console.log(`\n🚀 Scaffolding Sharable Business App: "${appName}"`);
console.log(`   Category:  ${category}`);
console.log(`   Slug:      ${slug}`);
console.log(`   Output:    ${outDir}`);

if (parsed.values['dry-run']) {
  console.log('\n[Dry Run] Would create:');
  console.log('   ├── Code.gs             (Configured for ' + appName + ')');
  console.log('   ├── Index.html          (Branded responsive UI)');
  console.log('   ├── usersetup.html      (Interactive setup & operations manual)');
  console.log('   ├── appsscript.json     (Least-privilege manifest)');
  console.log('   ├── .clasp.json.example (Clasp configuration template)');
  console.log('   ├── .claspignore        (Clasp upload filter)');
  console.log('   └── README.md           (Copy link & schema reference)');
  console.log('\n✔ Dry run complete. No files written.\n');
  process.exit(0);
}

// 3. Directory Validation
if (fs.existsSync(outDir)) {
  const existingFiles = fs.readdirSync(outDir);
  if (existingFiles.length > 0 && !parsed.values.force) {
    console.error(`\n❌ Target directory is not empty: ${outDir}\n   Pass --force to overwrite generated files.\n`);
    process.exit(1);
  }
} else {
  fs.mkdirSync(outDir, { recursive: true });
}

// 4. Transform & Copy Files
const files = [
  'Code.gs',
  'Index.html',
  'usersetup.html',
  'appsscript.json',
  '.clasp.json.example',
  '.claspignore',
  'README.md'
];

for (const file of files) {
  const srcPath = path.join(BOILERPLATE_DIR, file);
  const destPath = path.join(outDir, file);

  if (!fs.existsSync(srcPath)) {
    console.warn(`⚠️ Warning: Source file ${file} not found in boilerplate.`);
    continue;
  }

  let content = fs.readFileSync(srcPath, 'utf8');

  // Customizations
  content = content.replace(/Business Operations Hub/g, appName);
  content = content.replace(/Category: Business Operations & Team Collaboration/g, `Category: ${category}`);

  fs.writeFileSync(destPath, content, 'utf8');
  console.log(`   ✔ Created ${file}`);
}

console.log(`
🎉 Successfully generated "${appName}"!

Next Steps:
1. cd ${path.relative(process.cwd(), outDir)}
2. Customize getAppSchema_() in Code.gs to define your business entities and fields.
3. Push to your template sheet using clasp:
     clasp create --type sheets --title "${appName} — Template" --rootDir .
     clasp push
4. In Google Drive, share the Sheet as "Anyone with the link can view".
5. Copy your public link: https://docs.google.com/spreadsheets/d/<SHEET_ID>/copy
`);

