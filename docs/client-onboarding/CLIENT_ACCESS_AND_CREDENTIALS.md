# Client access and credentials: how to get them, store them, track expiry, and revoke them

**For:** the AKcelerateHQ team (owner, developers). No technical knowledge assumed.
**Covers:** what to ask a client for (and what never to ask for), how to receive it safely, in which format and where to keep each kind, how to record dates and expiry, when to rotate, and how to remove access at the end.

## Quick start: the 10 golden rules

1. **We never ask for a client's Google password, 2-step codes or recovery codes.** Access is given by **sharing** files with our account, never by logging in as the client.
2. **The client owns every production account and key.** Their Google files, their payment gateway, their WhatsApp/e-mail provider, their AI account. We use what they share; they can switch it off.
3. **Secrets never travel by e-mail, WhatsApp, SMS, chat, Google Docs or screenshots.** Use the client typing it in themselves, or a one-time expiring link from a password manager.
4. **Secrets live in exactly three places:** the client's **Script Properties** (keys the app needs), **GitHub environment secrets** (our publishing logins and project IDs), and the **AKcelerateHQ password manager** (anything else we must hold). Never in a repository, a spreadsheet, a document or a note.
5. **One client, one set of credentials.** Never reuse a login, token or key from one client for another.
6. **Record every access in that client's `ACCESS_REGISTER.json`**: what it is, who holds it, where it's stored, dates, how to revoke it. **Never the value itself.**
7. **Every credential has a review date.** The client's automatic Check warns 30 days before an expiry or rotation date, and fails when something active has expired.
8. **Least access.** Editor on the one Sheet the app needs, not the whole Drive. The narrowest app permissions (scopes).
9. **Suspect a leak? Rotate first, ask questions later.** Replace the credential at its source, then clean up.
10. **When the relationship ends, access ends.** Revoke everything and record the date ([HANDOVER_CHECKLIST.md](../../clients/client-template/HANDOVER_CHECKLIST.md)).

---

## 1. The kinds of access a project needs

| # | Access | Example | Who creates / owns it | Is it a secret? |
|---|---|---|---|---|
| A | **Sharing of the client's Google files** | Editor on the TEST and PRODUCTION Sheets (and so their scripts) | Client shares; client owns | No, it's a permission (nothing to store) |
| B | **Script ID / deployment ID** | `1AbC…` (Script ID), `AKfyc…` (web-app deployment ID) | Google; read from the client's project | Not a password, but private: it is the address of the live system |
| C | **Our publishing login (clasp login)** | The login file our GitHub workflow uses to publish | **AKcelerateHQ** (our account); one per client environment | **Yes, very.** Anyone holding it can change every project that account can reach |
| D | **Client's service keys** | Payment gateway key, WhatsApp token, e-mail API token, AI key, webhook secret | **Client**, in their own provider account | **Yes** |
| E | **GitHub access** | Client's read access to their repository; our team's access | Whoever owns the repository | No (it's a permission) |
| F | **Workspace admin settings** | Allow sharing with our domain; allow the app | Client's Google Workspace administrator | No |

## 2. What to ask the client for (and what never to ask)

### Ask for

- [ ] A **GitHub username** (only if they want to follow the project, or on the Master Plan).
- [ ] Which **Google account will own** the app and its data (ideally a company account such as `operations@their-company`, not a staff member's personal Gmail, so it survives staff changes).
- [ ] To **create the TEST and PRODUCTION Sheets** (or let us create them in their account during a call) and open **Extensions → Apps Script** once in each.
- [ ] To **share each Sheet** with the AKcelerateHQ account we name, as **Editor**.
- [ ] The **Script ID** of each project (⚙️ Project Settings → IDs), sent privately.
- [ ] For each external service the app uses: that **they create the account and the key**, then **enter the key themselves** in Script Properties (we guide them on a call), or send it to us only through a one-time secret link (section 4).
- [ ] Workspace clients only: their administrator's confirmation that **sharing with our domain** and **running the app** are allowed.

### Never ask for

| ✖ Never ask for | Why | Instead |
|---|---|---|
| Their Google password, 2-step codes, backup codes | Full control of their whole account, against Google's rules and ours | They share the specific files with our account |
| To "just log in as the client" on our computers | Same as above, and every action would look like theirs | Sharing |
| Their personal `.clasprc.json` or a clasp login of theirs | It opens every project they can reach | Our own login, shared files |
| Bank, card or UPI details | We never handle money directly | Their payment gateway handles it |
| A spreadsheet export of their customer data "for testing" | Personal data must not reach our machines or repositories | Sample data in TEST |

### A message you can send the client

> Hello <name>,
>
> To set up <app name> in your Google account, please:
> 1. Create two Google Sheets in your account: "<App> – TEST" and "<App> – LIVE". In each, open **Extensions → Apps Script** once, then close it.
> 2. Share both Sheets with **<our account address>** as **Editor** (Share button, top right).
> 3. In each Apps Script window: click ⚙️ **Project Settings** and send me the **Script ID** (not by public chat, please; reply to this e-mail or use the secure link I'll send).
> 4. For <payment gateway / WhatsApp / …>: please create the API key in your own account. We'll enter it together on a short call; please don't send keys by e-mail.
>
> We never need your Google password. You can remove our access at any time from the same Share button.

## 3. How to receive each kind, and in which format to store it

| Kind | How it reaches us | Format | Where it is stored | Who can read it |
|---|---|---|---|---|
| A. File sharing | Client clicks **Share** | Nothing to store | Google Drive itself | The client and whoever they share with |
| B. Script ID | E-mail reply or secure link (low risk) | One line of letters and numbers, e.g. `1AbC…` (about 57 characters) | GitHub environment secret `TEST_SCRIPT_ID` / `PRODUCTION_SCRIPT_ID`, and your PC's git-ignored `deployments/test.json` / `production.json` | GitHub workflows; you |
| B. Deployment ID | We read it from **Deploy → Manage deployments** after the first deployment | Starts with `AKfyc` | Secret `…_DEPLOYMENT_ID`, and `deployments/*.json` (`webAppDeploymentId`) | Same |
| C. clasp login | **We make it ourselves** (section 5) | The whole content of a login file: JSON like `{"tokens":{"default":{…}}}` with **exactly one** login inside | GitHub environment secret `TEST_CLASPRC_JSON` / `PRODUCTION_CLASPRC_JSON`, in **that client's** repository only | Only the workflow jobs of that environment. Nobody can view it after saving |
| D. Client service key | **Best:** the client types it into Script Properties. **Otherwise:** one-time secret link | Exactly as the provider shows it | The client's **Script Properties** (Project Settings → Script properties), under the name the app's README gives, e.g. `RAZORPAY_KEY_SECRET`, `OPENROUTER_API_KEY`, `HOSTINGER_TOKEN` | Everyone with edit access to that Apps Script project (the client and us). Never in a cell of the Sheet |
| D. If we must hold a copy | One-time secret link | As above | AKcelerateHQ password manager, in a vault for that client, item named `<CLIENT-ID> / <service> / <environment>` | Only the people on that vault |
| E. GitHub access | GitHub invitation e-mail | Nothing to store | GitHub | Repository admins |

**The local deployment target file**, `deployments/test.json` (git-ignored, on your PC only):

```json
{
  "scriptId": "the Script ID from Project Settings",
  "webAppDeploymentId": "AKfyc… from Deploy > Manage deployments"
}
```

## 4. Receiving a secret from a client safely

In order of preference:

1. **The client enters it themselves** while you guide them (phone or screen share): Apps Script editor → ⚙️ **Project Settings** → **Script properties** → **Add script property** → name (from the app's README) → value → **Save script properties**. You never see the value. ✅ Best.
2. **A one-time, expiring secret link** from a password manager (for example a "Send" or "share item" feature that expires after one view or a day). The client creates it and sends you the link; you store the value straight into Script Properties or the password manager, and the link dies. ✅ Good.
3. **Our own Password Locker**, if the client uses it: they share the item with you there. ✅ Good.
4. ✖ **Never:** e-mail, WhatsApp, SMS, Slack/Teams messages, Google Docs/Sheets, screenshots, phone notes. If a client sends a key this way anyway: store it properly, **ask them to rotate it** (create a new one) once set up, and delete the message.

## 5. Make a clasp login for one client environment (our publishing login)

This is the login the client repository's **Deploy client TEST** or **Deploy client production** workflow uses. Make a **new one for each client environment**. Never copy your everyday login file.

**Which Google account?**
- **Recommended:** a separate **deploy account for each client** (for example a dedicated Google account used only for that client's production). If its login ever leaks, only that client is exposed, and revoking it can't break anyone else.
- **Minimum:** the AKcelerateHQ development account, with a separate login made just for this client environment. Each login can be deleted on its own, but **any one of them can reach every client project that account is shared on.** Decide this once for the agency ([IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md), decisions).

**Steps (Windows, PowerShell):**

```powershell
mkdir $HOME\clasp-logins                                   # a folder OUTSIDE every repository
clasp --auth "$HOME\clasp-logins\client-007-production.json" login
```

1. The browser opens: sign in with **the chosen account** (use a private/incognito window to be sure), click **Allow**.
2. `--auth <file>` makes clasp save **this login only** into that file, instead of your normal login file (checked in clasp 3.4.1's code).
3. Check which account it is:
   ```powershell
   clasp --auth "$HOME\clasp-logins\client-007-production.json" show-authorized-user
   ```
4. Open the file in Notepad. Under `"tokens"` there must be **one** name only (`"default"`).
5. Copy **all** of its text → GitHub → the **client** repository → **Settings → Environments → production → Add environment secret** → name `PRODUCTION_CLASPRC_JSON` → paste → **Add secret**.
6. **Delete the file** right away: `Remove-Item "$HOME\clasp-logins\client-007-production.json"`.
7. Record it in that client's `ACCESS_REGISTER.json` (ACC-004): `status` `active`, `created_on` today, `rotate_by` in 6 months.

## 6. Record it: `ACCESS_REGISTER.json`

Every client repository has one. It's the client's **access logbook**: it says what exists and where, never the secret itself. The template starts with five items (Sheet sharing for TEST and PRODUCTION, the two clasp logins, GitHub access) marked `requested`. Change each to `active` as it's set up.

**One entry, field by field:**

```json
{
  "id": "ACC-006",
  "what": "Razorpay API key for payment links (live mode)",
  "type": "api-key",
  "environment": "production",
  "owner": "client",
  "granted_to": "The app (Script Properties of the PRODUCTION project)",
  "stored_in": "Script Properties: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET",
  "created_on": "2026-11-20",
  "expires_on": null,
  "rotate_by": "2027-11-20",
  "last_used_on": null,
  "revoke_how": "Client: Razorpay Dashboard > Account & Settings > API Keys > Regenerate; then update Script Properties",
  "status": "active"
}
```

| Field | Fill with | Rules |
|---|---|---|
| `id` | `ACC-` + next number | Never reuse a number |
| `what` | Plain description | No values, no e-mail addresses |
| `type` | `google-sharing`, `clasp-login`, `api-key`, `oauth-client`, `webhook-secret`, `github-access`, `other` | |
| `environment` | `test`, `production` or `all` | |
| `owner` | `client` (their account or key) or `akceleratehq` (ours) | |
| `granted_to` | Who holds the access: a role, or the account's address | The only field that may hold an e-mail address |
| `stored_in` | **Where** the value lives: "GitHub environment secret PRODUCTION_CLASPRC_JSON", "Script Properties: X", "AKcelerateHQ password manager: CLIENT-007 / Razorpay / production", or "Google Drive sharing (no secret value)" | Never the value |
| `created_on` | Date it was created or granted, `YYYY-MM-DD` | Required |
| `expires_on` | Date it stops working by itself, or `null` | If active and past: **Check fails** |
| `rotate_by` | Date to replace it even if still working, or `null` | Warns 30 days before, and after |
| `last_used_on` | clasp logins: date of the last successful deploy | Warns after 150 days: Google stops a login after six months unused |
| `revoke_how` | The exact clicks to switch it off | Required: you will need it in a hurry one day |
| `status` | `requested` → `active` → `revoked` (or `expired`) | `revoked` needs `revoked_on` |
| `revoked_on` | Date it was switched off | |

At the top: `review_every_days` (default 90) and `last_reviewed`. Once a quarter, read the list **with the client**, fix it, and set `last_reviewed` to today. The Check warns when a review is overdue.

**Check it any time:**

```powershell
node tooling/check.mjs
```

Lines with ⚠ are reminders (expiring soon, review due); lines with ✖ must be fixed. The same check runs on GitHub on every change, so an expired credential shows up as a red ❌.

## 7. Expiry: what actually expires, and our rotation rules

| Credential | Does it expire on its own? | Our rule (`rotate_by`) |
|---|---|---|
| Google file sharing | No, it lasts until removed | Review every 90 days; remove at the end |
| **clasp login** (a Google "refresh token") | No fixed date, but Google stops it when: the account owner **revokes** access; it is **unused for six months**; the account **changes password** and the login includes Gmail permissions; the account has more than **100 live logins for the same app** (the oldest stops **without warning**); an admin restricts the services it uses, or limits session length | Replace every **6 months**, and when a team member leaves. Update `last_used_on` after deploys |
| A login made with our own Google Cloud OAuth client in **"Testing"** status | **7 days** | Don't use Testing-status clients for workflows |
| Payment / WhatsApp / e-mail / AI keys | Depends on the provider; many never expire | Every **12 months**, or the provider's rule; **at once** if exposed or when someone with access leaves |
| Webhook secrets | Usually no | With the related key |
| GitHub collaborator access | No | Review every 90 days; remove at the end |
| GitHub personal access tokens (avoid) | The expiry chosen when made | If ever needed: 90 days at most; record `expires_on` |

**About the 100-login limit:** every `clasp login` with the same Google account creates another login. If one account publishes for many clients (two logins per client) and people also log in on their PCs, the count grows. At 100, Google silently switches off the oldest, and a client's production deploy suddenly fails with `invalid_grant`. One deploy account per client avoids this entirely.

## 8. Rotating (replacing) a credential

1. Create the new one (a new clasp login per section 5, or the client creates a new key at the provider).
2. Put it in place (replace the GitHub secret, or update Script Properties).
3. Test: run **Deploy client TEST** (for a login) or use the feature (for a key).
4. Switch off the old one (the client deletes the old key at the provider; for clasp logins see section 9).
5. Update `ACCESS_REGISTER.json`: new `created_on` and `rotate_by` (or a new entry, with the old one marked `revoked`).

## 9. Revoking access (end of project, staff change, or a leak)

| What | How to switch it off | Who |
|---|---|---|
| Sheet / script sharing | Sheet → **Share** → AKcelerateHQ account → **Remove access** → Save. This blocks every login of that account from this client's files at once | Client |
| GitHub secret (our clasp login) | Client repository → **Settings → Environments** → environment → delete the secret | AKcelerateHQ |
| The clasp login itself | **Per-client deploy account:** sign in to it → https://myaccount.google.com/permissions → find the clasp entry → **Remove access** (switches off all of that account's clasp logins). **Shared development account:** don't do this, because it would stop every client's deploys; removing the Sheet sharing (first row) is what protects this client | AKcelerateHQ |
| Client service key | Provider dashboard → delete or regenerate the key → update Script Properties | Client |
| GitHub access | Repository → **Settings → Collaborators and teams** → **Remove** | Repository admin |
| Triggers we created | Apps Script editor → ⏰ **Triggers** → delete any owned by an AKcelerateHQ account (production triggers should belong to the client in the first place) | Client or us |

Then update `ACCESS_REGISTER.json` (`status: revoked`, `revoked_on`), and the master client registry (`relationship.access_revoked_on`).

**If a credential leaked** (committed to Git, sent in a chat, laptop lost): **rotate it now** (section 8), *then* remove it from wherever it leaked. Deleting a Git commit doesn't un-leak it. Tell the AKcelerateHQ owner and record what happened ([SECURITY.md](../../SECURITY.md)).

## 10. Points to remember

- A Script ID is not a password, but treat it as private: it's the address of a live system.
- **Sharing beats passwords.** Sharing can be removed in one click and never reveals the client's account.
- **Script Properties are visible to everyone who can edit the project.** Keep the editor list short. Never put keys in Sheet cells: everyone who can open the Sheet, its version history, an export or a copy would see them.
- **Triggers and "Execute as: Me" web apps run as whoever set them up.** In production that should be the client's account, so e-mails come from them and nothing breaks when our access ends.
- **Your PC's normal clasp login is yours alone.** Never paste `C:\Users\<you>\.clasprc.json` into a GitHub secret: it may hold several logins.
- **GitHub keeps a repository's secrets when it's transferred.** Delete ours before a Master Plan transfer.
- **Private repositories need GitHub Pro (personal) or Team (organisation)** for environment secrets. On the Free plan they don't work, and any collaborator could reach repository-level secrets through a workflow.
- **Workspace clients** may block sharing outside their company. Ask their admin to allow our domain before the project starts.
- **The unverified-app warning** ("Google hasn't verified this app") is normal for a private business app. Show users what to click once.
- When in doubt: don't paste it, don't send it, ask.
