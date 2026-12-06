# 27 · Forms and workflows (Google Forms, HTML forms, approvals)

**Problem.** Form submissions pile up unprocessed; approval emails get lost; anyone can approve their own request; a public form is spammed.

**Recommended solution.** Pick the form technology by need, then process submissions with an explicit state machine whose transitions only the server can make.

| Need | Use |
|---|---|
| Simple intake, no custom logic | Google Forms + installable `onFormSubmit` |
| Validation/lookup/pricing while filling | HTML Service form (wizard) → `api()` |
| Decisions by people | Approval workflow (`requests.*`) |

## A. Google Forms + onFormSubmit

```javascript
// Triggers.gs → TRIGGER_SPECS: { handler: 'onFormSubmitInstalled', type: 'formSubmit' }  (form linked to this spreadsheet)
function onFormSubmitInstalled(e) {
  try {
    const v = name => ((e.namedValues || {})[name] || [''])[0].trim();
    const record = { name: v('Full name'), email: v('Email'), phone: v('Phone'), status: 'Lead' };
    Db.create('Customers', record);                     // validates; throws VALIDATION on bad data
    MailApp.sendEmail({ to: record.email, subject: 'Thanks!', htmlBody: '<p>Hi ' + escapeHtml_(record.name) + ', we got your details.</p>' });
  } catch (err) {
    Log.error('forms', 'Submission rejected', err, { email: e && e.namedValues && e.namedValues['Email'] });
  } finally {
    Log.flush();
  }
}
```
Notes: script-created responses don't fire triggers; the trigger runs as its creator; `FormApp.setPublished()` (2025) controls publishing/responders.

## B. HTML form (public registration)
`api('registrations.submit', { data })` → `submitRegistration_` in `AppRoutes.gs`: honeypot, per-email throttle, full validation, unique email, sequential reference `REG-00001` under the lock, escaped confirmation email. Mockup: `mockups/forms/multi-step-form.html`.

## C. Approval workflow (state machine)

```
Submitted ──decide(Approved)──▶ Approved
     │
     └────decide(Rejected, note required)──▶ Rejected
```
- `status`, `approver`, `decisionNote`, `decidedAt` are `readOnly` in the schema → clients can never set them.
- `requests.submit` forces `requester = ctx.email`.
- `requests.decide` (editor) runs inside the lock: must be `Submitted`, no self-approval, note required for rejection, then `Db.setFields` (trusted write) and an escaped email to the requester.
- `requests.list` views: `inbox` (submitted, not mine), `mine`, `all`; viewers only see their own rows (ownRows).

Escalation (optional, daily trigger):
```javascript
function escalateStaleRequests() {
  const stale = Db.all('Requests').filter(r => r.status === 'Submitted' && Date.now() - new Date(r.createdAt) > 3 * 86400000);
  if (stale.length) Messaging.sendEmail(APP.BOOTSTRAP_ADMINS, stale.length + ' requests waiting > 3 days', Messaging.render('<p>{{n}} requests need a decision.</p>', { n: stale.length }));
}
```

## Approve-by-email (if you need it)
Email a link to a `doGet` page `?page=Decide&id=…&token=…` that shows the request and asks for a click — never change state on the GET itself (link scanners open links). Verify the token server-side (HMAC of id + approver with a secret).

## Example
Employee submits "Desk lamp ₹900" → manager rejects without a note → `VALIDATION: note required`; rejects with a note → requester emailed; a second decision → `CONFLICT`.

## Test
`tests/backend.test.mjs` → approvals, public registration. Forms trigger: requires a real Google Form (submit a test response and check Executions).

Docs: [FormApp](https://developers.google.com/apps-script/reference/forms/form-app) · [Event objects](https://developers.google.com/apps-script/guides/triggers/events) · [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable)
