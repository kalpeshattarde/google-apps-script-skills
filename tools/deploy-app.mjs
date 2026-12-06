#!/usr/bin/env node
/**
 * deploy-app.mjs — Automated Clasp Deployment Wizard for Google Apps Script.
 *
 * Automates:
 *  1. Verification of @google/clasp installation and Google login credentials.
 *  2. Project structure and appsscript.json validation.
 *  3. Generation of optimized .claspignore (excluding dev files, tests, mockups).
 *  4. Clasp project creation (standalone or bound to Google Sheets / Docs / Forms).
 *  5. Direct code push and deployment verification.
 *
 * Usage:
 *   node tools/deploy-app.mjs [options]
 *
 * Options:
 *   --dir, -d <path>      Project directory to deploy (default: current directory)
 *   --title, -t <name>    Apps Script project title
 *   --type <type>         Project type: sheets (default), standalone, docs, forms
 *   --parent-id <id>      Container Google Drive ID (e.g. existing Spreadsheet ID)
 *   --push                Automatically run clasp push after project creation
 *   --dry-run             Validate project and preview actions without remote API calls
 *   --help, -h            Show help documentation
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const DEFAULT_CLASPIGNORE = `# Created by Google Apps Script Deployment Wizard
**/**
!*.gs
!*.html
!appsscript.json

# Ignore development files and tests
node_modules/**
tests/**
tools/**
.git/**
*.md
package*.json
dist/**
`;

export function checkClaspInstallation() {
  const isWindows = process.platform === 'win32';
  const claspCmd = isWindows ? 'clasp.cmd' : 'clasp';

  const check = spawnSync(claspCmd, ['--version'], { encoding: 'utf8' });
  if (check.status === 0) {
    return { installed: true, version: check.stdout.trim(), command: claspCmd };
  }

  // Fallback: check npx @google/clasp
  const npxCmd = isWindows ? 'npx.cmd' : 'npx';
  const npxCheck = spawnSync(npxCmd, ['@google/clasp', '--version'], { encoding: 'utf8' });
  if (npxCheck.status === 0) {
    return { installed: true, version: npxCheck.stdout.trim(), command: `${npxCmd} @google/clasp` };
  }

  return { installed: false, version: null, command: null };
}

export function checkClaspLogin() {
  const homeDir = os.homedir();
  const claspRcPath = path.join(homeDir, '.clasprc.json');
  return fs.existsSync(claspRcPath);
}

export function validateProjectDirectory(projectDir) {
  let manifestPath = path.join(projectDir, 'appsscript.json');
  if (!fs.existsSync(manifestPath)) {
    const backendManifest = path.join(projectDir, 'templates', 'backend', 'appsscript.json');
    if (fs.existsSync(backendManifest)) {
      manifestPath = backendManifest;
    } else {
      return {
        ok: false,
        error: `Missing appsscript.json manifest in ${projectDir}. Every Google Apps Script project requires a manifest.`
      };
    }
  }

  // Check for .claspignore
  const claspIgnorePath = path.join(projectDir, '.claspignore');
  const hasIgnore = fs.existsSync(claspIgnorePath);

  // Check for .clasp.json
  const claspConfigPath = path.join(projectDir, '.clasp.json');
  let existingScriptId = null;
  if (fs.existsSync(claspConfigPath)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(claspConfigPath, 'utf8'));
      existingScriptId = cfg.scriptId;
    } catch (_) {}
  }

  return {
    ok: true,
    manifestPath,
    hasIgnore,
    claspIgnorePath,
    claspConfigPath,
    existingScriptId
  };
}

export function ensureClaspIgnore(projectDir, dryRun = false) {
  const claspIgnorePath = path.join(projectDir, '.claspignore');
  if (!fs.existsSync(claspIgnorePath)) {
    if (!dryRun) {
      fs.writeFileSync(claspIgnorePath, DEFAULT_CLASPIGNORE, 'utf8');
    }
    return { created: true, path: claspIgnorePath };
  }
  return { created: false, path: claspIgnorePath };
}

export function runDeployWizard(options = {}) {
  const projectDir = path.resolve(options.dir || process.cwd());
  const dryRun = !!options.dryRun;
  const autoPush = !!options.push;
  const projectType = options.type || 'sheets';
  const parentId = options.parentId || '';
  const title = options.title || path.basename(projectDir);

  const logs = [];
  const log = (msg) => {
    logs.push(msg);
    if (!options.silent) console.log(msg);
  };

  log('\n=== Google Apps Script Clasp Deployment Wizard ===\n');

  // 1. Check Clasp Installation
  const clasp = checkClaspInstallation();
  if (!clasp.installed && !dryRun) {
    const err = 'Error: @google/clasp is not installed or not in PATH.\nInstall globally with: npm install -g @google/clasp';
    log(err);
    return { success: false, error: err, logs };
  }
  log(`✓ Clasp CLI: ${clasp.installed ? `v${clasp.version} (${clasp.command})` : 'Simulated (Dry Run)'}`);

  // 2. Check Login Status
  const loggedIn = checkClaspLogin();
  if (!loggedIn && !dryRun) {
    log('⚠ Warning: No ~/.clasprc.json found. You may need to run `clasp login` first.');
  } else {
    log('✓ Google Credentials: ~/.clasprc.json active');
  }

  // 3. Validate Directory
  const val = validateProjectDirectory(projectDir);
  if (!val.ok) {
    log(`✗ Validation Failed: ${val.error}`);
    return { success: false, error: val.error, logs };
  }
  log(`✓ Project Manifest: ${val.manifestPath}`);

  // 4. Ensure .claspignore
  const ign = ensureClaspIgnore(projectDir, dryRun);
  if (ign.created) {
    log(`✓ Generated optimized .claspignore in ${projectDir}`);
  } else {
    log('✓ .claspignore present');
  }

  // 5. Clasp Project Creation / Verification
  if (val.existingScriptId) {
    log(`✓ Existing clasp project linked: scriptId = ${val.existingScriptId}`);
  } else {
    log(`→ Initializing new ${projectType} Apps Script project "${title}"...`);
    const args = ['create', '--title', title, '--type', projectType];
    if (parentId) args.push('--parentId', parentId);

    if (dryRun) {
      log(`[Dry Run] Would execute: ${clasp.command || 'clasp'} ${args.join(' ')} (in ${projectDir})`);
    } else {
      const execParts = clasp.command.split(' ');
      const prog = execParts[0];
      const cmdArgs = execParts.slice(1).concat(args);
      const res = spawnSync(prog, cmdArgs, { cwd: projectDir, encoding: 'utf8' });
      if (res.status !== 0) {
        const errMsg = `Clasp create failed:\n${res.stderr || res.stdout}`;
        log(`✗ ${errMsg}`);
        return { success: false, error: errMsg, logs };
      }
      log(res.stdout.trim());
    }
  }

  // 6. Push code if requested
  if (autoPush) {
    log('→ Pushing codebase to Google Apps Script...');
    if (dryRun) {
      log(`[Dry Run] Would execute: ${clasp.command || 'clasp'} push --force (in ${projectDir})`);
    } else {
      const execParts = clasp.command.split(' ');
      const prog = execParts[0];
      const cmdArgs = execParts.slice(1).concat(['push', '--force']);
      const res = spawnSync(prog, cmdArgs, { cwd: projectDir, encoding: 'utf8' });
      if (res.status !== 0) {
        const errMsg = `Clasp push failed:\n${res.stderr || res.stdout}`;
        log(`✗ ${errMsg}`);
        return { success: false, error: errMsg, logs };
      }
      log(res.stdout.trim());
      log('✓ Codebase successfully pushed to Google Apps Script!');
    }
  }

  log('\n Deployment setup complete!\n');
  return { success: true, logs, projectDir, title, type: projectType, dryRun };
}

// CLI Execution Entry Point
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Google Apps Script Clasp Deployment Wizard

Usage:
  node tools/deploy-app.mjs [options]

Options:
  --dir, -d <path>     Target project directory (default: current working directory)
  --title, -t <name>   Script project title (default: folder name)
  --type <type>        sheets | standalone | docs | forms (default: sheets)
  --parent-id <id>     Parent container Drive ID (e.g. existing Spreadsheet ID)
  --push               Push code after creating project
  --dry-run            Validate configuration without making network changes
  --help, -h           Show this message
`);
    process.exit(0);
  }

  function getArg(flag, shortFlag) {
    const i = args.indexOf(flag);
    if (i !== -1 && i + 1 < args.length) return args[i + 1];
    if (shortFlag) {
      const si = args.indexOf(shortFlag);
      if (si !== -1 && si + 1 < args.length) return args[si + 1];
    }
    return null;
  }

  const opts = {
    dir: getArg('--dir', '-d'),
    title: getArg('--title', '-t'),
    type: getArg('--type'),
    parentId: getArg('--parent-id'),
    push: args.includes('--push'),
    dryRun: args.includes('--dry-run')
  };

  const res = runDeployWizard(opts);
  process.exit(res.success ? 0 : 1);
}
