---
name: gas-doc-merge-templates
description: Template-driven document and certificate generation for Google Apps Script: merging Sheet rows into Google Docs and Slides templates with dynamic {{Placeholders}}, batch PDF conversion, Drive folder organization, and direct Gmail delivery.
---

# Document & Certificate Merge Templates

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. PDF generation: [recipes/15-pdf-reports.md](../../recipes/15-pdf-reports.md). Email delivery: [recipes/16-email-whatsapp-messaging.md](../../recipes/16-email-whatsapp-messaging.md). Drive automation: `skills/gas-docs-drive-automation/SKILL.md`. Sharable templates: `skills/gas-sharable-app-templates/SKILL.md`.

Use this skill when building Google Apps Script templates that merge tabular spreadsheet data or form submissions into standardized Google Docs (contracts, NDAs, statements of work, invoices) or Google Slides presentations (participant certificates, event badges, presentation decks) and generate downloadable PDFs.

Reference engine: `templates/sharable-app-templates/core/DocMergeEngine.gs`.

---

## 1. Google Docs vs Google Slides Templates

| Document Type | Best Google Service | Template Format | Key Strengths |
|---|---|---|---|
| **Contracts, NDAs, SOWs** | `DocumentApp` | Google Doc | Reflowing multi-page body text, headers/footers, dynamic paragraphs. |
| **Certificates, Badges, Award Slides** | `SlidesApp` | Google Slides | Pixel-exact visual placement, fixed aspect ratios (16:9 / 4:3), layered shapes. |

```mermaid
flowchart LR
    A["Spreadsheet Row<br/>or Form Input"] --> B["Clone Template<br/>(Doc or Slide)"]
    B --> C["Dynamic Replacement<br/><code>{{Placeholder}}</code>"]
    C --> D["Export to PDF<br/><code>file.getAs('application/pdf')</code>"]
    D --> E["Save to Drive Folder"]
    E --> F["Email PDF Attachment<br/>via GmailApp"]
```

---

## 2. Dynamic Text Placeholder Conventions

Use double curly braces `{{VariableName}}` for template substitution keys. Keep placeholder names alphanumeric without spaces:

- Standard: `{{ClientName}}`, `{{EffectiveDate}}`, `{{TotalFee}}`, `{{ScopeOfWork}}`
- Avoid: `{{ Client Name }}`, `{{Total $}}`

### Handling Missing Values & Formatters

Always coerce null or undefined values to empty strings or fallback defaults before passing to `body.replaceText()`:

```javascript
function prepareMergeData(clientRecord) {
  return {
    ClientName: clientRecord.name || 'Valued Client',
    CompanyName: clientRecord.company || '',
    Address: clientRecord.address || 'N/A',
    Fee: typeof clientRecord.amount === 'number' ? '₹' + clientRecord.amount.toLocaleString('en-IN') : clientRecord.amount,
    SignDate: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMMM yyyy')
  };
}
```

---

## 3. Merging Google Docs (Contracts & NDAs)

Use `DocMergeEngine.mergeDocument`:

```javascript
function generateContractPdf(clientRecord) {
  var templateDocId = PropertiesService.getScriptProperties().getProperty('CONTRACT_TEMPLATE_DOC_ID');
  var targetFolderId = PropertiesService.getScriptProperties().getProperty('CONTRACTS_FOLDER_ID');
  var data = prepareMergeData(clientRecord);

  var result = DocMergeEngine.mergeDocument(templateDocId, data, {
    title: 'Contract - ' + clientRecord.company,
    folderId: targetFolderId,
    asPdf: true,
    keepDoc: false // Trashes temporary Google Doc working copy, retaining only final PDF
  });

  return {
    pdfFileId: result.pdfId,
    pdfUrl: result.pdfUrl,
    pdfBlob: result.pdfBlob
  };
}
```

---

## 4. Merging Google Slides (Bulk Certificates)

For webinars, workshops, or employee recognition, use Google Slides as the design canvas:

```javascript
function issueCertificate(attendee) {
  var templateSlideId = PropertiesService.getScriptProperties().getProperty('CERTIFICATE_TEMPLATE_SLIDE_ID');
  var folderId = PropertiesService.getScriptProperties().getProperty('CERTIFICATES_FOLDER_ID');

  var data = {
    RecipientName: attendee.fullName,
    CourseTitle: attendee.courseName,
    CompletionDate: attendee.completedDate,
    CertificateId: 'CERT-' + Utilities.formatDate(new Date(), 'GMT', 'yyyy') + '-' + attendee.id
  };

  var merge = DocMergeEngine.mergeSlide(templateSlideId, data, {
    title: 'Certificate - ' + attendee.fullName,
    folderId: folderId,
    asPdf: true,
    keepPresentation: false
  });

  // Direct delivery via Gmail
  MailApp.sendEmail({
    to: attendee.email,
    subject: 'Your Certificate of Completion: ' + attendee.courseName,
    body: 'Congratulations ' + attendee.fullName + '!\n\nPlease find your official certificate attached.',
    attachments: [merge.pdfBlob]
  });

  return merge.pdfUrl;
}
```

---

## 5. Execution Quotas & Batch Resumption

Google Workspace enforces an **execution time limit of 6 minutes** per script run. Rendering large documents or slides into PDFs takes roughly 2–4 seconds per file.

### Safety Thresholds

- **Safe Batch Size**: Merge at most **25–30 documents** per execution run.
- **Time Checkpoint**: Monitor runtime with `Date.now()` and interrupt before reaching 5 minutes:

```javascript
function batchProcessCertificates() {
  var startTime = Date.now();
  var TIME_BUDGET_MS = 4.5 * 60 * 1000; // 4.5 minutes
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Attendees');
  var rows = sheet.getDataRange().getValues();

  for (var i = 1; i < rows.length; i++) {
    if (Date.now() - startTime > TIME_BUDGET_MS) {
      Logger.log('Time budget reached. Schedule continuation trigger.');
      break;
    }

    var status = rows[i][4]; // Column E: Status
    if (status !== 'Issued') {
      var pdfUrl = issueCertificate({
        id: rows[i][0],
        fullName: rows[i][1],
        email: rows[i][2],
        courseName: rows[i][3]
      });
      sheet.getRange(i + 1, 5).setValue('Issued');
      sheet.getRange(i + 1, 6).setValue(pdfUrl);
    }
  }
}
```

