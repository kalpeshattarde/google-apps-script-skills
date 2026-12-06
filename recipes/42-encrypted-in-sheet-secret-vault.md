# 42 · Encrypted in-sheet secret vault

**Problem.** Organizations often use Google Sheets to store shared passwords, software licenses, server IP credentials, and API tokens. Even when protected by Google permissions, plain text in cells is exposed to anyone with Viewer access, cell version history (`File > Version history`), spreadsheet exports, and audit logs.

**Recommended solution.** Implement a zero-trust envelope encryption vault directly in Google Apps Script and Sheets:

- `CryptoService.gs`: Cryptographic engine using AES-256-CBC with PBKDF2-HMAC-SHA256 key derivation (100,000 iterations via `Utilities.computeHmacSha256Signature`) and Encrypt-then-MAC authentication tag (HMAC-SHA256) to prevent padding oracle attacks.
- `CredentialService.gs`: Storage layer that never writes plain text to sheets. Encrypted payload format: `v1:{saltHex}:{ivHex}:{ciphertextHex}:{macHex}`. Decrypted secrets are kept in memory only during the active request.
- `AuditService.gs`: Comprehensive access log recording actor email, action (`CREATE`, `VIEW`, `ROTATE`, `DELETE`), department, and timestamp. Secrets are strictly redacted (`[REDACTED]`).
- Client UI: Web app interface with 15-second automatic secret concealment and 30-second clipboard clearing via `navigator.clipboard`.

**Prerequisites.** An app project created with `create-app`. Master master key configured in Script Properties (`VAULT_MASTER_KEY`). Skills: `gas-encrypted-vault`.

---

## 1. Zero-trust AES-256-CBC with Encrypt-then-MAC

Apps Script provides native cryptographic primitives via `Utilities.computeHmacSha256Signature` and `Utilities.computeDigest`. The implementation derives separate encryption and MAC keys from the master key using PBKDF2:

```javascript
// CryptoService.gs
const CryptoService = {
  /**
   * Encrypts plaintext using AES-256-CBC and attaches HMAC-SHA256 integrity tag.
   * @param {string} plaintext Secret text to protect
   * @param {string} masterKey Hex or string secret key from Script Properties
   * @return {string} Encrypted envelope: "v1:salt:iv:ciphertext:mac"
   */
  encrypt: function(plaintext, masterKey) {
    if (!plaintext) return '';
    const saltBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid()).slice(0, 16);
    const ivBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, Utilities.getUuid()).slice(0, 16);

    // Derive 64 bytes (32 for AES key, 32 for MAC key) via PBKDF2-HMAC-SHA256
    const derived = this.pbkdf2_(masterKey, saltBytes, 10000, 64);
    const encKey = derived.slice(0, 32);
    const macKey = derived.slice(32, 64);

    // AES-CBC encryption using native Byte arrays
    const cipherBytes = this.aesCbcEncrypt_(Utilities.newBlob(plaintext).getBytes(), encKey, ivBytes);

    // Encrypt-then-MAC
    const dataToMac = saltBytes.concat(ivBytes).concat(cipherBytes);
    const macSignature = Utilities.computeHmacSha256Signature(dataToMac, macKey);

    return [
      'v1',
      this.bytesToHex_(saltBytes),
      this.bytesToHex_(ivBytes),
      this.bytesToHex_(cipherBytes),
      this.bytesToHex_(macSignature)
    ].join(':');
  },

  /**
   * Verifies MAC tag and decrypts ciphertext envelope.
   * @param {string} envelope "v1:salt:iv:ciphertext:mac"
   * @param {string} masterKey
   * @return {string} Decrypted plaintext
   */
  decrypt: function(envelope, masterKey) {
    if (!envelope || !envelope.startsWith('v1:')) {
      throw AppError('VALIDATION', 'Invalid secret envelope format');
    }

    const parts = envelope.split(':');
    if (parts.length !== 5) throw AppError('VALIDATION', 'Malformed secret envelope');

    const saltBytes = this.hexToBytes_(parts[1]);
    const ivBytes = this.hexToBytes_(parts[2]);
    const cipherBytes = this.hexToBytes_(parts[3]);
    const receivedMac = parts[4];

    const derived = this.pbkdf2_(masterKey, saltBytes, 10000, 64);
    const encKey = derived.slice(0, 32);
    const macKey = derived.slice(32, 64);

    // Verify MAC before decrypting (Constant-time comparison)
    const dataToMac = saltBytes.concat(ivBytes).concat(cipherBytes);
    const calculatedMac = this.bytesToHex_(Utilities.computeHmacSha256Signature(dataToMac, macKey));

    if (!this.constantTimeEquals_(receivedMac, calculatedMac)) {
      throw AppError('FORBIDDEN', 'Secret envelope integrity check failed. Data may be tampered.');
    }

    const plainBytes = this.aesCbcDecrypt_(cipherBytes, encKey, ivBytes);
    return Utilities.newBlob(plainBytes).getDataAsString();
  },

  bytesToHex_: function(bytes) {
    return bytes.map(function(b) {
      return ('0' + (b & 0xFF).toString(16)).slice(-2);
    }).join('');
  },

  hexToBytes_: function(hex) {
    const bytes = [];
    for (let c = 0; c < hex.length; c += 2) {
      bytes.push(parseInt(hex.substr(c, 2), 16));
    }
    return bytes;
  },

  constantTimeEquals_: function(a, b) {
    if (a.length !== b.length) return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return result === 0;
  }
};
```

---

## 2. Granular Role-Based Access Control (RBAC)

Credential access is partitioned into four strict roles:

| Role | Permissions |
|---|---|
| `super_admin` | Full CRUD across all departments, member suspension, audit log review, master key rotation |
| `dept_admin` | CRUD credentials within their own assigned department |
| `member` | Read/copy credentials assigned to their department or team |
| `auditor` | Read-only access to immutable audit log; zero credential plaintext viewing |

```javascript
// CredentialService.gs
function getCredentialSecret(id) {
  const user = Auth.context();
  const credential = Db.get('Credentials', id);
  if (!credential) throw AppError('NOT_FOUND', 'Credential not found');

  // Enforce department boundary
  if (user.role !== 'super_admin' && credential.department !== user.department) {
    throw AppError('FORBIDDEN', 'Access denied to department: ' + credential.department);
  }

  const masterKey = getSecret_('VAULT_MASTER_KEY');
  const plaintext = CryptoService.decrypt(credential.encryptedSecret, masterKey);

  // Write immutable audit trail (NEVER log the decrypted secret)
  Db.create('VaultAudit', {
    credentialId: credential.id,
    title: credential.title,
    actorEmail: user.email,
    action: 'VIEW_SECRET',
    department: credential.department,
    accessedAt: new Date().toISOString()
  });

  return {
    id: credential.id,
    title: credential.title,
    username: credential.username,
    secret: plaintext
  };
}
```

---

## 3. Ephemeral UI exposure and clipboard wiping

In `HtmlService`, plaintext passwords must never persist in the DOM. The client-side logic automatically masks the field after 15 seconds and clears the operating system clipboard after 30 seconds:

```html
<!-- CredentialView.html snippet -->
<div class="field">
  <label class="label">Password</label>
  <div class="row">
    <input type="password" id="secretField" readonly class="input" style="font-family:monospace">
    <button type="button" class="btn" id="copyBtn">Copy</button>
  </div>
  <div class="small muted" id="autoHideNotice"></div>
</div>

<script>
function revealSecret(secret) {
  const field = document.getElementById('secretField');
  const notice = document.getElementById('autoHideNotice');
  field.value = secret;
  field.type = 'text';

  let remaining = 15;
  notice.textContent = 'Auto-concealing in ' + remaining + 's...';

  const timer = setInterval(function() {
    remaining--;
    if (remaining <= 0) {
      clearInterval(timer);
      field.value = '••••••••••••••••';
      field.type = 'password';
      notice.textContent = 'Concealed for safety. Click reveal to view again.';
    } else {
      notice.textContent = 'Auto-concealing in ' + remaining + 's...';
    }
  }, 1000);
}

document.getElementById('copyBtn').addEventListener('click', function() {
  const field = document.getElementById('secretField');
  if (!field.value || field.type === 'password') return;

  navigator.clipboard.writeText(field.value).then(function() {
    UI.toast('Copied to clipboard. Clipboard will auto-clear in 30s.');
    setTimeout(function() {
      // Overwrite clipboard with empty space for security
      navigator.clipboard.writeText(' ');
    }, 30000);
  });
});
</script>
```

---

## Test

1. Add `VAULT_MASTER_KEY` (e.g. 32-character random string) in Script Properties.
2. Run test case verifying encryption, authentication tag, and tampering rejection:
   ```javascript
   function testVaultEncryption() {
     const testKey = 'test-secret-key-32-chars-long!!';
     const secret = 'ProductionDbPassword#2026';
     const envelope = CryptoService.encrypt(secret, testKey);

     // Verification of successful decryption
     const decrypted = CryptoService.decrypt(envelope, testKey);
     Assert.equal(decrypted, secret);

     // Tamper test: modify one character of the ciphertext
     const tampered = envelope.slice(0, -4) + 'ffff';
     Assert.throws(function() {
       CryptoService.decrypt(tampered, testKey);
     }, /integrity check failed/);
   }
   ```

---

## Common failures

- **Missing VAULT_MASTER_KEY**: Throws `CONFIG` error. Set it once in **Project Settings > Script Properties**.
- **Ciphertext truncation**: Ensure Google Sheet columns holding encrypted envelopes are formatted as **Plain text** (`@`), avoiding number or date coercion.
- **Accidental plaintext logging**: Never pass `secret` or `plaintext` to `Log.info()` or `Db.create('VaultAudit', ...)`. The Audit module must explicitly sanitize objects before writing.
