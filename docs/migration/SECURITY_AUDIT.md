# Security audit rules for migrations

What may come into the master repository and what may not, and what to do when something sensitive turns up. **The master repository is public.** Anything committed here should be treated as published, permanently: deleting a file later doesn't remove it from history, forks or clones.

## Classify first, then act

Inspect every finding by hand. A pattern match tells you where to look, not what the thing is.

| Kind | Examples | In git? | Action when found |
|---|---|---|---|
| **Credential** | API keys, OAuth tokens, passwords, private keys | **Never** | Rotate or revoke it at the provider **first**, then remove it, then record it |
| **Sensitive identifier** | Script ID, spreadsheet/Drive ID, deployment ID, web-app URL | No (except deliberately published links) | Move to a git-ignored `deployments/<target>.json` and a GitHub Environment secret |
| **Personal / customer data** | Lead lists, exports, contact details, real records copied into fixtures | **Never** | Exclude it, pseudonymise fixtures, and record it. Fix exposure in the source repository |
| **Safe** | Placeholders, invented fixtures on reserved domains, public docs URLs | Yes | Allowlist false positives with a reason |

## Rules by item

| Item | Rule |
|---|---|
| **API keys** (AI providers, Hostinger, payment, Google API keys) | Stored only in Script Properties (Apps Script) or in a GitHub Environment secret (CI). Never in code, sheets, docs, config or test fixtures, and never returned to the browser in full. An app that writes a key into a spreadsheet has a defect; record it and fix it. A committed key gets rotated even if the repository was private, because clones and forks keep it. |
| **OAuth tokens** (`ya29.…` access tokens, `1//…` refresh tokens, client secrets `GOCSPX-…`) | Never committed. A refresh token is long-lived: revoke it in the Google account (Security → Third-party access) and create a new one. |
| **`.clasprc.json`** (clasp's login: an OAuth refresh token for the account) | Never committed; it is in `.gitignore`. In CI it is a secret in the GitHub Environment of the account it belongs to (live = `live@example.com`, template = `templates@example.com`), never shared across environments. If one leaks, revoke clasp's access in that Google account and log in again. |
| **`.clasp.json`** (Script ID, `rootDir`, sometimes `parentId`) | **Not a credential**: a Script ID alone doesn't grant access. It is environment-specific, though, and points at production. Don't commit it (it's git-ignored); commit `.clasp.json.example`. Its IDs go in `deployments/<target>.json` (git-ignored) and GitHub secrets. |
| **SMTP passwords** | Not used by any app today (mail goes through Gmail or the Hostinger REST API). If an app needs one, it goes in Script Properties. A committed one gets changed at the mail provider and removed. |
| **Service account keys** (Google Cloud JSON key files whose type is service_account, `.p12`) | Never committed. A leaked key gets deleted in Google Cloud (IAM → Service accounts → Keys), and a new one is issued only if needed. Apps Script deployment doesn't need one. |
| **Spreadsheet / Drive / Script / deployment IDs** | Not credentials, but a link-shared file is open to anyone holding its ID, and an ID ties code to one environment. Keep them out of source (`npm run validate:security` warns). The exception is a link published on purpose, such as a template's `/copy` link or a public web-app URL: allowlist it in `tools/validate/allowlist.json` with the reason. A TEMPLATE package must contain none (the `templates` check). |
| **Customer datasets, lead exports** (`.xlsx`, `.csv`, JSON dumps, bundles such as `leads_data.js`, generated `SeedData.gs`) | **Never migrated.** Exclude them in the import plan with the reason. Keep working copies outside every repository. The app's `.gitignore` ignores its `data/` folder as a second guard, and the scanner fails on data files and on any file with 25+ real-looking e-mail addresses. |
| **Personal information in code, tests and docs** | Real names, e-mail addresses, phone numbers and addresses copied from production records into fixtures or comments get **pseudonymised**: invented values of the same shape, from a map kept outside every repository (see `pseudonymize` in the import plan). Use reserved domains (`*.example`, `*.test`) and obviously fake numbers for new fixtures. |
| **Environment variables / `.env`** | `.env` and `.env.*` are git-ignored; commit `.env.example` with placeholders only. Values used in CI come from GitHub Environment secrets, never from workflow files. |

## Procedure: an exposed credential

1. **Contain:** revoke or rotate it at the provider now, before any clean-up. Assume it was copied.
2. **Replace:** issue a new one and store it only where it belongs (Script Properties / GitHub secret).
3. **Check use:** look at the provider's usage logs for activity you don't recognise, and note what you find.
4. **Remove:** delete it from the current files. Removing it from history is optional once it's revoked; see below.
5. **Record:** what, where, since when, rotated by whom and when, in `migrations/<slug>/AUDIT.md`. Don't paste the value.

## Procedure: personal data in a public repository

1. Make the repository **private** right away (GitHub → Settings → General → Danger zone → Change visibility). The owner has to do this.
2. Check forks (Insights → Forks) and traffic (Insights → Traffic: clones and views over the last 14 days) to judge exposure.
3. **Optionally purge the history:**
   - work on a fresh `git clone --mirror`, with `git filter-repo --path <file> --invert-paths`;
   - review the result, then force-push **that repository only**, after a backup bundle;
   - ask GitHub Support to remove cached views and pull-request refs.
   Never do this to the master repository. It doesn't reach forks or clones others already have.
4. Consider your obligations to the people in the data (for example India's DPDP Act, or GDPR for EU residents). This is not legal advice.
5. Record the decision and the date in the audit.

## Deleting is a decision, not a clean-up

Never delete a file from the source repository silently, even if it looks like junk. Exclude it in the import plan **with a reason**; the provenance record keeps the list. In the source repository, delete only after the decision is recorded, and only once the archive bundle exists.

## Tools

- **`npm run validate:security`** checks every file that is tracked or would be committed:
  - credential patterns are errors;
  - forbidden files are errors (`.clasprc.json`, `.clasp.json`, `.env`, key files, deployment targets, data files, `SeedData.gs`);
  - personal-data volume is an error;
  - hard-coded-looking credentials are warnings;
  - environment IDs are warnings.
  Matches are printed masked.
- **`tools/validate/allowlist.json`**: reviewed exceptions only. Each entry needs a path, rules, a reason and the date it was reviewed. Stale entries are reported. **Never allowlist a real credential:** rotate it.
- **History scan** of a source repository, before deciding on the git-history method:
  ```bash
  git -C <clone> log --all --pretty=format: --name-only | sort -u          # every path ever committed
  git -C <clone> grep -I -n -E '<patterns>' $(git -C <clone> rev-list --all)  # every blob in every branch
  ```
  Reuse the patterns in `tools/validate/lib/rules.mjs`. Print masked output only.
- **`tools/migration/import-app.mjs`** refuses to import anything that matches a credential pattern, is a data or credential file, or looks like a personal-data dataset. It reads from the commit, never the working tree, so a local `.env` can't come along.
