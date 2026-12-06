// In-memory fakes of the Apps Script services used by templates/.
// They model documented behaviour that the templates depend on (2-D ranges,
// '=' strings become formulas, leading apostrophe stores text, re-entrant
// tryLock, CacheService limits, everyMinutes allowed values, no request
// headers in doPost). They are NOT Apps Script: passing here means the logic
// is consistent with these models, not that it runs unchanged in production.
import crypto from 'node:crypto';

// ------------------------------------------------------------------ Sheets
class Cell {
  constructor() { this.v = ''; this.f = ''; }
}

function storeValue(cell, value) {
  if (typeof value === 'string' && value.startsWith("'")) { cell.v = value.slice(1); cell.f = ''; return; }
  if (typeof value === 'string' && value.startsWith('=')) { cell.f = value; cell.v = '#FORMULA'; return; }
  cell.f = '';
  cell.v = value === undefined || value === null ? '' : value instanceof Date ? new Date(value.getTime()) : value;
}

function readValue(cell) {
  if (cell.v instanceof Date) return new Date(cell.v.getTime());
  return cell.v;
}

class FakeRange {
  constructor(sheet, row, col, numRows, numCols) {
    if (row < 1 || col < 1 || numRows < 1 || numCols < 1) {
      throw new Error(`The coordinates of the range are outside the dimensions of the sheet. (${row},${col},${numRows},${numCols})`);
    }
    Object.assign(this, { sheet, row, col, numRows, numCols });
    sheet.ss.stats.ranges++;
  }
  cell_(r, c) { return this.sheet.cell_(this.row + r, this.col + c); }
  getValues() {
    this.sheet.ss.stats.reads++;
    const out = [];
    for (let r = 0; r < this.numRows; r++) {
      const row = [];
      for (let c = 0; c < this.numCols; c++) row.push(readValue(this.sheet.peek_(this.row + r, this.col + c)));
      out.push(row);
    }
    return out;
  }
  getDisplayValues() { return this.getValues().map(r => r.map(v => (v instanceof Date ? v.toISOString() : String(v)))); }
  getFormulas() {
    this.sheet.ss.stats.reads++;
    const out = [];
    for (let r = 0; r < this.numRows; r++) {
      const row = [];
      for (let c = 0; c < this.numCols; c++) row.push(this.sheet.peek_(this.row + r, this.col + c).f);
      out.push(row);
    }
    return out;
  }
  getValue() { return this.getValues()[0][0]; }
  setValues(values) {
    if (!Array.isArray(values) || values.length !== this.numRows) {
      throw new Error(`The number of rows in the data does not match the number of rows in the range. The data has ${values && values.length} but the range has ${this.numRows}.`);
    }
    values.forEach((row, r) => {
      if (!Array.isArray(row) || row.length !== this.numCols) {
        throw new Error(`The number of columns in the data does not match the number of columns in the range. The data has ${row && row.length} but the range has ${this.numCols}.`);
      }
      row.forEach((v, c) => {
        if (typeof v === 'function' || (v && typeof v === 'object' && !(v instanceof Date))) throw new Error('Cannot convert object to cell value');
        storeValue(this.cell_(r, c), v);
      });
    });
    this.sheet.ss.stats.writes++;
    return this;
  }
  setValue(v) { return this.setValues([[v]]); }
  clearContent() {
    for (let r = 0; r < this.numRows; r++) for (let c = 0; c < this.numCols; c++) storeValue(this.cell_(r, c), '');
    this.sheet.ss.stats.writes++;
    return this;
  }
  setNumberFormat(f) { this.sheet.formats.push({ row: this.row, col: this.col, f }); return this; }
  setFontWeight(w) { this.sheet.fontWeights.push({ row: this.row, col: this.col, numCols: this.numCols, w }); return this; }
  /** Range reference: trims leading/trailing whitespace and reduces inner runs to one space; formulas untouched. */
  trimWhitespace() {
    for (let r = 0; r < this.numRows; r++) for (let c = 0; c < this.numCols; c++) {
      const cell = this.cell_(r, c);
      if (!cell.f && typeof cell.v === 'string') cell.v = cell.v.trim().replace(/\s+/g, ' ');
    }
    this.sheet.ss.stats.writes++;
    return this;
  }
  setFontColor() { return this; }
  setWrap() { return this; }
  setBackground() { return this; }
  createPivotTable(anchorCell) {
    const pt = new FakePivotTable(this, anchorCell);
    const targetSheet = (anchorCell && anchorCell.getSheet) ? anchorCell.getSheet() : this.sheet;
    targetSheet.pivotTables.push(pt);
    return pt;
  }
  setDataValidation(rule) { this.sheet.validations.push({ row: this.row, col: this.col, rule }); return this; }
  getSheet() { return this.sheet; }
  getRow() { return this.row; }
  getColumn() { return this.col; }
  getNumRows() { return this.numRows; }
  getNumColumns() { return this.numCols; }
}

class FakeSheet {
  constructor(ss, name) {
    this.ss = ss; this.name = name; this.rows = []; this.frozen = 0; this.formats = []; this.fontWeights = []; this.validations = []; this.charts = []; this.conditionalFormatRules = []; this.slicers = []; this.pivotTables = [];
  }
  getName() { return this.name; }
  setName(name) { this.name = name; return this; }
  copyTo(targetSpreadsheet) {
    const copyName = 'Copy of ' + this.name;
    const copied = targetSpreadsheet.insertSheet(copyName);
    this.rows.forEach(r => {
      copied.appendRow(r.map(c => readValue(c)));
    });
    return copied;
  }
  cell_(r, c) {
    while (this.rows.length < r) this.rows.push([]);
    const row = this.rows[r - 1];
    while (row.length < c) row.push(new Cell());
    return row[c - 1];
  }
  peek_(r, c) {
    const row = this.rows[r - 1];
    return (row && row[c - 1]) || new Cell();
  }
  hasContent_(cell) { return cell.f !== '' || (cell.v !== '' && cell.v !== null && cell.v !== undefined); }
  getLastRow() {
    for (let r = this.rows.length; r >= 1; r--) if (this.rows[r - 1].some(c => this.hasContent_(c))) return r;
    return 0;
  }
  getLastColumn() {
    let max = 0;
    this.rows.forEach(row => row.forEach((c, i) => { if (this.hasContent_(c)) max = Math.max(max, i + 1); }));
    return max;
  }
  getMaxRows() { return Math.max(1000, this.rows.length); }
  getMaxColumns() { return Math.max(26, this.getLastColumn()); }
  getRange(row, col, numRows = 1, numCols = 1) {
    if (typeof row === 'string') throw new Error('A1 notation not supported by the fake');
    return new FakeRange(this, row, col, numRows, numCols);
  }
  getDataRange() { return new FakeRange(this, 1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1)); }
  appendRow(values) {
    const r = this.getLastRow() + 1;
    values.forEach((v, i) => storeValue(this.cell_(r, i + 1), v));
    this.ss.stats.appends++;
    return this;
  }
  deleteRow(r) { this.rows.splice(r - 1, 1); this.ss.stats.writes++; return this; }
  deleteRows(start, n) { this.rows.splice(start - 1, n); this.ss.stats.writes++; return this; }
  setFrozenRows(n) { this.frozen = n; return this; }
  setColumnWidth(col, width) { (this.columnWidths = this.columnWidths || {})[col] = width; return this; }
  setFrozenColumns(n) { this.frozenColumns = n; return this; }
  autoResizeColumns(start, n) { this.autoResized = { start, n }; return this; }
  getCharts() { return this.charts.slice(); }
  insertChart(chart) { this.charts.push(chart); return this; }
  newChart() { return new FakeChartBuilder(this); }
  getConditionalFormatRules() { return this.conditionalFormatRules.slice(); }
  setConditionalFormatRules(rules) { this.conditionalFormatRules = rules.slice(); return this; }
  insertSlicer(range, row, col) {
    const s = new FakeSlicer(range, row, col);
    this.slicers.push(s);
    return s;
  }
  getSlicers() { return this.slicers.slice(); }
  getPivotTables() { return this.pivotTables.slice(); }
  // Test helpers
  toObjects() {
    const v = this.getDataRange().getValues();
    const h = v[0];
    return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
  }
}

class FakeChartBuilder {
  constructor(sheet) {
    this.sheet = sheet;
    this.chartType = 'COLUMN';
    this.ranges = [];
    this.options = {};
    this.position = { row: 1, col: 1, offsetX: 0, offsetY: 0 };
  }
  setChartType(type) { this.chartType = type; return this; }
  addRange(range) { this.ranges.push(range); return this; }
  setPosition(row, col, offsetX, offsetY) { this.position = { row, col, offsetX, offsetY }; return this; }
  setOption(key, val) { this.options[key] = val; return this; }
  build() {
    return new FakeChart(this.chartType, this.ranges, this.options, this.position);
  }
}

class FakeChart {
  constructor(chartType, ranges, options, position) {
    this.chartType = chartType;
    this.ranges = ranges;
    this.options = options;
    this.position = position;
  }
  getChartType() { return this.chartType; }
  getOptions() { return this.options; }
  getPosition() { return this.position; }
}

class FakePivotTable {
  constructor(sourceRange, anchorCell) {
    this.sourceRange = sourceRange;
    this.anchorCell = anchorCell;
    this.rowGroups = [];
    this.columnGroups = [];
    this.values = [];
    this.filters = [];
  }
  addRowGroup(col) {
    const group = { col, totals: true, sortAsc: true, showTotals(s) { this.totals = s; return this; }, sortAscending() { this.sortAsc = true; return this; }, sortDescending() { this.sortAsc = false; return this; } };
    this.rowGroups.push(group);
    return group;
  }
  addColumnGroup(col) {
    const group = { col, totals: true, showTotals(s) { this.totals = s; return this; } };
    this.columnGroups.push(group);
    return group;
  }
  addPivotValue(col, func) {
    const val = { col, func, displayName: '' };
    this.values.push(val);
    return { setDisplayName(n) { val.displayName = n; return this; } };
  }
  addFilter(col, criteria) {
    const f = { col, criteria };
    this.filters.push(f);
    return f;
  }
}

class FakeSlicer {
  constructor(range, anchorRow, anchorCol) {
    this.range = range;
    this.anchorRow = anchorRow;
    this.anchorCol = anchorCol;
    this.title = '';
  }
  setTitle(t) { this.title = t; return this; }
  getTitle() { return this.title; }
}

class FakeConditionalFormatRuleBuilder {
  constructor() {
    this.ranges = [];
    this.min = null;
    this.mid = null;
    this.max = null;
  }
  setRanges(ranges) { this.ranges = ranges; return this; }
  setGradientMinpoint(color) { this.min = color; return this; }
  setGradientMidpointWithValue(color, type, val) { this.mid = { color, type, val }; return this; }
  setGradientMaxpoint(color) { this.max = color; return this; }
  build() {
    return { ranges: this.ranges, min: this.min, mid: this.mid, max: this.max };
  }
}

class FakeSpreadsheet {
  constructor(id = 'fake-ss') {
    this.id = id; this.sheets = new Map(); this.stats = { reads: 0, writes: 0, appends: 0, ranges: 0, flushes: 0 };
  }
  getId() { return this.id; }
  getSheetByName(n) { return this.sheets.get(n) || null; }
  insertSheet(n) {
    if (this.sheets.has(n)) throw new Error(`A sheet with the name "${n}" already exists.`);
    const s = new FakeSheet(this, n); this.sheets.set(n, s); return s;
  }
  getSheets() { return [...this.sheets.values()]; }
  toast() {}
  /** The user's selection (bound-script sidebar/dialog context). Set with select_(). */
  getActiveRange() { return this.activeRange || null; }
  /** The sheet of the selection, else the first sheet. */
  getActiveSheet() { return this.activeRange ? this.activeRange.getSheet() : (this.getSheets()[0] || null); }
  /** The spreadsheet's own time zone (File → Settings); the environment sets it from options.timeZone. */
  getSpreadsheetTimeZone() { return this.timeZone_ || 'Etc/UTC'; }
  // Test helper: simulate the user selecting a cell or a block of cells.
  select_(sheetName, row, col = 1, numRows = 1, numCols = 1) {
    const s = this.getSheetByName(sheetName);
    this.activeRange = s ? new FakeRange(s, row, col, numRows, numCols) : null;
    return this.activeRange;
  }
}

/** Apps Script Byte[] (signed numbers, possibly from another VM realm) → Buffer; strings pass through. */
function bytesOrString(v) {
  return Array.isArray(v) ? Buffer.from(v.map(b => b & 0xff)) : v;
}

function validationBuilder() {
  const rule = {};
  const b = {
    requireValueInList(list, show) { rule.list = list; rule.show = show; return b; },
    requireCheckbox() { rule.checkbox = true; return b; },
    setAllowInvalid(x) { rule.allowInvalid = x; return b; },
    build() { return rule; }
  };
  return b;
}

// ---------------------------------------------------------- date helpers
function tzParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    second: '2-digit', hourCycle: 'h23', weekday: 'short'
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]));
  return parts;
}

function formatDate(date, timeZone, pattern) {
  if (!(date instanceof Date) || isNaN(date)) throw new Error('Invalid argument: date');
  const p = tzParts(date, timeZone);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const H = parseInt(p.hour, 10);
  const tokens = {
    yyyy: p.year, MMM: months[parseInt(p.month, 10) - 1], MM: p.month, dd: p.day, HH: p.hour.padStart(2, '0'),
    mm: p.minute, ss: p.second, EEE: p.weekday, h: String(H % 12 === 0 ? 12 : H % 12), a: H < 12 ? 'AM' : 'PM'
  };
  let out = '';
  for (let i = 0; i < pattern.length;) {
    if (pattern[i] === "'") { const j = pattern.indexOf("'", i + 1); out += pattern.slice(i + 1, j); i = j + 1; continue; }
    const tok = ['yyyy', 'MMM', 'MM', 'dd', 'HH', 'mm', 'ss', 'EEE', 'h', 'a'].find(t => pattern.startsWith(t, i));
    if (tok) { out += tokens[tok]; i += tok.length; } else { out += pattern[i]; i++; }
  }
  return out;
}

function zonedToUtc(y, mo, d, h, mi, s, timeZone) {
  let guess = Date.UTC(y, mo - 1, d, h, mi, s);
  for (let k = 0; k < 2; k++) {
    const p = tzParts(new Date(guess), timeZone);
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    guess += Date.UTC(y, mo - 1, d, h, mi, s) - asUtc;
  }
  return new Date(guess);
}

function parseDate(text, timeZone, pattern) {
  const map = { 'yyyy-MM-dd': /^(\d{4})-(\d{2})-(\d{2})$/, "yyyy-MM-dd'T'HH:mm": /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/, 'yyyy-MM-dd HH:mm:ss': /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/ };
  const re = map[pattern];
  if (!re) throw new Error('Fake parseDate: unsupported pattern ' + pattern);
  const m = re.exec(text);
  if (!m) throw new Error('Unparseable date: "' + text + '"');
  return zonedToUtc(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), timeZone);
}

// --------------------------------------------------------- environment
/**
 * AddOnsResponseService — only the builders and methods on its reference pages that the kit uses
 * (Workspace Studio steps: VariableData, ReturnOutputVariablesAction, ReturnElementErrorAction,
 * WorkflowTextFormat, TextFormatElement, HostAppAction, RenderActionBuilder; checked 2026-10-22).
 * The objects record what was set so tests can inspect the response; anything else is undefined.
 */
function addOnsResponseService() {
  const VARIABLE_METHODS = ['addBooleanValue', 'addEmailAddress', 'addFloatValue', 'addGoogleUser', 'addIntegerValue', 'addResourceReference', 'addStringValue', 'addTimestampValue'];
  return {
    newVariableData() {
      const o = { kind: 'VariableData', values: [] };
      VARIABLE_METHODS.forEach(m => { o[m] = (v) => { o.values.push({ type: m.slice(3), value: v }); return o; }; });
      return o;
    },
    newReturnOutputVariablesAction() {
      const o = { kind: 'ReturnOutputVariablesAction', variables: {}, log: null };
      o.addVariableData = (key, value) => { o.variables[key] = value; return o; };
      o.setVariableDataMap = (map) => { Object.assign(o.variables, map); return o; };
      o.setLog = (log) => { o.log = log; return o; };
      return o;
    },
    newReturnElementErrorAction() {
      const o = { kind: 'ReturnElementErrorAction', log: null, actionability: null, retryability: null };
      o.setErrorLog = (log) => { o.log = log; return o; };
      o.setErrorActionability = (a) => { o.actionability = a; return o; };
      o.setErrorRetryability = (r) => { o.retryability = r; return o; };
      return o;
    },
    newWorkflowTextFormat() {
      const o = { kind: 'WorkflowTextFormat', elements: [] };
      o.addTextFormatElement = (e) => { o.elements.push(e); return o; };
      return o;
    },
    newTextFormatElement() {
      const o = { kind: 'TextFormatElement', text: '' };
      o.setText = (t) => { o.text = String(t); return o; };
      return o;
    },
    newHostAppAction() {
      const o = { kind: 'HostAppAction', workflowAction: null };
      o.setWorkflowAction = (a) => { o.workflowAction = a; return o; };
      return o;
    },
    newRenderActionBuilder() {
      const b = { hostAppAction: null };
      b.setHostAppAction = (h) => { b.hostAppAction = h; return b; };
      b.build = () => ({ kind: 'RenderAction', hostAppAction: b.hostAppAction });
      return b;
    },
    ErrorActionability: { ACTIONABLE: 'ACTIONABLE', NOT_ACTIONABLE: 'NOT_ACTIONABLE' },
    ErrorRetryability: { RETRYABLE: 'RETRYABLE', NOT_RETRYABLE: 'NOT_RETRYABLE' }
  };
}

/**
 * CardService — only the builders and methods confirmed on its reference pages that the kit uses
 * (link previews: CardBuilder, CardHeader, CardSection, DecoratedText; checked 2026-10-22;
 * Studio starters: SelectionInput, SelectionInputType.DROPDOWN, TextParagraph, CardSection.setHeader; 2026-10-23).
 * build() returns a plain record of what was set; a header without a title fails, as the
 * reference marks CardHeader.setTitle "Required". Anything else is undefined.
 */
function cardService() {
  const widget = (kind, methods) => {
    const o = { kind };
    methods.forEach(([m, key]) => { o[m] = (v) => { o[key] = String(v); return o; }; });
    return o;
  };
  return {
    newCardBuilder() {
      const b = { header: null, sections: [] };
      b.setHeader = (h) => { b.header = h; return b; };
      b.addSection = (s) => { if (b.sections.length >= 100) throw new Error("You can't add more than 100 sections to a card."); b.sections.push(s); return b; };
      b.build = () => {
        if (b.header && !b.header.title) throw new Error("CardHeader: title is required.");
        return { kind: "Card", header: b.header, sections: b.sections };
      };
      return b;
    },
    newCardHeader: () => widget("CardHeader", [["setTitle", "title"], ["setSubtitle", "subtitle"]]),
    newCardSection() {
      const o = { kind: "CardSection", widgets: [] };
      o.setHeader = (h) => { o.header = String(h); return o; };
      o.addWidget = (w) => { o.widgets.push(w); return o; };
      return o;
    },
    newDecoratedText: () => widget("DecoratedText", [["setTopLabel", "topLabel"], ["setText", "text"]]),
    newTextParagraph: () => widget("TextParagraph", [["setText", "text"]]),
    newSelectionInput() {
      const o = widget("SelectionInput", [["setFieldName", "fieldName"], ["setTitle", "title"]]);
      o.items = [];
      o.setType = (t) => { o.type = t; return o; };
      o.addItem = (text, value, selected) => { o.items.push({ text: String(text), value: String(value), selected: !!selected }); return o; };
      return o;
    },
    SelectionInputType: { DROPDOWN: "DROPDOWN" }
  };
}

/**
 * DataStudioApp — only the error builder from the Looker Studio connector error-handling page
 * (createCommunityConnector().newUserError().setText().setDebugText().throwException(); checked
 * 2026-10-22). throwException() throws an Error whose message is the user-facing text.
 */
function dataStudioApp() {
  return {
    createCommunityConnector() {
      return {
        newUserError() {
          const o = { text: '', debugText: '' };
          o.setText = (s) => { o.text = String(s); return o; };
          o.setDebugText = (s) => { o.debugText = String(s); return o; };
          o.throwException = () => { const e = new Error(o.text); e.userError = true; e.debugText = o.debugText; throw e; };
          return o;
        }
      };
    }
  };
}

export function createGasEnvironment(options = {}) {
  const state = {
    timeZone: options.timeZone || 'Asia/Kolkata',
    activeUser: options.activeUser === undefined ? 'owner@example.com' : options.activeUser,
    // The account the script runs as (string or function). User Properties and getProjectTriggers()
    // are per user in Apps Script (ScriptApp reference: "current project and current user").
    effectiveUser: options.effectiveUser || 'owner@example.com',
    userPropsByUser: new Map(),
    spreadsheet: new FakeSpreadsheet(),
    spreadsheetsById: {},
    // A standalone script has no container: getActiveSpreadsheet() is null (SpreadsheetApp reference).
    noContainer: !!options.noContainer,
    // Ids openById refuses, as Google does for a file the running account cannot open.
    refusedSpreadsheetIds: new Set(options.refusedSpreadsheetIds || []),
    scriptId: options.scriptId || 'fake-script-id',
    createFakeSpreadsheet: () => new FakeSpreadsheet(),
    scriptProps: new Map(),
    userProps: new Map(),
    cache: new Map(),
    lockHeld: false,
    lockContention: false, // true → tryLock returns false, waitLock throws
    lockAcquisitions: 0,
    sleptMs: 0,
    fetchCalls: [],
    fetchResponder: () => ({ status: 200, body: '{}' }),
    triggers: [],
    nextTriggerId: 1,
    mail: [],
    mailQuota: 100,
    calendarEvents: [],
    gmailThreads: [],
    gmailLabels: [],
    forms: [],
    logs: [],
    flushes: 0
  };
  state.spreadsheet.timeZone_ = state.timeZone;

  // Script (and document) properties share one store; user properties have their own, as in Apps Script.
  const propertyStore = (map) => {
    const store = {
      getProperty: k => (map.has(k) ? map.get(k) : null),
      setProperty(k, v) {
        const s = String(v);
        if (s.length > 9 * 1024) throw new Error('Argument too large: value');
        map.set(k, s); return store;
      },
      deleteProperty(k) { map.delete(k); return store; },
      getProperties: () => Object.fromEntries(map),
      setProperties(obj) { Object.entries(obj).forEach(([k, v]) => store.setProperty(k, v)); return store; }
    };
    return store;
  };
  const props = propertyStore(state.scriptProps);
  const effectiveEmail = () => String((typeof state.effectiveUser === 'function' ? state.effectiveUser() : state.effectiveUser) || '');
  // One User Properties store per effective user; the default user's store is state.userProps.
  const userProps = () => {
    const who = effectiveEmail();
    if (!state.userPropsByUser.has(who)) state.userPropsByUser.set(who, who === 'owner@example.com' ? state.userProps : new Map());
    return propertyStore(state.userPropsByUser.get(who));
  };

  const cache = {
    get: k => { const e = state.cache.get(k); return e ? e.v : null; },
    put(k, v, ttl = 600) {
      if (String(k).length > 250) throw new Error('Cache key too long');
      if (String(v).length > 100 * 1024) throw new Error('Argument too large: value');
      if (ttl < 1 || ttl > 21600) throw new Error('Invalid expiration');
      state.cache.set(k, { v: String(v), ttl });
    },
    remove: k => { state.cache.delete(k); },
    getAll: keys => Object.fromEntries(keys.filter(k => state.cache.has(k)).map(k => [k, state.cache.get(k).v])),
    putAll(obj, ttl) { Object.entries(obj).forEach(([k, v]) => cache.put(k, v, ttl)); }
  };

  const lock = {
    tryLock() {
      if (state.lockHeld) return true; // documented: no effect if already acquired
      if (state.lockContention) return false;
      state.lockHeld = true; state.lockAcquisitions++; return true;
    },
    waitLock(ms) { if (!lock.tryLock(ms)) throw new Error('Lock timeout: another process was holding the lock for too long.'); },
    releaseLock() { state.lockHeld = false; },
    hasLock: () => state.lockHeld
  };

  function triggerBuilder(handler) {
    const spec = { handler, kind: null };
    const create = () => {
      const t = {
        id: 'trig-' + state.nextTriggerId++, spec, owner: effectiveEmail(),
        getUniqueId() { return this.id; },
        getHandlerFunction: () => handler,
        getEventType: () => (spec.kind === 'clock' ? 'CLOCK' : String(spec.event || '').toUpperCase()),
        getTriggerSource: () => (spec.kind === 'clock' ? 'CLOCK' : 'SPREADSHEETS')
      };
      state.triggers.push(t);
      // 20 triggers per user per script (quotas page).
      if (state.triggers.filter(x => x.owner === t.owner).length > 20) { state.triggers.pop(); throw new Error('This script has too many triggers. Triggers must be deleted from the script before more can be added.'); }
      return t;
    };
    const clock = {
      everyMinutes(n) { if (![1, 5, 10, 15, 30].includes(n)) throw new Error('Invalid argument: minutes. Must be 1, 5, 10, 15 or 30'); spec.everyMinutes = n; return clock; },
      everyHours(n) { spec.everyHours = n; return clock; },
      everyDays(n) { spec.everyDays = n; return clock; },
      everyWeeks(n) { spec.everyWeeks = n; return clock; },
      atHour(h) { spec.atHour = h; return clock; },
      nearMinute(m) { spec.nearMinute = m; return clock; },
      onWeekDay(d) { if (!d) throw new Error('Invalid argument: day'); spec.weekDay = d; return clock; },
      inTimezone(z) { spec.tz = z; return clock; },
      after(ms) { spec.after = ms; return clock; },
      at(date) { spec.at = date; return clock; },
      create
    };
    return {
      timeBased() { spec.kind = 'clock'; return clock; },
      forSpreadsheet() {
        spec.kind = 'spreadsheet';
        const ev = {};
        ['onEdit', 'onChange', 'onOpen', 'onFormSubmit'].forEach(name => { ev[name] = () => { spec.event = name; return { create }; }; });
        return ev;
      },
      forForm() { spec.kind = 'form'; return { onFormSubmit: () => { spec.event = 'onFormSubmit'; return { create }; } }; }
    };
  }

  function outputObject(content) {
    const o = {
      content, mime: 'TEXT', title: '', meta: {}, width: null, height: null, xfo: null, favicon: null,
      setMimeType(m) { o.mime = m; return o; }, getContent: () => o.content, setTitle(t) { o.title = t; return o; },
      setFaviconUrl(u) { o.favicon = u; return o; },
      addMetaTag(n, c) { o.meta[n] = c; return o; }, setXFrameOptionsMode(m) { o.xfo = m; return o; },
      setWidth(w) { o.width = w; return o; }, setHeight(h) { o.height = h; return o; }, setSandboxMode() { return o; },
      getAs(type) { let bName = 'document.pdf'; return { contentType: type, getContentType: () => type, getBytes: () => Buffer.from(o.content || ''), getDataAsString: () => o.content, setName(n) { bName = n; return this; }, getName: () => bName }; }
    };
    return o;
  }

  state.driveFolders = new Map([['uploads', { id: 'uploads', files: [] }], ['elsewhere', { id: 'elsewhere', files: [] }]]);
  state.driveFiles = new Map();
  const iter = list => { let i = 0; return { hasNext: () => i < list.length, next: () => list[i++] }; };
  function fileObj(f) {
    return {
      getId: () => f.id, getName: () => f.name, getMimeType: () => f.mime, getSize: () => f.bytes.length,
      getUrl: () => 'https://drive.google.com/file/d/' + f.id + '/view', getDateCreated: () => f.created,
      setDescription: d => { f.description = d; }, isTrashed: () => f.trashed, setTrashed: v => { f.trashed = !!v; },
      getParents: () => iter(f.parents.map(id => ({ getId: () => id }))),
      getBlob: () => globals.Utilities.newBlob(f.bytes || [], f.mime, f.name),
      // DriveApp.Access / Permission rules from the reference pages (checked 2026-10-22): admins can turn off
      // ANYONE and ANYONE_WITH_LINK (then setSharing throws; state.driveLinkSharingBlocked = true models it);
      // NONE only with ANYONE; OWNER, ORGANIZER and FILE_ORGANIZER can't be passed.
      setSharing(access, permission) {
        if (['OWNER', 'ORGANIZER', 'FILE_ORGANIZER'].includes(permission) || (permission === 'NONE' && access !== 'ANYONE')) throw new Error('Invalid argument: permissionType');
        if (state.driveLinkSharingBlocked && (access === 'ANYONE' || access === 'ANYONE_WITH_LINK')) throw new Error('Sharing failed: your domain does not allow sharing with anyone with the link.');
        f.access = access; f.permission = permission;
        return this;
      },
      getSharingAccess: () => f.access || 'PRIVATE',
      getSharingPermission: () => f.permission || 'NONE',
      makeCopy: (name, folder) => {
        const copy = { id: 'file' + (state.driveFiles.size + 1), name, mime: f.mime, bytes: [...(f.bytes || [])], parents: [folder ? folder.getId() : (f.parents && f.parents[0]) || 'uploads'], trashed: false, created: new Date(), description: '' };
        state.driveFiles.set(copy.id, copy);
        if (folder && folder.files) folder.files.push(copy.id);
        return fileObj(copy);
      },
      getAs: (mime) => ({
        getName: () => f.name,
        getContentType: () => mime,
        getBytes: () => f.bytes || [],
        setName: n => ({ name: n, type: mime, data: f.bytes || [] })
      })
    };
  }
  function folderObj(folder) {
    return {
      getId: () => folder.id,
      createFile(blob) {
        const name = (blob && blob.getName) ? blob.getName() : (blob && blob.name);
        const mime = (blob && blob.getContentType) ? blob.getContentType() : (blob && blob.type);
        const bytes = (blob && blob.getBytes) ? blob.getBytes() : (blob && blob.data);
        const f = { id: 'file' + (state.driveFiles.size + 1), name, mime, bytes, parents: [folder.id], trashed: false, created: new Date(), description: '' };
        state.driveFiles.set(f.id, f);
        folder.files.push(f.id);
        return fileObj(f);
      },
      getFiles: () => iter(folder.files.map(id => fileObj(state.driveFiles.get(id))))
    };
  }

  const calendar = {
    getId: () => 'primary',
    getEvents: (start, end) => state.calendarEvents.filter(e => e.start < end && e.end > start).map(wrapEvent),
    getEventById: (id) => { const ev = state.calendarEvents.find(e => e.id === id); return ev ? wrapEvent(ev) : null; },
    createEvent(title, start, end, opts) {
      const ev = { id: 'evt-' + (state.calendarEvents.length + 1) + '@google.com', title, start: new Date(start), end: new Date(end), opts };
      state.calendarEvents.push(ev);
      return wrapEvent(ev);
    }
  };
  function wrapEvent(ev) {
    return {
      getId: () => ev.id, getTitle: () => ev.title, getStartTime: () => new Date(ev.start), getEndTime: () => new Date(ev.end),
      deleteEvent: () => { state.calendarEvents = state.calendarEvents.filter(e => e !== ev); }
    };
  }

  const gmail = {
    getThreadById: (id) => {
      const found = state.gmailThreads.find(t => t.id === id);
      if (!found) return null;
      return wrapThread(found);
    },
    getUserLabelByName: (name) => {
      const l = state.gmailLabels ? state.gmailLabels.find(x => x.name === name) : null;
      return l ? { getName: () => l.name } : null;
    },
    createLabel: (name) => {
      if (!state.gmailLabels) state.gmailLabels = [];
      const l = { name };
      state.gmailLabels.push(l);
      return { getName: () => l.name };
    }
  };
  function wrapThread(t) {
    return {
      getId: () => t.id,
      getFirstMessageSubject: () => t.subject || '',
      getMessages: () => (t.messages || []).map(m => ({
        getFrom: () => m.from || '',
        getPlainBody: () => m.body || ''
      })),
      addLabel: (l) => {
        t.labels = t.labels || [];
        t.labels.push(typeof l.getName === 'function' ? l.getName() : l);
      },
      markRead: () => { t.read = true; },
      reply: (body) => {
        t.replies = t.replies || [];
        t.replies.push(body);
      }
    };
  }

  const formApp = {
    create: (title) => {
      const f = {
        id: 'form-' + (state.forms.length + 1),
        title,
        description: '',
        destination: null,
        items: []
      };
      state.forms.push(f);
      const makeItem = (type) => ({
        type,
        title: '',
        choices: [],
        required: false,
        setTitle(t) { this.title = t; return this; },
        setChoiceValues(v) { this.choices = v; return this; },
        setRequired(r) { this.required = r; return this; }
      });
      return {
        getId: () => f.id,
        setDescription: (d) => { f.description = d; },
        setDestination: (destType, destId) => { f.destination = { type: destType, id: destId }; },
        getEditUrl: () => 'https://docs.google.com/forms/d/' + f.id + '/edit',
        getPublishedUrl: () => 'https://docs.google.com/forms/d/' + f.id + '/viewform',
        addMultipleChoiceItem: () => { const it = makeItem('multiple_choice'); f.items.push(it); return it; },
        addDateItem: () => { const it = makeItem('date'); f.items.push(it); return it; },
        addParagraphTextItem: () => { const it = makeItem('paragraph'); f.items.push(it); return it; },
        addTextItem: () => { const it = makeItem('text'); f.items.push(it); return it; }
      };
    },
    DestinationType: { SPREADSHEET: 'SPREADSHEET' }
  };

  const globals = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => (state.noContainer ? null : state.spreadsheet),
      openById: (id) => {
        if (state.refusedSpreadsheetIds.has(id)) throw new Error('You do not have permission to access the requested document.');
        return (state.spreadsheetsById && state.spreadsheetsById[id]) ? state.spreadsheetsById[id] : state.spreadsheet;
      },
      flush: () => { state.flushes++; state.spreadsheet.stats.flushes++; },
      newDataValidation: validationBuilder,
      newConditionalFormatRule: () => new FakeConditionalFormatRuleBuilder(),
      ChartType: {
        COLUMN: 'COLUMN',
        BAR: 'BAR',
        LINE: 'LINE',
        PIE: 'PIE',
        AREA: 'AREA',
        SCATTER: 'SCATTER'
      },
      PivotTableSummarizeFunction: {
        SUM: 'SUM',
        COUNTA: 'COUNTA',
        COUNT: 'COUNT',
        AVERAGE: 'AVERAGE',
        MAX: 'MAX',
        MIN: 'MIN',
        PRODUCT: 'PRODUCT'
      },
      InterpolationType: {
        NUMBER: 'NUMBER',
        PERCENT: 'PERCENT',
        PERCENTILE: 'PERCENTILE',
        MIN: 'MIN',
        MAX: 'MAX'
      },
      getUi: () => {
        const menu = { addItem: () => menu, addSeparator: () => menu, addSubMenu: () => menu, addToUi: () => {} };
        return { createMenu: () => menu, showSidebar: html => { state.sidebar = html; }, showModalDialog: (html, title) => { state.dialog = { html, title }; }, alert: () => 'OK' };
      }
    },
    LockService: { getScriptLock: () => lock, getUserLock: () => lock, getDocumentLock: () => lock },
    PropertiesService: { getScriptProperties: () => props, getUserProperties: userProps, getDocumentProperties: () => props },
    CacheService: { getScriptCache: () => cache, getUserCache: () => cache, getDocumentCache: () => cache },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      sleep: ms => { state.sleptMs += ms; },
      formatDate,
      parseDate,
      // Both documented overloads: (String, String) and (Byte[], Byte[]) — Byte[] values are signed (-128…127).
      computeHmacSha256Signature: (value, key) => Array.from(crypto.createHmac('sha256', bytesOrString(key)).update(bytesOrString(value)).digest()).map(b => (b > 127 ? b - 256 : b)),
      computeDigest: (alg, value) => Array.from(crypto.createHash(String(alg).toLowerCase().replace('_', '')).update(bytesOrString(value)).digest()).map(b => (b > 127 ? b - 256 : b)),
      DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5', SHA_1: 'sha1' },
      base64Encode: v => Buffer.from(typeof v === 'string' ? v : Uint8Array.from(v.map(b => b & 0xff))).toString('base64'),
      base64Decode: s => Array.from(Buffer.from(s, 'base64')).map(b => (b > 127 ? b - 256 : b)),
      newBlob: (data, type, name) => {
        let bName = name || 'blob';
        let bType = type || 'application/octet-stream';
        return {
          data,
          name: bName,
          type: bType,
          // Byte arrays (Utilities.base64Decode output, signed like Java bytes) stay bytes; anything else is text.
          getBytes: () => (Array.isArray(data) || data instanceof Uint8Array ? Buffer.from(Array.from(data, b => b & 0xff)) : Buffer.from(String(data))),
          getDataAsString: () => String(data),
          setName(n) { this.name = n; bName = n; return this; },
          getName() { return this.name; },
          setContentType(t) { this.type = t; bType = t; return this; },
          getContentType() { return this.type; }
        };
      }
    },
    Session: {
      getScriptTimeZone: () => state.timeZone,
      getActiveUser: () => ({ getEmail: () => (typeof state.activeUser === 'function' ? state.activeUser() : state.activeUser) || '' }),
      getEffectiveUser: () => ({ getEmail: effectiveEmail })
    },
    Logger: { log: (...a) => state.logs.push(['Logger', ...a]) },
    console: {
      log: (...a) => state.logs.push(['log', ...a]), info: (...a) => state.logs.push(['info', ...a]),
      warn: (...a) => state.logs.push(['warn', ...a]), error: (...a) => state.logs.push(['error', ...a])
    },
    UrlFetchApp: {
      fetch(url, params = {}) {
        state.fetchCalls.push({ url, params });
        const r = state.fetchResponder(url, params, state.fetchCalls.length);
        if (r instanceof Error) throw r;
        const status = r.status || 200;
        if (status >= 400 && !params.muteHttpExceptions) throw new Error(`Request failed for ${url} returned code ${status}`);
        return {
          getResponseCode: () => status,
          getContentText: () => (typeof r.body === 'string' ? r.body : JSON.stringify(r.body)),
          getAllHeaders: () => r.headers || {},
          getHeaders: () => r.headers || {},
          getBlob: () => globals.Utilities.newBlob(r.body || '', r.contentType || 'application/octet-stream', 'download')
        };
      },
      fetchAll(requests) { return requests.map(req => globals.UrlFetchApp.fetch(req.url, req)); }
    },
    ContentService: { createTextOutput: text => outputObject(text), MimeType: { TEXT: 'TEXT', JSON: 'JSON', CSV: 'CSV' } },
    HtmlService: {
      // state.htmlFiles (Set of names), when set, makes missing files throw like Apps Script does.
      createTemplateFromFile: name => {
        if (state.htmlFiles && !state.htmlFiles.has(name)) throw new Error('No HTML file named ' + name + ' was found.');
        const t = { name, evaluate: () => outputObject('<template ' + name + '>') };
        state.lastTemplate = t;
        return t;
      },
      createHtmlOutputFromFile: name => outputObject('<file ' + name + '>'),
      createHtmlOutput: html => outputObject(html),
      XFrameOptionsMode: { DEFAULT: 'DEFAULT', ALLOWALL: 'ALLOWALL' }
    },
    ScriptApp: {
      newTrigger: triggerBuilder,
      getProjectTriggers: () => state.triggers.filter(t => !t.owner || t.owner === effectiveEmail()), // emulator-restored triggers have no owner
      deleteTrigger: t => { state.triggers = state.triggers.filter(x => x.id !== t.id); },
      WeekDay: { MONDAY: 'MONDAY', TUESDAY: 'TUESDAY', WEDNESDAY: 'WEDNESDAY', THURSDAY: 'THURSDAY', FRIDAY: 'FRIDAY', SATURDAY: 'SATURDAY', SUNDAY: 'SUNDAY' },
      getOAuthToken: () => 'fake-token',
      getScriptId: () => state.scriptId,
      getService: () => ({ getUrl: () => state.webAppUrl || '' })
    },
    MailApp: {
      sendEmail: (...args) => { if (state.mailQuota <= 0) throw new Error('Service invoked too many times for one day: email.'); state.mailQuota--; state.mail.push(args.length === 1 ? args[0] : { to: args[0], subject: args[1], body: args[2], ...(args[3] || {}) }); },
      getRemainingDailyQuota: () => state.mailQuota
    },
    AddOnsResponseService: addOnsResponseService(),
    CardService: cardService(),
    DataStudioApp: dataStudioApp(),
    CalendarApp: { getDefaultCalendar: () => calendar, getCalendarById: () => calendar },
    GmailApp: gmail,
    FormApp: formApp,
    MimeType: {
      PDF: 'application/pdf',
      PLAIN_TEXT: 'text/plain',
      HTML: 'text/html',
      CSV: 'text/csv',
      JSON: 'application/json'
    },
    DocumentApp: {
      openById(id) {
        if (options.documentApp && typeof options.documentApp.openById === 'function') {
          return options.documentApp.openById(id);
        }
        throw new Error('Document not found: ' + id);
      }
    },
    DriveApp: {
      Access: { ANYONE: 'ANYONE', ANYONE_WITH_LINK: 'ANYONE_WITH_LINK', DOMAIN: 'DOMAIN', DOMAIN_WITH_LINK: 'DOMAIN_WITH_LINK', PRIVATE: 'PRIVATE' },
      Permission: { VIEW: 'VIEW', EDIT: 'EDIT', COMMENT: 'COMMENT', OWNER: 'OWNER', ORGANIZER: 'ORGANIZER', FILE_ORGANIZER: 'FILE_ORGANIZER', NONE: 'NONE' },
      getFolderById(id) {
        const f = state.driveFolders.get(id);
        if (!f) throw new Error('No item with the given ID could be found, or you do not have permission to access it.');
        return folderObj(f);
      },
      getFileById(id) {
        const f = state.driveFiles.get(id);
        if (!f) throw new Error('No item with the given ID could be found, or you do not have permission to access it.');
        return fileObj(f);
      }
    },
    Buffer: undefined
  };

  return { globals, state };
}
