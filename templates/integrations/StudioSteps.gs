/**
 * StudioSteps.gs — custom steps for Google Workspace Studio flows that use this app's data.
 *
 * People who build no-code flows in Workspace Studio can add these steps:
 *   "Add a record"   inputs  table (STRING), fields (STRING, one "Field: value" per line)
 *                    outputs recordId (STRING), summary (STRING)
 *   "Find a record"  inputs  table (STRING), field (STRING), value (STRING)
 *                    outputs found (BOOLEAN), recordId (STRING), recordJson (STRING)
 * The manifest part is templates/studio/manifest-fragment.json (recipe 34).
 *
 * Documented (Workspace Studio guides, checked 2026-10-22 — research/sources.md):
 *  - A step is an add-on workflowElement; onConfigFunction returns a card, onExecuteFunction reads
 *    event.workflow.actionInvocation.inputs[id].stringValues and must return EVERY output declared
 *    in the manifest (AddOnsResponseService.newReturnOutputVariablesAction().addVariableData).
 *  - Errors are returned as newReturnElementErrorAction(): ACTIONABLE shows a "Fix it" link to the
 *    step's configuration; RETRYABLE makes the flow retry the step up to 5 times.
 * Not documented, so not relied on: whose account a step runs as, and a time limit per step.
 * That is why every step acts as the ACTIVE USER through Auth.context() and Db — the same roles and
 * row rules as the app's own pages — and only on tables listed in STUDIO_TABLES. Calling these
 * public functions some other way (google.script.run) gives no rights the person doesn't already
 * have in the app. If Studio does not reveal the user's email, steps fail with FORBIDDEN.
 *
 * Needs: core backend.
 * Script Properties: none of its own.
 */
const STUDIO_TABLES = {
  // table: { read, write } — the tables flows may use; Db's schema rules still apply on top.
  Customers: { read: true, write: true },
  Tasks: { read: true, write: true }
};

// ------------------------------------------------------------ configuration cards
/** Card for "Add a record": which table, and the field values (flow variables allowed). */
function studioConfigAddRecord() {
  return studioPushCard_({
    sections: [{
      header: 'Add a record to ' + APP.NAME,
      widgets: [
        studioTableDropdown_('write'),
        { textInput: { name: 'fields', label: 'Fields — one "Field: value" per line', type: 'MULTIPLE_LINE', hostAppDataSource: { workflowDataSource: { includeVariables: true } } } },
        { textParagraph: { text: 'Fields of each table: ' + studioFieldHelp_('write') } }
      ]
    }]
  });
}

/** Card for "Find a record": table, the field to match and the value (flow variables allowed). */
function studioConfigFindRecord() {
  return studioPushCard_({
    sections: [{
      header: 'Find a record in ' + APP.NAME,
      widgets: [
        studioTableDropdown_('read'),
        { textInput: { name: 'field', label: 'Field to match (for example email)' } },
        { textInput: { name: 'value', label: 'Value', hostAppDataSource: { workflowDataSource: { includeVariables: true } } } }
      ]
    }]
  });
}

// ------------------------------------------------------------ execution
/** Runs "Add a record": validates through Db like the app's own forms, returns the new id. */
function studioExecuteAddRecord(event) {
  return studioRun_(event, function (inputs, ctx) {
    const table = studioTable_(inputs.table, 'write');
    const record = studioParseFields_(inputs.fields, table);
    const saved = Db.create(table, record, ctx);
    const key = SCHEMAS[table].key || 'id';
    return {
      recordId: StudioOut_.string(saved[key]),
      summary: StudioOut_.string('Added to ' + table + ': ' + Object.keys(record).map(function (k) { return k + ' = ' + record[k]; }).join(', '))
    };
  });
}

/** Runs "Find a record": the first visible row where field equals value (case-insensitive). */
function studioExecuteFindRecord(event) {
  return studioRun_(event, function (inputs, ctx) {
    const table = studioTable_(inputs.table, 'read');
    const field = studioField_(table, inputs.field, 'read');
    const res = Db.query(table, { filters: studioFilter_(field, inputs.value), pageSize: 1 }, ctx);
    const row = res.rows[0] || null;
    const key = SCHEMAS[table].key || 'id';
    return {
      found: StudioOut_.bool(!!row),
      recordId: StudioOut_.string(row ? row[key] : ''),
      recordJson: StudioOut_.string(row ? JSON.stringify(toClientSafe_(row)) : '')
    };
  });
}

// ------------------------------------------------------------ helpers
/** Builds outputs, or the documented error action; never lets an exception escape to the flow. */
function studioRun_(event, body) {
  try {
    const ctx = Auth.context();
    if (!ctx.email || ctx.role === 'none') throw new AppError('FORBIDDEN', 'Studio did not identify a user of ' + APP.NAME + ' (or the user has no role). Add the person in Users & roles.');
    const outputs = body(studioInputs_(event), ctx);
    let action = AddOnsResponseService.newReturnOutputVariablesAction();
    Object.keys(outputs).forEach(function (id) { action = action.addVariableData(id, outputs[id]); });
    return studioRender_(action);
  } catch (err) {
    const known = err instanceof AppError;
    if (!known) Log.error('studio', 'Studio step failed', err);
    // Wrong input or no permission: the person must fix the step (actionable), retrying won't help.
    // BUSY (another write held the lock): retry. Anything else: stop, details in the app's log.
    const fixable = known && ['VALIDATION', 'NOT_FOUND', 'FORBIDDEN', 'CONFLICT'].indexOf(err.code) !== -1;
    const retry = known && err.code === 'BUSY';
    const message = known ? err.message : 'The step failed inside ' + APP.NAME + '. Details are in its execution log.';
    const action = AddOnsResponseService.newReturnElementErrorAction()
      .setErrorLog(AddOnsResponseService.newWorkflowTextFormat().addTextFormatElement(AddOnsResponseService.newTextFormatElement().setText(message)))
      .setErrorActionability(fixable ? AddOnsResponseService.ErrorActionability.ACTIONABLE : AddOnsResponseService.ErrorActionability.NOT_ACTIONABLE)
      .setErrorRetryability(retry ? AddOnsResponseService.ErrorRetryability.RETRYABLE : AddOnsResponseService.ErrorRetryability.NOT_RETRYABLE);
    return studioRender_(action);
  }
}

function studioRender_(workflowAction) {
  const hostAppAction = AddOnsResponseService.newHostAppAction().setWorkflowAction(workflowAction);
  return AddOnsResponseService.newRenderActionBuilder().setHostAppAction(hostAppAction).build();
}

/** The quickstart's card response: push the configuration card. */
function studioPushCard_(card) {
  return { action: { navigations: [{ push_card: card }] } };
}

const StudioOut_ = {
  string: function (v) { return AddOnsResponseService.newVariableData().addStringValue(String(v === null || v === undefined ? '' : v)); },
  bool: function (v) { return AddOnsResponseService.newVariableData().addBooleanValue(!!v); }
};

/** { inputId: first value as a string } from event.workflow.actionInvocation.inputs. */
function studioInputs_(event) {
  const raw = event && event.workflow && event.workflow.actionInvocation && event.workflow.actionInvocation.inputs || {};
  const out = {};
  Object.keys(raw).forEach(function (id) {
    const v = raw[id] || {};
    const list = v.stringValues || v.integerValues || []; // the two shapes the event-object guide shows
    out[id] = list.length ? String(list[0]) : '';
  });
  return out;
}

function studioTable_(name, op) {
  const t = String(name || '').trim();
  const rule = Object.prototype.hasOwnProperty.call(STUDIO_TABLES, t) ? STUDIO_TABLES[t] : null;
  if (!rule || !rule[op] || !SCHEMAS[t]) throw new AppError('FORBIDDEN', 'Table "' + t + '" is not available to Studio steps for ' + (op === 'write' ? 'adding' : 'reading') + '. Choose one of: ' + studioTableNames_(op).join(', ') + '.');
  return t;
}

function studioTableNames_(op) { return Object.keys(STUDIO_TABLES).filter(function (t) { return STUDIO_TABLES[t][op] && SCHEMAS[t]; }); }

function studioTableDropdown_(op) {
  return { selectionInput: { name: 'table', label: 'Table', type: 'DROPDOWN', items: studioTableNames_(op).map(function (t, i) { return { text: t, value: t, selected: i === 0 }; }) } };
}

/** Fields a step may use: visible, and for writes not computed or automatic. */
function studioFieldNames_(table, op) {
  const fields = SCHEMAS[table].fields;
  return Object.keys(fields).filter(function (f) {
    const fd = fields[f];
    if (fd.hidden) return false;
    return op === 'read' || !(fd.readOnly || fd.auto || fd.computed || fd.type === 'id');
  });
}

function studioFieldHelp_(op) {
  return studioTableNames_(op).map(function (t) { return t + ' (' + studioFieldNames_(t, op).join(', ') + ')'; }).join('; ');
}

/** Field name as the person typed it → the schema's name (case-insensitive). */
function studioField_(table, typed, op) {
  const want = String(typed || '').trim().toLowerCase();
  const names = studioFieldNames_(table, op);
  const hit = names.filter(function (f) { return f.toLowerCase() === want; })[0];
  if (!hit) throw new AppError('VALIDATION', 'Unknown field "' + typed + '" for ' + table + '. Fields: ' + names.join(', ') + '.');
  return hit;
}

function studioFilter_(field, value) { const f = {}; f[field] = String(value === undefined ? '' : value); return f; }

/** "Name: Asha\nEmail: asha@example.com" → { name: 'Asha', email: 'asha@example.com' } (Db validates the values). */
function studioParseFields_(text, table) {
  const record = {};
  String(text || '').split(/\r?\n/).forEach(function (line) {
    if (!line.trim()) return;
    const m = line.match(/^\s*([^:=]+?)\s*[:=]\s*(.*)$/);
    if (!m) throw new AppError('VALIDATION', 'Write each field as "Field: value" (got "' + line.trim().slice(0, 60) + '").');
    record[studioField_(table, m[1], 'write')] = m[2].trim();
  });
  if (!Object.keys(record).length) throw new AppError('VALIDATION', 'Give at least one field, for example "name: Asha".');
  return record;
}
