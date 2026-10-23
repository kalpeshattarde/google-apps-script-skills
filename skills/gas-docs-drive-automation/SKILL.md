---
name: gas-docs-drive-automation
description: Automate Google Docs, Slides and Drive from Apps Script - generate documents from templates, mail-merge, export to PDF, and organize Drive files/folders/permissions - using DocumentApp/SlidesApp/DriveApp or the advanced Docs/Slides/Drive services (batchUpdate) for bulk work. Use for document generation, templated reports, Drive file management and large batch edits.
---

# Docs, Slides and Drive automation

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` — the folder with `templates/backend/Api.gs`; paths below are relative to it. Code already in the kit: `templates/integrations/Reports.gs` (`pdfFromDocTemplate`, `pdfFromSheet`), `DriveFiles.gs` (upload allowlist + magic bytes, list, trash). Recipes 15 (PDF), 22 (file uploads/CSV). Docs: `documentApp`, `slidesApp`, `driveApp`, `docsAdvanced`, `slidesAdvanced`, `driveAdvanced`, `quotas`, `scopes`.

## 1. Built-in service vs advanced service
| Use the built-in service when… | Use the advanced service when… |
|---|---|
| `DocumentApp` / `SlidesApp` / `DriveApp` cover it (append text, insert image, create folder, set sharing) — simpler, no setup | You need bulk edits or features only the REST API has |
| One or a few edits | Many edits in one call: `Docs.Documents.batchUpdate`, `Slides.Presentations.batchUpdate` — one request array instead of a loop (fewer calls, far faster) |
| — | Drive shared-drive fields, `files.list` queries, revisions: `Drive` advanced service (`driveAdvanced`) |

Advanced services (`Docs`, `Slides`, `Drive`) must be **enabled** in the project first and add their own scopes (`scopes`). The built-in apps are usually easier; reach for the advanced service for scale.

## 2. Document from a template (the kit's pattern)
The kit generates PDFs by copying a Google Doc template and replacing placeholders — see `Reports.gs` and recipe 15:
1. Keep a Doc template with `{{placeholders}}`; store its id in a Script Property (not hard-coded).
2. Copy it (`DriveApp.getFileById(id).makeCopy()` into a working folder), open with `DocumentApp` and replace each `{{field}}` as literal text with `replaceLiteral_(section, '{{name}}', value)` (`Reports.gs`) — or call `Reports.pdfFromDocTemplate(templateId, folderId, fileName, values)`, which does steps 2–3 for every tab. Avoid `body.replaceText(placeholder, value)` with user data: its first argument is a regular expression (escape `{`, `.`, `$` …) and it is easy to get wrong.
3. `doc.saveAndClose()`, then export: `DriveApp.getFileById(copyId).getAs('application/pdf')` (or the doc's export URL in `Reports.gs`).
4. Deliver (email via `Messaging.gs`/`gas-gmail-automation`, or store with `DriveFiles.gs`); trash the working copy if not needed.

- **Mail-merge:** loop rows from a sheet (`gas-sheets-database`), one copy per row; do it as a **checkpointed job** (`gas-automation-engine`) when there are many — each copy+export costs time against the 6-minute limit.
- Replacement values are untrusted — escape/clean them; a value starting with `=` is only a formula risk in Sheets, not Docs, but still validate.
- **Docs with tabs:** `Document.getBody()` and pre-tabs methods act on the first tab only (`docsTabs`). `Reports.gs` (`collectDocSections_`) automatically walks `doc.getTabs()` and `tab.getChildTabs()` recursively, replacing placeholders across all tabs, child tabs, headers and footers.

## 3. Slides from a template
Copy a deck, then `Slides.Presentations.batchUpdate(presentationId, { requests: [{ replaceAllText: {...} }, { replaceAllShapesWithImage: {...} }] })` — batch all replacements into one call. `SlidesApp` works for simple per-slide edits.

## 4. Drive organization
| Task | Call |
|---|---|
| Create/find a folder | `DriveApp.createFolder`, `getFoldersByName` |
| Move/copy a file | `file.moveTo(folder)`, `file.makeCopy(name, folder)` |
| Share | `file.addEditor(email)` / `addViewer` / `setSharing(access, permission)` — least privilege; audit who you grant |
| Bulk find | `Drive.Files.list({ q: "mimeType='application/pdf' and '<folderId>' in parents", pageSize: 100 })` — page through; never load a whole large Drive at once |
| Upload from a page | `DriveFiles.upload` (allowlist, magic bytes, size cap; one folder) — don't write your own |

- **Scopes:** `DriveApp`'s broad scope sees all of the user's Drive; prefer `drive.file` (only files the app created/opened) where it fits (`scopes`). Document the scope you chose and why.
- **Shared drives:** need the advanced Drive service with the right fields; verify behaviour on a real account.

## 5. Limits (verify live — `gas-performance-quotas`)
- 6 min per execution: batch edits, and move large merges to jobs with checkpoints.
- Daily quotas apply to document and Drive operations (`quotas`); `getAs('application/pdf')` and the Doc export URL are heavier than sheet reads.
- **Unverified here (needs a real account):** exact PDF export fidelity and the undocumented export URL in `Reports.gs` (may change), shared-drive permission edge cases, per-day document-creation ceilings. Test before relying on them.

## 6. Checklist
- [ ] Template ids and folder ids in Script Properties, not code.
- [ ] Placeholder values validated/escaped before `replaceText`.
- [ ] Bulk edits use `batchUpdate` (advanced service) or a checkpointed job, not a tight loop near 6 min.
- [ ] Smallest Drive scope that works; sharing grants audited.
- [ ] PDF/export behaviour confirmed on a real account.
