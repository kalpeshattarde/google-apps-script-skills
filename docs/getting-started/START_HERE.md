# Start here

**For:** anyone new to AKcelerateHQ's apps: you, a new team member, or a client who wants to understand how we work. No technical knowledge is assumed.

## Quick start: which guide do I need?

| I want to… | Read |
|---|---|
| Understand the words (repository, commit, deploy…) | The **glossary** below |
| Set up my computer from nothing | [SETUP_YOUR_COMPUTER.md](SETUP_YOUR_COMPUTER.md) |
| Learn GitHub and how we work with clients on it | [GitHub collaboration guide](../github-guide/GITHUB_COLLABORATION_GUIDE.md) |
| Learn clasp (working on Apps Script from my computer) | [clasp getting started](../clasp-guide/CLASP_GETTING_STARTED.md) |
| Get access from a client, and store logins and keys safely | [Client access & credentials](../client-onboarding/CLIENT_ACCESS_AND_CREDENTIALS.md) |
| Follow a client project from first call to maintenance | [Client collaboration workflow](../collaboration/CLIENT_COLLABORATION_WORKFLOW.md) |
| Release a new version, update a client, publish to production | [Release & deployment guide](../deployment/RELEASE_AND_DEPLOYMENT_GUIDE.md) |
| Start a new client project (step by step) | [clients/client-template/CLIENT_SETUP.md](../../clients/client-template/CLIENT_SETUP.md) |
| Change code that several apps share | [shared/README.md](../../shared/README.md) |
| Fix an error ("where is the fix for this message?") | [Troubleshooting](../troubleshooting/README.md) |
| Know the security rules | [SECURITY.md](../../SECURITY.md) |
| See what's built and what still needs setting up | [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md) |

## The big picture in one minute

AKcelerateHQ builds small business applications that run inside Google (Sheets, Gmail, Calendar, Drive), using **Google Apps Script**.

1. We build and improve each application **once**, in our own central project (the **master repository**).
2. When a version is good, we **release** it: a frozen, numbered copy (for example *Sales CRM 0.4.0*).
3. Each client gets **their own private project** on GitHub, holding that release plus anything made only for them.
4. The application runs in the **client's own Google account**. Their files and data always belong to them.
5. When we improve the application, we **choose** which clients get the update. Each client tests it first and approves it in writing before it reaches their live system.

```mermaid
flowchart LR
  M[Master repository<br/>all our apps] -- release --> R[Release package<br/>e.g. Sales CRM 0.4.0]
  R -- installed into --> C1[Client A's repository]
  R -- installed into --> C2[Client B's repository]
  C1 -- publish --> G1[Client A's Google account<br/>Sheet + Apps Script]
  C2 -- publish --> G2[Client B's Google account<br/>Sheet + Apps Script]
```

## Our applications

| Name | What it does | Folder |
|---|---|---|
| AKcelerateHQ Sales CRM | Leads, follow-ups, sales pipeline | `apps/sales-crm/` |
| AKcelerateHQ Appointment Booking | Online booking, calendar sync, reminders | `apps/appointment-booking/` |
| AKcelerateHQ Invoice Manager | Quotes, GST invoices, payments, overdue tracking | `apps/invoice-manager/` |
| AKcelerateHQ Coaching Academy Manager | Batches, students, attendance, fees, grades | `apps/coaching-academy-manager/` |
| AKcelerateHQ Inventory Manager | Stock, reorder alerts, purchase orders | `apps/inventory-manager/` |
| AKcelerateHQ Marketing Planner | Campaigns and content calendar (prototype, not for sale) | `apps/marketing-planner/` |
| AKcelerateHQ Password Locker | Encrypted company password vault | `apps/password-locker/` |
| AKcelerateHQ Cold Email Engine | Cold email and follow-up engine | `apps/cold-email-engine/` |
| AKcelerateHQ Order Manager | Orders for online stores (D2C), shipping & COD remittance | `apps/order-manager/` |
| AKcelerateHQ Enquiry & Quote Tracker | B2B buyer enquiries, GST quotations, follow-up radar | `apps/enquiry-quote-tracker/` |
| AKcelerateHQ Property Lead & Site Visit Tracker | Property buyer leads, listings, site visits & brokerage | `apps/property-lead-tracker/` |
| AKcelerateHQ Agency Client & Retainer Manager | Monthly retainer contracts, deliverables & client portal | `apps/agency-client-manager/` |
| AKcelerateHQ CA Practice & Compliance Tracker | CA practice directory, statutory GST/TDS radar & document chase | `apps/ca-compliance-tracker/` |
| AKcelerateHQ Recruitment Pipeline | Staffing & recruitment pipeline, candidate pool & placement billing | `apps/recruitment-pipeline/` |
| AKcelerateHQ Interior Project & Payment Tracker | Interior site projects, design milestones, BOQ & payment stages | `apps/interior-project-tracker/` |
| AKcelerateHQ Travel Enquiry & Booking Tracker | Travel itineraries, flight/hotel vouchers & milestone billing | `apps/travel-booking-tracker/` |
| AKcelerateHQ Gym & Studio Membership Manager | Gym & yoga memberships, QR check-in, trainer schedules & renewals | `apps/membership-manager/` |
| AKcelerateHQ Clinic & Patient Appointment Manager | Patient health directory, doctor tokens, OPD vitals & prescriptions | `apps/clinic-patient-manager/` |
| AKcelerateHQ Packers & Movers Dispatch Tracker | Consignment booking, LR bilty, vehicle/driver dispatch & POD | `apps/logistics-dispatch-tracker/` |
| AKcelerateHQ Salon & Spa Appointment Manager | Treatment menu, stylist rosters, appointment scheduler & packages | `apps/salon-spa-manager/` |
| AKcelerateHQ Auto Garage & Service Workshop Manager | Digital job cards, 5-bay floor radar, spare parts & GST billing | `apps/car-service-manager/` |
| AKcelerateHQ Equipment & Tool Rental Tracker | Machinery fleet registry, rental contracts, return inspection & deposit settlement | `apps/equipment-rental-tracker/` |

Each app's folder is named after the product (the app ID), for example `apps/sales-crm/`. The old internal names (LeadFlow, SlotFlow, …) were retired on 2026-11-06.

## Glossary: every word you will meet

**Google side**

| Word | Plain meaning |
|---|---|
| **Google Apps Script** | Google's way of adding small programs to Google Sheets, Gmail, Calendar and Drive. The code runs on Google's computers, not yours |
| **Apps Script project** | One program: a set of code files. Opened at script.google.com or from a Sheet via **Extensions → Apps Script** |
| **Container-bound project** | A project that lives *inside* a Google Sheet (or Doc or Form). Whoever owns the Sheet owns the project. Sharing the Sheet shares the code |
| **Standalone project** | A project that is its own file in Google Drive |
| **Script ID** | The long code that identifies one project (⚙️ Project Settings → IDs). Not a password, but treat it as private |
| **Web app** | A web page made by the script, opened with a link. Our apps' screens are web apps |
| **Version** | A frozen, numbered snapshot of the code. Google keeps up to 200 per project |
| **Deployment** | The live web address of a web app, pointing at one version. Updating it to a new version keeps the same address |
| **Trigger** | An automatic job (e.g. "every morning at 8, send reminders"). It always runs as the person who created it |
| **Scopes / permissions** | What the app is allowed to touch ("see and edit this spreadsheet", "send email as you"). Each user agrees to them once |
| **Script Properties** | A private settings box inside the project, used for keys and passwords the app needs. Editors of the project can see it |
| **Quota** | Google's daily limits, e.g. a free Gmail account can email 100 people a day from a script; Google Workspace allows 1,500 |

**Our tools**

| Word | Plain meaning |
|---|---|
| **Git** | A program that saves snapshots of a folder so you can see every change and go back |
| **GitHub** | A website that stores Git projects online, so a team (and clients) can share them |
| **Repository (repo)** | One project folder on GitHub, with its full history |
| **Master repository** | Our central repository with every application (this one) |
| **Client repository** | One private repository per client project |
| **Commit** | One saved snapshot with a short description ("Add overdue reminder") |
| **Branch** | A separate line of work, so you can change things without disturbing the main version. `main` is the approved line |
| **Pull request (PR)** | A request to bring a branch's changes into `main`. Others review it and automatic checks run first |
| **Merge** | Accepting a pull request: its changes join `main` |
| **Release** | A numbered, frozen version of an app, published on GitHub with its package file |
| **Release package** | One file (`<app>-v<version>.package.json`) that holds a released app, with a fingerprint for each file |
| **Clone** | Download a repository (or an Apps Script project) to your computer |
| **Pull** | Get the newest changes from GitHub (or from Apps Script) onto your computer |
| **Push** | Send your changes up (to GitHub, or with clasp to Apps Script) |
| **clasp** | Google's tool for working on Apps Script projects from your computer |
| **Node.js** | The engine that runs clasp and our check scripts |
| **Terminal / PowerShell** | The window where you type commands. On Windows it's called PowerShell |
| **GitHub Actions / workflow** | Automatic jobs GitHub runs for us: checks on every change, and "publish" buttons |
| **Secret (GitHub secret)** | A password or login stored encrypted in GitHub, usable by workflows, never visible again after saving |
| **GitHub Environment** | A named locked box of secrets (`test`, `production`) that only certain workflows may open |
| **DEV / TEST / PRODUCTION** | DEV = our own testing copy; TEST = the client's practice copy with sample data; PRODUCTION = the client's real, live system |
| **core / custom** | In a client repository: `core/` is the standard app (never edited there); `custom/` is the client's own changes |

## Five rules to remember

1. **Never put a password, key, login file or Script ID in a repository.** They go in GitHub secrets, Script Properties, or a password manager.
2. **Nothing reaches a client's live system without their written approval**, recorded in their repository.
3. **The client owns their Google files and data.** We get access by being *shared* on their files. We never ask for their Google password.
4. **Work happens on a branch and arrives through a pull request.** `main` holds only approved work.
5. **When unsure, stop and ask.** Most mistakes here can be undone, but publishing to a client or sharing files can't be quietly undone.
