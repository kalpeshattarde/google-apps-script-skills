/**
 * ApprovalEngine.gs — Reusable multi-step approval state machine and one-click email token generator.
 * Handles tamper-proof action links, state transitions, self-approval prevention, and audit trail logging.
 */

var ApprovalEngine = (function() {
  'use strict';

  var DEFAULT_EXPIRY_HOURS = 72; // 3 days

  function getSecret_() {
    var props = PropertiesService.getScriptProperties();
    var secret = props.getProperty('APPROVAL_HMAC_SECRET');
    if (!secret) {
      secret = Utilities.getUuid() + '-' + Utilities.getUuid();
      props.setProperty('APPROVAL_HMAC_SECRET', secret);
    }
    return secret;
  }

  function signPayload_(message, secret) {
    var signature = Utilities.computeHmacSha256Signature(message, secret || getSecret_());
    return signature.map(function(byte) {
      var hex = (byte < 0 ? byte + 256 : byte).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    }).join('');
  }

  // Compares without returning early on the first difference (as safeEqual_ in the kit's Utils.gs).
  function safeEqual_(a, b) {
    var x = String(a === null || a === undefined ? '' : a);
    var y = String(b === null || b === undefined ? '' : b);
    var diff = x.length ^ y.length;
    for (var i = 0; i < Math.max(x.length, y.length); i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
    return diff === 0;
  }

  // Text from links and forms is stored as text: Sheets treats a leading = + - @ as a formula
  // (as sanitizeCellValue_ in the kit's Utils.gs).
  function cell_(value) {
    if (typeof value !== 'string') return value;
    return /^[=+\-@]/.test(value) ? "'" + value : value;
  }

  // The token's action ('approve' / 'reject') or the status itself → the status written to the sheet.
  // Anything else is refused, so the "already decided" check below always recognises what was written.
  var STATUS_FOR_DECISION = { approve: 'APPROVED', approved: 'APPROVED', reject: 'REJECTED', rejected: 'REJECTED' };

  return {
    /**
     * Generate a tamper-proof approval or rejection action token.
     */
    generateActionToken: function(recordId, action, approverEmail, expiryHours) {
      var hours = expiryHours || DEFAULT_EXPIRY_HOURS;
      var expiresAt = Date.now() + (hours * 3600 * 1000);
      var payload = [recordId, action, approverEmail.toLowerCase().trim(), expiresAt].join('|');
      var sig = signPayload_(payload);
      return {
        token: sig,
        expiresAt: expiresAt,
        action: action,
        recordId: recordId,
        approverEmail: approverEmail
      };
    },

    /**
     * Verify an action token received from an email link or HTTP request.
     */
    verifyActionToken: function(recordId, action, approverEmail, expiresAt, token) {
      if (!isFinite(Number(expiresAt)) || Date.now() > Number(expiresAt)) {
        return { valid: false, error: 'Approval link has expired.' };
      }
      var payload = [recordId, action, String(approverEmail || '').toLowerCase().trim(), expiresAt].join('|');
      var expectedSig = signPayload_(payload);
      if (!safeEqual_(expectedSig, token)) {
        return { valid: false, error: 'Invalid or forged approval token.' };
      }
      return { valid: true };
    },

    /**
     * Generate one-click email action URLs.
     */
    generateActionLinks: function(recordId, approverEmail, webAppUrl) {
      var url = webAppUrl || ScriptApp.getService().getUrl();
      var approveData = this.generateActionToken(recordId, 'approve', approverEmail);
      var rejectData = this.generateActionToken(recordId, 'reject', approverEmail);

      function buildUrl(data) {
        return url + (url.indexOf('?') === -1 ? '?' : '&') +
          'action=approval_action' +
          '&rec=' + encodeURIComponent(data.recordId) +
          '&act=' + encodeURIComponent(data.action) +
          '&approver=' + encodeURIComponent(data.approverEmail) +
          '&exp=' + encodeURIComponent(data.expiresAt) +
          '&token=' + encodeURIComponent(data.token);
      }

      return {
        approveUrl: buildUrl(approveData),
        rejectUrl: buildUrl(rejectData),
        expiresAt: new Date(approveData.expiresAt)
      };
    },

    /**
     * Validate and record state transition under LockService.
     */
    processDecision: function(opts) {
      var key = String(opts.decision || '').trim().toLowerCase();
      var newStatus = Object.prototype.hasOwnProperty.call(STATUS_FOR_DECISION, key) ? STATUS_FOR_DECISION[key] : '';
      if (!newStatus) throw new Error('Unknown decision "' + opts.decision + '": use approve or reject.');
      var lock = LockService.getScriptLock();
      try {
        lock.waitLock(10000);
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        var requestsSheet = ss.getSheetByName(opts.sheetName || 'Requests');
        if (!requestsSheet) throw new Error('Sheet "' + (opts.sheetName || 'Requests') + '" not found.');

        // Verify submitter is not self-approving
        if (opts.submitterEmail && opts.actorEmail &&
            opts.submitterEmail.toLowerCase().trim() === opts.actorEmail.toLowerCase().trim()) {
          throw new Error('Self-approval is strictly forbidden. A different reviewer must approve this request.');
        }

        // Find the record row
        var data = requestsSheet.getDataRange().getValues();
        var idCol = (opts.idColumn || 1) - 1;
        var statusCol = (opts.statusColumn || 4) - 1;
        var rowIdx = -1;

        for (var i = 1; i < data.length; i++) {
          if (String(data[i][idCol]) === String(opts.recordId)) {
            rowIdx = i + 1;
            break;
          }
        }

        if (rowIdx === -1) throw new Error('Request record ' + opts.recordId + ' not found.');

        var currentStatus = String(data[rowIdx - 1][statusCol]).trim().toUpperCase();
        if (currentStatus === 'APPROVED' || currentStatus === 'REJECTED') {
          return {
            success: false,
            alreadyDecided: true,
            status: currentStatus,
            message: 'This request was already ' + currentStatus.toLowerCase() + '.'
          };
        }

        requestsSheet.getRange(rowIdx, statusCol + 1).setValue(newStatus);

        // Update audit log
        this.logAudit_(ss, {
          recordId: opts.recordId,
          actor: opts.actorEmail,
          previousStatus: currentStatus,
          newStatus: newStatus,
          notes: opts.notes || ''
        });

        return {
          success: true,
          status: newStatus,
          message: 'Request successfully ' + newStatus.toLowerCase() + '.'
        };
      } finally {
        lock.releaseLock();
      }
    },

    /**
     * Log transition into the dedicated ApprovalsAudit sheet tab.
     */
    logAudit_: function(ss, audit) {
      var auditSheet = ss.getSheetByName('ApprovalsAudit');
      if (!auditSheet) {
        auditSheet = ss.insertSheet('ApprovalsAudit');
        auditSheet.appendRow(['Timestamp', 'Record ID', 'Actor', 'Previous Status', 'New Status', 'Notes']);
        auditSheet.setFrozenRows(1);
      }
      auditSheet.appendRow([
        new Date(),
        cell_(String(audit.recordId)),
        cell_(String(audit.actor || '')),
        cell_(audit.previousStatus),
        audit.newStatus,
        cell_(String(audit.notes || ''))
      ]);
    }
  };
})();

