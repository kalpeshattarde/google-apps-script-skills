# Client collaboration workflow: from first call to long-term maintenance

**For:** the AKcelerateHQ owner and team, and as a reference to share with clients. No technical knowledge assumed.
**Each stage says:** what happens, who does what, what "done" means, and which detailed guide to follow.

## Quick start: the journey on one page

```mermaid
flowchart TD
  S1[1. New client project] --> S2[2. Internal development workspace]
  S2 --> S3[3. Develop and test]
  S3 --> S4[4. Client repository]
  S4 --> S5[5. Connect client Google]
  S5 --> S6[6. Deploy TEST]
  S6 --> S7[7. Client reviews]
  S7 -->|changes needed| S3
  S7 --> S8[8. Written approval]
  S8 --> S9[9. Deploy PRODUCTION]
  S9 --> S10[10. Handover documented]
  S10 --> S11[11. Maintain and release updates]
  S11 -->|new version| S6
```

| # | Stage | Client | AKcelerateHQ | Done when |
|---|---|---|---|---|
| 1 | New client project | Agrees scope, plan and price | Picks the app, writes the scope, assigns a client ID | Signed scope; client ID |
| 2 | Internal workspace | — | Branch in the master repository | Branch exists |
| 3 | Develop and test | Answers questions | Builds, tests locally and on DEV | Checks green, DEV checked |
| 4 | Client repository | Gives a GitHub username (optional) | Release, client repository, environments | Repository with green Check |
| 5 | Connect Google | Creates and shares Sheets, sends Script IDs | Secrets, access register | Access items `active` |
| 6 | Deploy TEST | — | Runs **Deploy client TEST** | TEST link works |
| 7 | Client reviews | Tries everything on TEST | Fixes what they find | Client says "approved" in writing |
| 8 | Approval | Sends written approval | Records it in `RELEASE_APPROVAL.json` | Approval merged into `main` |
| 9 | Deploy PRODUCTION | Is available on the day | Runs **Deploy client production**; client account sets up triggers | Live link works; log saved |
| 10 | Handover | Signs acceptance, pays | Handover checklist; Master Plan: transfer | Checklist complete |
| 11 | Maintain | Requests changes; approves updates | Releases, selective updates, quarterly access review | Ongoing |

---

## Stage 1: New client project

**Goal:** agree what will be built, for whom, on which plan.

| Client | AKcelerateHQ |
|---|---|
| Explains the business problem and who will use the app | Chooses the closest AKcelerateHQ app (Sales CRM, Appointment Booking, Invoice Manager…) and lists the changes this client needs |
| Chooses **Master Plan** (repository becomes theirs) or **Middle Plan** (we keep and manage it) | Assigns the next **client ID** (`CLIENT-007`) and writes the scope: features, customisations, Google services used, price, maintenance |
| Names the **Google account that will own** the app (a company account, ideally) | Lists the Google permissions the app will need, in plain words, so there are no surprises |
| Says whether they use **Google Workspace** (company e-mail on Google) | If Workspace: asks the client's admin about external sharing and app access (credentials guide, section 2) |

**Done:** written scope accepted; client ID assigned; entry added to your private client registry (`deployment/manifests/clients.json`, see [clients.example.json](../../deployment/manifests/clients.example.json)).

## Stage 2: Create the internal development workspace

**Goal:** a safe place to build, away from anything live.

1. In the master repository: `git switch develop ; git pull ; git switch -c client-007-features` (a branch for this work; [GitHub guide](../github-guide/GITHUB_COLLABORATION_GUIDE.md#d-everyday-github-workflow)).
2. Decide where each requested change belongs:
   - **Useful to every client** → build it in the app itself (the master repository). Every client can get it later as an update.
   - **Only this client** → it goes in their repository's `custom/` folder later (stage 4). Not in the master.
   - **A setting** (logo, colours, prices, users) → nothing to build: it's set in the app's Settings page.
3. No client data goes into the master repository, ever: use sample data.

**Done:** a branch exists; the change list is split into "core" and "custom".

## Stage 3: Develop and test

| Client | AKcelerateHQ |
|---|---|
| Answers questions; provides sample data (not real customer lists) | Builds core changes on the branch; runs `npm run validate` and `npm test` (local checks, fake Google) |
| | Opens a pull request into `develop`; the **Validate** check must be green |
| | Deploys the app to **AKcelerateHQ's own DEV project** (**Actions → Deploy to DEV**) and tries it in a real browser |

**Done:** pull request merged into `develop`; DEV checked by a person. (Local tests are "logic works", not "it works in Google". The DEV check is that second step.)

## Stage 4: Create the client-specific repository

1. **Release** the app version (once per version, not per client): bring `develop` into `main` by an approved pull request, then **Actions → Release app** ([release guide](../deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md)).
2. **Create the client project** from the release package, then the **private** repository, branch rules and environments: [CLIENT_SETUP.md](../../clients/client-template/CLIENT_SETUP.md), steps 1 to 6.
3. Add the client-only changes in `custom/` ([custom/README.md](../../clients/client-template/custom/README.md)), by pull request.
4. Invite the client to the repository (read access) if they want to follow along.

**Done:** client repository exists, private, Check green; client invited (if wanted).

## Stage 5: Connect the client's Google environment

Follow [CLIENT_ACCESS_AND_CREDENTIALS.md](../client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md).

| Client | AKcelerateHQ |
|---|---|
| Creates the TEST and PRODUCTION Sheets in **their** account; opens **Extensions → Apps Script** once in each | Sends the client the access request message (credentials guide, section 2) |
| Shares both Sheets with our account(s) as Editor | Makes one clasp login per environment and stores it as a GitHub secret (section 5) |
| Sends the Script IDs privately | Stores Script IDs as secrets and in local `deployments/*.json`; backs up any existing code first (`clasp clone`) |
| Creates service keys (payments, WhatsApp…) in their own accounts and enters them in Script Properties | Updates `ACCESS_REGISTER.json`: items become `active` |

**Done:** every needed access item is `active` in the register; `node tooling/check.mjs` passes.

## Stage 6: Deploy the test version

AKcelerateHQ: **Actions → Deploy client TEST → Run workflow** ([DEPLOYMENT_GUIDE.md](../../clients/client-template/DEPLOYMENT_GUIDE.md), steps 1 and 2). The very first time, create the web-app deployment by hand in the editor.

**Done:** the TEST link opens; we tried every changed feature ourselves.

## Stage 7: Client reviews the application

| Client | AKcelerateHQ |
|---|---|
| Uses TEST like a normal day: adds records, sends a test reminder to themselves, checks the screens | Sends the TEST link, a short "what's new / what to try" list, and the user guide |
| Writes down anything wrong or unclear | Fixes it (back to stage 3 or 4) and re-deploys TEST |
| Approves the new **Google permissions**, if any (listed in the update report) | Explains each permission in plain words |

**Done:** the client is happy with TEST.

## Stage 8: Obtain approval

The client approves **one exact version** in writing. An e-mail like *"We approve Sales CRM 0.4.0 for production"* is enough.

AKcelerateHQ records it in the client repository's `RELEASE_APPROVAL.json` by pull request ([DEPLOYMENT_GUIDE.md](../../clients/client-template/DEPLOYMENT_GUIDE.md), step 4) and keeps the e-mail in the client folder.

**Done:** approval merged into `main`. Without it, the production workflow refuses to run.

## Stage 9: Deploy the production version

| Client | AKcelerateHQ |
|---|---|
| Is reachable at the agreed time | Runs **Deploy client production** from `main`, typing the client ID and version |
| **First time:** their account creates the web-app deployment and sets up the triggers (scheduled jobs), so the app runs as them | Guides them through it on a call; saves the deployment ID as a secret |
| Checks the live app | Checks the live app; saves the run link and deployment log; updates the client registry |

**Done:** live app works; deployment log saved; registry updated.

## Stage 10: Document the handover

Use [HANDOVER_CHECKLIST.md](../../clients/client-template/HANDOVER_CHECKLIST.md).

- **Both plans:** acceptance signed, final payment, the client owns the production Sheet and script, triggers are owned by the client's account, keys sit in the client's own accounts, access register complete, user guide delivered.
- **Master Plan:** remove our credentials from the repository, revoke them, then **transfer the repository** to the client's GitHub account (Part B of the checklist).
- **Middle Plan:** the repository stays with us; agree the maintenance terms in writing.

**Done:** checklist complete and stored with the project.

## Stage 11: Maintain and release future updates

```mermaid
flowchart LR
  I[Improve the app<br/>in the master] --> R[Release app<br/>new version]
  R --> Q{Which clients<br/>should get it?}
  Q --> U[In each chosen client repo:<br/>update-core, pull request]
  U --> T[Deploy TEST,<br/>client tries it]
  T --> A[Written approval]
  A --> P[Deploy production]
```

- **Updates are selective, never automatic.** For each client, decide whether the new version is worth it (fixes, wanted features, cost of their re-test).
- **Customisations survive updates.** An update replaces `core/` only. If it changes a file the client overrode, the build stops until someone has reviewed and merged it by hand.
- **New permissions need the client's agreement** before production (the update report lists them).
- **Every quarter:** review `ACCESS_REGISTER.json` with the client, rotate what's due, remove what's unused.
- **Client asks for a change:** small client-only change → their `custom/`; useful for everyone → the master, then a release.

### Two flows side by side

| Stage | **Master Plan** | **Middle Plan** |
|---|---|---|
| 4. Repository | Created in the AKcelerateHQ organisation, private | Created in the AKcelerateHQ organisation, private |
| 5. Google | Client owns the Sheets, scripts, data and keys | Same |
| 9. Production | AKcelerateHQ publishes, with the client's approval | Same |
| 10. Handover | After **final payment and acceptance**: our credentials removed, then the **repository is transferred** to the client's GitHub account. Optionally we stay as a collaborator for maintenance | The repository **stays with AKcelerateHQ**. Client keeps read access |
| 11. Maintenance | If agreed: we work in **their** repository as a collaborator, with a new deploy login they approve. If not: the client is independent | We keep releasing selected updates and publishing them with the client's approval |
| Contract ends | Client keeps everything; we remove our access ([checklist Part D](../../clients/client-template/HANDOVER_CHECKLIST.md)) | Client keeps their Google files, data and running app (and a ZIP of the code on request); we revoke access and archive the repository ([checklist Part C](../../clients/client-template/HANDOVER_CHECKLIST.md)) |

```mermaid
flowchart LR
  subgraph MP[Master Plan]
    a1[Build in AKHQ org] --> a2[Accept + final payment] --> a3[Remove our secrets] --> a4[Transfer repo to client] --> a5[Optional: we stay<br/>as collaborator]
  end
  subgraph MiP[Middle Plan]
    b1[Build in AKHQ org] --> b2[Acceptance] --> b3[Repo stays with AKHQ] --> b4[We maintain and<br/>release updates]
  end
```

## Responsibilities summary (RACI in plain words)

| Task | Client | AKcelerateHQ |
|---|---|---|
| Own the Google account, files and data | **Owns** | Uses shared access |
| Own the service keys (payments, WhatsApp, AI) | **Owns** | Never holds copies unless asked, then in the password manager |
| Write and test the code | Reviews on TEST | **Does** |
| Approve a version for production | **Decides** (in writing) | Records it |
| Press "publish" | — | **Does** (with approval) |
| Remove access at the end | **Does** (unshares files) | **Does** (deletes secrets, revokes logins, records it) |
