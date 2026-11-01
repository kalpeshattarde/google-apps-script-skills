---
name: gas-approval-workflow-templates
description: Multi-step approval workflow templates for Google Apps Script: state machine transitions, one-click email approvals with tamper-proof HMAC tokens, audit history logging, balance/quota deduction, escalation triggers, and dual web/in-sheet approval interfaces.
---

# Multi-Step Business Approval Workflow Templates

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Concurrency: [recipes/09-locks-concurrency.md](../../recipes/09-locks-concurrency.md). Email triggers: [recipes/16-email-whatsapp-messaging.md](../../recipes/16-email-whatsapp-messaging.md). Workflow engine: `skills/gas-business-workflow-engine/SKILL.md`.

Use this skill when building Google Apps Script templates for leave requests, expense reimbursements, purchase order approvals, document signoffs, and discount overrides that require reliable state machines, email action buttons, and complete audit tracking.

---

## 1. Approval Lifecycle & State Transitions

Approvals must follow an explicit, single-direction state transition machine. Re-submitting or approving already decided records must be blocked:

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> PendingReview: Employee Submits
    
    state PendingReview {
        [*] --> ManagerEvaluation
        ManagerEvaluation --> Escalated: Overdue >48h
        Escalated --> ManagerEvaluation: Reassigned
    }
    
    PendingReview --> Approved: One-Click Email / Web Portal
    PendingReview --> Rejected: One-Click Email / Web Portal
    
    Approved --> [*]: Balance Deducted & Notified
    Rejected --> [*]: Reason Recorded & Notified
```

### State Transition Validation Rules

1. **No Self-Approval**: If `submitterEmail === approverEmail`, throw a `VALIDATION` error immediately. A secondary manager or admin must review.
2. **Idempotent Decisions**: If an approver clicks an approval link twice, the second execution returns the previous decision status without duplicating side effects.
3. **Atomic Balance Deductions**: When approving leave or expense claims, wrap the status change and quota deduction in a single `LockService` write block.

---

## 2. Tamper-Proof One-Click Email Action Links

Executives and busy managers frequently prefer approving or rejecting requests directly from their Gmail inbox on mobile rather than logging into a web application.

Use the pre-built `templates/sharable-app-templates/core/ApprovalEngine.gs` module to generate cryptographic HMAC-SHA256 signature tokens.

### Token Generation & Email Dispatch

```javascript
function sendApprovalEmail(requestRecord) {
  var engine = ApprovalEngine;
  var approverEmail = requestRecord.managerEmail;
  var links = engine.generateActionLinks(requestRecord.id, approverEmail);

  var htmlBody = [
    '<h2>New Leave Request: ' + escapeHtml_(requestRecord.employeeName) + '</h2>',
    '<p><strong>Dates:</strong> ' + requestRecord.startDate + ' to ' + requestRecord.endDate + ' (' + requestRecord.days + ' days)</p>',
    '<p><strong>Reason:</strong> ' + escapeHtml_(requestRecord.reason) + '</p>',
    '<p style="margin-top: 24px;">',
    '  <a href="' + links.approveUrl + '" style="background:#0d9488;color:#fff;padding:12px 24px;text-decoration:none;border-radius:6px;font-weight:bold;margin-right:12px;">✅ Approve Request</a>',
    '  <a href="' + links.rejectUrl + '" style="background:#e11d48;color:#fff;padding:12px 24px;text-decoration:none;border-radius:6px;font-weight:bold;">❌ Reject Request</a>',
    '</p>',
    '<p style="color:#64748b;font-size:12px;margin-top:20px;">Link valid for 72 hours. Powered by your private Google Sheet.</p>'
  ].join('\n');

  MailApp.sendEmail({
    to: approverEmail,
    subject: 'Action Required: Leave Request for ' + requestRecord.employeeName,
    htmlBody: htmlBody
  });
}
```

### Verifying Decision in `doGet(e)`

When the manager clicks the link in Gmail, Google Apps Script routes to `doGet`:

```javascript
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || '';

  if (action === 'approval_action') {
    var p = e.parameter;
    var verify = ApprovalEngine.verifyActionToken(p.rec, p.act, p.approver, p.exp, p.token);
    if (!verify.valid) {
      return renderErrorCard_(verify.error);
    }

    var result = ApprovalEngine.processDecision({
      recordId: p.rec,
      decision: p.act, // 'approve' or 'reject' → APPROVED / REJECTED; anything else throws
      actorEmail: p.approver,
      sheetName: 'LeaveRequests',
      idColumn: 1,
      statusColumn: 5
    });

    return renderDecisionCard_(result);
  }

  // Standard web app rendering. Keep the default X-Frame-Options (no ALLOWALL): other sites
  // must not be able to frame an approval page.
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Leave Approval Portal');
}
```

Once a request is `APPROVED` or `REJECTED`, `processDecision` returns `alreadyDecided` for every later click, so the other link in the email can't change the decision.

**Before you deploy:**
- The person approving must be able to open the web app, so **Who has access** can't stay "Only myself". Use "Anyone within <your domain>" or "Anyone with a Google account". The signed token is what proves the link's approver.
- The link decides on first open (a GET). Anything that opens links in emails automatically, such as a mail security scanner, would decide in the manager's name (unverified whether your mail system does this). If that matters, have the link open a page that shows the request with Approve / Reject buttons, and decide only on the button (`google.script.run`).

---

## 3. Dedicated Audit Trail Ledger

Every approval template must maintain an immutable `ApprovalsAudit` tab to provide transparency and accountability:

| Column | Header | Description |
|---|---|---|
| A | Timestamp | Execution timestamp (`yyyy-MM-dd HH:mm:ss`) |
| B | Record ID | The unique request identifier (e.g. `LR-2026-0042`) |
| C | Actor | Email address of the person who approved/rejected |
| D | Previous Status | e.g. `PENDING` |
| E | New Status | e.g. `APPROVED` or `REJECTED` |
| F | Notes / Reason | Justification or comments provided by the reviewer |

---

## 4. Automatic Escalation Trigger

For time-sensitive approvals (such as urgent travel or client quotes), schedule a time-driven trigger to escalate pending requests that have been idle for >48 hours:

```javascript
function checkOverdueApprovals() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('LeaveRequests');
  var data = sheet.getDataRange().getValues();
  var now = Date.now();
  var ESCALATION_THRESHOLD_MS = 48 * 3600 * 1000; // 48 hours

  for (var i = 1; i < data.length; i++) {
    var status = String(data[i][4]).toUpperCase();
    var submittedDate = new Date(data[i][1]).getTime();
    
    if (status === 'PENDING' && (now - submittedDate > ESCALATION_THRESHOLD_MS)) {
      var recordId = data[i][0];
      var backupApprover = 'hr-escalations@example.com';
      
      // Send reminder / escalation notice
      sendEscalationAlert_(recordId, backupApprover, data[i]);
      sheet.getRange(i + 1, 5).setValue('ESCALATED');
    }
  }
}
```

---

## 5. Dual User Interface Modes

1. **Web App Portal (`Index.html`)**: Rich dashboard showing active requests, status filters (Pending / Approved / Rejected), search, and employee leave balance meters.
2. **In-Sheet Approval Sidebar / Modal**: For team admins working inside Google Sheets, provide **🚀 Approvals > Review Pending Requests** using `SpreadsheetApp.getUi().showSidebar()` or `showModalDialog()` for rapid spreadsheet-native reviews.

