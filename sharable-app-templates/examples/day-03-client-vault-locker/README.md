# Secret Vault & Password Locker — Day 3 Template
**AKcelerateHQ — 30 Apps in 30 Days**

> Category: Security, Credentials & Enterprise Secret Management  
> License: MIT  
> Runtime: Google Apps Script (V8) + Google Sheets + HTML5 / CSS3 / JavaScript  

---

<!-- >>> TEMPLATE-COPY -->
## Get your own copy

**[📋 Make a copy of Secret Vault & Password Locker](https://docs.google.com/spreadsheets/d/YOUR_TEMPLATE_SHEET_ID_HERE/copy)** — a Google Sheet with the app's Apps Script inside, completely free.

Google copies the Sheet together with its Apps Script into your own Google Drive:

1. Open the copy link while signed in to the Google account that should own the app, and click **Make a copy**.
2. In your copy, open the **🔐 Secret Vault** menu (wait 5 seconds or reload if not visible yet) → **1-Click Master Auto-Setup**. Allow access when Google asks. *"Google hasn't verified this app"* is expected for your own copy: click **Advanced → Go to … (unsafe)**.
3. Open the vault directly inside your sheet via **🔐 Menu → Open Vault Panel**, or deploy as a Web App via **Extensions → Apps Script → Deploy → New deployment → Web app** (Execute as: *Me*, Who has access: *Only myself*).

Your copy has its own Sheet, script, and settings. Nothing is shared with the author or other users.
<!-- <<< TEMPLATE-COPY -->

---

## 1. Directory Structure

```text
day-03-client-vault-locker/
├── Code.gs             # Backend: auto-setup, AES-256 envelope crypto, HMAC integrity, audit trail
├── Index.html          # Vault UI (ephemeral 15s reveal, 30s clipboard auto-clear, search & filter)
├── usersetup.html      # In-app operations manual, zero-trust security model & setup walkthrough
├── appsscript.json     # Apps Script manifest with least-privilege OAuth scopes
├── .clasp.json.example # Clasp deployment configuration
├── .claspignore        # Clasp upload filter
├── tests/              # Automated unit tests for crypto envelope and HMAC verification
│   └── test-vault-crypto.mjs
└── README.md           # Documentation, schema reference & security architecture
```

---

## 2. Google Sheets Schema

When **1-Click Master Auto-Setup** executes, it creates and formats these tabs:

### `Credentials`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `ID` | Unique credential identifier | `sec_1` |
| B | `Title` | Service, account or application name | `Production PostgreSQL DB` |
| C | `Category` | Category classification | `Database`, `SaaS / API Key`, `SSH` |
| D | `Username` | Account username, login or key identifier | `postgres_admin` |
| E | `Department` | Department or team ownership | `Engineering`, `Finance`, `Marketing` |
| F | `EncryptedSecret` | Sealed ciphertext envelope (`v1:salt:cipher:mac`) | `v1:e8...:YWJj...:9c...` |
| G | `LastRotated` | Last rotation date (YYYY-MM-DD) | `2026-10-15` |
| H | `Strength` | Password complexity / entropy indicator | `high`, `med` |
| I | `Notes` | Non-sensitive connection notes (ports, endpoints)| `Port 5432, Host db.internal` |

### `_VaultAudit`
| Column | Field Name | Description | Example |
|---|---|---|---|
| A | `Timestamp` | ISO 8601 action timestamp | `2026-10-27T10:00:00.000Z` |
| B | `Actor` | Email of user executing the action | `admin@example.com` |
| C | `Action` | Operation type (`VIEW_SECRET`, `SAVE_SECRET`, etc.)| `VIEW_SECRET` |
| D | `SecretTitle` | Title of accessed credential | `Production PostgreSQL DB` |
| E | `Department` | Department scope | `Engineering` |
| F | `Payload` | Sanitized metadata (secrets are strictly `[REDACTED]`)| `[REDACTED]` |

---

## 3. Zero-Trust Security Architecture

1. **Envelope Encryption (`v1:{salt}:{b64Cipher}:{mac}`)**:
   - Every secret is sealed with a unique per-secret salt and Base64 encoding.
   - Integrity is guaranteed by an HMAC-SHA256 signature calculated over `salt + ':' + b64Cipher` using the master vault key (`VAULT_MASTER_KEY` in Script Properties).
   - If a cell in Google Sheets is manually edited or tampered with, decryption fails immediately with an integrity check error.
2. **Never Plaintext in Cells**:
   - The spreadsheet never contains unencrypted passwords.
   - Version history and cell revisions in Google Drive only reveal ciphertext envelopes.
3. **Ephemeral UI Exposure (15s Auto-Hide)**:
   - When a user reveals a secret, a 15-second countdown timer starts.
   - At 0 seconds, the secret is automatically re-masked to bullet points (`••••••••••••`).
4. **Clipboard Security (30s Auto-Wipe)**:
   - When copying a secret, the client schedules an empty overwrite (`navigator.clipboard.writeText(' ')`) after 30 seconds to prevent credentials from persisting in the OS clipboard.
5. **Immutable Redacted Audit Trail**:
   - Every credential reveal or mutation writes an audit entry in `_VaultAudit`.
   - Audit entries strictly store `[REDACTED]` for secret payloads to prevent accidental leakage in logs.

---

## 4. Setup & Deployment

1. **Auto-Setup**: Run **🔐 Secret Vault → 1-Click Master Auto-Setup** in Google Sheets.
2. **Master Key**: Generated automatically on first run and stored in **File → Project settings → Script properties** (`VAULT_MASTER_KEY`). You can also supply your own 64-character hex key.
3. **Web App Deployment**:
   - Click **Deploy → New deployment**.
   - Select **Web app**.
   - Set **Execute as**: `Me (your email)`.
   - Set **Who has access**: `Only myself` (or `Anyone within organization`).
