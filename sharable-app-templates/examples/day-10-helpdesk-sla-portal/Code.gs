/**
 * Day 10: Customer Support SLA Helpdesk & Ticket Portal
 * Container-bound Google Apps Script backend with dynamic ID discovery,
 * transactional LockService concurrency, business-hours SLA engine,
 * and multi-account session defense.
 *
 * WHO CAN DO WHAT — checked on the server for every call (api() and doPost alike):
 * - Customers: anyone who can open the web app, signed in or not. They can list the categories,
 *   open a ticket (they receive its number and a private access key, shown once), and read and
 *   answer their own ticket with that number and key. They never see internal notes, other
 *   tickets, agent emails or the queue. Priority and assignee come from the category, not from them.
 * - Agents: rows with status "Active" in the Agents sheet. The signed-in Google account
 *   (Session.getActiveUser) must equal the row's email. autoSetupAllAtOnce adds the person who runs
 *   it (the owner) as an agent. Agents see the queue and full threads with internal notes, reply,
 *   assign and resolve.
 * Session.getActiveUser() is blank for anonymous visitors, and usually for people outside the owner's
 * Google Workspace domain when the web app runs as the owner. So with "Execute as: Me / Anyone":
 * customers use the web app link, agents use the in-sheet launcher (menu → Launch Helpdesk). A
 * Workspace domain deployment ("Anyone within <domain>") also identifies agents in the web app.
 */

var APP_NAME = 'Support SLA Helpdesk';

// access: 'public' = anyone who can open the web app; 'agent' = an Active row in the Agents sheet.
var APP_ROUTES = {
  'helpdesk.whoami': { access: 'public', handler: whoAmI_ },
  'helpdesk.categories': { access: 'public', handler: listCategories_ },
  'helpdesk.create': { access: 'public', handler: createTicket_ },
  'helpdesk.track': { access: 'public', handler: trackTicket_ },
  'helpdesk.customerReply': { access: 'public', handler: customerReply_ },
  'helpdesk.list': { access: 'agent', handler: listTickets_ },
  'helpdesk.get': { access: 'agent', handler: getTicket_ },
  'helpdesk.reply': { access: 'agent', handler: replyTicket_ },
  'helpdesk.assign': { access: 'agent', handler: assignTicket_ },
  'helpdesk.resolve': { access: 'agent', handler: resolveTicket_ },
  'helpdesk.agents': { access: 'agent', handler: listAgents_ }
};

var TICKET_HEADERS = ['id', 'ticketNumber', 'subject', 'customerName', 'customerEmail', 'priority', 'category', 'status', 'assignedTo', 'slaFirstResponse', 'slaResolution', 'firstRespondedAt', 'resolvedAt', 'closedAt', 'csatRating', 'createdAt', 'accessKeyHash'];
var LIMITS = { name: 120, email: 254, subject: 200, body: 5000, perEmailPer10Min: 5, allPer10Min: 100 };

function onOpen(e) {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('🎧 Support Helpdesk')
    .addItem('Launch Helpdesk (In-Sheet)', 'launchHelpdeskApp')
    .addItem('⚡ 1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
    .addSeparator()
    .addItem('Sync IDs & Settings', 'syncAppIds')
    .addItem('📖 Operations Manual', 'viewOperationsManual')
    .addToUi();
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.manual === '1') {
    return HtmlService.createHtmlOutputFromFile('usersetup')
      .setTitle('Operations Manual — ' + APP_NAME)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  // One page for both: it asks helpdesk.whoami and shows the agent console only to agents.
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var body = (e && e.postData && e.postData.contents) ? JSON.parse(e.postData.contents) : {};
    var res = handleAction_(String(body.action || ''), body.payload || {});
    return ContentService.createTextOutput(JSON.stringify({ ok: true, data: res }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: { code: err.code || 'INTERNAL', message: err.message } }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function launchHelpdeskApp() {
  var html = HtmlService.createHtmlOutputFromFile('Index')
    .setWidth(1100)
    .setHeight(750);
  SpreadsheetApp.getUi().showModalDialog(html, APP_NAME);
}

function viewOperationsManual() {
  var html = HtmlService.createHtmlOutputFromFile('usersetup')
    .setWidth(950)
    .setHeight(700);
  SpreadsheetApp.getUi().showModalDialog(html, 'Operations Manual — ' + APP_NAME);
}

/** The page's only server entry point (google.script.run.api). */
function api(action, payload) {
  try {
    return { ok: true, data: handleAction_(String(action || ''), payload || {}) };
  } catch (err) {
    return { ok: false, error: { code: err.code || 'INTERNAL', message: err.message } };
  }
}

function handleAction_(action, payload) {
  var route = Object.prototype.hasOwnProperty.call(APP_ROUTES, action) ? APP_ROUTES[action] : null;
  if (!route) fail_('NOT_FOUND', 'Unknown action: ' + action);
  var agent = currentAgent_();
  if (route.access === 'agent' && !agent) {
    fail_('FORBIDDEN', 'This needs a helpdesk agent account. Agents open the helpdesk from the spreadsheet menu (Launch Helpdesk) or sign in with the Google account listed in the Agents sheet.');
  }
  return route.handler(payload || {}, agent);
}

function fail_(code, message) {
  var err = new Error(message);
  err.code = code;
  throw err;
}

/**
 * The signed-in person if they are an Active agent, else null. Blank identity (anonymous visitor,
 * or a consumer account outside the owner's domain on an "Execute as me" web app) is never an agent.
 */
function currentAgent_() {
  var email = '';
  try { email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase(); } catch (e) { email = ''; }
  if (!email) return null;
  var agents = readRows_('Agents');
  for (var i = 0; i < agents.length; i++) {
    var a = agents[i];
    if (String(a.email || '').trim().toLowerCase() === email && String(a.status) === 'Active') {
      return { id: String(a.id), name: String(a.name || email), email: email };
    }
  }
  return null;
}

// ------------------------------------------------------------- Public (customer) routes

function whoAmI_(p, agent) {
  return { appName: APP_NAME, agent: agent ? { name: agent.name, email: agent.email } : null };
}

function listCategories_() {
  return readRows_('Categories')
    .filter(function (r) { return r.name; })
    .map(function (r) { return { id: r.id, name: r.name }; });
}

/**
 * Opens a ticket. Customers get the category's priority and assignee; agents may set a priority.
 * Returns the ticket number and an access key (shown once; only its SHA-256 is stored).
 */
function createTicket_(p, agent) {
  var subject = text_(p.subject, LIMITS.subject);
  var email = text_(p.customerEmail, LIMITS.email).toLowerCase();
  var name = text_(p.customerName, LIMITS.name) || email.split('@')[0];
  var message = text_(p.initialMessage, LIMITS.body);
  if (subject.length < 3) fail_('VALIDATION', 'Please describe the issue in a subject of at least 3 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail_('VALIDATION', 'Enter a valid email address so we can reply.');
  if (!agent) throttle_(email);

  var category = findCategory_(p.category);
  var priority = (agent && /^P[1-4]$/.test(String(p.priority))) ? String(p.priority) : (category && /^P[1-4]$/.test(String(category.defaultPriority)) ? String(category.defaultPriority) : 'P3');
  var targets = HelpdeskService.getPriorityTargets(priority);
  var accessKey = Utilities.getUuid();

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Tickets');
    if (!sheet) fail_('CONFIG', 'Run 1-Click Master Auto-Setup first: the Tickets sheet is missing.');

    var now = new Date();
    var nowIso = now.toISOString();
    var ticket = {
      id: 'TKT_' + Utilities.getUuid(),
      ticketNumber: HelpdeskService.generateTicketNumber(now.getFullYear(), nextSequence_('HD_TICKET_SEQ')),
      subject: sanitize_(subject),
      customerName: sanitize_(name),
      customerEmail: sanitize_(email),
      priority: priority,
      category: sanitize_(category ? category.name : 'General Support'),
      status: 'Open',
      assignedTo: sanitize_(category && category.defaultAssignee ? category.defaultAssignee : 'Unassigned'),
      slaFirstResponse: HelpdeskService.calculateSlaDeadline(now, targets.responseHours),
      slaResolution: HelpdeskService.calculateSlaDeadline(now, targets.resolutionHours),
      firstRespondedAt: '',
      resolvedAt: '',
      closedAt: '',
      csatRating: '',
      createdAt: nowIso,
      accessKeyHash: sha256Hex_(accessKey)
    };
    sheet.appendRow(objectToRow_(headersOf_(sheet), ticket));

    if (message) {
      appendMessage_(ss, {
        ticketId: ticket.id,
        sender: ticket.customerName,
        senderType: 'customer',
        body: sanitize_(message),
        isInternal: false,
        createdAt: nowIso
      });
    }

    return {
      id: agent ? ticket.id : undefined,
      ticketNumber: ticket.ticketNumber,
      accessKey: accessKey,
      status: ticket.status,
      priority: ticket.priority,
      slaFirstResponse: ticket.slaFirstResponse,
      slaResolution: ticket.slaResolution
    };
  } finally {
    lock.releaseLock();
  }
}

/** A customer's own ticket and its public messages, with the number and key from createTicket_. */
function trackTicket_(p) {
  var found = ticketForCustomer_(p.ticketNumber, p.accessKey);
  var t = found.ticket;
  return {
    ticketNumber: t.ticketNumber,
    subject: t.subject,
    status: t.status,
    priority: t.priority,
    category: t.category,
    createdAt: t.createdAt,
    slaFirstResponse: t.slaFirstResponse,
    firstRespondedAt: t.firstRespondedAt,
    resolvedAt: t.resolvedAt,
    messages: messagesFor_(t.id).filter(function (m) { return !isTrue_(m.isInternal); }).map(function (m) {
      return { sender: m.sender, senderType: m.senderType, body: m.body, createdAt: m.createdAt };
    })
  };
}

/** A customer's answer on their own ticket; re-opens a ticket that waited for them or was resolved. */
function customerReply_(p) {
  var body = text_(p.body, LIMITS.body);
  if (!body) fail_('VALIDATION', 'Write a message first.');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var found = ticketForCustomer_(p.ticketNumber, p.accessKey);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    appendMessage_(ss, {
      ticketId: found.ticket.id,
      sender: found.ticket.customerName,
      senderType: 'customer',
      body: sanitize_(body),
      isInternal: false,
      createdAt: new Date().toISOString()
    });
    if (found.ticket.status === 'Waiting Customer' || found.ticket.status === 'Resolved') {
      setTicketFields_(found.rowIndex, { status: 'Open', resolvedAt: '' });
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// ------------------------------------------------------------- Agent routes

function listTickets_(p) {
  var now = new Date().toISOString();
  var rows = readRows_('Tickets').filter(function (r) {
    if (!r.id) return false;
    if (p.status && r.status !== p.status) return false;
    if (p.priority && r.priority !== p.priority) return false;
    return true;
  }).map(function (r) {
    var t = withoutSecrets_(r);
    t.slaStatus = HelpdeskService.timeRemaining(t.slaResolution, now);
    return t;
  });
  rows.sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
  return rows;
}

function getTicket_(p) {
  if (!p.id) fail_('VALIDATION', 'Missing ticket id');
  var rows = readRows_('Tickets');
  var ticket = null;
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(p.id) || String(rows[i].ticketNumber) === String(p.id)) { ticket = withoutSecrets_(rows[i]); break; }
  }
  if (!ticket) fail_('NOT_FOUND', 'Ticket not found: ' + p.id);
  ticket.slaStatus = HelpdeskService.timeRemaining(ticket.slaResolution);
  return { ticket: ticket, messages: messagesFor_(ticket.id) };
}

/** Agent reply or internal note. The sender is the signed-in agent, never a name from the page. */
function replyTicket_(p, agent) {
  if (!p.ticketId) fail_('VALIDATION', 'ticketId is required');
  var body = text_(p.body, LIMITS.body);
  if (!body) fail_('VALIDATION', 'Message body is required');
  var isInternal = p.isInternal === true;

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var found = ticketById_(p.ticketId);
    var nowIso = new Date().toISOString();
    var msg = appendMessage_(ss, {
      ticketId: found.ticket.id,
      sender: sanitize_(agent.name),
      senderType: 'agent',
      body: sanitize_(body),
      isInternal: isInternal,
      createdAt: nowIso
    });
    if (!isInternal) {
      var patch = {};
      if (!found.ticket.firstRespondedAt) patch.firstRespondedAt = nowIso;
      if (found.ticket.status === 'Open' || found.ticket.status === 'In Progress') patch.status = 'Waiting Customer';
      setTicketFields_(found.rowIndex, patch);
    }
    return msg;
  } finally {
    lock.releaseLock();
  }
}

/** Assigns to an Active agent (by id or name from the Agents sheet). */
function assignTicket_(p) {
  if (!p.ticketId) fail_('VALIDATION', 'ticketId required');
  var wanted = String(p.agentId || p.agentName || '').trim().toLowerCase();
  var target = readRows_('Agents').filter(function (a) {
    return String(a.status) === 'Active' && (String(a.id).toLowerCase() === wanted || String(a.name).trim().toLowerCase() === wanted);
  })[0];
  if (!target) fail_('VALIDATION', 'Choose an active agent from the Agents sheet.');

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var found = ticketById_(p.ticketId);
    var patch = { assignedTo: sanitize_(target.name) };
    if (found.ticket.status === 'Open') patch.status = 'In Progress';
    setTicketFields_(found.rowIndex, patch);
    return { success: true, assignedTo: target.name };
  } finally {
    lock.releaseLock();
  }
}

function resolveTicket_(p) {
  if (!p.ticketId) fail_('VALIDATION', 'ticketId required');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var found = ticketById_(p.ticketId);
    setTicketFields_(found.rowIndex, { status: 'Resolved', resolvedAt: new Date().toISOString() });
    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

function listAgents_() {
  return readRows_('Agents').filter(function (r) { return r.id; }).map(function (r) {
    return { id: r.id, name: r.name, department: r.department, status: r.status };
  });
}

// ------------------------------------------------------------- Setup & Helpers

function autoSetupAllAtOnce() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var schemas = [
    {
      name: 'Tickets',
      headers: TICKET_HEADERS,
      widths: [120, 140, 240, 160, 180, 100, 140, 120, 140, 180, 180, 180, 180, 180, 100, 180, 120]
    },
    {
      name: 'Messages',
      headers: ['id', 'ticketId', 'sender', 'senderType', 'body', 'isInternal', 'createdAt'],
      widths: [120, 140, 160, 100, 350, 90, 180]
    },
    {
      name: 'Agents',
      headers: ['id', 'name', 'email', 'department', 'status'],
      widths: [100, 160, 200, 140, 100]
    },
    {
      name: 'Categories',
      headers: ['id', 'name', 'defaultPriority', 'defaultAssignee'],
      widths: [100, 160, 120, 160]
    }
  ];

  schemas.forEach(function (spec) {
    var sheet = ss.getSheetByName(spec.name);
    if (!sheet) sheet = ss.insertSheet(spec.name);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(spec.headers);
      var headerRange = sheet.getRange(1, 1, 1, spec.headers.length);
      headerRange.setBackground('#0f766e').setFontColor('#ffffff').setFontWeight('bold');
      sheet.setFrozenRows(1);
      spec.widths.forEach(function (w, idx) { sheet.setColumnWidth(idx + 1, w); });
    } else {
      // A sheet from an older version: add the missing columns at the end (rows map by header name).
      var have = headersOf_(sheet);
      var missing = spec.headers.filter(function (h) { return have.indexOf(h) === -1; });
      if (missing.length) sheet.getRange(1, have.length + 1, 1, missing.length).setValues([missing]);
    }
  });

  // The person running setup (the owner) becomes the first agent, so the console works for them.
  var aSheet = ss.getSheetByName('Agents');
  var me = '';
  try { me = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { me = ''; }
  var agents = readRows_('Agents');
  if (me && !agents.some(function (a) { return String(a.email || '').toLowerCase() === me; })) {
    aSheet.appendRow(['AGT_OWNER', 'Owner', me, 'Administration', 'Active']);
  }
  // Sample agents (example.com addresses cannot sign in; they only fill the assignee list).
  if (agents.length === 0) {
    aSheet.appendRow(['AGT_1', 'Priya Sharma', 'priya@example.com', 'Technical Support', 'Active']);
    aSheet.appendRow(['AGT_2', 'Rahul Verma', 'rahul@example.com', 'Billing & Accounts', 'Active']);
    aSheet.appendRow(['AGT_3', 'Ananya Patel', 'ananya@example.com', 'Customer Success', 'Active']);
  }

  // Seed default categories if empty
  var cSheet = ss.getSheetByName('Categories');
  if (cSheet.getLastRow() <= 1) {
    cSheet.appendRow(['CAT_1', 'Bug / Technical Issue', 'P1', 'Priya Sharma']);
    cSheet.appendRow(['CAT_2', 'Billing & Invoicing', 'P2', 'Rahul Verma']);
    cSheet.appendRow(['CAT_3', 'Product Question', 'P3', 'Ananya Patel']);
    cSheet.appendRow(['CAT_4', 'Feature Request', 'P4', 'Ananya Patel']);
  }

  // Ticket numbers continue after the highest one already in the sheet (survives deleted rows).
  var props = PropertiesService.getScriptProperties();
  var highest = readRows_('Tickets').reduce(function (max, t) {
    var m = /-(\d+)$/.exec(String(t.ticketNumber || ''));
    return m ? Math.max(max, parseInt(m[1], 10)) : max;
  }, Number(props.getProperty('HD_TICKET_SEQ') || 0));
  props.setProperty('HD_TICKET_SEQ', String(highest));

  // Pin IDs
  syncAppIds();
  SpreadsheetApp.getUi().alert('⚡ Auto-Setup Complete: Tickets, Messages, Agents, and Categories tables ready. You (' + (me || 'the owner') + ') are an agent; add teammates in the Agents sheet.');
}

function syncAppIds() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SPREADSHEET_ID', ss.getId());
  try {
    props.setProperty('SCRIPT_ID', ScriptApp.getScriptId());
  } catch (e) {}
}

/** Next number of a counter kept in Script Properties; call only while holding the script lock. */
function nextSequence_(key) {
  var props = PropertiesService.getScriptProperties();
  var next = (parseInt(props.getProperty(key), 10) || 0) + 1;
  props.setProperty(key, String(next));
  return next;
}

/** At most 5 tickets per email and 100 in total per 10 minutes from the public form. */
function throttle_(email) {
  var cache = CacheService.getScriptCache();
  var keys = ['hd-create:' + email, 'hd-create:all'];
  var limits = [LIMITS.perEmailPer10Min, LIMITS.allPer10Min];
  var counts = keys.map(function (k) { return parseInt(cache.get(k), 10) || 0; });
  if (counts[0] >= limits[0] || counts[1] >= limits[1]) fail_('RATE_LIMIT', 'Too many requests just now. Please wait a few minutes and try again.');
  keys.forEach(function (k, i) { cache.put(k, String(counts[i] + 1), 600); });
}

function findCategory_(name) {
  var wanted = String(name || '').trim().toLowerCase();
  if (!wanted) return null;
  return readRows_('Categories').filter(function (c) { return String(c.name || '').trim().toLowerCase() === wanted; })[0] || null;
}

function ticketForCustomer_(ticketNumber, accessKey) {
  var number = String(ticketNumber || '').trim().toUpperCase();
  var key = String(accessKey || '').trim();
  var notFound = 'No ticket matches that number and access key.';
  if (!number || !key) fail_('NOT_FOUND', notFound);
  var hash = sha256Hex_(key);
  var rows = readRows_('Tickets');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].ticketNumber).toUpperCase() === number) {
      if (!rows[i].accessKeyHash || String(rows[i].accessKeyHash) !== hash) fail_('NOT_FOUND', notFound);
      return { ticket: rows[i], rowIndex: i + 2 };
    }
  }
  fail_('NOT_FOUND', notFound);
}

function ticketById_(id) {
  var rows = readRows_('Tickets');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) return { ticket: rows[i], rowIndex: i + 2 };
  }
  fail_('NOT_FOUND', 'Ticket not found');
}

function setTicketFields_(rowIndex, patch) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tickets');
  var headers = headersOf_(sheet);
  Object.keys(patch).forEach(function (k) {
    var col = headers.indexOf(k);
    if (col !== -1) sheet.getRange(rowIndex, col + 1).setValue(patch[k]);
  });
}

function appendMessage_(ss, msg) {
  var mSheet = ss.getSheetByName('Messages');
  if (!mSheet) fail_('CONFIG', 'Run 1-Click Master Auto-Setup first: the Messages sheet is missing.');
  msg.id = 'MSG_' + Utilities.getUuid();
  mSheet.appendRow(objectToRow_(headersOf_(mSheet), msg));
  return msg;
}

function messagesFor_(ticketId) {
  var list = readRows_('Messages').filter(function (m) { return String(m.ticketId) === String(ticketId); });
  list.sort(function (a, b) { return new Date(a.createdAt) - new Date(b.createdAt); });
  return list;
}

function withoutSecrets_(row) {
  var copy = {};
  Object.keys(row).forEach(function (k) { if (k !== 'accessKeyHash') copy[k] = row[k]; });
  return copy;
}

function readRows_(sheetName) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var rows = [];
  for (var i = 1; i < data.length; i++) rows.push(rowToObject_(headers, data[i]));
  return rows;
}

function headersOf_(sheet) {
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
}

function sha256Hex_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text)).map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function isTrue_(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

function text_(v, max) {
  return String(v === null || v === undefined ? '' : v).trim().slice(0, max);
}

function rowToObject_(headers, row) {
  var obj = {};
  for (var i = 0; i < headers.length; i++) {
    var val = row[i];
    if (val instanceof Date) val = val.toISOString();
    obj[headers[i]] = val;
  }
  return obj;
}

function objectToRow_(headers, obj) {
  return headers.map(function (h) { return obj[h] !== undefined ? obj[h] : ''; });
}

function sanitize_(val) {
  if (val === null || val === undefined) return '';
  var s = String(val).trim();
  if (/^[=+@-]/.test(s)) s = "'" + s; // CSV / formula injection guard
  return s;
}
