---
name: gas-portfolio-manager
description: Manage, audit, sync, and deploy a multi-app Google Apps Script portfolio with shared framework modules, manifests, client templates, and synthetic demo seeders. Modeled on AKcelerateHQ portfolio practices.
---

# Managing a Google Apps Script app portfolio (`gas-portfolio-manager`)

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file.

Use this skill when managing a fleet or portfolio of multiple Google Apps Script applications (such as CRM, Invoicing, Academy, Booking, Inventory, Pass Locker, Outreach) in this unified repository (`apps/`). Modeled on the production architecture in `apps/` and `shared/`.

---

## 1. When to use this skill

| Signal / Requirement | Portfolio challenge | Solution in this skill |
|---|---|---|
| **Multiple production apps** | 5–20 apps drifting apart with duplicated bug fixes | Unified shared framework (`shared/kit/core/`) and sync tooling |
| **Release tracking** | Don't know which app version is deployed where | Centralized manifest (`deployment/manifests/apps.json`) |
| **Demoing without real data** | Need client demos without leaking real customer data | One-click synthetic demo seeders + `localindex.html` previews |
| **Client onboarding** | Handing over customized apps to individual clients | Clean client template scaffolding (`clients/client-template/`) |
| **Portfolio security audits** | Need to ensure all apps comply with OWASP & quotas | Fleet-wide automated validation scripts and regression sweeps |

---

## 2. Standard portfolio workspace structure

```
apps-workspace/
  ├── apps/                        # Independent products (one folder per app)
  │    ├── sales-crm/              # src/, tests/, config/, docs/, app.config.json
  │    ├── invoice-manager/
  │    ├── appointment-booking/
  │    └── password-locker/
  ├── shared/                      # Single source of truth for framework modules
  │    ├── kit/core/               # Db, Auth, Api, WebApp, Messaging, Validate, Log
  │    └── kit/optional/           # Jobs, Payments, AiClient
  ├── clients/
  │    └── client-template/        # Blueprint for private client repositories
  ├── deployment/
  │    ├── manifests/apps.json     # App registry: versions, targets, dependencies
  │    └── scripts/                # Packaging, deployment, and release tools
  └── tools/
       ├── sync-shared.mjs         # Propagate shared module fixes across all apps
       └── build-localindex.mjs    # Build no-login browser previews for all apps
```

---

## 3. Shared code synchronization without drift

Avoid copy-pasting bug fixes across multiple apps:

1. **Edit shared modules once:** Modify code strictly inside `shared/kit/core/` (e.g. updating `Db.gs` or `Auth.gs`).
2. **Propagate changes across the fleet:** Run the sync tool to update every app that consumes shared modules:
   ```powershell
   npm run shared:sync
   ```
3. **Verify parity in CI:** Ensure no app has diverged from the shared baseline:
   ```powershell
   npm run shared:check
   ```
4. **Complete self-containment:** Each app retains an independent copy in its `src/`, allowing it to deploy via clasp without external symlinks.

---

## 4. Multi-target release pipeline

Every app in the portfolio targets four distinct environments defined in `deployment/manifests/apps.json`:

| Target | Audience | Data mode | Deployment trigger |
|---|---|---|---|
| **DEV** | Internal engineering | Test scratchpad | Push to `develop` branch |
| **DEMO** | Sales & client evaluation | Pre-seeded synthetic dummy data | Automated staging build |
| **LIVE** | Real business operations | Production company data | Tagged release from `main` with approval |
| **TEMPLATE** | Public / client distribution | Clean schema, no customer data | Approved release package with copy links |

---

## 5. Synthetic demo data seeding & local previews

Enable fast sales demos and offline evaluation without risking production data or consuming Google quotas:

1. **Demo data seeders (`SampleRows.gs`):**
   - Provide an admin-only button: **"🌱 Seed Demo Data"**.
   - Generates realistic dummy entities (mock companies, names, phone numbers, addresses).
   - Enforces valid foreign key references between sample rows.
2. **Offline browser previews (`localindex.html`):**
   - Package production frontend (`Index.html`) with in-browser JavaScript shims for `google.script.run`, `SpreadsheetApp`, and `PropertiesService`.
   - Allows stakeholders to test the entire application locally by double-clicking an HTML file, with zero Google login required.

---

## 6. Client onboarding & delivery workflow

When delivering an app to a private client:

1. **Scaffold private repo:** Initialize a new repository from `clients/client-template/`.
2. **Apply release package:** Extract the versioned app bundle (`<app>-v<version>.tar.gz`).
3. **Configure client branding:** Use `skills/gas-company-setup-wizard/SKILL.md` to customize company name, logo, currency, and date formats.
4. **Setup & permissions:** Set container spreadsheet permissions to `ANYONE_WITH_LINK, VIEW` to prevent multi-account login conflicts (`skills/gas-web-app-access/SKILL.md`).
5. **Continuous maintenance:** Pull upstream framework patches via `npm run update-core`.

---

## 7. Portfolio maintenance checklist

- [ ] All apps listed in `deployment/manifests/apps.json` with matching version tags.
- [ ] Shared modules synchronized across all apps (`npm run shared:check`).
- [ ] Unit test suites passing for every app in the portfolio.
- [ ] No hardcoded secrets, production spreadsheet IDs, or real customer emails in git.
- [ ] Localindex preview builds updated for sales demos.
- [ ] Pre-flight checks passed before publishing releases to DEV/LIVE.
