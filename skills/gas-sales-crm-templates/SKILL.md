---
name: gas-sales-crm-templates
description: Sales CRM and visual pipeline templates for Google Apps Script: lead intake with honeypot deduplication, multi-stage deal flow boards (Prospect to Won/Lost), weighted revenue forecasting, interaction timelines, and automated follow-up reminder triggers.
---

# Sales Pipeline & CRM Templates

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Database CRUD: [recipes/02-schema-driven-crud.md](../../recipes/02-schema-driven-crud.md). Concurrency: [recipes/09-locks-concurrency.md](../../recipes/09-locks-concurrency.md). Triggers: [recipes/11-trigger-management.md](../../recipes/11-trigger-management.md). Sharable templates: `skills/gas-sharable-app-templates/SKILL.md`.

Use this skill when building customer relationship management (CRM) systems, lead capture forms, and visual sales pipeline trackers in Google Apps Script and Google Sheets.

---

## 1. CRM & Pipeline Relational Schema

A scalable sales system requires relational linking between contacts, deals, and communication activities:

| Sheet Tab | Columns / Structure | Purpose |
|---|---|---|
| **`Contacts`** | `ID`, `Name`, `Email`, `Phone`, `Company`, `Role`, `Source`, `Status`, `Owner`, `Created`, `Updated` | Master address book and lead directory |
| **`Deals`** | `ID`, `Title`, `ContactID`, `Stage`, `Value`, `Probability%`, `ExpectedClose`, `Notes`, `Created`, `Updated` | Sales opportunity ledger |
| **`Interactions`** | `ID`, `ContactID`, `DealID`, `Type`, `Summary`, `Date`, `LoggedBy` | History timeline (calls, emails, meetings, notes) |

### Deal Stages & Default Probabilities

| Stage | Default Win Probability | Description |
|---|---|---|
| `Prospect` | $10\%$ | Initial cold intake or unverified lead |
| `Qualified` | $25\%$ | Budget and decision-maker confirmed |
| `Proposal` | $50\%$ | Formal quote or proposal delivered |
| `Negotiation` | $75\%$ | Terms and contract revision |
| `Won` | $100\%$ | Closed and invoiced |
| `Lost` | $0\%$ | Deal closed without purchase (record lost reason) |

---

## 2. Weighted Pipeline Revenue Forecasting

Executive revenue forecasts must weight deal values by stage probability:

$$\text{Weighted Value} = \text{Deal Value} \times \frac{\text{Probability}\%}{100}$$

```javascript
function calculatePipelineForecast(monthStr) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Deals');
  var data = sheet.getDataRange().getValues();

  var totalPipeline = 0;
  var weightedPipeline = 0;
  var dealsCount = 0;
  var stageBreakdown = {};

  for (var i = 1; i < data.length; i++) {
    var stage = String(data[i][3]).trim();
    var val = Number(data[i][4]) || 0;
    var prob = Number(data[i][5]) || 0;
    var closeDate = String(data[i][6]);

    // Optional filter by target close month (yyyy-MM)
    if (monthStr && closeDate.indexOf(monthStr) !== 0) continue;

    if (stage !== 'Lost') {
      totalPipeline += val;
      weightedPipeline += Math.round(val * (prob / 100));
      dealsCount++;
      stageBreakdown[stage] = (stageBreakdown[stage] || 0) + val;
    }
  }

  return {
    dealsCount: dealsCount,
    totalPipeline: totalPipeline,
    weightedPipeline: weightedPipeline,
    byStage: stageBreakdown
  };
}
```

---

## 3. Lead Intake with Honeypot Protection & Deduplication

Public lead capture forms must block spam bots and prevent duplicate records:

```javascript
function submitLead(formPayload) {
  // 1. Honeypot check (hidden input that humans don't see)
  if (formPayload.website_hp && formPayload.website_hp.trim().length > 0) {
    // Silently drop bot submission
    return { success: true };
  }

  var email = String(formPayload.email || '').toLowerCase().trim();
  var phone = String(formPayload.phone || '').replace(/[^0-9]/g, '');

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Contacts');
    var data = sheet.getDataRange().getValues();

    // Check for existing contact
    for (var i = 1; i < data.length; i++) {
      var rowEmail = String(data[i][2]).toLowerCase().trim();
      var rowPhone = String(data[i][3]).replace(/[^0-9]/g, '');
      if ((email && rowEmail === email) || (phone && rowPhone === phone)) {
        // Contact already exists: log new inquiry note without duplicating record
        logInteraction_(ss, data[i][0], 'Web Lead Re-engagement: ' + formPayload.message);
        return { success: true, updated: true };
      }
    }

    var newId = 'lead_' + Date.now();
    sheet.appendRow([
      newId,
      formPayload.name,
      email,
      phone,
      formPayload.company || '',
      'Lead',
      formPayload.source || 'Website Form',
      'New',
      'Unassigned',
      new Date(),
      new Date()
    ]);

    return { success: true, id: newId };
  } finally {
    lock.releaseLock();
  }
}
```

---

## 4. Stagnant Deal & Follow-up Reminder Triggers

Sales momentum dies without prompt follow-ups. Schedule a daily 9:00 AM clock trigger to alert sales reps of deals idle in a stage for $>7$ days:

```javascript
function checkStagnantDeals() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Deals');
  var data = sheet.getDataRange().getValues();
  var now = Date.now();
  var STAGNANT_MS = 7 * 24 * 3600 * 1000; // 7 days

  var alerts = [];

  for (var i = 1; i < data.length; i++) {
    var stage = String(data[i][3]);
    if (stage === 'Won' || stage === 'Lost') continue;

    var updatedDate = new Date(data[i][9]).getTime();
    if (now - updatedDate > STAGNANT_MS) {
      alerts.push({
        dealId: data[i][0],
        title: data[i][1],
        stage: stage,
        value: data[i][4],
        daysIdle: Math.floor((now - updatedDate) / (24 * 3600 * 1000))
      });
    }
  }

  if (alerts.length > 0) {
    sendDailySalesBriefing_(alerts);
  }
}
```

