/**
 * StudioStarters.gs — a Google Workspace Studio starter: "Record added" starts a person's flow
 * for each new record in one of the app's tables (recipe 37).
 *
 *   "Record added"   input   table (STRING, from STUDIO_STARTER_TABLES)
 *                    outputs table, recordId, recordJson, createdAt (all STRING)
 * The manifest part is templates/studio/starter-manifest-fragment.json.
 *
 * Documented (Build a starter, page updated 2026-10-13; checked 2026-10-23 — research/sources.md):
 *  - A starter is a workflowTrigger element. When a flow with it is turned on, Studio calls
 *    onManageFunction with event.workflow.triggerCreation { triggerId, notifyUri, inputs }; when it
 *    is turned off or deleted, with triggerDeletion { triggerId } (possibly more than once).
 *  - The app starts the flow by POSTing { name, outputs, log, requestId } to notifyUri with a Bearer
 *    token that has scope workspace.studio.trigger. 404 = that flow is off: stop for good.
 *    429 = over quota (100 per minute per user). requestId lets Google ignore duplicates.
 *  - Apps Script add-ons poll from a time-driven trigger and use ScriptApp.getOAuthToken(); a web
 *    app that executes as "Me" drops the scope. An add-on's time-driven trigger runs at most once
 *    an hour (installable-triggers page), so records reach Studio up to about an hour late.
 * Kit design:
 *  - The subscription lives in the person's User Properties and their own hourly trigger sends it,
 *    so everything runs as that person: Db reads with their app role (row rules, hidden fields
 *    left out) and their token. Nobody's flow receives a record its owner may not read.
 *  - Set-up refuses anyone whose active and effective accounts differ (for example a visitor of a
 *    web app that runs as you), and only ever sends to Google's notify endpoint — this function is
 *    public, so a forged triggerCreation must not be able to send your token elsewhere.
 *  - Db stamps createdAt before it takes the lock, so a record can be saved after one stamped
 *    later. The cursor therefore looks back STUDIO_STARTER_LOOKBACK_MS and remembers the ids it
 *    has sent; the requestId is derived from the trigger and record id, so a resend after a crash
 *    carries the same id.
 * Not documented, so labelled in recipe 37: whether onManageFunction may create the trigger, whose
 * identity it runs with, and what Studio shows when it throws.
 *
 * Needs: core backend. Scopes: workspace.studio.trigger, script.external_request, script.scriptapp.
 * Script Properties: none. User Properties (per person): one "studioStarter:<triggerId>" per flow.
 */
const STUDIO_STARTER_TABLES = {
  // table: true — the tables whose new records may start flows; the person's read access still applies.
  Customers: true,
  Tasks: true
};
const STUDIO_STARTER_FIRE_PREFIX = 'https://workspacestudio.googleapis.com/v1/triggers/';
const STUDIO_STARTER_POLL = 'studioStartersPoll';
const STUDIO_STARTER_KEY = 'studioStarter:';
const STUDIO_STARTER_MAX_PER_RUN = 50; // per person per run; Google allows 100 per minute per user
const STUDIO_STARTER_MAX_FLOWS = 20; // per person
const STUDIO_STARTER_LOOKBACK_MS = 10 * 60 * 1000; // far beyond Db's 20 s lock wait
const STUDIO_STARTER_PROP_MAX = 8500; // a property value may hold 9 KB

// ------------------------------------------------------------ Studio callbacks (named in the manifest)
/** Configuration card: which table's new records start the flow. */
function studioStarterConfig() {
  const tables = CardService.newSelectionInput()
    .setFieldName('table')
    .setTitle('Table')
    .setType(CardService.SelectionInputType.DROPDOWN);
  studioStarterTableNames_().forEach(function (t, i) { tables.addItem(t, t, i === 0); });
  const section = CardService.newCardSection()
    .setHeader('When a record is added in ' + APP.NAME)
    .addWidget(tables)
    .addWidget(CardService.newTextParagraph().setText('Each record added after you turn the flow on starts it once. ' + APP.NAME + ' checks about once an hour, and sends only records you may see in the app.'));
  return CardService.newCardBuilder().addSection(section).build();
}

/** Lifecycle: a flow with this starter was turned on (triggerCreation) or off/deleted (triggerDeletion). */
function studioStarterManage(event) {
  const wf = event && event.workflow || {};
  try {
    if (wf.triggerDeletion) return StudioStarters_.remove(wf.triggerDeletion.triggerId);
    if (wf.triggerCreation) return StudioStarters_.add(wf.triggerCreation);
  } finally {
    Log.flush();
  }
}

/**
 * The person's hourly trigger: sends new records to their flows. Does nothing unless it was started
 * by that trigger (a call through google.script.run carries no matching triggerUid).
 */
function studioStartersPoll(e) {
  const uid = e && e.triggerUid ? String(e.triggerUid) : '';
  const own = uid && ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === uid && t.getHandlerFunction() === STUDIO_STARTER_POLL; });
  if (!own) return;
  const started = Date.now();
  try {
    StudioStarters_.poll();
  } catch (err) {
    Log.error('studio', 'Studio starter run failed', err);
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

// ------------------------------------------------------------ subscriptions and sending
const StudioStarters_ = {
  /** Stores the subscription for the person setting up the flow and makes sure their poll trigger exists. */
  add: function (creation) {
    const triggerId = String(creation.triggerId || '').trim();
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(triggerId)) throw new AppError('VALIDATION', 'Studio sent no usable trigger id.');
    const notifyUri = String(creation.notifyUri || STUDIO_STARTER_FIRE_PREFIX + triggerId + ':fire');
    if (notifyUri !== STUDIO_STARTER_FIRE_PREFIX + triggerId + ':fire') throw new AppError('VALIDATION', 'The notify address is not Google\'s Workspace Studio endpoint for this trigger.');

    const ctx = Auth.context();
    const effective = studioStarterEffective_();
    if (!ctx.email || ctx.role === 'none') throw new AppError('FORBIDDEN', 'Studio did not identify a user of ' + APP.NAME + ' (or the user has no role). Add the person in Users & roles.');
    if (ctx.email !== effective) throw new AppError('FORBIDDEN', 'A Studio starter must be set up by the person whose flow it is.');
    const table = studioStarterTable_(studioStarterInput_(creation.inputs, 'table'));
    Db.query(table, { pageSize: 1 }, ctx); // FORBIDDEN unless the person may read the table

    return studioStarterLocked_(function (props) {
      const key = STUDIO_STARTER_KEY + triggerId;
      if (props.getProperty(key)) return; // Studio repeated the call: keep the cursor
      if (studioStarterKeys_(props).length >= STUDIO_STARTER_MAX_FLOWS) throw new AppError('CONFIG', 'You already have ' + STUDIO_STARTER_MAX_FLOWS + ' flows that start from ' + APP.NAME + '. Turn one off first.');
      const now = Date.now();
      props.setProperty(key, JSON.stringify({ v: 1, triggerId: triggerId, notifyUri: notifyUri, table: table, email: ctx.email, createdAt: new Date(now).toISOString(), floor: now, maxAt: now, seen: {}, sent: 0, lastSentAt: '', lastError: '' }));
      try {
        studioStarterEnsurePoll_();
      } catch (err) {
        props.deleteProperty(key); // no trigger = nothing would ever be sent; don't pretend it is on
        throw new AppError('CONFIG', 'Could not create the hourly check for this flow: ' + err.message);
      }
      Log.info('studio', 'Starter subscribed', { table: table, triggerId: triggerId });
    });
  },

  /** Forgets the subscription. Repeated or unknown ids succeed (documented requirement); never throws. */
  remove: function (triggerId) {
    try {
      studioStarterLocked_(function (props) {
        props.deleteProperty(STUDIO_STARTER_KEY + String(triggerId || ''));
        if (!studioStarterKeys_(props).length) studioStarterDropPoll_();
      });
    } catch (err) {
      Log.warn('studio', 'Starter removal failed', { triggerId: String(triggerId || ''), error: err.message });
    }
  },

  /** One run: every new record of each subscription, oldest first; HTTP outside any lock. */
  poll: function () {
    const props = PropertiesService.getUserProperties();
    const subs = studioStarterKeys_(props).map(function (k) { return safeJsonParse_(props.getProperty(k), null); }).filter(Boolean);
    if (!subs.length) { studioStarterLocked_(function (p) { if (!studioStarterKeys_(p).length) studioStarterDropPoll_(); }); return; }

    const email = studioStarterEffective_();
    // Installable triggers run as the account that created them, so this is the subscription's owner.
    const ctx = { email: email, role: authMode_() === 'password' ? 'none' : Auth.roleFor(email), via: 'google' };
    const token = ScriptApp.getOAuthToken();
    let budget = STUDIO_STARTER_MAX_PER_RUN;
    let quotaHit = false;
    const results = [];

    subs.sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); }).forEach(function (sub) {
      const r = { triggerId: sub.triggerId, sent: {}, maxAt: sub.maxAt, drop: false, lastError: null };
      results.push(r);
      if (budget <= 0 || quotaHit) return;
      if (sub.email !== email || ctx.role === 'none') { r.lastError = 'No role in ' + APP.NAME + ' for ' + (email || 'this account') + '; nothing sent.'; return; }
      let rows;
      try {
        rows = studioStarterNewRows_(sub, ctx);
      } catch (err) {
        r.lastError = err instanceof AppError ? err.message : 'Could not read ' + sub.table + '.';
        if (!(err instanceof AppError)) Log.error('studio', 'Starter read failed', err);
        return;
      }
      for (let i = 0; i < rows.length && budget > 0; i++) {
        const res = studioStarterFire_(sub, rows[i], token);
        if (res.code >= 200 && res.code < 300) {
          budget--;
          r.sent[rows[i].id] = rows[i].at;
          r.maxAt = Math.max(r.maxAt, rows[i].at);
          if (r.lastError === null) r.lastError = ''; // a success clears an older run's error, not this run's
          continue;
        }
        if (res.code === 404) { r.drop = true; break; } // the flow is off; its triggerId never returns
        if (res.code === 400) { r.sent[rows[i].id] = rows[i].at; r.lastError = 'Google refused record ' + rows[i].id + ': ' + res.text; continue; } // this record can't be sent; don't block the rest
        r.lastError = 'HTTP ' + res.code + ': ' + res.text; // 401/403 set-up, 429 quota, 5xx: try again next run
        if (res.code === 429) quotaHit = true;
        break;
      }
    });
    studioStarterSave_(results);
  }
};

/** New records of the subscription's table, visible to the person, oldest first: [{ id, at, iso, row }]. */
function studioStarterNewRows_(sub, ctx) {
  const table = studioStarterTable_(sub.table);
  const key = SCHEMAS[table].key || 'id';
  const created = studioStarterCreatedField_(table);
  return Db.all(table, ctx).map(function (row) {
    const at = new Date(row[created]).getTime();
    return { id: String(row[key]), at: at, iso: row[created], row: row };
  }).filter(function (x) {
    return x.id && !isNaN(x.at) && x.at >= sub.floor && !Object.prototype.hasOwnProperty.call(sub.seen, x.id);
  }).sort(function (a, b) { return a.at - b.at; }); // stable: same-time records keep sheet order
}

/** POSTs one event; never throws. Returns { code, text } (code 0 = no answer). */
function studioStarterFire_(sub, item, token) {
  const payload = {
    name: 'triggers/' + sub.triggerId,
    outputs: {
      table: { stringValues: [sub.table] },
      recordId: { stringValues: [item.id] },
      recordJson: { stringValues: [JSON.stringify(item.row)] },
      createdAt: { stringValues: [String(item.iso)] }
    },
    log: { textFormatElements: [{ text: 'New ' + sub.table + ' record ' + item.id + ' in ' + APP.NAME }] },
    requestId: studioStarterRequestId_(sub.triggerId, item.id)
  };
  try {
    const res = UrlFetchApp.fetch(sub.notifyUri, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    const body = safeJsonParse_(res.getContentText(), {}) || {};
    const err = body.error || {};
    return { code: res.getResponseCode(), text: String(err.status || err.message || '').slice(0, 200) };
  } catch (e) {
    return { code: 0, text: String(e && e.message || e).slice(0, 200) };
  }
}

/** Writes each run's progress back, unless the flow was turned off meanwhile. */
function studioStarterSave_(results) {
  studioStarterLocked_(function (props) {
    results.forEach(function (r) {
      const key = STUDIO_STARTER_KEY + r.triggerId;
      const sub = safeJsonParse_(props.getProperty(key), null);
      if (!sub) return; // removed while this run was sending
      if (r.drop) { props.deleteProperty(key); Log.info('studio', 'Starter removed: Studio no longer knows the flow', { triggerId: r.triggerId }); return; }
      const ids = Object.keys(r.sent);
      ids.forEach(function (id) { sub.seen[id] = r.sent[id]; });
      sub.sent += ids.length;
      if (ids.length) sub.lastSentAt = new Date().toISOString();
      if (r.lastError !== null) sub.lastError = r.lastError;
      sub.maxAt = Math.max(sub.maxAt, r.maxAt);
      sub.floor = Math.max(sub.floor, sub.maxAt - STUDIO_STARTER_LOOKBACK_MS);
      studioStarterCompact_(sub);
      props.setProperty(key, JSON.stringify(sub));
    });
    if (!studioStarterKeys_(props).length) studioStarterDropPoll_();
  });
}

/** Keeps only ids that could still come back (at or after floor), then fits the property. */
function studioStarterCompact_(sub) {
  let ids = Object.keys(sub.seen).filter(function (id) { return sub.seen[id] >= sub.floor; }).sort(function (a, b) { return sub.seen[a] - sub.seen[b]; });
  const kept = {};
  ids.forEach(function (id) { kept[id] = sub.seen[id]; });
  sub.seen = kept;
  while (ids.length && JSON.stringify(sub).length > STUDIO_STARTER_PROP_MAX) {
    sub.floor = sub.seen[ids[0]] + 1; // never look below an id we forget
    ids = ids.filter(function (id) { if (sub.seen[id] < sub.floor) { delete sub.seen[id]; return false; } return true; });
  }
}

// ------------------------------------------------------------ helpers
/** UUID-shaped, derived from trigger and record, so a resend carries the same requestId (≤ 36 ASCII, documented). */
function studioStarterRequestId_(triggerId, recordId) {
  const hex = bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, triggerId + '|' + recordId)).slice(0, 32);
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-');
}

function studioStarterLocked_(fn) {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(10000)) throw new AppError('BUSY', 'Another Studio update for this person is running. Try again.');
  try {
    return fn(PropertiesService.getUserProperties());
  } finally {
    lock.releaseLock();
  }
}

function studioStarterKeys_(props) {
  return Object.keys(props.getProperties()).filter(function (k) { return k.indexOf(STUDIO_STARTER_KEY) === 0; });
}

function studioStarterEnsurePoll_() {
  const has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === STUDIO_STARTER_POLL; });
  if (!has) ScriptApp.newTrigger(STUDIO_STARTER_POLL).timeBased().everyHours(1).create(); // add-ons: at most hourly
}

function studioStarterDropPoll_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === STUDIO_STARTER_POLL) ScriptApp.deleteTrigger(t); });
}

function studioStarterEffective_() {
  try {
    return String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  } catch (e) {
    return '';
  }
}

/** First value of a lifecycle input, as a string. */
function studioStarterInput_(inputs, id) {
  const v = inputs && inputs[id] || {};
  const list = v.stringValues || [];
  return list.length ? String(list[0]) : '';
}

function studioStarterTable_(name) {
  const t = String(name || '').trim();
  if (studioStarterTableNames_().indexOf(t) === -1) throw new AppError('FORBIDDEN', 'Table "' + t + '" can\'t start Studio flows. Choose one of: ' + studioStarterTableNames_().join(', ') + '.');
  return t;
}

/** Allowed tables that exist and have a creation timestamp (the starter needs one to find new records). */
function studioStarterTableNames_() {
  return Object.keys(STUDIO_STARTER_TABLES).filter(function (t) {
    return STUDIO_STARTER_TABLES[t] === true && Object.prototype.hasOwnProperty.call(SCHEMAS, t) && !!studioStarterCreatedField_(t);
  });
}

function studioStarterCreatedField_(table) {
  const fields = SCHEMAS[table].fields;
  return Object.keys(fields).filter(function (f) { return fields[f].auto === 'create' && !fields[f].hidden; })[0] || '';
}
