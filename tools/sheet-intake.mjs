#!/usr/bin/env node
// Sheet intake: read an uploaded spreadsheet, describe every column, decide with its owner whether the
// rows are production data or dummy data, make the app, and move real rows in without losing context.
//
//   node tools/sheet-intake.mjs profile <file.xlsx|.csv|.tsv> [--sheet <name>]... [--header-row <sheet>=<n>]... [--table <Name>] [--out <dictionary.json>]
//   node tools/sheet-intake.mjs check   <dictionary.json>
//   node tools/sheet-intake.mjs decide  <dictionary.json> --treat-as production|dummy --by "<who decided>"
//   node tools/sheet-intake.mjs report  <dictionary.json> [--out DATA-DICTIONARY.md]
//   node tools/sheet-intake.mjs answers <dictionary.json> [--app "<App name>"] [--out <answers.json>]   → create-app --answers
//   node tools/sheet-intake.mjs fake    <dictionary.json> [--rows 25] [--seed 1] --out <folder>         dummy rows, same shape
//   node tools/sheet-intake.mjs dry-run <dictionary.json> <file>...                                     the migration's dry run, locally
//   node tools/sheet-intake.mjs install <dictionary.json> --project <app folder> [--run <label>]        migration files into the app
//
// Nothing is sent anywhere. Outputs are never written into the kit folder. Examples of personal columns
// are masked in the dictionary, and values in a production dry run are masked in what it prints.
import fs from 'node:fs';
import path from 'node:path';
import * as SI from './lib/sheet-intake.mjs';
import { ROOT } from './lib/kit-graph.mjs';

const args = process.argv.slice(2);
const cmd = args[0];
const values = (name) => args.reduce((out, a, i) => (a === '--' + name && args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? out.concat(args[i + 1]) : out), []);
const value = (name) => values(name)[0];
const positional = args.slice(1).filter((a, i, all) => !a.startsWith('--') && !(i > 0 && all[i - 1].startsWith('--')));

function outsideKit(file) {
  const p = path.resolve(file), kit = path.resolve(ROOT);
  if (p === kit || p.startsWith(kit + path.sep)) throw new Error('Write outside the kit folder (' + p + '): the kit holds no app data.');
  return p;
}
function readDict(file) {
  if (!file) throw new Error('Give the dictionary file (made by: sheet-intake profile <file>).');
  if (!fs.existsSync(file)) throw new Error('No file ' + path.resolve(file));
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error(file + ' is not JSON: ' + e.message); }
}
const write = (file, text) => { fs.mkdirSync(path.dirname(outsideKit(file)), { recursive: true }); fs.writeFileSync(file, text, 'utf8'); };
const sheetsOf = (files) => files.flatMap(f => SI.readSource(f));

const HELP = `Sheet intake — from an uploaded spreadsheet to an app, keeping old data and its context.

  profile <file> [--sheet <name>]... [--header-row <sheet>=<n>]... [--table <Name>] [--out <file>]
        Reads .xlsx (all sheets), .csv or .tsv; writes the column dictionary (default: next to the file,
        <name>.dictionary.json). Personal columns get masked examples.
  check <dictionary.json>          Problems (errors) and things to look at (warnings).
  decide <dictionary.json> --treat-as production|dummy --by "<who>"
        Records the owner's decision: production = real rows, migrated and protected;
        dummy = the rows are replaced by generated sample rows.
  report <dictionary.json> [--out <file.md>]   A readable data dictionary (prints it without --out).
  answers <dictionary.json> [--app "<name>"] [--out <answers.json>]
        App maker answers: node tools/create-app.mjs --answers <answers.json> --out ../<app>
  fake <dictionary.json> --out <folder> [--rows 25] [--seed 1]
        Dummy CSV files with the same sheets, header rows and columns — no values from the source.
  dry-run <dictionary.json> <file>...   What a migration would do with these files (nothing is written).
  install <dictionary.json> --project <app folder> [--run <label>]
        Adds src/LegacyMigration.gs, src/LegacyPlan.gs, MIGRATION.md, migration/<dictionary>.json and a
        rehearsal test on dummy rows to a project made by create-app. Production data only.`;

try {
  if (!cmd || cmd === '--help' || cmd === 'help') { console.log(HELP); process.exit(0); }

  if (cmd === 'profile') {
    const file = positional[0];
    if (!file) throw new Error('profile <file.xlsx|.csv|.tsv>');
    const headerRows = {};
    for (const h of values('header-row')) {
      const m = /^(.+)=(\d+)$/.exec(h);
      if (!m) throw new Error('--header-row <sheet>=<row number>, e.g. --header-row "Members 2023=3"');
      headerRows[m[1]] = Number(m[2]);
    }
    const dict = SI.profile(file, { sheets: values('sheet'), headerRows, table: value('table') });
    const out = value('out') || path.join(path.dirname(file), path.basename(file, path.extname(file)) + '.dictionary.json');
    write(out, JSON.stringify(dict, null, 2) + '\n');
    const exposed = SI.gitExposure(file);
    console.log(`Profiled ${dict.source.file}: ${dict.tables.map(t => `${t.sheet} → ${t.name} (${t.rows} rows, ${t.columns.length} columns, header row ${t.headerRow}${t.keyColumn ? ', old key "' + t.keyColumn + '"' : ''})`).join('; ')}
Wrote ${path.resolve(out)}

How the rows look (the owner decides — never assume):
${dict.data.signals.map(s => '  - ' + s).join('\n')}
${exposed ? '\nWARNING: ' + exposed + '\n' : ''}
Next: review every column (use, field, type, meaning, personal data, migrate rules), then
  node tools/sheet-intake.mjs decide "${out}" --treat-as production|dummy --by "<owner>"
  node tools/sheet-intake.mjs check "${out}"`);
    process.exit(0);
  }

  const dictFile = positional[0];
  const dict = readDict(dictFile);

  if (cmd === 'check') {
    const { errors, warnings } = SI.checkDictionary(dict);
    warnings.forEach(w => console.log('warning: ' + w));
    errors.forEach(e => console.log('error:   ' + e));
    console.log(errors.length ? errors.length + ' error(s): fix them in ' + dictFile + '.' : 'OK' + (warnings.length ? ' (' + warnings.length + ' warning(s))' : '') + '.');
    process.exit(errors.length ? 1 : 0);
  }

  if (cmd === 'decide') {
    let out = SI.decide(dict, value('treat-as'), value('by'));
    if (out.data.treatAs === 'production') out = SI.maskExamples(out);
    write(dictFile, JSON.stringify(out, null, 2) + '\n');
    console.log(out.data.treatAs === 'production'
      ? 'Recorded: production data (' + out.data.decidedBy + '). The rows stay out of the repository, tests and prompts; they move in with the migration (install). Examples stay masked.'
      : 'Recorded: dummy data (' + out.data.decidedBy + '). The uploaded rows are not kept: the app gets generated sample rows, and sheet-intake fake makes dummy files of the same shape.');
    process.exit(0);
  }

  if (cmd === 'report') {
    const md = SI.markdown(dict);
    if (value('out')) { write(value('out'), md); console.log('Wrote ' + path.resolve(value('out'))); } else process.stdout.write(md);
    process.exit(0);
  }

  if (cmd === 'answers') {
    const a = SI.answers(dict, { app: value('app') });
    const out = value('out') || path.join(path.dirname(dictFile), path.basename(dictFile).replace(/\.dictionary\.json$|\.json$/, '') + '-answers.json');
    write(out, JSON.stringify(a, null, 2) + '\n');
    const dropped = dict.tables.flatMap(t => t.columns.filter(c => c.use !== 'field').map(c => t.name + '.' + c.source + ' (' + c.use + ')'));
    console.log(`Wrote ${path.resolve(out)}: app "${a.name}", tables ${a.tables.map(t => t.name + ' (' + t.fields.length + ' fields)').join(', ')}.
${dropped.length ? 'Columns without a field: ' + dropped.join(', ') + (dict.data.treatAs === 'production' ? ' — kept by the migration (notes / _LegacyRows).' : '.') + '\n' : ''}Next: node tools/create-app.mjs --answers "${out}" --out ../<app-folder> --dry-run${dict.data.treatAs === 'production' ? '\nthen:  node tools/sheet-intake.mjs install "' + dictFile + '" --project ../<app-folder>' : ''}`);
    process.exit(0);
  }

  if (cmd === 'fake') {
    const dir = value('out');
    if (!dir) throw new Error('fake --out <folder>');
    const sheets = SI.fakeTables(dict, { rows: value('rows'), seed: value('seed') });
    for (const s of sheets) write(path.join(dir, s.sheet.replace(/[\\/:*?"<>|]/g, '_') + '.csv'), SI.toCsv(s.rows));
    console.log('Wrote ' + sheets.map(s => s.sheet + '.csv (' + (s.rows.length - dict.tables.find(t => t.sheet === s.sheet).headerRow) + ' dummy rows)').join(', ') + ' to ' + path.resolve(dir) +
      '.\nDummy values only (example.com, +91 00000 numbers, made-up names). Try: node tools/sheet-intake.mjs dry-run "' + dictFile + '" ' + sheets.map(s => '"' + path.join(dir, s.sheet.replace(/[\\/:*?"<>|]/g, '_') + '.csv') + '"').join(' '));
    process.exit(0);
  }

  if (cmd === 'dry-run') {
    const files = positional.slice(1);
    if (!files.length) throw new Error('dry-run <dictionary.json> <file>... (the source, or the CSV files from fake)');
    const sheets = sheetsOf(files).map(s => {
      const table = dict.tables.find(t => t.sheet === s.sheet || t.sheet.replace(/[\\/:*?"<>|]/g, '_') === s.sheet);
      return table ? Object.assign({}, s, { sheet: table.sheet }) : s;
    });
    const { report, text } = SI.dryRun(dict, sheets);
    console.log(text + (dict.data.treatAs !== 'dummy' ? '\n(values of personal columns masked)' : ''));
    process.exit(report.tables.some(t => t.rejected) ? 2 : 0);
  }

  if (cmd === 'install') {
    const project = value('project');
    if (!project) throw new Error('install <dictionary.json> --project <app folder>');
    const res = SI.install(dict, project, { run: value('run'), dictionaryName: path.basename(dictFile) });
    console.log(`Added to ${path.resolve(project)}: ${res.written.join(', ')}
Run label "${res.plan.run}". Rehearsal on dummy rows: ${res.dry.tables.map(t => t.table + ' ' + t.migrated + ' migrated' + (t.rejected ? ', ' + t.rejected + ' rejected' : '')).join('; ')}.
Next: cd "${project}" && node --test "tests/*.test.mjs"; then follow MIGRATION.md (copy of the old sheet → LEGACY_SOURCE_ID → legacyDryRun → legacyMigrate).`);
    process.exit(0);
  }

  throw new Error('Unknown command "' + cmd + '". Commands: profile, check, decide, report, answers, fake, dry-run, install (--help).');
} catch (err) {
  console.error('sheet-intake: ' + err.message);
  process.exit(1);
}
