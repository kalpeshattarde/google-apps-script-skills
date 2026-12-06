#!/usr/bin/env node
// A stand-in for clasp in tests: records how it was called and answers like clasp would. Never talks to Google.
//   FAKE_CLASP_RECORD  file to append one JSON line per call to
//   FAKE_CLASP_FAIL    a command name (e.g. "push") that should fail
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const command = argv.filter((a, i) => !a.startsWith('--') && !['--auth', '--user'].includes(argv[i - 1]))[0];
const claspFile = path.join(process.cwd(), '.clasp.json');
const record = {
  argv,
  command,
  clasp: fs.existsSync(claspFile) ? JSON.parse(fs.readFileSync(claspFile, 'utf8')) : null,
  files: fs.readdirSync(process.cwd()).filter((f) => !f.startsWith('.')).sort(),
};
if (process.env.FAKE_CLASP_RECORD) fs.appendFileSync(process.env.FAKE_CLASP_RECORD, JSON.stringify(record) + '\n');
if (process.env.FAKE_CLASP_FAIL === command) {
  console.error('User has not enabled the Apps Script API.');
  process.exit(1);
}
if (command === 'push') console.log(`Pushed ${record.files.length} files.`);
else if (command === 'update-deployment') console.log(`Deployed ${argv[argv.indexOf('update-deployment') + 1]} @12`);
