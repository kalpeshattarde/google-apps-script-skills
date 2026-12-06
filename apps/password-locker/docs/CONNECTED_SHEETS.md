# Connected Google Sheet — Database Schema

AKcelerateHQ Password Locker stores everything in one Google Spreadsheet (the sheet the script is bound to, or the one in the Script Property `PASSLOCKER_DATABASE_SPREADSHEET_ID`) with eight tables, one per tab. Row 1 of each tab is the header. The source of truth for the column list is `SCHEMAS` in [`src/Database.gs`](../src/Database.gs).

**Ground rules for anyone editing the sheet by hand**

- Keep the sheet **private** (Share → General access → Restricted). Anyone who can edit it can change roles and passwords.
- Never rename or reorder header cells. Extra columns are allowed; missing schema columns are re-added automatically.
- The app writes every value with a leading `'`, so a cell holds exactly the text it was given: no formulas, and no turning `0042`, `+9198…` or `TRUE` into numbers or booleans. When you type into a cell yourself, Sheets' usual rules apply; start with `'` to keep text exactly as typed. The app reads numbers and TRUE/FALSE back as text.
- Do not edit `encryptedSecret`. It is bound to its `credId`; a copied or altered value fails authentication and will not decrypt.
- To set a password by hand you may type it into `_Users.passwordHash`. It works for one sign-in and is replaced by a PBKDF2 hash immediately (and before any backup). The spreadsheet menu **AKcelerateHQ Password Locker → Set a person's password** is the safer route.
- Company profile values can be edited in `_Config`, but the app re-checks them when it reads them: an invalid colour, link or email is ignored and the default is used. Pages pick up a hand edit on their next load.

---

## `_Departments`

| Column | Example | Notes |
|---|---|---|
| `deptId` | `DEPT-TECH` | Primary key, `DEPT-` + code. |
| `name` | `Technology / IT` | Unique display name. |
| `code` | `TECH` | Unique uppercase code; cannot be changed in the app. |
| `description` | `Cloud, servers, domains, …` | |
| `managerEmail` | | Optional. Department leads are derived from `DEPT_ADMIN` members. |
| `isActive` | `TRUE` | Inactive departments are hidden and cannot receive new credentials. |
| `sortOrder` | `6` | Display order. The first active department receives the first super admin at setup. |
| `createdAt`, `updatedAt` | ISO-8601 | |

Starter departments (seeded only into an empty table): `MGMT` Management, `HR` Human Resources, `FIN` Finance & Accounts, `SALES` Sales, `MKT` Marketing, `TECH` Technology / IT, `OPS` Operations, `SUPP` Customer Support.

## `_Users`

| Column | Example | Notes |
|---|---|---|
| `userId` | `USER-M2K9A41123` | Primary key. |
| `email` | `jane.doe@yourcompany.com` | Unique sign-in email (compared case-insensitively). |
| `fullName` | `Jane Doe` | |
| `departmentId` | `DEPT-TECH` | Foreign key to `_Departments`. |
| `role` | `SUPER_ADMIN` | `SUPER_ADMIN`, `DEPT_ADMIN`, `DEPT_MEMBER`, `AUDITOR` or `VIEWER`. |
| `status` | `ACTIVE` | `ACTIVE`, `SUSPENDED`, `INACTIVE`. Anything but `ACTIVE` blocks every request immediately. |
| `authMode` | `both` | Informational. |
| `passwordHash` | `pbkdf2:sha256:20000:<salt>:<hash>` | Empty means Google sign-in only. |
| `lastLoginAt`, `createdAt`, `updatedAt` | ISO-8601 | |

No people are seeded. Setup adds the script owner as the first super admin when this table is empty.

## `_Credentials`

| Column | Example | Notes |
|---|---|---|
| `credId` | `CRED-MDY2K9A41` | Primary key; also the AAD bound into the encryption. |
| `title` | `Company Instagram account` | |
| `category` | `Social Media` | `Web Login`, `Email Account`, `Social Media`, `Cloud Service`, `API Key`, `Server / SSH`, `Database`, `Payment Gateway`, `Secure Note`. |
| `username` | `social@yourcompany.com` | |
| `encryptedSecret` | `{"v":1,"kv":"pl-v1","iv":"…","ct":"…","mac":"…"}` | AES-256-CBC ciphertext + HMAC-SHA256 tag (Encrypt-then-MAC). |
| `url` | `business.facebook.com` | Only `http(s)` links are made clickable. |
| `notes`, `tags` | | Free text; tags are comma-separated. |
| `departmentId` | `DEPT-MKT` | Owning department. |
| `sensitivityTier` | `CONFIDENTIAL` | `GENERAL`, `CONFIDENTIAL`, `RESTRICTED`, `CRITICAL` (see access rules below). |
| `isSynthetic` | `FALSE` | `TRUE` for demo records; removable from Settings → Demo data. |
| `createdBy`, `updatedBy` | email | |
| `createdAt`, `updatedAt` | ISO-8601 | |

## `_CredentialAcl` (sharing grants)

| Column | Example | Notes |
|---|---|---|
| `grantId` | `ACL-1761560000000-412` | Primary key. |
| `credId` | `CRED-…` | Credential being shared. |
| `granteeType` | `DEPARTMENT` or `USER` | |
| `granteeId` | `DEPT-SUPP` or `USER-…` | Person grants store the `userId`; a row holding an email still matches. |
| `accessLevel` | `READ`, `EDIT`, `ADMIN` | READ = reveal/copy, EDIT = also change, ADMIN = also share/delete. |
| `grantedBy`, `createdAt` | | |

## `_Sessions`

| Column | Notes |
|---|---|
| `tokenHash` | SHA-256 of the session token (the token itself is never stored). |
| `userId`, `email` | |
| `expiresAt` | Set from `SESSION_TIMEOUT_HOURS`; expired rows are purged at each sign-in. |
| `ipAddress`, `userAgent`, `createdAt` | Informational. |

## `_AuditLogs` (append-only)

`logId`, `timestamp`, `userId`, `userEmail`, `action`, `entityType`, `entityId`, `entityTitle`, `status` (`SUCCESS`, `DENIED`, `FAILED`), `ipAddress`, `userAgent`, `detailsDigest`. Anything that looks like `password: …`, `token=…`, `key: …` is redacted before the row is written. Company profile changes are logged as `BRANDING_UPDATED`.

## `_Assets`

| Column | Example | Notes |
|---|---|---|
| `key` | `logo` | One row per asset; today only the uploaded logo. |
| `mimeType` | `image/png` | `image/png`, `image/jpeg` or `image/webp`. |
| `dataUri` | `data:image/png;base64,…` | At most 32 KB of image (under 44,000 characters, inside the 50,000-character cell limit). Anything that is not a valid image data URI is ignored. |
| `sizeBytes`, `updatedBy`, `updatedAt` | | |

## `_Config`

**Company profile & branding** (edited on the Company profile page; super admins only):

| Key | Default | Meaning |
|---|---|---|
| `ORGANIZATION_NAME` | *(blank)* | Company name. Blank = not set up yet (super admins see a "Finish setup" banner; pages show the app name). |
| `LEGAL_NAME`, `COMPANY_ADDRESS`, `TAX_ID` | | Backup email footer and Launchpad tab. |
| `SUPPORT_EMAIL`, `SUPPORT_PHONE` | | Shown on the sign-in page as who to ask for access. |
| `WEBSITE` | | `http(s)` only; `yourcompany.com` is saved as `https://yourcompany.com`. |
| `EMAIL_DOMAIN` | | Used in sign-in hints (`name@yourcompany.com`). Does not restrict enrolment. |
| `APP_NAME`, `APP_TAGLINE` | `AKcelerateHQ Password Locker`, `Company password vault` | |
| `BRAND_COLOR` | `#0a6fa8` | `#rrggbb`. Day and night accent shades and readable text colours are derived from it. |
| `LOGO_URL` | | `https://` image used when no logo is uploaded. |
| `LOGO_MONOGRAM` | | Up to 3 characters shown without a logo; blank = company initials. |

**Policy and backups:**

| Key | Default | Meaning |
|---|---|---|
| `ENVIRONMENT_MODE` | `PRODUCTION` | `PROTOTYPE` seeds demo credentials on setup and shows a banner. |
| `SESSION_TIMEOUT_HOURS` | `12` | 1–24. |
| `AUTO_CLEAR_CLIPBOARD_SECONDS` | `15` | How long a revealed password stays visible / on the clipboard (5–120). |
| `BACKUP_ENABLED` | `false` | Daily backup on/off. Change it from **Profile & backups** so the trigger is installed. |
| `BACKUP_RECIPIENTS` | | Up to 3 comma-separated email addresses. |
| `BACKUP_HOUR` | `2` | Hour of day in the script time zone (`appsscript.json`). |
| `KEY_VERSION`, `ENFORCE_APPROVED_WHITELIST`, `DEFAULT_AUTH_MODE` | | Reserved. |

Encryption keys are **not** in the sheet. `PASSLOCKER_MASTER_ENCRYPTION_KEY_V1` and `PASSLOCKER_AUTH_PEPPER_V1` live in the Apps Script project's Script Properties.

---

## Access rules (enforced server-side in `CredentialService.evaluateAccess_`)

| | GENERAL / CONFIDENTIAL | RESTRICTED | CRITICAL |
|---|---|---|---|
| Super admin | Full control | Full control | Full control |
| Dept admin (own dept) | Full control | Full control | Full control |
| Member (own dept) | View + edit | View only | No access |
| Other people | Only via a grant | Only via a grant | No access (grants ignored) |
| Auditor | Details only, never the password | same | same |
