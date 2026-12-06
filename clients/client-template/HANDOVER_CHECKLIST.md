# Handover checklist

**For:** AKcelerateHQ, with the client. Use it at the end of a project (both plans), when a maintenance contract ends, and for the Master Plan **repository transfer**. Tick each box in a copy of this file (or in a GitHub issue) and keep it with the project.

**Golden rule:** first remove AKcelerateHQ's credentials, **then** transfer. GitHub keeps a repository's secrets when it moves to a new owner, so a login left in the repository would travel with it.

## Part A: Before handover (both plans)

- [ ] Final version is in production, and `RELEASE_APPROVAL.json` records the client's approval of it
- [ ] The client signed off acceptance in writing (date and where it is kept: ____________)
- [ ] Final payment received (Master Plan: required before the transfer)
- [ ] The client's own account owns the production Google Sheet and its script (Sheet → **Share** → the owner is the client)
- [ ] Triggers (scheduled jobs) in production were created by the **client's** account, not ours (Apps Script editor → ⏰ **Triggers** → "Owner")
- [ ] Any API keys (payments, WhatsApp, AI…) belong to the **client's own** provider accounts and are stored in the client's **Script Properties**
- [ ] The client has the user guide for the app and knows who to contact
- [ ] `ACCESS_REGISTER.json` is up to date: every access listed, with how to revoke it

## Part B: Master Plan, transfer the repository to the client

Do these in order.

1. - [ ] The client has a GitHub account (personal or organisation) and told you its exact name: ____________
2. - [ ] Agree whether AKcelerateHQ keeps **collaborator** access for maintenance (yes / no): ____
3. - [ ] **Delete AKcelerateHQ's secrets** from the repository: **Settings → Environments → test** and **production** → delete `*_CLASPRC_JSON` (and any other AKcelerateHQ credential). The Script and deployment IDs belong to the client and may stay
4. - [ ] **Revoke those logins** at Google too (see "Revoke a clasp login" in the credentials guide). Deleting the secret doesn't switch the login off
5. - [ ] Update `ACCESS_REGISTER.json`: mark ACC-003 and ACC-004 `revoked`, with `revoked_on`. Commit and merge
6. - [ ] Check the client's GitHub plan: private repositories need **GitHub Pro** (personal) or **Team** (organisation) for environment secrets. On the Free plan the environments stop working until the client sets up their own secrets
7. - [ ] **Transfer:** repository **Settings → General → Danger Zone → Transfer ownership** → type the client's account name → confirm. The client must accept (the invitation expires after one day for personal accounts)
8. - [ ] After the transfer: links to the old address redirect automatically. Never create a new repository with the old name in our organisation; that breaks the redirect
9. - [ ] The client adds **their own** clasp login secrets if they will publish updates themselves, or invites AKcelerateHQ as a collaborator and makes a new, separate login for us (back in Part D)
10. - [ ] Update the client registry in the master repository: `repository.ownership` = `client`, `repository.transfer` = `done`

📷 *Screenshot placeholder: Settings → Danger Zone → Transfer ownership.*

## Part C: Middle Plan, end of the maintenance contract

The repository stays with AKcelerateHQ; the client keeps their Google assets and data.

- [ ] Offer the client a copy of the code: **Code → Download ZIP** (or a transfer, if the contract allows; then follow Part B)
- [ ] Remove the client's GitHub access if they no longer need it (**Settings → Collaborators**)
- [ ] Delete the repository's environment secrets and revoke the logins (Part B, steps 3 to 5)
- [ ] Archive the repository: **Settings → General → Danger Zone → Archive this repository** (read-only; history kept)
- [ ] Client registry: `relationship.status` = `ended`, `access_revoked_on` = the date

## Part D: Remove AKcelerateHQ's Google access (both plans, when the relationship ends)

Done by the **client** (we can't remove ourselves from their files). Send them these steps:

- [ ] Open each Sheet (TEST and PRODUCTION) → **Share** → next to each AKcelerateHQ account → **Remove access** → **Save**
- [ ] For a standalone script: Google Drive → right-click the script → **Share** → remove the AKcelerateHQ accounts
- [ ] If the client gave AKcelerateHQ any API key: the client creates a new key at the provider, puts it in **Script Properties**, and deletes the old key
- [ ] AKcelerateHQ confirms nothing of ours runs in their project: Apps Script editor → ⏰ **Triggers** has no trigger owned by an AKcelerateHQ account

And AKcelerateHQ:

- [ ] Delete local copies of IDs: `deployments/*.json` on every PC that worked on this client
- [ ] Remove the client's entries from our password manager (anything stored for this client)
- [ ] Record the date in `ACCESS_REGISTER.json` (all items `revoked`) and in the master client registry (`access_revoked_on`)

## Part E: What the client keeps, no matter what

- Their Google Sheet, Apps Script project and all data (always theirs).
- The application code running in their project (it keeps working after we leave).
- Master Plan: this repository and its full history.
- Middle Plan: a ZIP copy of the code on request; ongoing updates need a new agreement.
