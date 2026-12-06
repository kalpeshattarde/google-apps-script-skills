# CHANGES — AKcelerateHQ Insurance Policy & Renewal Manager

## 2026-11-20 — v0.3.0: a renewed policy comes due again, money only as entered, and WhatsApp says only what is on file (not yet in the published template)

The pass before sale. Each fault below has a test that fails on v0.2.0 (`tests/renewalrules.test.mjs`, 7 tests, checked).

**Fixed**
- **A policy renewed in the app was never due again.** A renewal set the stage to "Renewed" for good, and the dashboard's "expiring in 30 days" count and list, the morning briefing and both renewal automations skipped "Renewed": next year's renewal of every policy renewed here was silent. A renewal now leaves the policy **Active In-Force** for its new term (the renewal itself is in the renewal history), and policies an older version left "Renewed" are counted again. Staff can no longer set "Renewed" by hand (it hid a policy with its old expiry): **Renew** records the new premium and expiry.
- **Money nobody entered:** the commission rate was 15% when left blank (and prefilled 15 on the form); the commission page showed a 40% "POSP / agent share" and a 60% "net agency retained" that nobody set (removed); the gross premium was taken from the page as sent (now net premium plus GST, worked out here). A policy's expiry must be after its start.
- **WhatsApp templates** (the WhatsApp window): with no policy chosen they made up one ("Valued Policyholder", "HDFC ERGO", ₹18,500); the "7-Day Urgent Expiry Alert" said "expires in 7 days" whatever the date; the 30-day notice called last year's premium "the renewal premium … including GST and accrued No Claim Bonus"; "Renewal Payment Confirmation" said "we have received your renewal premium" and promised the policy schedule "shortly" with no renewal recorded; the claim message spoke of "our claims desk coordinating with the TPA" for a policy with no claim. Now: one renewal reminder by the real date and the cover's own rules (as on the renewal desk); "Claim noted" from the policy's latest claim; "Renewal recorded" from the latest renewal, with the new cover's dates; each signed with your business name. With nothing true to say, the window shows why and **Open in WhatsApp** is disabled.
- **Sample data** went on top of real records, with fixed numbers (POL-2026-001, CLI-001, CLM-2026-001) while the counters started at 0, so the first real policy took a sample's number. Samples now load only into an empty copy, and every new number is above every number on file.
- **Claims:** a blank date of loss became today and a blank amount ₹0; a date of loss after today was accepted; the claim form's blank "approved amount" wrote ₹0 over an approval at every status change; an approval could exceed the claim; a claim could be Settled with no amount. All refused or kept now.
- **Client totals** were added up once, at each new policy: renewals at a new premium and lapsed policies left them wrong. They are worked out from the policies in force each time.

**For an existing copy:** no new columns, Script Properties or scopes. Push the code, then **Deploy → Manage deployments → Edit → New version**. To roll back, choose the previous version there.

**Tests:** 31/31 (24 before, 4 of them changed from the invented behaviour to the new rule: the stage after a renewal, the commission split, the WhatsApp texts, a commission rate on test policies; plus 7 in `renewalrules.test.mjs`), on in-memory fakes and headless Chrome. Not checked live, and no message was sent.

## 2026-11-19 — Automations: this app's scheduled work, managed from ⚡ in the app (not yet in the published template)

- **What:** the app's scheduled work is now a list of automations an admin manages from **⚡** at the top of the app (on a phone: ⚙ settings → ⚡ Automations): turn each on or off, choose its day and hour, run it now, see its last and next run. The same window explains Google's limits (triggers, run time, e-mails) and how the app stays within them.
- **Kept, now managed there:** **Renewal briefing** (every day at 08:00).
- **New for this trade:** **Renewals due in 30 days** (every Monday at 09:00); **Expired, not renewed** (every day at 10:00); **Claims still open** (every Friday at 11:00).
- **One trigger:** they all run inside one hourly trigger (`runAutomations`), so the app uses 1 of Google's 20 triggers per person instead of one per job. An existing copy moves to it when an admin runs **⚡ Set up the app** (or **Turn on** in the ⚡ window): its old daily triggers are removed. Until then the old triggers keep working as before.
- **Framework:** shared `kit/core/Triggers.gs`, `Api.gs`, `WebApp.gs`, `ui/automations.js`, `ui/settings.js` (see `shared/CHANGES.md`). This app's own list: `APP_AUTOMATIONS` in `src/Code.gs` (section `AppAutomations.gs`).
- **Verified:** locally on in-memory fakes and in headless Chrome on the preview (`tools/tests/automations*.test.mjs`); not on a live Google account.

## 2026-11-19 — security: the generic records.* routes no longer write policies, claims, renewals and clients (not yet in the published template)

- **The problem:** the framework's generic `records.*` routes write any table that is not marked internal, to anyone the table allows. Any editor could therefore change a policy's premium or commission, or add a renewal with a made-up commission straight through `google.script.run`, behind every rule this app's own actions keep, and leave no trace of it. The page never needed those routes for these tables.
- **The fix:** those tables are internal now: `records.*` refuses them, and only the app's own actions write them. Nothing changes for the page or for the data.
- **Checked:** this app's tests (a stranger now gets "not found" for the table; the preview's saved-change check uses the framework's Users table), and a new fleet guard in `tools/tests/kit-apps.test.mjs` that fails when editors can write a table through `records.*` that the page does not write through it (it flags this app on the previous code: checked). Local fakes, not a live deployment.

## 2026-11-17 — Dates shown as calendar days

- **Dates (shared `kit/core/Db.gs`, see `shared/CHANGES.md`):** a date field (no time of day) now reaches the page as its day in the project time zone (`2026-11-17`) instead of an instant (`2026-11-16T18:30:00.000Z`), which pages showed as is or cut to the day before. Date-time fields and the sheet are unchanged. Preview rebuilt.

## 2026-11-16 — v0.2.0: renewals that keep their premium and commission, each cover's real deadline, and GST by the kind of cover (not yet in the published template)

**Why:** the owner asked for apps dedicated to their business, with features that solve its real problems. An insurance agent lives on renewals: renewal commission is most of the income, and a renewal missed by a day costs the customer differently for a car, a health policy or a life policy.

**Fixed**
- **A renewal dropped the new premium.** The renewal form sent it, and the server ignored it: every renewal kept last year's premium and commission. It now records the premium charged, works out the net premium and the commission for the new term, and keeps a renewal history (`PolicyRenewals`), so **renewal commission appears in Carrier Brokerage** next to the first term.
- **Renewal dates:** renewed in time (before expiry, or within the grace period for health and life), the new term follows the old one; a break-in renewal starts the day it is paid. A comprehensive motor policy renewed more than 90 days after expiry is noted as losing its no-claim bonus.
- **18% GST on every premium.** Individual health and life insurance are exempt from GST since 22 September 2025; motor and other general insurance still carry 18%. The policy form now sets GST by the cover, and it can be changed for a group policy.
- **A blank sum insured became ₹5,00,000**, and an empty premium was accepted. Both are required now. The WhatsApp notices no longer fall back to a made-up phone number when a policy has none.
- Policy and renewal numbers are taken inside the shared lock; dates follow the agency's own day.

**Added**
- **What is at stake** under every row of Renewal Countdown, by the kind of cover: motor has no grace period (after expiry the vehicle is uninsured, and the no-claim bonus is lost 90 days later); health and life have 30 days' grace (health keeps its waiting-period credit only if renewed within it; life lapses after it); other covers end on the expiry date.
- **💬 WhatsApp reminder** on each renewal: the deadline that matters for that cover, in the agency's own name from Settings. Nothing is sent by itself.
- Server route `renewals.whatsapp` (any signed-in role); `policies.create` takes `gstRate` (0 or 18).

**For an existing copy:** after updating the code, run **Set up database sheets** once: it adds the PolicyRenewals sheet and `gstRate`, `issueNetPremium`, `issueCommission` to Policies. Policies created before keep the GST they were saved with. No new Script Properties or scopes.

**Deploy and roll back:** push the code, then **Deploy → Manage deployments → Edit → New version** on the existing deployment. To roll back, choose the previous version there; the new sheet and columns can stay.

**Tests:** `tests/renewaldesk.test.mjs` (4, all failing on v0.1.0: checked) and `tests/renewaldesk.browser.test.mjs` (headless Chrome: the notes on every row, the reminder, a renewal through the form). The renewal test now uses dates from today (a fixed expiry date would have turned into a break-in renewal next month); the client-total test no longer expects GST on a health policy. 24/24. Local fakes and headless Chrome only: not checked live, and no message was sent.

## 2026-11-15 — security: names and notes can no longer run as code (not yet in the published template)

- **The problem:** Names with an apostrophe or quotes broke buttons (the renewal and claim buttons carried client names into their click handlers, written as HTML-escaped text that the browser turns back into quotes before running), and a crafted name could run code there.
- **The fix:** every value is escaped before it goes into the page (`escHtml_`, 32 places), and values handed to a button's click handler are written as JavaScript strings (`jsArg_`, 8 places).
- **Checked:** `tools/tests/injection.browser.test.mjs` adds markup, quotes and an apostrophe to every name and note in the sample data of every kit app and opens every view: nothing runs, nothing is injected, every button handler still parses, and no view shows markup as text. Plus this app's own tests. Local preview in headless Chrome, not a live deployment. The published Preview template still has the old page until it is pushed again.

## 2026-11-15 — sign-in, settings and daily-digest fixes (in the Preview template since 2026-11-15, v0.1.0)

- **Sign-in:** `authMode_()` returned `'domain'`, which the shared modules read as "password sign-in on": the password sign-in and reset actions answered any visitor, and the `AUTH_MODE` Script Property could not turn them off. It is now the kit's `authMode_()` (Google sign-in unless `AUTH_MODE` is `password` or `both`), and `APP.AUTH_MODE` is `'google'`.
- **Settings:** `getSetting_(key)` read the Script Property `SETTING_` + key, so the shared modules never saw the values saved in Settings (sender name, reply-to, WhatsApp and Razorpay keys). It reads the property it is given now.
- **Digest:** "Install triggers" never scheduled the 8 AM digest (the product module was not in `kitModules_()` and had no `triggers`), and the function e-mailed `DIGEST_EMAIL` or the owner again on every run. It is scheduled now (public handler `insuranceDailyDigest`, 08:00). It now goes through the shared `deliverDailyDigest_`: once per business day, to every active editor and admin (inbox notification, plus e-mail unless they turned their follow-up e-mails off); a second run the same day sends nothing. The undocumented `DIGEST_EMAIL` property is no longer read.
- **Look:** the shared theme block is the current `shared/ui/theme.css` (card depth and brand accent bar).
- **Business name in messages:** a business running a copy of this template would have sent its customers our name: `APP.BRAND.COMPANY_NAME` was the made-up "AKcelerateHQ Insurance Advisory & Risk Management" (the shared e-mails use it as the sender name); it is blank now. Until the owner sets the business name (Settings, or the Script Property `SETTING_BUSINESS_NAME` where the page has no settings screen), the messages use a neutral phrase. Checked by `no kit app names AKcelerateHQ as the business in what it sends` (`tools/tests/kit-apps.test.mjs`).
- Also: shared `Notifications.gs` gained `deliverDailyDigest_`, and multi-line notification e-mails keep their line breaks (via `npm run shared:sync`).
- Checked by `tools/tests/kit-apps.test.mjs` (two new tests: sign-in mode and settings lookup; daily digest scheduled, delivered, once a day) and this app's tests. Local fakes and headless Chrome only: no real e-mail was sent and nothing is live-verified.

## 2026-11-14 — Initial Build (Product #28)
- Created `app.config.json` and environment configs in `config/`.
- Authored PRD, REVIEW, CONTINUATION, MEMORY, and README documentation.
- Generated `src/Code.gs` incorporating `shared/kit/core/` and `InsuranceModule`.
- Implemented database schemas: `Policies`, `Renewals`, `Claims`, `Clients`, `Commissions`.
- Created responsive Aurora-styled UI in `src/Index.html` with Trust Navy branding (`#1d4ed8`), 7 views, 6 modals, live premium calculator, and WhatsApp notice generator.
- Added comprehensive test suites: `app.test.mjs`, `insurance.test.mjs`, `localindex.test.mjs`, `index.browser.test.mjs`.
- Built standalone local preview `localindex.html`.
- Registered app in monorepo manifest, catalog, and GitHub Actions CI workflows.
