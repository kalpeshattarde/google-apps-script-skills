# AKcelerateHQ Property Lead & Site Visit Tracker

A shared office workspace for portal leads, property shortlists, site visits and bookings with brokerage. v0.1.0 was published as a **Preview template** on 2026-11-13, with its copy link checked signed out. A real copy's setup and workflow remain unverified. Copy links are in the external `AKcelerateHQ-Template-Apps/TEMPLATE-LINKS.md` file.

## Try the local preview

Open `localindex.html`. It runs `src/Code.gs` and `src/Index.html` on fake Google services, with six sample listings and ten leads. The preview panel changes roles and resets samples. Email stays in the local outbox. This does not verify a live Google integration.

## Use a copied template

Start from the Preview copy link:

1. Make your own copy of its Sheet, then reload.
2. Menu **AKcelerateHQ Property Lead & Site Visit Tracker — Leads → ⚡ Set up the app**. Approve the requested access; it sets up the sheets, makes the owner the first admin, schedules the daily jobs and opens the app.
3. Menu **Open app in dialog**. In **Office settings** save the agency name, optional RERA registration text and contact phone.
4. On a separate empty demonstration copy, load sample data. The app refuses samples when any office/customer data already exists.
5. Enter or paste an enquiry in **New lead**. Log the reply, review matching listings, schedule a visit, record the outcome, then negotiate or book. WhatsApp buttons open drafts; you decide whether to send.
6. Add staff to `_Users` (email, role, active=true). Viewer reads office-wide data; editor works on leads/listings/visits; admin also manages settings and samples. Staff are not isolated from each other's leads.
7. If you want real digest emails, **Install triggers** from the account that should run them. The daily digest runs in the 08:00 hour in the script zone, not at an exact minute. Obtain permission before real sends.

Use a fresh copy for real work after trying samples. This version has no sample cleanup action. Preserve headers if manually clearing a demonstration copy.

## Scope and limitations

- Manual intake from portals, calls and messages. No portal API import or Calendar sync.
- Property matching scores suggestions; verify intent, availability, budget and suitability yourself.
- Sale/rent mismatches and unavailable or archived listings cannot be booked or receive new visits. A booking marks the listing Sold/Rented; closing a lead cancels pending visits.
- Reopening a lead clears booking details but leaves listing availability for an editor to review separately.
- Recorded brokerage does not indicate payment received. One configured currency.
- Lead/listing screens show the first 500 records; buyers show the first 200 search results. Pagination is required before use by a larger office.
- Email uses shared Notifications/Messaging, preferences and quota checks. One notification attempt per day; failed emails are logged and counted, without automatic retry.
- The response clock uses calendar minutes. Dates and visit inputs use the business zone (default Asia/Kolkata), regardless of browser zone.

## Code, configuration and deployment

The runtime is `src/Code.gs` + `src/Index.html` + `src/appsscript.json`. Framework sections come from `../../shared/kit/core/`; edit shared modules there only. The property layer is the `PropertyLeads.gs` section. No separate Config.gs or AppRoutes.gs file is deployed.

Office settings use Script Properties `SETTING_BUSINESS_NAME`, `PROP_RERA_NUMBER`, `PROP_AGENT_PHONE`. Branding overrides include `SETTING_APP_NAME`, `SETTING_BRAND_COLOR`, `SETTING_LOGO_URL`, `SETTING_LOCALE`, `SETTING_CURRENCY`. Internal properties include `PROP_DIGEST_ON`, `LEASE_property_digest`, `SEQ_LEAD` and shared auth properties. No provider key is required; see `config/defaults.json` for names only.

Explicit scopes: `spreadsheets.currentonly` (bound Sheet), `script.container.ui` (dialog), `script.scriptapp` (installable triggers), `script.send_mail` (optional digests), `userinfo.email` (identity). No scopes were added during this continuation. The manifest uses V8, USER_DEPLOYING and DOMAIN; a Gmail-owned web app needs a separate access decision. The bound dialog is the primary template surface.

For a future deployment, use an approved release and a new version on the existing deployment. Rollback selects the preceding version. Template updates affect future copies, not existing customer copies. IDs and copy links stay outside tracked source.

## Verify

From this app: `node --test "tests/*.test.mjs"`.

After source changes, from the repository root: `node tools/build-localindex.mjs property-lead-tracker`, then `npm run validate` and `npm test`.

[Requirements](docs/PRD.md), [review and open limits](docs/REVIEW.md), [continuation and real-copy checklist](docs/CONTINUATION.md). Local and browser checks do not prove real authorisation, trigger delivery, email arrival or concurrent Google Sheets behaviour.
