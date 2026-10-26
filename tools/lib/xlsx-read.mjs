// Reads the sheets of an .xlsx workbook (Office Open XML: a ZIP of XML files) with Node's zlib only.
// Each sheet comes back as rows of text, the way a person reads the cells:
//   shared and inline strings as written; numbers with up to 15 significant digits; TRUE / FALSE;
//   cells with a date number format as yyyy-MM-dd, yyyy-MM-dd HH:mm[:ss] or HH:mm[:ss];
//   formulas as their last calculated value; error cells as their code (#N/A).
// Not read: encrypted workbooks, ZIP64 archives (> 4 GB) and the old binary .xls format — save those
// as .xlsx or CSV first. Hidden sheets are returned with hidden: true.
import zlib from 'node:zlib';

const MAX_ENTRY = 200 * 1024 * 1024; // bytes per unpacked XML file (a guard against ZIP bombs)

/** { 'xl/workbook.xml': Buffer, … } for the entries of a ZIP archive. */
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd === -1) throw new Error('Not an .xlsx file (no ZIP directory). Old .xls files: save them as .xlsx or CSV first.');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (p === 0xffffffff || count === 0xffff) throw new Error('ZIP64 workbooks are not supported: save a smaller copy or export CSV.');
  const files = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Damaged .xlsx file (ZIP directory).');
    const flags = buf.readUInt16LE(p + 8), method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (flags & 1) throw new Error('The workbook is password-protected: save an unprotected copy first.');
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error('Damaged .xlsx file (entry ' + name + ').');
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    files[name] = { method, data: buf.subarray(start, start + size) };
  }
  return {
    has: (name) => Object.prototype.hasOwnProperty.call(files, name),
    text(name) {
      const f = files[name];
      if (!f) return '';
      if (f.method === 0) return f.data.toString('utf8');
      if (f.method !== 8) throw new Error('Unsupported compression in ' + name + '.');
      return zlib.inflateRawSync(f.data, { maxOutputLength: MAX_ENTRY }).toString('utf8');
    }
  };
}

const unescapeXml = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  .replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16))); // OOXML escapes (_x000D_)

function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([\w:]+)="([^"]*)"/g)) out[m[1]] = unescapeXml(m[2]);
  return out;
}

/** The text of a string item: its <t> elements, phonetic runs (<rPh>) left out. */
function itemText(xml) {
  return [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)].map(m => unescapeXml(m[1] || '')).join('');
}

const BUILTIN_DATES = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

/** For each cell style index: 'date' (has a day), 'time' (time only) or '' (not a date format). */
function dateStyles(xml) {
  const custom = {};
  for (const m of xml.matchAll(/<numFmt\b([^>]*)\/?>/g)) { const a = attrs(m[1]); custom[a.numFmtId] = a.formatCode || ''; }
  const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml);
  if (!xfs) return [];
  return [...xfs[1].matchAll(/<xf\b([^>]*?)(\/>|>)/g)].map(m => {
    const id = Number(attrs(m[1]).numFmtId || 0);
    if (custom[id] === undefined) return BUILTIN_DATES.has(id) ? ([18, 19, 20, 21, 45, 46, 47].includes(id) ? 'time' : 'date') : '';
    const code = custom[id].split(';')[0].replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/\[[^\]]*\]/g, '');
    if (/[dy]/i.test(code)) return 'date';
    return /[hs]/i.test(code) ? 'time' : '';
  });
}

const pad = (n, w = 2) => String(n).padStart(w, '0');

/** A serial date number as text (1900 date system unless the workbook says 1904). */
function serialText(serial, kind, date1904) {
  const secs = Math.round(serial * 86400);
  const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const d = new Date(base + secs * 1000);
  const time = pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + (d.getUTCSeconds() ? ':' + pad(d.getUTCSeconds()) : '');
  if (kind === 'time') return time;
  const day = pad(d.getUTCFullYear(), 4) + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  return secs % 86400 === 0 ? day : day + ' ' + time;
}

function columnIndex(ref) {
  const letters = /^[A-Z]+/.exec(ref || '');
  if (!letters) return -1;
  let n = 0;
  for (const ch of letters[0]) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/**
 * @param {Buffer} buffer the .xlsx file
 * @return {Array<{name: string, hidden: boolean, rows: string[][]}>} sheets in workbook order
 */
export function readXlsx(buffer) {
  const zip = unzip(buffer);
  if (!zip.has('xl/workbook.xml')) throw new Error('Not an Excel workbook (no xl/workbook.xml).');
  const wb = zip.text('xl/workbook.xml');
  const date1904 = /<workbookPr\b[^>]*date1904="(1|true)"/.test(wb);
  const rels = {};
  for (const m of zip.text('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const a = attrs(m[1]);
    rels[a.Id] = a.Target.startsWith('/') ? a.Target.slice(1) : 'xl/' + a.Target.replace(/^\.\//, '');
  }
  const shared = [...zip.text('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => itemText(m[1]));
  const styles = dateStyles(zip.text('xl/styles.xml'));
  return [...wb.matchAll(/<sheet\b([^>]*)\/?>/g)].map(m => {
    const a = attrs(m[1]);
    const target = rels[a['r:id']];
    const rows = [];
    let width = 0, nextRow = 0;
    for (const r of (target && zip.has(target) ? zip.text(target) : '').matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const ri = attrs(r[1]).r ? Number(attrs(r[1]).r) - 1 : nextRow;
      nextRow = ri + 1;
      const row = [];
      let nextCol = 0;
      for (const c of (r[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ca = attrs(c[1]);
        const ci = ca.r ? columnIndex(ca.r) : nextCol;
        nextCol = ci + 1;
        const body = c[2] || '';
        const v = /<v>([\s\S]*?)<\/v>/.exec(body);
        const raw = v ? unescapeXml(v[1]) : '';
        let text = '';
        if (ca.t === 's') text = shared[Number(raw)] || '';
        else if (ca.t === 'inlineStr') text = itemText(/<is>([\s\S]*?)<\/is>/.exec(body)?.[1] || '');
        else if (ca.t === 'b') text = raw === '1' ? 'TRUE' : raw === '0' ? 'FALSE' : '';
        else if (ca.t === 'str' || ca.t === 'e' || ca.t === 'd') text = raw;
        else if (raw !== '') {
          const n = Number(raw);
          const kind = styles[Number(ca.s || 0)] || '';
          text = !Number.isFinite(n) ? raw : kind ? serialText(n, kind, date1904) : String(Number(n.toPrecision(15)));
        }
        row[ci] = text;
      }
      for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
      rows[ri] = row;
    }
    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
    while (rows.length && rows[rows.length - 1].every(x => String(x).trim() === '')) rows.pop();
    rows.forEach(r => { let w = r.length; while (w && String(r[w - 1]).trim() === '') w--; width = Math.max(width, w); });
    return { name: a.name, hidden: a.state === 'hidden' || a.state === 'veryHidden', rows: rows.map(r => Array.from({ length: width }, (_, i) => r[i] === undefined ? '' : r[i])) };
  });
}
