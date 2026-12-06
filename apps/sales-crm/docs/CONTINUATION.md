# AKcelerateHQ Sales CRM — Continuation / Hand-off

The single source of truth for **where work stopped and what to do next**. Rewrite the "Current state" and "Next step" sections at every checkpoint. Assume the next session has no memory of this one.

---

## Resume prompt

Copy the box into a new session opened in `apps/sales-crm`:

```text
Continue work on AKcelerateHQ Sales CRM (a Google Apps Script Lead & Follow-up Manager) in
apps/sales-crm. You have no memory of earlier sessions.
Read, in order: docs/CONTINUATION.md (state + next step), docs/AGENTS.md (how to work),
docs/RULES.md (non-negotiables), docs/MEMORY.md (facts/lessons), docs/CONTEXT.md (why).
Framework sections of Code.gs come from ../../shared/kit/; keep ../../templates/ untouched for app-specific edits.
First verify state: `node --test "tests/*.test.mjs"` (expect 30/30; four are headless-browser tests). If it differs from
CONTINUATION.md, the last session stopped mid-step — find and finish or revert it first,
and tell me. Then continue from "Next step". Update this file at every checkpoint.
```

---

## Current state (2026-11-15)

| | |
|---|---|
| Last checkpoint | 2026-11-15: **Interactive WhatsApp follow-up modal (`openWhatsappLeadModal`), 1-click directory table row actions, automated activity logging, quick snooze actions (`+1d`, `+3d`, `+1w`), visual alert badges**, in-app notification inbox & admin settings modal synced across fleet. Local preview rebuilt |
| Code | Complete consolidated backend in `Code.gs`: lead follow-up date, per-owner daily reminder digest, admin alerts on unassigned leads, `followups.due`, `followups.summary`, & `followups.whatsapp` routes, plus 100% standalone `Index.html` SPA (pipeline health cards, deals management, contacts, reports) |
| Tests | **30/30 pass**: logic on fakes + 4 headless-browser tests (`node --test "tests/*.test.mjs"`) |
| Browser | `tests/index.browser.test.mjs` (SPA, navigation) and `tests/localindex.test.mjs` (real server code in the preview: roles, saved data, follow-up dates through create/drawer/save) |
| Open from the review | **Decision needed: how staff sign in when the client is on plain Gmail** (SECURITY-REVIEW.md item A). Also trigger handlers callable from the page (B). Item C (the same set-up fix in the other five kit apps) was done 2026-11-07 |
| Live tests | **not run** — never deployed to a Google account |
| Commercial stage | 3–4 of 8 (MVP implemented → locally tested) |

## Commercial status ladder

1. Idea ✅ 2. Prototype ✅ 3. MVP implemented ✅ 4. Locally tested ✅ (+ security review 2026-11-07) **← here**
5. Live-tested ⛔ 6. Pilot-ready ⛔ 7. Commercial-ready ⛔ 8. Commercially validated ⛔

## Next step — live-account verification (this is what unblocks a pilot)

Do these on a **real, disposable Google account** (not a customer's), in order. Nothing below is verified yet.

1. **Deploy.** `clasp login`; create a sheets-bound project with `src` as root (`clasp create-script --type sheets --title "AKcelerateHQ Sales CRM" --rootDir src`); `clasp push`.
2. **Set up.** Run `setupDatabase` (creates sheets, makes you admin). Run `installTriggers` from the automation-owner account; confirm `leadFollowupReminders` appears in the trigger list.
3. **Access model.** Deploy as Web app.
   - The old plan for a Gmail owner ("Anyone with Google account" + in-app roles) **cannot work**. In an "execute as me" web app, Google gives a blank e-mail for visitors outside the owner's Workspace domain, so staff can't be identified (SECURITY-REVIEW.md item A).
   - Test what you chose: Workspace + DOMAIN, or app passwords (`AUTH_MODE=password`), or execute-as-user with the sheet shared.
   - Also check: a second Google account that is not in `_Users` gets no data, and cannot run `setupDatabase` from the page's browser console (`google.script.run.setupDatabase()` must fail).
   - Record what actually works.
4. **Core loop live.**
   - Create a lead with a follow-up date through "+ New lead", then change it in the drawer and save. Both must succeed: the page now sends dates as text, and Google rejects Date objects.
   - The date shown must match the date typed.
   - Assign an owner who is an active user. Run `leadFollowupReminders` manually: the owner gets one in-app notification **and** one email, and the email respects a prefs opt-out.
   - A lead whose owner is not a user goes to the admins' alert instead.
5. **Edge checks.** Won/Lost leads don't remind; an unassigned due lead shows in the run summary count; email quota path behaves.
6. Record results in [CHANGES.md](CHANGES.md) and flip ladder item 5 when green.

## After live-tested → pilot-ready checklist

Core workflow complete · auth & data isolation confirmed · no duplicate reminders · backup/export story (it's the customer's own sheet) · invalid-input handling · quota/failure handling · first-time setup documented (README) · user doc for staff · known limits listed · acceptance tests green. Blockers: any unauthorised access, data loss/leak, or wrong-person reminder.

## Pricing hypothesis (TEST, do not quote as fact)

- Level 1 (self-serve-ish setup, this MVP): ₹1,499–₹4,999 one-time or a small monthly.
- Level 2 (configured for the customer, their branding, data imported): ₹10,000–₹25,000.
- Before quoting: compute delivery time (setup + import + training), support burden, and your time cost. Avoid unlimited support for a one-time fee.

## Go-to-market (first paying customer, after live-tested)

One reachable target business → 10-minute demo of the due-follow-up reminder → 2-week paid pilot on their real leads → measure whether reminders change behaviour and whether they'd keep paying. Don't spend on ads before that signal exists. Diagnose customer/problem/offer/price/trust/distribution before adding features if it doesn't convert.

**Local preview:** open `localindex.html` (production code on in-browser fakes, sample data, admin). Rebuild after changing `src/`: `node tools/build-localindex.mjs sales-crm` (`tests/localindex.test.mjs` fails while it is stale). It is not live verification.
