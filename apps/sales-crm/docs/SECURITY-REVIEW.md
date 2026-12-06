# AKcelerateHQ Sales CRM — security review (2026-11-07)

A review of the whole app (`src/Code.gs`, `src/Index.html`, `src/appsscript.json`) against [docs/CODE.md](../../../docs/CODE.md) (security A1–A13 plus the new A14, performance B1–B12), before the first pilot. Review by Claude Code at the owner's request; the fixes are in the same change.

## In plain words

- **10 problems found and fixed.** Two of them would have hurt the pilot straight away:
  - anyone who could open the app could run its set-up functions, and on a fresh install could make themselves admin;
  - adding a lead with a follow-up date, or saving a deal, would have failed on the real Google servers.
- **Each fix has a test.** Every new or changed test fails on the old code and passes on the new code. Sales CRM: 29/29 tests (was 21).
- **One decision is needed from you before a pilot:** how staff sign in when the client uses a plain Gmail account (item A below). Google hides staff e-mail addresses in the way the app is deployed today.
- **Not proven yet:** anything that needs a real Google account (deployment, e-mails arriving, the daily timer). That is the live checklist in [CONTINUATION.md](CONTINUATION.md).

## Fixed

| # | Severity | Problem | Fix | Test |
|---|---|---|---|---|
| 1 | High | **Set-up functions open to any visitor (A1).** Every server function without a trailing `_` can be called from the page with `google.script.run`, and in an "execute as me" web app it runs with the owner's rights. `setupDatabase()` made the caller the first admin when `_Users` was empty. `seedSampleData(ctx)` accepted a forged `{ role: 'admin' }`. `installTriggers()` could also be run. | `requireOwnerOrAdmin_()`: only the account the script runs as (the owner in the editor or the spreadsheet menu) or an admin. The first-admin step only happens for the owner. `seedSampleData()` takes no arguments; the `demo.seed` route uses `seedSampleData_(ctx)`. | `web-app visitors cannot run the set-up functions…` |
| 2 | High (breaks live) | **Dates sent as Date objects.** "+ New lead" and the deal drawer's "Save changes" put `new Date(...)` in the call. Google rejects any `google.script.run` call that carries a Date (official docs, "Parameters and return values"), so both would fail whenever a follow-up date was set. The local preview turned Dates into text, so the tests could not see it. | The page sends the date as typed (`2026-11-07`); the server reads it in the business time zone. The local preview (`tools/localindex/runtime.js`) now refuses a Date, function or DOM value in a call, as Google does, for every app. | `localindex: follow-up dates keep their day…` |
| 3 | Medium | **`leads.capture` open to everyone.** Role `none` (anyone who can open the app) with full write rights, against the v1 decision "internal lead capture only" (CONTEXT.md #6). Anyone could add customers and leads, attach leads to existing customers by e-mail, and plant text that runs as a formula in exports. Also: a note without an e-mail failed *after* the customer and lead were saved (half-saved inquiry; a retry duplicated it). | Editors only, written with the staff member's own rights, note signed by them. Every field is checked before the first write; the writes run under one lock. The form's text no longer claims to be a public form. | `leads.capture refuses anyone…`, `…checks every field before writing`, `…staff record an inquiry…` |
| 4 | Medium | **Follow-up day one day early.** The page took the day from the UTC timestamp (`String(date).slice(0, 10)`). A date the server saved (inquiry capture, demo data, a cell typed in the sheet) is midnight in India = 18:30 UTC the day before. The Overdue/Today/Week filters and the drawer showed the day before, and saving the drawer moved the date back one day. | The boot data carries `timeZone`; the page reads every date in the business's zone (`dayOf`, `localDate`, `format.date`). | `localindex: follow-up dates keep their day…`, `every page opens…` |
| 5 | Medium | **CSV injection in the Pipeline export (A4).** Text is stored safely in the sheet, but it comes back as typed; the page's own CSV export wrote it unprotected, so `=HYPERLINK(...)` in a customer name would run in Excel. | Cells starting with `= + - @`, tab or CR get a leading apostrophe; every text cell is quoted. | Reviewed by reading the code (no browser download test) |
| 6 | Medium | **Reminders to any address.** The daily digest (customer names and deal titles) went to whatever was in the deal's *owner* field: a typo, someone who has left, or an outside address. "Wrong-person reminder" is a listed pilot blocker. | Only active app users (viewer or above) are reminded. Other due leads go into the admins' "needs an owner" alert, which names the bad owner. | `reminders go only to active app users…` |
| 7 | Low | **Demo data.** Any editor could load it into a live sheet; it used real-looking domains (`bluewave.com` …) and Indian mobile numbers. | Admins only (and still only into an empty Customers table); the reserved `.example` domain; no phone numbers. | `demo.seed is for admins only`, `seedSampleData populates…` |
| 8 | Low | `activities.add` accepted any deal id (orphan notes). | Checks that the deal exists and the caller can see it. | `activities.add refuses a deal that does not exist` |
| 9 | Low | The "Next 7 Days" and "No Date Set" cards always showed 0 (the page read `upcomingWeek` / `untracked`; the server sent neither). | The server adds `upcomingWeek`; the page reads `noFollowUp`. | `followups.summary fills the "Next 7 Days" card…` |
| 10 | Low | The spreadsheet menu item "Open app sidebar" opened a file that does not exist in this app. | Menu item removed. | — |

## Open (not fixed here)

| | Item | Why it is open / what to do |
|---|---|---|
| A | **Sign-in for a client on plain Gmail (A11): decision needed.** | The web app runs "as me" with access DOMAIN. Google: in an "execute as me" web app the visitor's e-mail is blank unless they are in the owner's Google Workspace domain. So for a Gmail owner, staff cannot be told apart and get no access. The earlier plan ("Anyone with Google account + in-app roles") cannot work. Options: (1) **clients with Google Workspace**: works as built; (2) **app passwords** (`AUTH_MODE=password`, code present, never tested live; PBKDF2 at 20,000 iterations, below OWASP's 600,000, measure first); (3) **"execute as the user"** + share the spreadsheet with staff: weakest, because anyone who can edit the sheet bypasses every in-app permission. Test the chosen one live before the pilot. |
| B | Trigger handlers can still be called from the page | `leadFollowupReminders`, `dailyMaintenance`, `pruneNotifications`, `pruneSessions`, `measurePasswordHashing`. Effect is limited: reminders go out at most once per lead per day, and pruning keeps its retention windows. Not guarded because Google does not document which user a time-driven trigger reports, so a guard could stop the real trigger. Revisit after the live test shows what `Session` returns in a trigger. |
| C | ~~Same issue #1 in the other five kit apps~~ **Fixed 2026-11-07** | Appointment Booking, Invoice Manager, Coaching Academy Manager, Inventory Manager and Marketing Planner had public `setupDatabase()`, `seedSampleData(ctx)` and `installTriggers()`, from the kit generator. On the old code a visitor came out as admin in each app (checked). They now have the same guard as here, each with its own test (see their CHANGES.md). Still open: the kit generator itself (read-only from this repository) produces the old pattern, so a newly generated app needs the fix again. |
| D | No per-owner privacy | Every viewer sees every deal and customer. Normal for a small sales team; confirm with the pilot client. |
| E | 500-deal page limit (B5) | The Pipeline page and its CSV load the newest 500 deals. Fine for the target buyer; revisit if a client grows past it. |
| F | Spreadsheet sharing | Anyone with edit access to the spreadsheet can read and change everything, outside the app's permissions. Keep the spreadsheet shared with the owner only. |
| G | Reminder e-mail layout | The lead list arrives as one paragraph (line breaks are lost in the HTML e-mail). Cosmetic; it's in the kit's Notifications code. |

## Checklist results

- **Security A1–A14:**
  - A1 fixed for the set-up functions; trigger handlers open (B).
  - A2, A3, A5, A6, A7, A12: pass. Every route goes through `Auth.require`, Db checks table access, and there are no `innerHTML`, `eval`, secrets in code or secret logging.
  - A4: fixed (#5).
  - A8: not applicable (no webhooks in this app).
  - A9: not active (password sign-in is off).
  - A10: pass. Five scopes, all used, no Calendar, Drive or URL Fetch.
  - A11: open (A).
  - A13: pass. Reminders are stamped per day; there are no money events.
  - A14 (new row, added to CODE.md by this review): fixed (#2).
- **Performance B1–B12:**
  - pass: one read per table per execution; no sheet calls in loops; batched writes under the lock; queries capped at 500; e-mail quota checked before sending;
  - B5 noted (E);
  - B8 and B11: not needed at this size.
- **Verification kind:** Local (in-memory fakes) and Browser (headless Chrome against the local preview). **Nothing here is Live.**

Commands run (2026-11-07): `node --test "tests/*.test.mjs"` in `apps/sales-crm` (29/29); `npm run validate` (0 errors, 0 warnings); `npm test` (tools 27/27, apps 359/359 across 8 apps).
