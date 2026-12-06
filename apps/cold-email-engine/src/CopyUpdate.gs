/**
 * CopyUpdate.gs — Refreshes the outreach copy in Master Leads from a rebuilt leads sheet.
 *
 * The copy is written offline by copywriter.js (npm run build:sheet) and uploaded as a separate
 * Google Sheet (npm run upload:sheet). This copies the copy columns across, matched by Lead ID,
 * and only for leads that haven't been contacted, so nobody gets follow-ups that don't match the
 * Email 1 they actually received. Tracking columns (status, dates, thread IDs) are never touched.
 */

const COPY_KEYS = ['anchor', 'subject', 'e1', 'bump', 'breakup', 'more', 'no', 'dm'];

/** Accepts a full Google Sheets link or a bare ID. */
function sheetIdFromInput_(input) {
  const s = String(input || '').trim();
  const m = s.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : s;
}

/**
 * @param {string} source  link or ID of the rebuilt sheet
 * @return {{updated, unchanged, skippedContacted, notInSource, columns}}
 */
function updateCopyFromSheet_(source) {
  const id = sheetIdFromInput_(source);
  if (!/^[a-zA-Z0-9_-]{20,}$/.test(id)) throw new Error('That doesn\'t look like a Google Sheets link or ID.');
  if (id === getSpreadsheet_().getId()) throw new Error('That\'s this sheet. Paste the link of the rebuilt sheet instead.');

  const src = SpreadsheetApp.openById(id);
  const srcSheet = src.getSheetByName(SHEETS.LEADS) || src.getSheets()[0];
  const srcRows = Math.max(0, srcSheet.getLastRow() - 1);
  const srcHeaders = srcSheet.getRange(1, 1, 1, Math.max(1, srcSheet.getLastColumn())).getValues()[0].map(h => String(h).trim());
  const srcIndex = key => {
    const aliases = COLS[key] || [key];
    for (let a = 0; a < aliases.length; a++) {
      const i = srcHeaders.indexOf(aliases[a]);
      if (i !== -1) return i;
    }
    return -1;
  };
  const srcColumn = key => (srcRows ? srcSheet.getRange(2, srcIndex(key) + 1, srcRows, 1).getValues().map(r => r[0]) : []);

  if (srcIndex('id') === -1 || srcIndex('e1') === -1) {
    throw new Error('The rebuilt sheet needs "Lead ID" and "Email 1 Body" columns.');
  }
  const rowById = {};
  srcColumn('id').forEach((leadId, r) => {
    const k = String(leadId).trim();
    if (k) rowById[k] = r;
  });

  return withLock_(() => {
    const table = new LeadTable_();
    const keys = COPY_KEYS.filter(k => srcIndex(k) !== -1 && table.colIndex(k) !== -1);
    const incoming = {};
    const current = {};
    const changed = {};
    keys.forEach(k => {
      incoming[k] = srcColumn(k);
      current[k] = table.column(k).slice();
    });

    const ids = table.column('id');
    const dmBy = table.column('dmBy');
    const res = { updated: 0, unchanged: 0, skippedContacted: 0, notInSource: 0, keptDms: 0, columns: keys.map(k => COLS[k][0]) };
    for (let i = 0; i < table.size; i++) {
      const leadId = String(ids[i]).trim();
      if (!leadId) continue;
      const r = rowById[leadId];
      if (r === undefined) { res.notInSource++; continue; }
      if (CONTACTED_STATUSES.indexOf(table.status(i)) !== -1) { res.skippedContacted++; continue; }
      let rowChanged = false;
      keys.forEach(k => {
        // An AI-written or hand-edited Cold DM ("DM Written By" filled) is kept over the template.
        if (k === 'dm' && String(dmBy[i] || '').trim()) {
          if (String(current[k][i]) !== String(incoming[k][r])) res.keptDms++;
          return;
        }
        if (String(current[k][i]) !== String(incoming[k][r])) {
          current[k][i] = incoming[k][r];
          changed[k] = rowChanged = true;
        }
      });
      if (rowChanged) res.updated++;
      else res.unchanged++;
    }

    // One write per changed column. Only copy columns are written, and the engine never writes those.
    keys.filter(k => changed[k]).forEach(k => {
      table.sheet.getRange(2, table.colIndex(k) + 1, table.size, 1).setValues(current[k].map(v => [v]));
    });
    return res;
  });
}

function menuUpdateCopy() {
  const ui = SpreadsheetApp.getUi();
  const answer = ui.prompt('Update Email Copy',
    'Paste the link of the rebuilt leads sheet (from "npm run upload:sheet").\n\n' +
    'Only leads that haven\'t been contacted yet get the new copy. Statuses and threads are left alone.',
    ui.ButtonSet.OK_CANCEL);
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  const res = updateCopyFromSheet_(answer.getResponseText());
  notify_('Email Copy Updated',
    'Leads updated: ' + res.updated + '\nAlready up to date: ' + res.unchanged +
    '\nSkipped (already contacted): ' + res.skippedContacted + '\nNot in the rebuilt sheet: ' + res.notInSource +
    (res.keptDms ? '\nAI-written / hand-edited Cold DMs kept: ' + res.keptDms : '') +
    '\n\nColumns checked: ' + res.columns.join(', '));
}
