/**
 * In-memory fakes of the Google Apps Script services Password Locker uses. The Node tests and the local
 * preview (localindex.html) share this file, so the preview runs on exactly what the tests check.
 *
 * They follow live behaviour where it matters to the app:
 *  - Sheets coerce written and typed text like Google Sheets: "0042" and "+9198…" become numbers,
 *    "true" a boolean, and a leading apostrophe forces text and is not stored. A1 ranges, frozen rows,
 *    "can't delete every non-frozen row", a new spreadsheet starting with "Sheet1".
 *  - SpreadsheetApp.getUi() works only while a spreadsheet menu item or open trigger runs; in the web app
 *    it throws, as it does live.
 *  - Session.getActiveUser() is whatever the caller says (live, Google often shares no email at all).
 *  - Cache entries expire and have Google's size limits; there are at most 20 triggers.
 *  - Everything that lasts (sheets, Script Properties, cache, Drive files, mail, triggers) lives in one
 *    plain-JSON `state`, so the preview can save it in the browser.
 * They are fakes: they prove the app's logic and requests, not Google's servers.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PassLockerGasFakes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_TRIGGERS = 20;
  var CACHE_MAX_SECONDS = 21600;
  var CACHE_MAX_VALUE = 100 * 1024;
  var NEW_SHEET_ROWS = 1000;

  function emptyState(opts) {
    var o = opts || {};
    return {
      version: 1,
      seq: 0,
      spreadsheet: {
        id: o.spreadsheetId || 'LOCAL-SPREADSHEET',
        name: o.spreadsheetName || 'Password Locker (local preview)',
        sheets: [{ name: 'Sheet1', rows: [], frozen: 0, maxRows: NEW_SHEET_ROWS, tabColor: '' }],
        active: 'Sheet1'
      },
      props: { script: {}, user: {} },
      cache: {},
      drive: { folders: [], files: [] },
      mail: [],
      triggers: []
    };
  }

  // ---------- byte helpers (no Node Buffer, so the same code runs in the browser) ----------

  function utf8(text) {
    var s = unescape(encodeURIComponent(String(text)));
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function utf8Decode(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    try { return decodeURIComponent(escape(s)); } catch (e) { return s; }
  }
  function toU8(v) {
    if (typeof v === 'string') return utf8(v);
    if (v instanceof Uint8Array) return v;
    if (Array.isArray(v)) return Uint8Array.from(v, function (b) { return b & 0xff; });
    if (v && typeof v.getBytes === 'function') return toU8(v.getBytes());
    throw new Error('Unsupported byte input');
  }
  function signed(u8) {
    return Array.prototype.map.call(u8, function (b) { return b > 127 ? b - 256 : b; });
  }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64encode(u8) {
    var out = '';
    for (var i = 0; i < u8.length; i += 3) {
      var a = u8[i], b = u8[i + 1], c = u8[i + 2];
      out += B64.charAt(a >> 2) + B64.charAt(((a & 3) << 4) | ((b || 0) >> 4)) +
        (i + 1 < u8.length ? B64.charAt(((b & 15) << 2) | ((c || 0) >> 6)) : '=') +
        (i + 2 < u8.length ? B64.charAt(c & 63) : '=');
    }
    return out;
  }
  function b64decode(text) {
    var clean = String(text).replace(/[^A-Za-z0-9+/]/g, '');
    var out = new Uint8Array(Math.floor(clean.length * 3 / 4));
    var j = 0;
    for (var i = 0; i < clean.length; i += 4) {
      var n = (B64.indexOf(clean.charAt(i)) << 18) | (B64.indexOf(clean.charAt(i + 1)) << 12) |
        ((B64.indexOf(clean.charAt(i + 2)) & 63) << 6) | (B64.indexOf(clean.charAt(i + 3)) & 63);
      if (j < out.length) out[j++] = (n >> 16) & 0xff;
      if (j < out.length) out[j++] = (n >> 8) & 0xff;
      if (j < out.length) out[j++] = n & 0xff;
    }
    return out;
  }

  // ---------- ZIP (stored, no compression): what Utilities.zip returns, so backups can be opened ----------

  var CRC_TABLE = (function () {
    var t = [];
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    var c = 0xffffffff;
    for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function zipStore(entries) {
    var parts = [];
    var central = [];
    var offset = 0;
    var le = function (n, size) {
      var a = new Uint8Array(size);
      for (var i = 0; i < size; i++) a[i] = (n >>> (8 * i)) & 0xff;
      return a;
    };
    var cat = function (arr) {
      var len = arr.reduce(function (s, a) { return s + a.length; }, 0);
      var out = new Uint8Array(len);
      var at = 0;
      arr.forEach(function (a) { out.set(a, at); at += a.length; });
      return out;
    };
    entries.forEach(function (e) {
      var name = utf8(e.name);
      var crc = crc32(e.bytes);
      var common = cat([le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(e.bytes.length, 4), le(e.bytes.length, 4), le(name.length, 2)]);
      var local = cat([le(0x04034b50, 4), common, le(0, 2), name, e.bytes]);
      central.push(cat([le(0x02014b50, 4), le(20, 2), common, le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(offset, 4), name]));
      parts.push(local);
      offset += local.length;
    });
    var dir = cat(central);
    var end = cat([le(0x06054b50, 4), le(0, 2), le(0, 2), le(entries.length, 2), le(entries.length, 2), le(dir.length, 4), le(offset, 4), le(0, 2)]);
    return cat(parts.concat([dir, end]));
  }

  // ---------- Sheets value rules ----------

  var NUMBER_RE = /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i;

  /** A value written by code or typed by a person, stored the way Google Sheets stores it. */
  function sheetValue(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'number' || typeof v === 'boolean') return v;
    if (v instanceof Date) return v.toISOString();
    var s = String(v);
    if (s.charAt(0) === "'") return s.substring(1);
    if (s.charAt(0) === '=') return { f: s, v: formulaResult(s) };
    if (NUMBER_RE.test(s)) return Number(s);
    if (/^\s*(true|false)\s*$/i.test(s)) return /true/i.test(s);
    return s;
  }
  function formulaResult(f) {
    var m = /^=HYPERLINK\(\s*"(?:[^"]|"")*"\s*,\s*"((?:[^"]|"")*)"\s*\)$/i.exec(f);
    return m ? m[1].replace(/""/g, '"') : '';
  }
  function readValue(cell) {
    if (cell === undefined || cell === null) return '';
    if (typeof cell === 'object') return cell.v;
    return cell;
  }
  function colIndex(letters) {
    var n = 0;
    for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n;
  }
  function colLetters(n) {
    var s = '';
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }

  /** Utilities.formatDate for the patterns the app uses (yyyy MM dd HH mm ss). */
  function formatDate(date, timeZone, pattern) {
    var parts = {};
    try {
      new Intl.DateTimeFormat('en-GB', {
        timeZone: timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      }).formatToParts(date).forEach(function (p) { parts[p.type] = p.value; });
    } catch (e) {
      parts = { year: date.getUTCFullYear(), month: pad(date.getUTCMonth() + 1), day: pad(date.getUTCDate()),
        hour: pad(date.getUTCHours()), minute: pad(date.getUTCMinutes()), second: pad(date.getUTCSeconds()) };
    }
    return String(pattern).replace(/yyyy|MM|dd|HH|mm|ss/g, function (t) {
      return { yyyy: parts.year, MM: parts.month, dd: parts.day, HH: parts.hour, mm: parts.minute, ss: parts.second }[t];
    });
  }

  /**
   * opts: { state, crypto: { createHash, createHmac, randomUUID }, timeZone, activeUser(), effectiveUser(),
   *   webAppUrl, bound (default true), files: { Index: '…' }, templateGlobals(), ui: { prompt, alert, dialog },
   *   onMail(item), onLog(level, text), onTrigger(trigger) }
   */
  function createGasFakes(opts) {
    var o = opts || {};
    var state = o.state || emptyState();
    var crypto = o.crypto;
    if (!crypto) throw new Error('createGasFakes needs a crypto implementation');
    var timeZone = o.timeZone || 'Asia/Kolkata';
    var uiDepth = 0;
    var stats = { reads: 0, rowWrites: 0, written: [] };
    var ss = state.spreadsheet;

    function nextId(prefix) {
      state.seq += 1;
      return prefix + '-' + pad(state.seq, 6);
    }
    function log(level, args) {
      var text = Array.prototype.map.call(args, function (a) {
        if (typeof a === 'string') return a;
        if (a instanceof Error) return a.message;
        try { return JSON.stringify(a); } catch (e) { return String(a); }
      }).join(' ');
      if (o.onLog) o.onLog(level, text);
    }

    // ----- Spreadsheet -----

    function sheetData(name) {
      return ss.sheets.filter(function (s) { return s.name === name; })[0] || null;
    }
    function lastRow(d) {
      for (var r = d.rows.length - 1; r >= 0; r--) {
        var row = d.rows[r] || [];
        for (var c = 0; c < row.length; c++) if (readValue(row[c]) !== '') return r + 1;
      }
      return 0;
    }
    function lastCol(d) {
      var max = 0;
      d.rows.forEach(function (row) {
        for (var c = (row || []).length - 1; c >= 0; c--) {
          if (readValue(row[c]) !== '') { max = Math.max(max, c + 1); break; }
        }
      });
      return max;
    }

    function makeRange(d, row, col, numRows, numCols) {
      if (row < 1 || col < 1 || numRows < 1 || numCols < 1) throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
      var range = {
        getRow: function () { return row; },
        getColumn: function () { return col; },
        getNumRows: function () { return numRows; },
        getNumColumns: function () { return numCols; },
        getA1Notation: function () {
          var a = colLetters(col) + row;
          return numRows === 1 && numCols === 1 ? a : a + ':' + colLetters(col + numCols - 1) + (row + numRows - 1);
        },
        getValues: function () {
          stats.reads++;
          var out = [];
          for (var r = 0; r < numRows; r++) {
            var src = d.rows[row - 1 + r] || [];
            var line = [];
            for (var c = 0; c < numCols; c++) line.push(readValue(src[col - 1 + c]));
            out.push(line);
          }
          return out;
        },
        getValue: function () { return readValue((d.rows[row - 1] || [])[col - 1]); },
        setValues: function (values) {
          if (!Array.isArray(values) || values.length !== numRows || values.some(function (l) { return !Array.isArray(l) || l.length !== numCols; })) {
            throw new Error('The number of rows or columns in the data does not match the range (' + numRows + 'x' + numCols + ').');
          }
          values.forEach(function (line, r) {
            stats.written.push(line.slice());
            var target = d.rows[row - 1 + r] || (d.rows[row - 1 + r] = []);
            line.forEach(function (v, c) { target[col - 1 + c] = sheetValue(v); });
          });
          for (var i = 0; i < d.rows.length; i++) if (!d.rows[i]) d.rows[i] = [];
          d.maxRows = Math.max(d.maxRows, row + numRows - 1);
          stats.rowWrites += numRows;
          return range;
        },
        setValue: function (v) {
          var all = [];
          for (var r = 0; r < numRows; r++) {
            var line = [];
            for (var c = 0; c < numCols; c++) line.push(v);
            all.push(line);
          }
          return range.setValues(all);
        },
        setFormula: function (f) { return range.setValue(String(f)); },
        clear: function () {
          for (var r = 0; r < numRows; r++) {
            var line = d.rows[row - 1 + r];
            if (line) for (var c = 0; c < numCols; c++) line[col - 1 + c] = '';
          }
          return range;
        }
      };
      ['merge', 'setFontSize', 'setFontWeight', 'setFontColor', 'setBackground', 'setHorizontalAlignment',
        'setVerticalAlignment', 'setNumberFormat', 'setWrap'].forEach(function (m) {
        range[m] = function () { return range; };
      });
      return range;
    }

    function makeSheet(d) {
      var sheet = {
        getName: function () { return d.name; },
        setName: function (n) { d.name = String(n); return sheet; },
        getIndex: function () { return ss.sheets.indexOf(d) + 1; },
        getLastRow: function () { return lastRow(d); },
        getLastColumn: function () { return lastCol(d); },
        getMaxRows: function () { return Math.max(d.maxRows, d.rows.length); },
        getMaxColumns: function () { return Math.max(26, lastCol(d)); },
        getFrozenRows: function () { return d.frozen; },
        setFrozenRows: function (n) { d.frozen = n; },
        setTabColor: function (c) { d.tabColor = String(c || ''); return sheet; },
        setColumnWidth: function () { return sheet; },
        getRange: function (a, b, c, e) {
          if (typeof a === 'string') {
            var m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(a.toUpperCase());
            if (!m) throw new Error('Range not found');
            var r1 = Number(m[2]), c1 = colIndex(m[1]);
            var r2 = m[4] ? Number(m[4]) : r1, c2 = m[3] ? colIndex(m[3]) : c1;
            return makeRange(d, r1, c1, r2 - r1 + 1, c2 - c1 + 1);
          }
          return makeRange(d, a, b, c || 1, e || 1);
        },
        getDataRange: function () {
          return makeRange(d, 1, 1, Math.max(1, lastRow(d)), Math.max(1, lastCol(d)));
        },
        appendRow: function (values) {
          stats.written.push(values.slice());
          var at = lastRow(d);
          d.rows.length = at;
          d.rows.push(values.map(sheetValue));
          d.maxRows = Math.max(d.maxRows, d.rows.length);
          stats.rowWrites++;
          return sheet;
        },
        insertRowsAfter: function (after, n) { d.maxRows += n; return sheet; },
        deleteRows: function (start, n) {
          if (sheet.getMaxRows() - n <= d.frozen) throw new Error('Sorry, it is not possible to delete all non-frozen rows.');
          d.rows.splice(start - 1, n);
          d.maxRows -= n;
        },
        deleteRow: function (r) { sheet.deleteRows(r, 1); },
        clear: function () { d.rows = []; return sheet; }
      };
      return sheet;
    }

    var spreadsheet = {
      getId: function () { return ss.id; },
      getName: function () { return ss.name; },
      rename: function (n) { ss.name = String(n); },
      getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + ss.id + '/edit'; },
      getSheets: function () { return ss.sheets.map(makeSheet); },
      getSheetByName: function (name) {
        var d = sheetData(name);
        return d ? makeSheet(d) : null;
      },
      insertSheet: function (name, index) {
        if (sheetData(name)) throw new Error('A sheet with the name "' + name + '" already exists. Please enter another name.');
        var d = { name: String(name), rows: [], frozen: 0, maxRows: NEW_SHEET_ROWS, tabColor: '' };
        if (typeof index === 'number') ss.sheets.splice(Math.max(0, Math.min(index, ss.sheets.length)), 0, d);
        else ss.sheets.push(d);
        ss.active = d.name;
        return makeSheet(d);
      },
      deleteSheet: function (sheet) {
        if (ss.sheets.length <= 1) throw new Error('A spreadsheet must have at least one sheet.');
        ss.sheets = ss.sheets.filter(function (d) { return d.name !== sheet.getName(); });
        if (!sheetData(ss.active)) ss.active = ss.sheets[0].name;
      },
      setActiveSheet: function (sheet) { ss.active = sheet.getName(); return sheet; },
      getActiveSheet: function () { return makeSheet(sheetData(ss.active) || ss.sheets[0]); },
      moveActiveSheet: function (pos) {
        var d = sheetData(ss.active);
        ss.sheets.splice(ss.sheets.indexOf(d), 1);
        ss.sheets.splice(Math.max(0, pos - 1), 0, d);
      }
    };

    var Button = { OK: 'OK', CANCEL: 'CANCEL', YES: 'YES', NO: 'NO', CLOSE: 'CLOSE' };
    var ButtonSet = { OK: 'OK', OK_CANCEL: 'OK_CANCEL', YES_NO: 'YES_NO', YES_NO_CANCEL: 'YES_NO_CANCEL' };
    var ui = {
      Button: Button,
      ButtonSet: ButtonSet,
      createMenu: function (name) {
        var items = [];
        var menu = {
          addItem: function (label, fn) { items.push({ label: label, fn: fn }); return menu; },
          addSeparator: function () { items.push({ separator: true }); return menu; },
          addSubMenu: function () { return menu; },
          addToUi: function () { state.menu = { name: name, items: items }; }
        };
        return menu;
      },
      prompt: function (title, message, buttons) {
        var text = o.ui && o.ui.prompt ? o.ui.prompt(String(title), String(message || ''), buttons || ButtonSet.OK) : null;
        return {
          getResponseText: function () { return text === null || text === undefined ? '' : String(text); },
          getSelectedButton: function () { return text === null || text === undefined ? (buttons === ButtonSet.YES_NO ? Button.NO : Button.CANCEL) : (buttons === ButtonSet.YES_NO ? Button.YES : Button.OK); }
        };
      },
      alert: function (title, message, buttons) {
        if (message === undefined) { message = title; title = ''; }
        var answer = o.ui && o.ui.alert ? o.ui.alert(String(title), String(message), buttons || ButtonSet.OK) : true;
        if (buttons === ButtonSet.YES_NO || buttons === ButtonSet.YES_NO_CANCEL) return answer ? Button.YES : Button.NO;
        if (buttons === ButtonSet.OK_CANCEL) return answer ? Button.OK : Button.CANCEL;
        return Button.OK;
      },
      showModalDialog: function (output, title) { if (o.ui && o.ui.dialog) o.ui.dialog(output.getContent(), String(title || ''), output.width, output.height); },
      showModelessDialog: function (output, title) { if (o.ui && o.ui.dialog) o.ui.dialog(output.getContent(), String(title || ''), output.width, output.height); },
      showSidebar: function (output) { if (o.ui && o.ui.dialog) o.ui.dialog(output.getContent(), output.getTitle ? output.getTitle() : ''); }
    };

    var SpreadsheetApp = {
      openById: function (id) {
        if (id !== ss.id) throw new Error('Unexpected error while getting the method or property openById on object SpreadsheetApp.');
        return spreadsheet;
      },
      getActiveSpreadsheet: function () { return o.bound === false && uiDepth === 0 ? null : spreadsheet; },
      create: function (name) {
        ss.name = String(name || ss.name);
        return spreadsheet;
      },
      getUi: function () {
        if (uiDepth === 0) throw new Error('Cannot call SpreadsheetApp.getUi() from this context.');
        return ui;
      },
      flush: function () {}
    };

    // ----- Properties, cache, lock -----

    function propertyStore(bucket) {
      var data = state.props[bucket] || (state.props[bucket] = {});
      return {
        getProperty: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
        setProperty: function (k, v) { data[k] = String(v); return this; },
        deleteProperty: function (k) { delete data[k]; return this; },
        getProperties: function () { return Object.assign({}, data); },
        setProperties: function (p) { Object.keys(p).forEach(function (k) { data[k] = String(p[k]); }); return this; },
        getKeys: function () { return Object.keys(data); },
        deleteAllProperties: function () { Object.keys(data).forEach(function (k) { delete data[k]; }); return this; }
      };
    }
    var PropertiesService = {
      getScriptProperties: function () { return propertyStore('script'); },
      getUserProperties: function () { return propertyStore('user'); },
      getDocumentProperties: function () { return propertyStore('script'); }
    };

    function cacheStore() {
      var c = state.cache;
      var live = function (k) {
        var hit = c[k];
        if (!hit) return null;
        if (hit.exp < Date.now()) { delete c[k]; return null; }
        return hit.value;
      };
      return {
        get: live,
        put: function (k, value, seconds) {
          if (String(k).length > 250) throw new Error('Argument too large: key');
          var v = String(value);
          if (v.length > CACHE_MAX_VALUE) throw new Error('Argument too large: value');
          var ttl = Math.min(CACHE_MAX_SECONDS, Math.max(1, Number(seconds) || 600));
          c[k] = { value: v, exp: Date.now() + ttl * 1000 };
        },
        remove: function (k) { delete c[k]; },
        getAll: function (keys) { var out = {}; keys.forEach(function (k) { var v = live(k); if (v !== null) out[k] = v; }); return out; },
        removeAll: function (keys) { keys.forEach(function (k) { delete c[k]; }); }
      };
    }
    var CacheService = { getScriptCache: cacheStore, getUserCache: cacheStore, getDocumentCache: cacheStore };

    function lock() {
      var held = false;
      return {
        tryLock: function () { held = true; return true; },
        waitLock: function () { held = true; },
        releaseLock: function () { held = false; },
        hasLock: function () { return held; }
      };
    }
    var LockService = { getScriptLock: lock, getDocumentLock: lock, getUserLock: lock };

    // ----- Utilities -----

    function makeBlob(bytes, contentType, name) {
      var data = toU8(bytes);
      var blob = {
        getBytes: function () { return signed(data); },
        getDataAsString: function () { return utf8Decode(data); },
        getContentType: function () { return contentType || 'application/octet-stream'; },
        setContentType: function (t) { contentType = t; return blob; },
        getName: function () { return name || null; },
        setName: function (n) { name = n; return blob; },
        copyBlob: function () { return makeBlob(data, contentType, name); },
        getBlob: function () { return blob; },
        toBase64_: function () { return b64encode(data); }
      };
      return blob;
    }

    var Utilities = {
      DigestAlgorithm: { SHA_256: 'SHA_256', MD5: 'MD5', SHA_1: 'SHA_1' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest: function (alg, value) {
        if (alg !== 'SHA_256') throw new Error('Only SHA_256 is available in this fake');
        return signed(toU8(crypto.createHash('sha256').update(toU8(value)).digest()));
      },
      computeHmacSha256Signature: function (value, key) {
        return signed(toU8(crypto.createHmac('sha256', toU8(key)).update(toU8(value)).digest()));
      },
      getUuid: function () { return crypto.randomUUID(); },
      formatDate: function (date, tz, pattern) { return formatDate(date, tz, pattern); },
      newBlob: function (data, contentType, name) { return makeBlob(data === undefined ? '' : data, contentType, name); },
      zip: function (blobs, name) {
        var entries = blobs.map(function (b) { return { name: b.getName() || 'file', bytes: toU8(b.getBytes()) }; });
        return makeBlob(zipStore(entries), 'application/zip', name || 'archive.zip');
      },
      base64Encode: function (v) { return b64encode(toU8(v)); },
      base64Decode: function (s) { return signed(b64decode(s)); },
      sleep: function () {}
    };

    // ----- Session, ScriptApp, Drive, Mail -----

    var Session = {
      getActiveUser: function () { return { getEmail: function () { return (o.activeUser && o.activeUser()) || ''; } }; },
      getEffectiveUser: function () { return { getEmail: function () { return (o.effectiveUser && o.effectiveUser()) || ''; } }; },
      getScriptTimeZone: function () { return timeZone; },
      getTemporaryActiveUserKey: function () { return 'temporary-key'; }
    };

    function triggerObject(t) {
      return {
        getUniqueId: function () { return t.id; },
        getHandlerFunction: function () { return t.handler; },
        getEventType: function () { return t.type; },
        getTriggerSourceId: function () { return t.sourceId || null; }
      };
    }
    function addTrigger(t) {
      if (state.triggers.length >= MAX_TRIGGERS) throw new Error('This script has too many triggers. Triggers must be deleted from the script before more can be added.');
      t.id = nextId('TRIGGER');
      state.triggers.push(t);
      if (o.onTrigger) o.onTrigger(t);
      return triggerObject(t);
    }
    var ScriptApp = {
      EventType: { CLOCK: 'CLOCK', ON_OPEN: 'ON_OPEN' },
      getService: function () { return { getUrl: function () { return o.webAppUrl || ''; } }; },
      getScriptId: function () { return 'LOCAL-SCRIPT'; },
      getProjectTriggers: function () { return state.triggers.map(triggerObject); },
      deleteTrigger: function (t) { state.triggers = state.triggers.filter(function (x) { return x.id !== t.getUniqueId(); }); },
      newTrigger: function (handler) {
        return {
          timeBased: function () {
            var spec = { handler: handler, type: 'CLOCK', everyDays: 1, atHour: 0 };
            var builder = {
              everyDays: function (n) { spec.everyDays = n; return builder; },
              everyHours: function (n) { spec.everyHours = n; return builder; },
              atHour: function (h) { spec.atHour = h; return builder; },
              nearMinute: function () { return builder; },
              create: function () { return addTrigger(spec); }
            };
            return builder;
          },
          forSpreadsheet: function (target) {
            var sourceId = typeof target === 'string' ? target : target.getId();
            return { onOpen: function () { return { create: function () { return addTrigger({ handler: handler, type: 'ON_OPEN', sourceId: sourceId }); } }; } };
          }
        };
      }
    };

    function folderObject(f) {
      var folder = {
        getId: function () { return f.id; },
        getName: function () { return f.name; },
        getUrl: function () { return 'https://drive.google.com/drive/folders/' + f.id; },
        isTrashed: function () { return !!f.trashed; },
        setTrashed: function (v) { f.trashed = !!v; return folder; },
        createFile: function (blob) {
          var data = toU8(blob.getBytes());
          var file = { id: nextId('FILE'), folderId: f.id, name: blob.getName() || 'Untitled', mimeType: blob.getContentType(),
            base64: b64encode(data), size: data.length, createdAt: new Date().toISOString(), trashed: false };
          state.drive.files.push(file);
          return fileObject(file);
        },
        getFiles: function () {
          var list = state.drive.files.filter(function (x) { return x.folderId === f.id && !x.trashed; });
          var i = 0;
          return { hasNext: function () { return i < list.length; }, next: function () { return fileObject(list[i++]); } };
        }
      };
      return folder;
    }
    function fileObject(f) {
      var file = {
        getId: function () { return f.id; },
        getName: function () { return f.name; },
        getUrl: function () { return 'https://drive.google.com/file/d/' + f.id + '/view'; },
        getSize: function () { return f.size; },
        getMimeType: function () { return f.mimeType; },
        getDateCreated: function () { return new Date(f.createdAt); },
        isTrashed: function () { return !!f.trashed; },
        setTrashed: function (v) { f.trashed = !!v; return file; },
        getBlob: function () { return makeBlob(b64decode(f.base64), f.mimeType, f.name); }
      };
      return file;
    }
    var DriveApp = {
      createFolder: function (name) {
        var f = { id: nextId('FOLDER'), name: String(name), trashed: false };
        state.drive.folders.push(f);
        return folderObject(f);
      },
      getFolderById: function (id) {
        var f = state.drive.folders.filter(function (x) { return x.id === id; })[0];
        if (!f) throw new Error('No item with the given ID could be found, or you do not have permission to access it.');
        return folderObject(f);
      },
      getFileById: function (id) {
        var f = state.drive.files.filter(function (x) { return x.id === id; })[0];
        if (!f) throw new Error('No item with the given ID could be found, or you do not have permission to access it.');
        return fileObject(f);
      }
    };

    var MailApp = {
      getRemainingDailyQuota: function () {
        var today = new Date().toISOString().slice(0, 10);
        return Math.max(0, 100 - state.mail.filter(function (m) { return m.at.slice(0, 10) === today; }).length);
      },
      sendEmail: function (a, subject, body, options) {
        var m = typeof a === 'object' ? a : Object.assign({ to: a, subject: subject, body: body }, options || {});
        if (!m.to) throw new Error('Invalid argument: recipient');
        if (MailApp.getRemainingDailyQuota() <= 0) throw new Error('Service invoked too many times for one day: email.');
        var item = {
          at: new Date().toISOString(), to: String(m.to), subject: String(m.subject || ''), name: String(m.name || ''),
          htmlBody: String(m.htmlBody || ''), body: String(m.body || ''),
          attachments: (m.attachments || []).map(function (b) {
            return { name: b.getName(), mimeType: b.getContentType(), base64: b64encode(toU8(b.getBytes())) };
          })
        };
        state.mail.unshift(item);
        if (state.mail.length > 50) state.mail.length = 50;
        if (o.onMail) o.onMail(item);
      }
    };

    // ----- HtmlService (templates evaluated the way Apps Script does) -----

    function htmlOutput(content) {
      var out = {
        content: String(content || ''), title: '', width: 0, height: 0,
        getContent: function () { return out.content; },
        setContent: function (c) { out.content = String(c); return out; },
        append: function (c) { out.content += String(c); return out; },
        setTitle: function (t) { out.title = String(t); return out; },
        getTitle: function () { return out.title; },
        setWidth: function (w) { out.width = w; return out; },
        setHeight: function (h) { out.height = h; return out; }
      };
      ['addMetaTag', 'setXFrameOptionsMode', 'setFaviconUrl', 'setSandboxMode'].forEach(function (m) { out[m] = function () { return out; }; });
      return out;
    }
    function escHtml(v) {
      return String(v === undefined || v === null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function compileTemplate(tpl) {
      var re = /<\?(!?=)?([\s\S]*?)\?>/g;
      var code = 'var __o = "";\n';
      var last = 0;
      var m;
      while ((m = re.exec(tpl))) {
        code += '__o += ' + JSON.stringify(tpl.slice(last, m.index)) + ';\n';
        var body = m[2].trim().replace(/;\s*$/, '');
        if (m[1] === '!=') code += '__o += __raw(' + body + ');\n';
        else if (m[1] === '=') code += '__o += __esc(' + body + ');\n';
        else code += m[2] + '\n';
        last = re.lastIndex;
      }
      return code + '__o += ' + JSON.stringify(tpl.slice(last)) + ';\nreturn __o;';
    }
    function fileContent(name) {
      var files = o.files || {};
      if (!Object.prototype.hasOwnProperty.call(files, name)) throw new Error('No HTML file named ' + name + ' was found.');
      return files[name];
    }
    var HtmlService = {
      XFrameOptionsMode: { DEFAULT: 'DEFAULT', ALLOWALL: 'ALLOWALL' },
      SandboxMode: { IFRAME: 'IFRAME', NATIVE: 'NATIVE', EMULATED: 'EMULATED' },
      createHtmlOutput: function (html) { return htmlOutput(html); },
      createHtmlOutputFromFile: function (name) { return htmlOutput(fileContent(name)); },
      createTemplateFromFile: function (name) {
        var source = fileContent(name);
        var t = {
          evaluate: function () {
            var props = {};
            Object.keys(t).forEach(function (k) { if (k !== 'evaluate' && k !== 'getRawContent') props[k] = t[k]; });
            var globals = o.templateGlobals ? o.templateGlobals() : {};
            // Template code runs with the script's globals in scope, like Apps Script (sloppy mode for "with").
            var render = new Function('__globals', '__props', '__esc', '__raw',
              'with (__globals) { with (__props) {\n' + compileTemplate(source) + '\n} }');
            return htmlOutput(render(globals, props, escHtml, function (v) { return v === undefined || v === null ? '' : String(v); }));
          },
          getRawContent: function () { return source; }
        };
        return t;
      }
    };

    var Logger = { log: function () { log('log', arguments); } };
    var consoleFake = {
      log: function () { log('log', arguments); }, info: function () { log('info', arguments); },
      warn: function () { log('warn', arguments); }, error: function () { log('error', arguments); }
    };

    return {
      state: state,
      stats: stats,
      globals: {
        SpreadsheetApp: SpreadsheetApp, PropertiesService: PropertiesService, CacheService: CacheService,
        LockService: LockService, Utilities: Utilities, Session: Session, ScriptApp: ScriptApp,
        DriveApp: DriveApp, MailApp: MailApp, HtmlService: HtmlService, Logger: Logger, console: consoleFake
      },
      /** Runs fn as a spreadsheet menu item or open trigger: SpreadsheetApp.getUi() works meanwhile. */
      withUi: function (fn) {
        uiDepth++;
        try { return fn(); } finally { uiDepth--; }
      },
      /** A person typing into a cell (row and column are 1-based). */
      typeIntoCell: function (sheetName, row, col, text) {
        var d = sheetData(sheetName);
        if (!d) throw new Error('No sheet named ' + sheetName);
        var line = d.rows[row - 1] || (d.rows[row - 1] = []);
        for (var i = 0; i < d.rows.length; i++) if (!d.rows[i]) d.rows[i] = [];
        line[col - 1] = sheetValue(text);
      },
      readCell: function (cell) { return readValue(cell); },
      base64ToBytes: b64decode,
      zipEntries: function (u8) {
        // Names in a stored ZIP's central directory (used by tests to check backups).
        var names = [];
        for (var i = 0; i + 46 <= u8.length; i++) {
          if (u8[i] === 0x50 && u8[i + 1] === 0x4b && u8[i + 2] === 0x01 && u8[i + 3] === 0x02) {
            var len = u8[i + 28] | (u8[i + 29] << 8);
            names.push(utf8Decode(u8.subarray(i + 46, i + 46 + len)));
          }
        }
        return names;
      }
    };
  }

  return { createGasFakes: createGasFakes, emptyState: emptyState, sheetValue: sheetValue };
});
