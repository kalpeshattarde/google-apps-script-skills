# Change Log: travel-booking-tracker

## 2026-11-19 — v0.3.1: the payment reminder gives the agency's own bank details, never ones written into the app (not yet in the published template)

- The WhatsApp payment reminder gave every client the bank account 50200088991122, IFSC HDFC0001234 and UPI ID travelagency@hdfcbank, written into the app, under "Agency Bank & UPI Details for Remittance" (and an account name "<agency> Tours & Travels Pvt Ltd"). A client who paid would have paid a stranger. Now it gives the agency's own details from the Script Property `BANK_PAYMENT_DETAILS` (several lines, listed in README.md), or none: "Reply to this message and we will send you our payment details". Found by a fleet check of payment details in client messages. Test: `tests/payment-details.test.mjs`. Not checked live; existing copies need no setup step.

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Travel operations briefing** (every day at 08:00).
- **New for this trade:** **Departures in the next 3 days** (every day at 09:00); **Customer payments due** (every Monday at 10:00); **Passports expiring** (every Monday at 11:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-15 — v0.3.0: departure readiness (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. A travel agent's worst day is a family turned away at the airport: a passport that runs out too soon, a visa that never came, a balance nobody collected.

**Fixed**
- **Trips leaving today were not counted.** Dates come back from the sheet as timestamps ("2026-12-09T18:30:00.000Z" is 10 December in India) and the dashboard compared them with today's date as text, so "departing in 7 days", the urgent document count and the upcoming list could miss a day. They now compare the agency's own days.

**Added**
- **Departure Readiness** (new page in the menu): every confirmed trip leaving in the next 45 days, soonest first, marked **Ready**, **Needs attention** or **At risk**, with each problem by traveller:
  - at risk: a passport that runs out before the trip ends, or less than 6 months after the return (most countries refuse entry); a rejected visa; a visa not applied for within 30 days of departure; a balance unpaid in the last week;
  - needs attention: a visa applied but not approved, documents not verified, a passport number or expiry not recorded, a balance due.
- **WhatsApp the client** on each trip: one message asking only for what the client can do (a renewed passport for Ravi, the visa documents for Aarav, the balance), and what is in progress on the agency's side, in the agency's own name from Settings. Nothing is sent by itself. Server routes `travel.departures.list` and `travel.departures.whatsapp` (any signed-in role).
- A rejected visa shows **Call the client** instead of the WhatsApp button, and no message is drafted: bad news is a phone call, not a list of documents.
- The 6-month rule is the common one, not every country's: the list says "most countries".
- **Copy buttons** (every one in this app) say "copied" only when something was copied: the browser’s clipboard first; if it refuses (it can inside Google’s app frame), the older copy command on the selected text; if that fails too, the text stays selected and the message says to press Ctrl+C. Before, they said "copied" regardless, and staff could paste the previous clipboard, perhaps another client’s message.

**Tests:** `tests/departures.test.mjs` (3, all failing on v0.2.0: checked) and `tests/departures.browser.test.mjs` (headless Chrome). 22/22. Local fakes and headless Chrome only: not checked live, and no message was sent.

## 2026-11-15 — 1-click WhatsApp messaging elevation across 4 workflows (v0.3.0)

- **Unified `travel.whatsapp` dispatcher route:** Added server-side handler supporting four high-frequency travel agency WhatsApp communication flows:
  - `type: 'enquiry'`: 1-click lead acknowledgement with itinerary overview and dates confirmation (`draftEnquiryWhatsapp_`).
  - `type: 'quote'`: Customized holiday proposal with day-wise highlights, hotel inclusions, transport, pricing, and confirm prompt (`draftQuotationWhatsapp_`).
  - `type: 'payment'`: Milestone installment reminder with dynamic agency bank & UPI transfer details and remaining balance (`draftPaymentWhatsapp_`).
  - `type: 'docs'`: Passenger visa & passport document collection reminder with per-passenger status checklist (`draftTravellerDocsWhatsapp_`).
- **Phone Number Resolution & URL Encoding:** All WhatsApp actions automatically resolve and clean client phone numbers using `normalizePhone_()`, producing direct `https://wa.me/91XXXXXXXXXX?text=...` one-click links.
- **Dynamic White-Label Branding:** Customer-facing communication dynamically calls `businessName_()` instead of hardcoded strings.
- **Interactive UI Modal:** Updated `src/Index.html` with a unified `whatsappModal` featuring direct 1-click WhatsApp web links, client phone header, message preview, and copy-to-clipboard button. Added `💬 WhatsApp` buttons to trip enquiries and the stale enquiries radar.
- **Tests & Previews:** Rebuilt `localindex.html` (427 KB); added unit tests in `tests/travel.test.mjs`; all 18 tests passing.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.2.0)

- **Digest:** `travelDailyDigest_` built the morning summary, marked the day done and returned `sentTo` without sending anything. It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing. The trigger now runs the public `travelDailyDigest` (a function ending in `_` is private in Apps Script; whether a trigger may call one is not verified live).
- **Public handler returns only the outcome (security):** `travelDailyDigest()` returned the dashboard summary (client names, destinations, payments due) to its caller. Any visitor to the app's page can call a function without a trailing `_` (`google.script.run`), and it runs with the owner's rights. It now returns only `{ sent, reason }`; the app's tests read the details from the private function. Checked by the digest test in `tools/tests/kit-apps.test.mjs`.
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

All notable changes to the AKcelerateHQ Travel Enquiry & Booking Tracker app are documented here.

## 2026-11-14 — audit fixes (in the Preview template since 2026-11-15, v0.2.0)

- Framework tables now the standard ones the shared modules are written for (`Users` admin-only, internal `Notifications`, `NotificationPrefs`, `Credentials`, `Sessions`): the 03:00 `pruneSessions` and 04:00 `pruneNotifications` triggers no longer fail, in-app notifications and preferences work, and only admins can list users (added `NotificationPrefs`, `Credentials`, `Sessions`).
- The app's own tables are internal (only its own actions write them; the generic `records.*` routes refuse them): Enquiries, Quotations, Bookings, Payments, Travellers, Suppliers.
- Sample phone numbers moved to `+91 55…` (no Indian mobile starts with 5), so a WhatsApp button on sample data cannot open a chat with a real person.
- Tests: generic-route reads replaced by direct reads; the preview test saves a user row instead of a business row.
- Also: the shared theme's warning tiles are rose again and its notices readable in dark mode (`shared/ui/theme.css`, via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` and this app's tests (local fakes and headless Chrome; not live).

## [0.1.0] - 2026-11-13
### Added
- Initial release of Product #16: AKcelerateHQ Travel Enquiry & Booking Tracker.
- Backend consolidated script (`src/Code.gs`):
  - Injected 14 core modules from `shared/kit/core/` matching byte-for-byte.
  - Implemented `TravelBookingsModule`: dashboard radar, enquiries CRUD, quotations and itinerary calculations, 1-click quote acceptance to booking, 3-stage milestone payment generation, passenger manifests, document checklists, and supplier vouchers.
  - Implemented `travelDailyDigest_` with script lock and PropertiesService lease protection.
  - Implemented `SCHEMAS` for `Enquiries`, `Quotations`, `Bookings`, `Payments`, `Travellers`, `Suppliers`, `Users`, and `Notifications`.
  - Implemented `APP_ROUTES` role-based dispatcher mappings.
- Single-page frontend application (`src/Index.html`):
  - Modern Mediterranean Sky Blue theme (`#0284c7`) with multi-stop gradient hero banner, color-coded KPI cards, glassmorphic headers, and responsive modal dialogs.
  - 1-click WhatsApp proposal, payment request, and document collection reminder generators.
  - Responsive views: Overview, Enquiries, Quotations, Bookings, Travellers, Suppliers, Settings.
- Offline preview build (`localindex.html`) with in-memory Google Workspace fakes.
- Comprehensive test suite in `tests/`:
  - `app.test.mjs`: Smoke, auth, branding, and permission security tests (5 tests).
  - `travel.test.mjs`: Domain logic, calculations, booking conversion, payments, and digest tests (8 tests).
  - `localindex.test.mjs`: Local preview build stamp and state persistence tests (3 tests).
  - `index.browser.test.mjs`: Headless Chrome browser integration workflow test (1 test).
