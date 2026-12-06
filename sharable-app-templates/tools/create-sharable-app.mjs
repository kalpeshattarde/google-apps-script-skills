#!/usr/bin/env node
/**
 * create-sharable-app.mjs — Scaffold a New Shareable Google Apps Script Business App
 *
 * Usage:
 *   node sharable-app-templates/tools/create-sharable-app.mjs --name "Leave Manager" --category "HR"
 *   node sharable-app-templates/tools/create-sharable-app.mjs --from-day 10 --name "Acme IT Support" --out ./acme-support
 *   node sharable-app-templates/tools/create-sharable-app.mjs --list-days
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const BOILERPLATE_DIR = path.resolve(__dirname, '..', 'boilerplate');
const EXAMPLES_DIR = path.resolve(__dirname, '..', 'examples');

const DAYS = [
  { day: 1, slug: 'day-01-invoice-tracker', name: 'Invoice Tracker', category: 'Finance', desc: 'Freelance Invoice Studio & GST Billing' },
  { day: 2, slug: 'day-02-expense-tracker', name: 'Expense Tracker', category: 'Finance', desc: 'Business Expense & Reimbursement Tracker' },
  { day: 3, slug: 'day-03-client-vault-locker', name: 'Client Vault Locker', category: 'Security', desc: 'Client Vault & Encrypted Document Locker' },
  { day: 4, slug: 'day-04-qr-attendance-kiosk', name: 'QR Attendance Kiosk', category: 'Operations', desc: 'QR Attendance Kiosk & Event Check-in' },
  { day: 5, slug: 'day-05-coaching-academy-hub', name: 'Coaching Academy Hub', category: 'Education', desc: 'Coaching Academy & Student Hub' },
  { day: 6, slug: 'day-06-gst-invoicing-quote-to-cash', name: 'GST Quote-to-Cash', category: 'Sales', desc: 'GST Invoicing & Quote-to-Cash Engine' },
  { day: 7, slug: 'day-07-appointment-booking', name: 'Appointment Booking', category: 'Services', desc: 'Appointment Booking & Slot Scheduling' },
  { day: 8, slug: 'day-08-clinic-patient-manager', name: 'Clinic Patient Manager', category: 'Healthcare', desc: 'Clinic Patient & Digital Prescription Manager' },
  { day: 9, slug: 'day-09-property-lead-tracker', name: 'Property Lead Tracker', category: 'Real Estate', desc: 'Real Estate CRM & Inventory Site-Visit Tracker' },
  { day: 10, slug: 'day-10-helpdesk-sla-portal', name: 'Support SLA Helpdesk', category: 'Customer Support', desc: 'Customer Support SLA Helpdesk & Ticket Portal' }
];

// 1. Parse Arguments
let parsed;
try {
  parsed = parseArgs({
    options: {
      name: { type: 'string', short: 'n' },
      category: { type: 'string', short: 'c' },
      out: { type: 'string', short: 'o' },
      'from-day': { type: 'string', short: 'd' },
      'list-days': { type: 'boolean' },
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

if (parsed.values['list-days']) {
  console.log('\nThe 10-Day Sharable Business App Suite:\n');
  DAYS.forEach(d => {
    console.log(`  [Day ${String(d.day).padStart(2, '0')}] ${d.name.padEnd(25)} (${d.category}) — ${d.desc}`);
  });
  console.log('\nUsage: node sharable-app-templates/tools/create-sharable-app.mjs --from-day <1-10> --name "<App Name>"\n');
  process.exit(0);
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
  node sharable-app-templates/tools/create-sharable-app.mjs --from-day <1-10> --name "<App Name>" [options]
  node sharable-app-templates/tools/create-sharable-app.mjs --list-days

Options:
  -n, --name <name>        Application display name (required, e.g. "Expense Tracker")
  -d, --from-day <1-10>    Instantiate directly from a verified 10-day template (1-10)
  -c, --category <cat>     Category (default: "Operations")
  -o, --out <path>         Output directory path
      --list-days          List all 10 verified business app templates
  -f, --force              Overwrite destination files if directory exists
      --dry-run            Print generated file plan without writing to disk
  -h, --help               Show this help message

Examples:
  node sharable-app-templates/tools/create-sharable-app.mjs --name "Vendor Portal"
  node sharable-app-templates/tools/create-sharable-app.mjs --from-day 10 --name "Company Helpdesk"
  node sharable-app-templates/tools/create-sharable-app.mjs --from-day 7 --name "Salon Booking" --out ../salon-booking
`);
}

// 2. Resolve Template Source
let selectedDay = null;
let sourceDir = BOILERPLATE_DIR;
if (parsed.values['from-day']) {
  const dayNum = parseInt(parsed.values['from-day'], 10);
  selectedDay = DAYS.find(d => d.day === dayNum);
  if (!selectedDay) {
    console.error(`❌ Invalid day "${parsed.values['from-day']}". Must be an integer between 1 and 10.`);
    process.exit(1);
  }
  sourceDir = path.join(EXAMPLES_DIR, selectedDay.slug);
  if (!fs.existsSync(sourceDir)) {
    console.error(`❌ Day template directory not found: ${sourceDir}`);
    process.exit(1);
  }
}

// 3. Normalize Names
const appName = parsed.values.name.trim();
const category = (parsed.values.category || (selectedDay ? selectedDay.category : 'Operations')).trim();
const slug = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const outDir = parsed.values.out
  ? path.resolve(process.cwd(), parsed.values.out)
  : path.resolve(__dirname, '..', 'templates', slug);

console.log(`\n🚀 Scaffolding Sharable Business App: "${appName}"`);
if (selectedDay) {
  console.log(`   Base Day:  Day ${selectedDay.day} (${selectedDay.name})`);
} else {
  console.log(`   Base:      Standard Core Boilerplate`);
}
console.log(`   Category:  ${category}`);
console.log(`   Slug:      ${slug}`);
console.log(`   Output:    ${outDir}`);

function collectSourceFiles(dir, base = '') {
  let list = [];
  const entries = fs.readdirSync(path.join(dir, base), { withFileTypes: true });
  for (const entry of entries) {
    const rel = base ? path.join(base, entry.name) : entry.name;
    if (entry.isDirectory()) {
      list = list.concat(collectSourceFiles(dir, rel));
    } else {
      list.push(rel);
    }
  }
  return list;
}

const sourceFiles = collectSourceFiles(sourceDir);

if (parsed.values['dry-run']) {
  console.log('\n[Dry Run] Would create:');
  sourceFiles.forEach(f => {
    console.log(`   ├── ${f}`);
  });
  console.log('\n✔ Dry run complete. No files written.\n');
  process.exit(0);
}

// 4. Directory Validation
if (fs.existsSync(outDir)) {
  const existingFiles = fs.readdirSync(outDir);
  if (existingFiles.length > 0 && !parsed.values.force) {
    console.error(`\n❌ Target directory is not empty: ${outDir}\n   Pass --force to overwrite generated files.\n`);
    process.exit(1);
  }
} else {
  fs.mkdirSync(outDir, { recursive: true });
}

// 5. Transform & Copy Files
for (const file of sourceFiles) {
  const srcPath = path.join(sourceDir, file);
  const destPath = path.join(outDir, file);
  const destSubdir = path.dirname(destPath);
  if (!fs.existsSync(destSubdir)) {
    fs.mkdirSync(destSubdir, { recursive: true });
  }

  let content = fs.readFileSync(srcPath, 'utf8');

  // Perform safe branding substitutions in text files
  if (file.endsWith('.gs') || file.endsWith('.html') || file.endsWith('.md')) {
    if (selectedDay) {
      content = content.replace(new RegExp(selectedDay.name, 'g'), appName);
    } else {
      content = content.replace(/Business Operations Hub/g, appName);
      content = content.replace(/Category: Business Operations & Team Collaboration/g, `Category: ${category}`);
    }
  }

  fs.writeFileSync(destPath, content, 'utf8');
  console.log(`   ✔ Created ${file}`);
}

console.log(`
🎉 Successfully generated "${appName}"!

Next Steps:
1. cd ${path.relative(process.cwd(), outDir)}
2. Push to your template sheet using clasp:
     clasp create --type sheets --title "${appName} — Template" --rootDir .
     clasp push
3. In Google Drive, share the Sheet as "Anyone with the link can view".
4. Copy your public link: https://docs.google.com/spreadsheets/d/<SHEET_ID>/copy
`);
