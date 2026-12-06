# Property Lead & Site Visit Tracker — review checkpoint

Reviewed against the repository's `docs/CODE.md` on 2026-11-13. This is a targeted local code review, not an independent security review or pilot sign-off.

| Area | Evidence / limit |
|---|---|
| A1–A3 permissions | Product routes require viewer/editor/admin server-side. Internal workflow tables reject records CRUD. Setup entry points require owner/admin. Digest handler ends in `_`. Staff access is office-wide; this is not per-agent isolation. Inherited framework trigger globals still have the workspace's known limited public surface. |
| A4–A5 injection | Writes use shared Db; UI data is escaped or assigned to textContent. Browser workflow includes an HTML injection payload. Shared free-text Sheets coercion limitations remain; this app did not modify Db. |
| A6–A10 credentials/scopes | No provider credentials or real IDs added. Explicit bound-Sheet, UI, trigger, email and identity scopes only; no Drive, Calendar, fetch or payment scope added. |
| A11 identity | Bound Sheet/dialog workflow is primary. Gmail-owner web deployments need a proven staff identity model before a pilot. Not tested live. |
| A12–A14 validation/state | No eval/dynamic Function added. Workflow writes are validated, locked, UUID-based and injection-safe. Booked/unavailable listing checks run inside the lock. Plain data crosses the browser bridge. No money moves externally. |
| B1–B4 I/O/locks | Shared Db memoises reads, sanitises writes and flushes before lock release. Product joins use indexes for lead lists, visits and digests. Sample writes use one reentrant Db lock. |
| B5–B8 scale | **Open:** first 500 leads/listings and 200 matching buyers shown; screens need pagination for larger offices. All-row insight scans and one digest execution target small offices; no long-job checkpointing. |
| B9–B11 automation | One property daily spec, installed with the shared trigger manager. Digest lease prevents overlaps; one attempt per day. Shared Messaging checks quota. Email failure is reported/logged without automatic retry. Long inbox bodies are summarised. |
| Verification | Static load checks, local workflow regressions and headless-Chrome workflow/preview checks. No real Google copy, concurrent live users, trigger, email or WhatsApp verification. |

Full independent security review, larger-data pagination and live access verification remain required before a production pilot.
