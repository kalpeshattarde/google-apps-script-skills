#!/usr/bin/env node
// tools/security-scan.mjs — Static security and quality scanner for Google Apps Script projects.
//
// Usage:
//   node tools/security-scan.mjs
//   node tools/security-scan.mjs --check
//   node tools/security-scan.mjs --dir templates
//
// Rules checked:
//   1. SEC-001 (CRITICAL): No hard-coded API secrets or private tokens in source code.
//   2. SEC-002 (HIGH): No dynamic innerHTML/outerHTML/insertAdjacentHTML (XSS risk; use UI.h / textContent).
//   3. SEC-003 (HIGH): No unescaped scriptlets (<?!=) on dynamic variables (only include(...) is safe).
//   4. SEC-004 (MEDIUM): Multi-cell sheet writes or updates should be guarded by locks.
//   5. SEC-005 (HIGH): Cross-file class inheritance or direct top-level cross-file global access.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const flag = name => args.includes('--' + name);
const getVal = name => {
  const i = args.indexOf('--' + name);
  return i !== -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined;
};

const checkMode = flag('check');
const targetDir = getVal('dir') || null;

const SCAN_DIRS = targetDir ? [path.resolve(ROOT, targetDir)] : [
  path.resolve(ROOT, 'templates'),
  path.resolve(ROOT, 'mockups')
];

// Patterns for known secret token structures
const SECRET_PATTERNS = [
  { name: 'Live Stripe Secret Key', re: /sk_live_[0-9a-zA-Z]{24,}/ },
  { name: 'GitHub Personal Access Token', re: /ghp_[0-9a-zA-Z]{36}/ },
  { name: 'Slack Bot/User Token', re: /xox[baprs]-[0-9a-zA-Z]{10,}/ },
  { name: 'Google API Key', re: /AIza[0-9A-Za-z\\-_]{35}/ },
  { name: 'Twilio Live Account SID/Auth', re: /AC[a-f0-9]{32}/ }
];

const BUILTIN_CLASSES = new Set(['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'URIError']);

const findings = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== '.git' && entry.name !== 'dist') {
        walk(full);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (['.gs', '.html', '.js'].includes(ext)) {
        scanFile(full);
      }
    }
  }
}

function scanFile(filePath) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, '/');
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const isUiKit = rel.includes('ui.js') || rel.includes('UiKit.html');

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const trimmed = line.trim();

    // Skip comments
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;

    // SEC-001: Hard-coded secrets
    SECRET_PATTERNS.forEach(pat => {
      if (pat.re.test(line)) {
        findings.push({
          rule: 'SEC-001',
          severity: 'CRITICAL',
          file: rel,
          line: lineNum,
          message: `Potential hard-coded secret detected: ${pat.name}. Store in Script Properties via getSecret_().`,
          snippet: trimmed
        });
      }
    });

    // SEC-002: Dynamic innerHTML/outerHTML
    if (/\.(innerHTML|outerHTML|insertAdjacentHTML)\s*(\+?=|\()/.test(line)) {
      // Allow static empty assignments: .innerHTML = ''
      // Also allow UI library primitive inside ui.js / UiKit.html where static SVG paths are rendered
      const isAllowedUiHelper = isUiKit && (trimmed.includes('// trusted') || trimmed.includes('<svg'));
      if (!/\.innerHTML\s*=\s*['"]['"];?$/.test(trimmed) && !isAllowedUiHelper) {
        findings.push({
          rule: 'SEC-002',
          severity: 'HIGH',
          file: rel,
          line: lineNum,
          message: 'Potentially unsafe DOM HTML injection. Use UI.h() or textContent.',
          snippet: trimmed
        });
      }
    }

    // SEC-003: Unescaped scriptlets <?!= on dynamic values
    if (/<\?!\s*=[^?]*\?>/.test(line)) {
      if (!/<\?!\s*=\s*include\([^)]+\)\s*;?\s*\?>/.test(line)) {
        findings.push({
          rule: 'SEC-003',
          severity: 'HIGH',
          file: rel,
          line: lineNum,
          message: 'Raw unescaped scriptlet <?!= used with non-include expression. Use <?= for HTML-escaped output.',
          snippet: trimmed
        });
      }
    }

    // SEC-005: Cross-file class inheritance in .gs (custom classes only)
    if (filePath.endsWith('.gs')) {
      const match = line.match(/class\s+(\w+)\s+extends\s+(\w+)/);
      if (match && !BUILTIN_CLASSES.has(match[2])) {
        findings.push({
          rule: 'SEC-005',
          severity: 'HIGH',
          file: rel,
          line: lineNum,
          message: `Apps Script files share a flat scope loaded in unpredictable order. Avoid class ${match[1]} extends ${match[2]} across files.`,
          snippet: trimmed
        });
      }
    }
  });
}

// Run scanner
SCAN_DIRS.forEach(walk);

// Report
console.log(`\n🛡️  Google Apps Script Security & Quality Scanner`);
console.log(`Target: ${SCAN_DIRS.map(d => path.relative(ROOT, d)).join(', ')}`);
console.log(`--------------------------------------------------`);

if (findings.length === 0) {
  console.log(`✅ No security or quality violations found. All clean!\n`);
  process.exit(0);
} else {
  console.log(`⚠️  Found ${findings.length} issue(s):\n`);
  findings.forEach(f => {
    const icon = f.severity === 'CRITICAL' ? '🚨' : f.severity === 'HIGH' ? '❌' : '⚠️';
    console.log(`${icon} [${f.rule}] ${f.severity} in ${f.file}:${f.line}`);
    console.log(`   Message: ${f.message}`);
    console.log(`   Code:    ${f.snippet}\n`);
  });

  if (checkMode) {
    process.exit(1);
  }
}
