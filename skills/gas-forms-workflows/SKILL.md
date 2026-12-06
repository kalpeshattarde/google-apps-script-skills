---
name: gas-forms-workflows
description: Forms and business workflows in Apps Script - Google Forms with onFormSubmit triggers, custom HTML forms and multi-step wizards, public registrations (spam/throttle), approvals with roles and audit trail, file uploads, confirmations by email/WhatsApp. Use for intake, sign-up, request/approval or form-driven automation.
---

# Forms & workflows

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code: `templates/data/AppRoutes.gs` (registrations.submit, requests.submit/list/decide, files.upload), `templates/backend/Triggers.gs`, `templates/integrations/Messaging.gs`, `DriveFiles.gs`. Recipes 27 (forms/workflows), 22 (uploads), 07 (validation), 16 (messages). Mockups: `mockups/forms/*`, `mockups/business/approval-workflow.html`.

## Choose the form technology
| Need | Use |
|---|---|
| Quick survey/intake, no custom UI, Google handles spam/uploads | **Google Forms** + installable `onFormSubmit` trigger |
| Branded form, conditional steps, validation against your data, phone-first | **HTML Service form** (web app) — kit `multi-step-form` / `dynamic-form-builder` mockups |
| Public form on your existing website | External page → POST to web app (recipe 28; no identity, add throttle + honeypot) |
| Offline/field data capture | AppSheet or an external PWA (Apps Script pages need a connection) |

## Google Forms
- Bound to the response sheet: installable trigger `ScriptApp.newTrigger('onFormSubmitHandler').forSpreadsheet(ss).onFormSubmit().create()` → `e.namedValues` (`{ 'Question': ['answer'] }`), `e.values`, `e.range`.
- Bound to the form: `.forForm(form).onFormSubmit()` → `e.response.getItemResponses()`, `e.response.getRespondentEmail()` (only when the form collects emails).
- Do work idempotently (the same submission can be retried); mark processed rows in a status column you own (not in the response columns Forms writes).
- Build/modify forms with `FormApp` (`FormApp.create`, `addMultipleChoiceItem()`, …) — useful for generating forms from config.
- Forms have a **published state**: since 2025-04-08 the Forms service can publish a form and control who can respond (`setPublished`, `releaseNotes`). Before sending anyone the link to a form your script made, check that it is published and who may answer — test it from an account that isn't the owner.

## HTML forms (kit flow)
Client: `UI.formData(form)` → `gasRun('registrations.submit', data)` → show `UI.showFieldErrors(err.details)` or a success screen with the reference number.
Server (`submitRegistration_`):
1. Honeypot field empty, consent checked.
2. Throttle per email/phone (CacheService counter, e.g. 5/hour).
3. `Validate.record(SCHEMAS.Registrations, input, {mode:'create'})` — never trust client validation.
4. Inside the lock: reference number (`nextNumber_`), `Db.create`.
5. After the lock: confirmation via `Messaging.notify` (escaped template; WhatsApp→email fallback).

Multi-step wizard: validate each step client-side for UX, validate everything again on submit; keep drafts in `localStorage` (no sensitive data) or a `Drafts` table.

## Approvals
Kit `Requests` schema + routes:
- `requests.submit` (requester = server-side email, never from the payload).
- `requests.list` with `view: inbox | mine | all` (role-filtered).
- `requests.decide` — approver role required, **no self-approval**, rejection requires a note, `expectedUpdatedAt` stops double decisions (`CONFLICT`), audit fields (`approver`, `decidedAt`, `decisionNote`) are readOnly to clients.
- Notify both sides after the write; multi-level approvals = `level` field + route per level; reminders = time trigger scanning `PENDING` older than N hours.

## File uploads
`files.upload` (kit `DriveFiles.upload`): base64 from `FileReader`, ≤5 MB, extension + MIME + magic-byte allowlist, saved into one folder (`UPLOAD_FOLDER_ID`), never shared publicly by default; store the file id in the record. Large files: Google Forms file upload question or a resumable upload to Drive API from an external app.

## Checklist
- [ ] Server-side validation and permission check for every submit route
- [ ] Spam: honeypot + throttle (public forms)
- [ ] Idempotent processing (status column / dedupe key)
- [ ] Confirmation message escaped, quota-checked, failures logged not thrown after the row is saved
- [ ] Personal data minimized; consent recorded with timestamp
