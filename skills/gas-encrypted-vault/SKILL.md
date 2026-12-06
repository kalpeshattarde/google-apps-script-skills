---
name: gas-encrypted-vault
description: AES-256 encrypted in-sheet secret and password vaults on Google Apps Script. Encrypt-then-MAC (HMAC-SHA256) security, PBKDF2 key derivation, granular role-based access (super-admin, dept-admin, member, auditor), instant session suspension, immutable audit logs with redacted secrets, automated Google Drive encrypted backups, and auto-clearing clipboard protection.
---

# AES-256 Encrypted In-Sheet Secret & Password Vault

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Operational architecture extracted from the production Password Locker at `apps/password-locker/`.

## 1. Zero-Trust In-Sheet Encryption Architecture

Google Sheets stores data in plaintext by default. For credential vaults, API keys, and sensitive business logins, data must be encrypted before entering the sheet.

### Cryptographic Foundation
- **Cipher:** AES-256 (CBC or GCM) with distinct IV per encrypted record.
- **Integrity:** HMAC-SHA256 Encrypt-then-MAC prevents padding oracle attacks and ciphertext tampering.
- **Key Derivation:** PBKDF2-HMAC-SHA256 (RFC 8018) deriving 256-bit encryption key and 256-bit MAC key from master secret using `Utilities.computeHmacSha256Signature`.
- **Zero Raw Secrets in Storage:** Passwords, tokens, and recovery keys are never written to sheet cells in plaintext.

```
[Plaintext Secret] ──> AES-256-CBC Encrypt ──> [Ciphertext + IV] ──> HMAC-SHA256 ──> [Encrypted Vault Payload]
                                                                                               │
                                                                                    Save to Google Sheet
```

---

## 2. Granular Role-Based Access Control (RBAC)

Access rights must be enforced on the server in every single `api()` call.

| Role | Vault Permissions | Sharing Rights | Audit Log Access |
|---|---|---|---|
| **Super Admin** | Full access to all credentials across all departments | Can share across all departments & users | Full read access |
| **Dept Admin** | Full control of credentials owned by their department | Can share within and outside their department | Department log access |
| **Member** | Uses department credentials (Restricted = view; Critical = none) | None | No access |
| **Auditor** | Reads credential metadata and history (never passwords) | None | Full read access (redacted) |
| **Viewer** | View-only on specifically shared credentials | None | No access |

### Instant Suspension Guarantee
When an employee leaves or a compromised account is flagged:
1. Flipping status from `Active` to `Suspended` in the `_Users` sheet terminates all active sessions on their very next server request.
2. Token verification checks `Auth.context()` against the live sheet row, never relying on stale browser cache.

---

## 3. Safe Client Operations & Ephemeral Clipboard

To protect secrets on client machines:

### Reveal Auto-Hide (15-Second Countdown)
When a user clicks "Reveal Password":
- The server decrypts the value and sends it over HTTPS.
- The UI displays the value with an interactive 15-second progress countdown.
- At 0 seconds, the DOM node is immediately cleared and reset to `••••••••••••`.

### Auto-Clearing Clipboard
When copying passwords to clipboard:
```javascript
function copyWithTimeout(secretText, timeoutSeconds = 30) {
  navigator.clipboard.writeText(secretText).then(() => {
    UI.toast('Password copied! Clipboard will clear in ' + timeoutSeconds + 's.', { type: 'info' });
    setTimeout(() => {
      navigator.clipboard.writeText('').catch(() => {});
    }, timeoutSeconds * 1000);
  });
}
```

---

## 4. Immutable Append-Only Audit Logging

Every interaction with a credential is permanently recorded in the `_AuditLog` sheet.

### Logged Events
- `VAULT_SIGN_IN`: User session authenticated.
- `SECRET_REVEAL`: Password unmasked (records user, timestamp, credential ID, IP/device; secret value redacted).
- `SECRET_COPY`: Password copied to clipboard.
- `SECRET_CREATE` / `SECRET_UPDATE`: Metadata changes.
- `PERMISSION_CHANGE`: Credential shared or revoked.

### Redaction Invariant
The audit log **must never** contain decrypted secrets. Server-side loggers enforce an explicit scrubber:
```javascript
function logVaultEvent_(action, credentialId, ctx, metadata = {}) {
  const safeMeta = Object.assign({}, metadata);
  delete safeMeta.password;
  delete safeMeta.secret;
  delete safeMeta.token;

  Db.create('_AuditLog', {
    action: action,
    credentialId: credentialId,
    actorEmail: ctx.email,
    actorRole: ctx.role,
    metadataJson: JSON.stringify(safeMeta),
    timestamp: new Date().toISOString()
  });
}
```

---

## 5. Automated Daily Encrypted Drive Backups

To guard against accidental sheet deletion or spreadsheet corruption:

1. **Daily Trigger:** Runs an off-hours background job (`backupVaultDatabase`).
2. **Encrypted Archive:** Dumps all vault sheets (`_Vault`, `_Departments`, `_Users`, `_Config`, `_AuditLog`), packages into an encrypted archive, and deposits into a dedicated private Google Drive folder (`PropertiesService.getScriptProperties().getProperty('BACKUP_FOLDER_ID')`).
3. **Admin Notification:** Sends an email notification to designated admin emails with backup checksum and row counts.

---

## 6. Dual Deployment Architectures

| Deployment Mode | Setup Flow | Ideal For |
|---|---|---|
| **Standalone Web App** | Script linked to private master spreadsheet. Deployed via `clasp push` and Web App URL (`/exec`). | Enterprise teams needing centralized corporate management. |
| **1-Click Sharable Template** | Bound script attached to a master template spreadsheet with `/copy` distribution link. | White-label clients self-hosting in their own Google accounts. |

---

## 7. Verification Checklist

- [ ] All passwords stored as encrypted ciphertext; zero plaintext in sheet cells.
- [ ] MAC checked before decryption to prevent padding oracle tampering.
- [ ] Audit logging records all reveals, views, and edits with secrets redacted.
- [ ] Suspended users blocked immediately on subsequent request.
- [ ] Clipboard cleared automatically after timeout (30 seconds).
- [ ] Automated backup job deposits snapshots into private Drive folder.
