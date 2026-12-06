# AKcelerateHQ Coworking Space & Flexible Desk Booking Manager

A coworking space's desks and seats, meeting rooms, members, day passes, monthly leases and member invoices in one Google Sheet. Since v0.2.0 a desk or bay is never sold twice for the same hours, a meeting room holds its whole booking, an invoice is one per member per month, and GST (18%) is added only when the business's GSTIN is set under ⚙ Business settings.

## Directory Structure

- `src/Code.gs` — Consolidated backend.
- `src/Index.html` — Emerald Teal & Deep Slate UI.
- `localindex.html` — Offline interactive preview.
- `docs/` — PRD, Review, Changes, Continuation.
- `tests/` — Automated test suites.
- `tools/` — Code and HTML generators. **Stale, do not run:** `tools/build-code.mjs` writes `src/Code.gs` with product code from before the 2026-11-15 fixes (it would bring back `'domain'` sign-in, the `SETTING_` settings prefix and the old digest). `src/Code.gs` is the source of truth; `tools/tests/kit-apps.test.mjs` fails if a regenerated file brings the faults back.

## Script Properties (Project Settings → Script properties)

| Property | Used for | If not set |
|---|---|---|
| `WIFI_SSID`, `WIFI_DEFAULT_KEY` | the network name and password in the meeting-room and day-pass WhatsApp messages | the messages say the front desk will share the WiFi details |
| `UPI_PAYMENT_VPA` | the space's own UPI ID in the invoice-due WhatsApp message (v0.2.0) | the message asks the member to reply for the payment details |
| `AUTH_MODE` | `password` or `both` turns on password sign-in | Google sign-in only |

GST: the "GSTIN / tax ID" under ⚙ Business settings (`SETTING_TAX_ID`). Set, invoices add 18% GST; not set, they add none.

The 8 AM digest (`coworkDailyDigest`, installed by the menu's **Install triggers**) goes once a day to every active editor and admin: an inbox notification and an e-mail.
