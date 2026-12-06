# 49 · Support ticket triage, SLA deadline tracking, and resolution workflow

**Problem.** Customer support teams and internal IT helpdesks fail to meet contractual Service Level Agreements (SLAs) because standard timestamp calculations fail to account for business operating hours, overnight pauses, and weekend rollovers. Furthermore, concurrent ticket assignment and replies cause agent collisions, duplicate responses, and leaked internal diagnostics.

**Recommended solution.** Implement a robust helpdesk SLA tracking architecture inside Google Apps Script:

- `HelpdeskService.gs`: Pure mathematical business-hours calculation engine (09:00 AM – 06:00 PM, Monday–Friday) with weekend rollover logic and real-time SLA breach detection.
- `Tickets & Messages Schema`: Relational support ticket entity linked with an immutable conversation message thread.
- `Concurrency Protection`: Atomic ticket number generation (`TKT-YYYY-XXXX`) and message appending guarded by `LockService.getScriptLock(10000)`.
- `Privacy Segregation`: Separate public customer-facing answers from private internal staff diagnostic notes (`isInternal: true`).
- `Multi-Account Session Defense`: Primary in-sheet modal dialog launcher (`SpreadsheetApp.getUi().showModalDialog`) preventing Google Workspace multi-login cookie clash.

**Prerequisites.** An app project created with `create-app --blueprint helpdesk` or the Day 10 Sharable Template.

---

## 1. Helpdesk Schema Design

Add the following entity definitions to `Schemas.gs` or the container-bound spreadsheet:

```javascript
const HELPDESK_TABLES = {
  Tickets: {
    name: 'Tickets',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'ticketNumber', type: 'string', required: true },
      { name: 'subject', type: 'string', required: true },
      { name: 'customerName', type: 'string', required: true },
      { name: 'customerEmail', type: 'email', required: true },
      { name: 'priority', type: 'string', default: 'P3' }, // P1, P2, P3, P4
      { name: 'category', type: 'string', default: 'General Support' },
      { name: 'status', type: 'string', default: 'Open' }, // Open, In Progress, Waiting Customer, Resolved, Closed
      { name: 'assignedTo', type: 'string', default: 'Unassigned' },
      { name: 'slaFirstResponse', type: 'string' },
      { name: 'slaResolution', type: 'string' },
      { name: 'firstRespondedAt', type: 'string' },
      { name: 'resolvedAt', type: 'string' },
      { name: 'closedAt', type: 'string' },
      { name: 'csatRating', type: 'number' },
      { name: 'createdAt', type: 'string', required: true }
    ]
  },
  Messages: {
    name: 'Messages',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'ticketId', type: 'string', required: true },
      { name: 'sender', type: 'string', required: true },
      { name: 'senderType', type: 'string', default: 'agent' }, // customer, agent
      { name: 'body', type: 'string', required: true },
      { name: 'isInternal', type: 'boolean', default: false },
      { name: 'createdAt', type: 'string', required: true }
    ]
  }
};
```

---

## 2. Business-Hours SLA Calculation Engine

Implement pure SLA math in `HelpdeskService.gs` to guarantee deterministic deadlines without time drift:

```javascript
var HelpdeskService = {
  DEFAULT_CONFIG: { startHour: 9, endHour: 18, workDays: [1, 2, 3, 4, 5] },
  
  calculateSlaDeadline: function (createdTime, targetHours, config) {
    config = Object.assign({}, this.DEFAULT_CONFIG, config || {});
    var current = this.snapToBusinessHours_(new Date(createdTime), config);
    var remainingMinutes = Math.round(targetHours * 60);

    while (remainingMinutes > 0) {
      var currentHour = current.getHours();
      var currentMinute = current.getMinutes();
      var minutesLeftToday = (config.endHour * 60) - (currentHour * 60 + currentMinute);

      if (minutesLeftToday <= 0) {
        current = this.advanceToNextWorkDay_(current, config);
        continue;
      }

      if (remainingMinutes <= minutesLeftToday) {
        current.setMinutes(current.getMinutes() + remainingMinutes);
        remainingMinutes = 0;
      } else {
        remainingMinutes -= minutesLeftToday;
        current = this.advanceToNextWorkDay_(current, config);
      }
    }
    return current.toISOString();
  },

  timeRemaining: function (deadlineIso, nowTime) {
    if (!deadlineIso) return { minutes: 0, isBreached: false, label: 'No SLA' };
    var deadline = new Date(deadlineIso).getTime();
    var now = nowTime ? new Date(nowTime).getTime() : Date.now();
    var diffMinutes = Math.round((deadline - now) / (60 * 1000));
    return {
      minutes: diffMinutes,
      isBreached: diffMinutes < 0,
      label: diffMinutes >= 0 ? Math.floor(diffMinutes / 60) + 'h ' + (diffMinutes % 60) + 'm left' : 'Breached by ' + Math.abs(diffMinutes) + 'm'
    };
  }
};
```

---

## 3. Who may call what — checked on the server

A helpdesk usually has two audiences: customers (often without a Google account the app can see) and agents. Every top-level function is callable from the page with `google.script.run`, and a web app deployed as *Execute as: Me / Anyone* runs every call **as the owner**, so the server must decide, for every action, whether the caller may do it. Labels such as `role: 'viewer'` in a route table do nothing unless the dispatcher checks them.

```javascript
var APP_ROUTES = {
  'helpdesk.create':        { access: 'public', handler: createTicket_ },   // customer: new ticket → number + access key
  'helpdesk.track':         { access: 'public', handler: trackTicket_ },    // number + key → own ticket, public messages only
  'helpdesk.customerReply': { access: 'public', handler: customerReply_ },
  'helpdesk.list':          { access: 'agent',  handler: listTickets_ },    // queue, internal notes, assign, resolve…
  'helpdesk.reply':         { access: 'agent',  handler: replyTicket_ }
};

function handleAction_(action, payload) {
  var route = Object.prototype.hasOwnProperty.call(APP_ROUTES, action) ? APP_ROUTES[action] : null;
  if (!route) fail_('NOT_FOUND', 'Unknown action: ' + action);
  var agent = currentAgent_();               // Active row in the Agents sheet whose email = Session.getActiveUser()
  if (route.access === 'agent' && !agent) fail_('FORBIDDEN', 'This needs a helpdesk agent account.');
  return route.handler(payload, agent);      // api() and doPost both come through here
}
```

- `Session.getActiveUser().getEmail()` is blank for anonymous visitors and usually for accounts outside the owner's Workspace domain when the web app runs as the owner (platform rule 9 in the master skill). Blank is never an agent. Agents therefore use the in-sheet launcher (`showModalDialog`), where the person at the keyboard is identified; customers use the web app link.
- The customer gets a random access key once (`Utilities.getUuid()`); the sheet stores only its SHA-256 (`Utilities.computeDigest`). A wrong key and an unknown number give the same "not found" answer.
- Customers never choose the priority, the assignee, the sender name or `isInternal`: the server takes them from the category and from the signed-in agent.

## 4. Concurrency Protection & Ticket Numbering

Take the number from a counter under the script lock, not from the row count: `getLastRow()` gives a used number again after someone deletes a row.

```javascript
function createTicket_(p, agent) {
  // …validate p, throttle anonymous callers (CacheService), look up the category…
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var now = new Date();
    var ticketNumber = HelpdeskService.generateTicketNumber(now.getFullYear(), nextSequence_('HD_TICKET_SEQ'));
    var accessKey = Utilities.getUuid();
    sheet.appendRow(objectToRow_(headersOf_(sheet), {
      id: 'TKT_' + Utilities.getUuid(), ticketNumber: ticketNumber,
      subject: sanitize_(subject), customerName: sanitize_(name), customerEmail: sanitize_(email),  // formula-injection guard
      priority: priority, status: 'Open', accessKeyHash: sha256Hex_(accessKey), createdAt: now.toISOString()
      // …SLA deadlines from HelpdeskService.calculateSlaDeadline…
    }));
    return { ticketNumber: ticketNumber, accessKey: accessKey };   // the key is shown once
  } finally {
    lock.releaseLock();
  }
}

function nextSequence_(key) {   // call only while holding the script lock
  var props = PropertiesService.getScriptProperties();
  var next = (parseInt(props.getProperty(key), 10) || 0) + 1;
  props.setProperty(key, String(next));
  return next;
}
```

The complete version is `sharable-app-templates/examples/day-10-helpdesk-sla-portal/Code.gs`.

---

## 5. Testing & Verification

Run the pure engine tests directly with Node:

```bash
node --test sharable-app-templates/examples/day-10-helpdesk-sla-portal/tests/test-helpdesk-math.mjs
```

Run the server code on the kit's Apps Script fakes as an anonymous visitor, a customer with their key and an agent (refusals, hidden internal notes, numbering after a deleted row, formula text, throttling):

```bash
node --test tests/sharable-apps-behaviour.test.mjs
```

Not covered locally: what `Session.getActiveUser()` returns on your real deployment. After deploying, open the web app in a private window (you must get the customer view) and the in-sheet launcher as an agent (you must get the queue).
