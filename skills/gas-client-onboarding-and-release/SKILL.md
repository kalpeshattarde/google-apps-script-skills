---
name: gas-client-onboarding-and-release
description: Client credential governance, onboarding, and multi-tier release engineering for Google Apps Script. 10 golden rules of credential safety, least-privilege file sharing, Script Properties secrets, 4-tier deployment environments (DEV, DEMO, LIVE, TEMPLATE), selective client repository updates, release packaging, and handover checklists. Use for client onboarding and releases.
---

# Client Onboarding, Credentials & Release Engineering

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Operational standards extracted from `docs/client-onboarding/` and `docs/deployment/`.

## 1. The 10 Golden Rules of Client Credential Safety

1. **Never ask for a client's Google password or 2-factor codes:** Access is granted by file sharing, never account impersonation.
2. **The client owns every production asset:** Google Sheets, payment gateway (Razorpay/Stripe), WhatsApp gateway, AI API keys.
3. **Zero secrets over unencrypted channels:** Never transmit API tokens via email, WhatsApp, Slack, Google Docs, or screenshots.
4. **Secrets live in exactly three sanctioned locations:**
   - Client's **Script Properties** (runtime keys the Apps Script code reads).
   - **GitHub Environment Secrets** (deployment tokens like `CLASPRC_JSON`).
   - Secure company password vault (temporary handover items).
   - *Never* commit secrets to git repositories, sheet cells, or documentation.
5. **One client, one set of credentials:** Never reuse API tokens or logins across clients.
6. **Maintain an `ACCESS_REGISTER.json`:** Track credential name, purpose, holder, location, rotation date, and revocation instructions (never store the raw secret value).
7. **Every credential has an expiry and rotation date:** Run automated checks 30 days prior to expiration.
8. **Least Privilege Principle:** Editor access on the single project spreadsheet, never access to the client's whole Google Drive.
9. **Suspected Leak Protocol:** Rotate the credential at the provider source first; investigate and clean up afterward.
10. **Immediate Revocation at Handover:** Strip developer access immediately upon project completion and archive the handover checklist.

---

## 2. Four-Tier Release Architecture

Apps deploy across four distinct environment tiers:

```
[Master Repository / develop] ──> Deploy to DEV ──> [Internal Sandbox Project]
              │
         (Approved PR)
              │
[Master Repository / main] ──> Tag Release (<app>-vX.Y.Z) ──> [GitHub Release Package]
                                          │
       ┌──────────────────────────────────┴──────────────────────────────────┐
       ▼                                                                     ▼
[Deploy to DEMO] (Synthetic Data)                           [Selective Update to Client Repo]
                                                                             │
                                                                 (Client Written Approval)
                                                                             │
                                                                 [Deploy to Client PRODUCTION]
```

### Environment Tiers
| Tier | Script Environment | Data Mode | Purpose |
|---|---|---|---|
| **DEV** | Internal developer account | Isolated sandbox | Pre-release sanity testing on real Google infrastructure |
| **DEMO** | Internal demonstration account | Synthetic seed data (`addSampleRows`) | Client walkthroughs, sales demonstrations, zero PII |
| **LIVE** | Client Google Workspace account | Real client operational data | Production business operations (owner consent required) |
| **TEMPLATE** | Distribution account | Empty schema + auto-setup script | Sharable `/copy` links for self-hosting customers |

---

## 3. Client Onboarding Checklist & Script ID Handover

When onboarding a new client, send this standard non-technical protocol:

```markdown
1. In your Google account, create two Google Sheets: "[App Name] – TEST" and "[App Name] – LIVE".
2. In each sheet, open Extensions → Apps Script once, then close it.
3. Share both sheets with our deployment account as Editor.
4. Open Project Settings (gear icon) in each script and copy the Script ID.
5. For third-party keys (Payment/WhatsApp): enter them directly in Project Settings → Script Properties, or share via an expiring one-time link.
```

---

## 4. Multi-Client Release Packaging & Selective Updates

To update a client's private deployment repository without disturbing custom client code:

### Step 1: Package Release in Master Repository
Releases create an immutable package file `<app>-v<version>.package.json` attached to the GitHub release tag.

### Step 2: Ingest into Client Repository
In the client's private repository:
```bash
git switch main && git pull
git switch -c update-core-0.5.0
gh release download <app>-v0.5.0 -R your-org/master-repo -p "*.package.json"
node tooling/update-core.mjs --package <app>-v0.5.0.package.json --report update-report.md
git add -A && git commit -m "Update core framework to v0.5.0"
git push -u origin update-core-0.5.0
gh pr create --title "Update core to v0.5.0" --body-file update-report.md
```
`update-core.mjs` updates `core/` and `tooling/` while strictly preserving `custom/` client modifications.

### Step 3: Production Deployment Approval Gate
Client production workflows enforce mandatory approval gates in `RELEASE_APPROVAL.json`:
- Workflow must run from branch `main`.
- Typed version and client ID must match repository records.
- `RELEASE_APPROVAL.json` must contain a recorded owner signature approving the exact version number.

---

## 5. Project Handover & Access Offboarding

At project handover, execute the following steps:
1. Complete `HANDOVER_CHECKLIST.md` in the client deployment repository verifying all deliverables.
2. Confirm the client's internal administrator has Super Admin ownership on the production spreadsheet.
3. Remove developer Editor permissions from the client's Google Sheets and Apps Script projects.
4. Revoke temporary Clasp publishing tokens (`.clasprc.json`).
5. Record completion in `ACCESS_REGISTER.json` and archive project credentials.

---

## 6. Verification Checklist

- [ ] Zero client credentials stored in source code, spreadsheets, or chat logs.
- [ ] Client Script IDs stored in git-ignored `deployments/*.json` or GitHub secrets.
- [ ] All production deployments backed by approved `RELEASE_APPROVAL.json`.
- [ ] DEMO tier sanitized with 100% synthetic data.
- [ ] Offboarding checklist executed and developer permissions removed at project end.
