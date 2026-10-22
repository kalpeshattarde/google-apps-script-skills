// templates/sheets/CustomFunctions.gs and Macros.gs: custom functions and macros for a bound sheet.
// Checks the documented rules on fakes and in the source: names (no trailing "_", @customfunction),
// only services a custom function may use (no set*, no openById), range in → same-shape range out,
// dates counted in the spreadsheet's time zone, the sheets.macros manifest (no-argument functions,
// unique Ctrl+Alt+Shift+Number shortcuts, at most ten), and that macros don't edit the app's tables.
// Not checked here (needs a real spreadsheet): the 30-second limit, autocomplete, #ERROR! display.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadGs, BACKEND_FILES, ROOT } from './lib/load-gs.mjs';

const CF = 'templates/sheets/CustomFunctions.gs';
const MACROS = 'templates/sheets/Macros.gs';
const SRC = fs.readFileSync(path.join(ROOT, CF), 'utf8');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'templates/sheets/manifest-fragment.json'), 'utf8'));
const PUBLIC = [...SRC.matchAll(/^function ([A-Za-z]\w*)\(/gm)].map(m => m[1]).filter(n => !n.endsWith('_'));

function env(options = {}) {
  const e = loadGs([CF], options);
  e.json = (code) => JSON.parse(e.run('JSON.stringify(' + code + ')'));
  return e;
}

test('custom functions: documented naming, @customfunction, and only services allowed without authorization', () => {
  assert.deepEqual(PUBLIC, ['DAYS_OVERDUE', 'TAX_SPLIT', 'PHONE_E164', 'APP_LINK', 'AGEING_BUCKET', 'INVOICE_NUMBER', 'IS_DUPLICATE', 'CLEAN_TEXT', 'EMAIL_OK']);
  for (const name of PUBLIC) {
    const at = SRC.indexOf('function ' + name + '(');
    const doc = SRC.slice(SRC.lastIndexOf('/**', at), at);
    assert.match(doc, /@customfunction/, name + ' is listed in autocomplete');
    assert.match(name, /^[A-Z][A-Z0-9_]*$/);
  }
  const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const services = [...new Set([...code.matchAll(/\b([A-Z][A-Za-z]*(?:App|Service)|Utilities|Session|Jdbc|Maps|LanguageApp|XmlService|ScriptApp)\b/g)].map(m => m[1]))];
  const allowed = ['SpreadsheetApp', 'Utilities', 'CacheService', 'LockService', 'PropertiesService', 'UrlFetchApp', 'HtmlService', 'Jdbc', 'LanguageApp', 'Maps', 'XmlService'];
  assert.deepEqual(services.filter(s => !allowed.includes(s)), [], 'services that need authorization');
  assert.doesNotMatch(code, /\.set[A-Z]\w*\(|openById|openByUrl/, 'Spreadsheet is read-only in custom functions');
});

test('DAYS_OVERDUE: whole days in the spreadsheet\'s time zone; range in → same shape out', () => {
  const e = env({ timeZone: 'Asia/Kolkata' });
  // 05:00 and 06:00 on 20 Oct in India are 19 and 20 Oct in UTC: same day there, not overdue.
  assert.equal(e.run("DAYS_OVERDUE(new Date('2026-10-19T23:30:00Z'), new Date('2026-10-20T00:30:00Z'))"), 0);
  assert.deepEqual(e.json(`DAYS_OVERDUE([[new Date('2026-10-17T06:30:00Z')], [''], [new Date('2026-11-30T06:30:00Z')], ['n/a']], new Date('2026-10-22T06:30:00Z'))`), [[5], [''], [0], ['']]);
  assert.throws(() => e.run("DAYS_OVERDUE([[new Date()]], 'today')"), /date to count from/);
});

test('TAX_SPLIT: inclusive by default, exclusive with FALSE; one column in → [net, tax] rows out', () => {
  const e = env();
  assert.deepEqual(e.json('TAX_SPLIT(1180, 0.18)'), [[1000, 180]]);
  assert.deepEqual(e.json('TAX_SPLIT(1000, 0.18, false)'), [[1000, 180]]);
  assert.deepEqual(e.json("TAX_SPLIT([[1180], [''], [99.99], ['x']], 0.18)"), [[1000, 180], ['', ''], [84.74, 15.25], ['', '']]);
  assert.throws(() => e.run('TAX_SPLIT(100, 18)'), /percentage \(18%\) or a decimal/);
  assert.throws(() => e.run('TAX_SPLIT([[1, 2]], 0.18)'), /one column/);
});

test('PHONE_E164: country codes, 00 prefixes, numbers stored as numbers; blank stays blank', () => {
  const e = env();
  const cases = [['+91 98765 43210', '+919876543210'], ['0091 98765-43210', '+919876543210'], ['098765 43210', '+919876543210'],
    [9876543210, '+919876543210'], ['', ''], ['12', 'INVALID'], ['+0 1234 5678', 'INVALID']];
  assert.deepEqual(e.json(`PHONE_E164(${JSON.stringify(cases.map(c => [c[0]]))}, 91)`), cases.map(c => [c[1]]));
  assert.equal(e.run("PHONE_E164('98765 43210')"), 'INVALID', 'no country code to add');
  assert.equal(e.run("PHONE_E164('98765 43210', '+44')"), '+449876543210');
});

test('APP_LINK: links LinkPreviews.gs recognises; bad ids blank; bad URL or page is an error', () => {
  const e = loadGs([...BACKEND_FILES, 'templates/integrations/LinkPreviews.gs', CF]);
  const base = 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec';
  const links = JSON.parse(e.run(`JSON.stringify(APP_LINK([['4f1c-aa'], [''], ['../x']], 'Customers', ${JSON.stringify(base)}))`));
  assert.deepEqual(links, [[base + '?page=Customers&id=4f1c-aa'], [''], ['']]);
  assert.equal(e.run(`linkPreviewParse_(${JSON.stringify(links[0][0])}).id`), '4f1c-aa');
  assert.throws(() => e.run("APP_LINK('a', 'Customers', 'http://example.com/exec')"), /https/);
  assert.throws(() => e.run("APP_LINK('a', 'Customers', 'https://example.com/exec?x=1')"), /without \? or #/);
  assert.throws(() => e.run(`APP_LINK('a', 'Bad page!', ${JSON.stringify(base)})`), /page name/);
});

test("AGEING_BUCKET: buckets counted in the spreadsheet's time zone; custom limits; bad limits are an error", () => {
  const e = env({ timeZone: 'Asia/Kolkata' });
  const asOf = "new Date('2026-10-22T06:30:00Z')";
  const due = (iso) => "new Date('" + iso + "T06:30:00Z')";
  assert.deepEqual(e.json(`AGEING_BUCKET([[${due('2026-10-30')}], [${due('2026-10-22')}], [${due('2026-10-21')}], [${due('2026-09-22')}], [${due('2026-09-21')}], [${due('2026-06-01')}], ['']], ${asOf})`),
    [['Current'], ['Current'], ['1-30'], ['1-30'], ['31-60'], ['90+'], ['']]);
  assert.equal(e.run(`AGEING_BUCKET(${due('2026-10-01')}, ${asOf}, '15,45')`), '16-45');
  assert.equal(e.run(`AGEING_BUCKET(${due('2026-01-01')}, ${asOf}, '15,45')`), '45+');
  // 05:00 on 21 Oct in India is 20 Oct in UTC: one day overdue there, two in UTC.
  assert.equal(e.run("AGEING_BUCKET(new Date('2026-10-20T23:30:00Z'), new Date('2026-10-22T00:30:00Z'), '1,2')"), '1-1');
  for (const bad of ['60,30', '0,30', '30.5', 'x']) assert.throws(() => e.run(`AGEING_BUCKET(${due('2026-10-01')}, ${asOf}, '${bad}')`), /increasing order/, bad);
});

test('INVOICE_NUMBER, IS_DUPLICATE, CLEAN_TEXT, EMAIL_OK: range in, same shape out', () => {
  const e = env();
  assert.deepEqual(e.json("INVOICE_NUMBER([[42], [1234567], [''], [0], [2.5]])"), [['INV-000042'], ['INV-1234567'], [''], [''], ['']]);
  assert.equal(e.run("INVOICE_NUMBER(7, 'SO/2026-', 3)"), 'SO/2026-007');
  assert.throws(() => e.run("INVOICE_NUMBER(7, '=HACK()')"), /prefix/);
  assert.throws(() => e.run("INVOICE_NUMBER(7, 'INV-', 20)"), /width/);
  assert.deepEqual(e.json("IS_DUPLICATE([['Asha Rao'], ['  asha   rao '], [''], ['Ravi'], [''], ['RAVI']])"), [[false], [true], [false], [false], [false], [true]]);
  assert.deepEqual(e.json("IS_DUPLICATE('x')"), [[false]]);
  const messy = JSON.stringify([['  Asha \t\n Rao '], ['a\u200bb\u0007c'], [42]]);
  assert.deepEqual(e.json(`CLEAN_TEXT(${messy})`), [['Asha Rao'], ['abc'], [42]]);
  assert.deepEqual(e.json("EMAIL_OK([['asha@example.com'], ['asha@example'], ['a b@example.com'], ['a@b.co, c@d.co'], ['']])"), [[true], [false], [false], [false], ['']]);
});

test('macros: manifest names no-argument functions with unique documented shortcuts', () => {
  const e = loadGs([...BACKEND_FILES, MACROS]);
  const macros = MANIFEST.sheets.macros;
  assert.ok(macros.length && macros.filter(m => m.defaultShortcut).length <= 10, 'at most ten shortcuts');
  const shortcuts = macros.map(m => m.defaultShortcut).filter(Boolean);
  assert.equal(new Set(shortcuts).size, shortcuts.length, 'shortcuts are unique');
  for (const m of macros) {
    assert.ok(m.menuName && m.functionName);
    assert.equal(e.run('typeof ' + m.functionName), 'function', m.functionName);
    assert.equal(e.run(m.functionName + '.length'), 0, m.functionName + ' takes no arguments');
    if (m.defaultShortcut) assert.match(m.defaultShortcut, /^Ctrl\+Alt\+Shift\+\d$/);
  }
});

test('macros: header style; trimming works on ordinary sheets and refuses the app\'s tables', () => {
  const e = loadGs([...BACKEND_FILES, MACROS]);
  e.run('setupDatabase()');
  e.run(`{ const s = SpreadsheetApp.getActiveSpreadsheet().insertSheet('Notes');
         s.getRange(1, 1, 2, 2).setValues([['  Name ', 'City'], ['Asha \t Rao', '=A2']]);
         SpreadsheetApp.getActiveSpreadsheet().select_('Notes', 1, 1, 2, 2); }`);
  e.run('macroHeaderStyle(); macroTrimSelection(); macroFitColumns(); macroFreezeFirstColumn()');
  assert.equal(e.run("SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Notes').frozen"), 1);
  assert.equal(e.run("SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Notes').frozenColumns"), 1);
  assert.equal(e.run("JSON.stringify(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Notes').autoResized)"), JSON.stringify({ start: 1, n: 2 }));
  assert.equal(e.run("SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Notes').fontWeights[0].w"), 'bold');
  assert.equal(e.run("JSON.stringify(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Notes').getRange(1, 1, 2, 1).getValues())"), JSON.stringify([['Name'], ['Asha Rao']]));
  assert.equal(e.run("SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Notes').getRange(2, 2).getFormulas()[0][0]"), '=A2', 'formulas untouched');

  for (const table of ['Customers', '_Logs']) {
    e.run(`{ const t = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('${table}');
           t.getRange(5, 2).setValue('  padded  ');
           SpreadsheetApp.getActiveSpreadsheet().select_('${table}', 5, 2);
           macroTrimSelection(); }`);
    assert.equal(e.run(`SpreadsheetApp.getActiveSpreadsheet().getSheetByName('${table}').getRange(5, 2).getValue()`), '  padded  ', table + ' is changed only through the app');
  }
});

test('the sheet templates add no global name that another template file also declares', () => {
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(d => d.isDirectory() ? walk(dir + '/' + d.name) : d.name.endsWith('.gs') ? [dir + '/' + d.name] : []);
  const names = (file) => [...fs.readFileSync(path.join(ROOT, file), 'utf8').matchAll(/^(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
  const others = walk('templates').filter(f => f !== CF && f !== MACROS);
  const taken = new Set(others.flatMap(names));
  for (const f of [CF, MACROS]) assert.deepEqual(names(f).filter(n => taken.has(n)), [], f);
});
