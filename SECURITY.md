# Security

**For:** everyone using or contributing to this open-source Google Apps Script repository (kit, apps, and derived client repositories). Plain words; details are linked.

> **Honest status:** these rules and checks are a foundation. They have been tested on this computer (local tests with fake Google services). They have **not** been through an independent security review, and the deployment workflows have **not** run against a real Google project yet. Don't describe the system to a client as "production-secure" until that review and a pilot have been done ([docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md)).
>
> **App reviews so far:** AKcelerateHQ Sales CRM had a full code review against [docs/CODE.md](docs/CODE.md) on 2026-11-07. It was done by Claude Code, not an independent reviewer, and not on a live deployment. 10 problems were fixed; one decision is still open, about sign-in for clients on plain Gmail: [report](apps/sales-crm/docs/SECURITY-REVIEW.md). Its most serious finding was that any visitor could run the apps' set-up functions; that is fixed in all six kit apps. AKcelerateHQ Password Locker v1.3.1 fixes 7 problems found by a code read of its v1.3.0 features, including tool secrets that skipped the reveal rules and guessable "standard" passwords ([changes](apps/password-locker/docs/CHANGES.md)); that was not a full review. The other apps have not had a full review yet.

## Report a problem

Found a leaked key, sensitive data where it shouldn't be, or a security bug? **Don't open a public issue and don't post it in chat.** Report it privately to the repository maintainer (for example via GitHub Security Advisories). If a credential is involved, **rotate it first** ([credentials guide, section 8](docs/client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md#8-rotating-replacing-a-credential)).

## The rules

| # | Rule | How it is enforced |
|---|---|---|
| 1 | **No `.clasprc.json` in Git** (it's a clasp login) | `.gitignore` (also `.clasprc*.json`); `npm run validate` and each client repository's Check fail on it |
| 2 | **No OAuth tokens in Git** | Secret scan (validator rules + gitleaks 8.30.1 over the whole history, in CI) |
| 3 | **No API keys in Git** | Same scans (Google, OpenAI, Anthropic, OpenRouter, GitHub, Slack, AWS, payment keys and more) |
| 4 | **No passwords in Git** | Same scans; reviewers check every pull request |
| 5 | **No client personal data in the master repository** | Validator: data files (`.csv`, `.xlsx`…) and files with many real e-mail addresses fail; client registry and project config refuse e-mail addresses; `clients/` may only hold the template |
| 6 | **No production secrets in ordinary JSON configuration** | Manifests, `project.config.json`, `ACCESS_REGISTER.json` and the client registry hold secret **names** and storage **locations** only; the validator and Check fail on IDs, keys or a `value`/`password`/`token` field |
| 7 | **Separate client credentials** | Each client repository has its own GitHub environments and secrets (`TEST_*`, `PRODUCTION_*`). The master repository never holds client credentials. One login per client environment ([credentials guide, section 5](docs/client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md#5-make-a-clasp-login-for-one-client-environment-our-publishing-login)) |
| 8 | **Least-privilege Google permissions** | Apps declare narrow scopes in `appsscript.json`. A release lists them, and an update reports **new** scopes for the client to approve. Clients share only the files the app needs |
| 9 | **Protected production deployments** | The production workflow runs only from `main`, needs a typed confirmation, and refuses unless `RELEASE_APPROVAL.json` approves that exact version. Environment "required reviewers" are added where the GitHub plan supports them (Enterprise) |
| 10 | **Access is revoked when a relationship ends** | [HANDOVER_CHECKLIST.md](clients/client-template/HANDOVER_CHECKLIST.md) Parts B to D; recorded in `ACCESS_REGISTER.json` (`revoked_on`) and the client registry (`access_revoked_on`, required by the validator for an ended relationship) |

## Where secrets are allowed to live

| Secret | Only here |
|---|---|
| Our clasp logins for CI | GitHub **environment** secrets of the one repository that needs them |
| A client's service keys (payments, WhatsApp, e-mail, AI) | The client's Apps Script **Script Properties** (and, only if needed temporarily, a secure password vault) |
| Script IDs, deployment IDs | GitHub secrets, and git-ignored `deployments/*.json` on a developer's PC |
| Your own clasp login | `C:\Users\<you>\.clasprc.json` (or `~/.clasprc.json`) on your PC, nowhere else |

Never in: a repository (any branch, any commit), a Google Sheet or Doc, e-mail, chat, screenshots.

## Revoking access when a client relationship ends

1. **Client** removes operator accounts from their Sheets and scripts (**Share → Remove access**). This cuts off every login of those accounts from their files at once.
2. **Operator** deletes the client repository's environment secrets and revokes the logins (credentials guide, section 9).
3. **Client** replaces any service key ever shared.
4. **Operator** deletes local `deployments/*.json` copies and vault items for the client, and checks no trigger in their project is owned by operator accounts.
5. Record the date in `ACCESS_REGISTER.json` and in the client registry.

**Master Plan transfer:** do steps 2 and 5 **before** transferring the repository. GitHub keeps a repository's secrets when it changes owner.

## Known gaps (2026-11-06)

- Production approval is a recorded file plus a typed confirmation, because GitHub's "required reviewers" isn't available for private repositories on Free, Pro or Team plans.
- Environment secrets in private repositories need **GitHub Pro** (personal) or **Team** (organisation). Without them, anyone with write access could use a production login through a workflow.
- The deploy workflows haven't run against a real Google project, and it hasn't been checked in practice which account a web app runs as after an agency update.
- One shared development account across clients is a single point of exposure; a deploy account per client is recommended.
- App-level findings from earlier audits (for example the Cold Email Engine writing an API key into its Settings sheet) are tracked in each app's docs and in [docs/migration/](docs/migration/README.md).

Full list: [docs/REPOSITORY_AUDIT.md](docs/REPOSITORY_AUDIT.md) and [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).
