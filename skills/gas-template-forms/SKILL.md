---
name: gas-template-forms
description: Template-driven dynamic Google Forms connected to messaging workflows: automatically generating and syncing Google Forms from WhatsApp/email template variables, question type mapping, self-healing form repair, and instant trigger dispatches.
---

# Template-Driven Dynamic Forms & Messaging Workflows

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Form handling recipes: [recipes/27-forms-workflows.md](../../recipes/27-forms-workflows.md). Messaging client: [AutomateChats.gs](../../templates/integrations/AutomateChats.gs).

Use this skill when you need to dynamically generate, synchronize, and repair Google Forms based on WhatsApp or email messaging templates, binding responses directly to spreadsheets and triggering automated notifications on submission.

---

## 1. Dynamic Form Generation from Templates

When a business chooses a messaging template, the form must ask for the exact variables required by that template.

```javascript
function createFormForTemplate(template, spreadsheetId) {
  const title = `Inquiry: ${template.name}`;
  const form = FormApp.create(title, true);

  form.setTitle(title);
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setShowLinkToRespondAgain(true);

  // Phone number is always essential for WhatsApp delivery
  const phoneItem = form.addTextItem();
  phoneItem.setTitle('WhatsApp Mobile Number')
    .setRequired(true)
    .setHelpText('Include country code, e.g., 919876543210');

  const itemMap = { phone: phoneItem.getId(), vars: {} };

  // Generate question items for each template variable
  (template.variables || []).forEach(v => {
    const item = createQuestionForVariable(form, v);
    itemMap.vars[v.name || v.id] = item.getId();
  });

  // Link destination spreadsheet AFTER creating questions
  form.setDestination(FormApp.DestinationType.SPREADSHEET, spreadsheetId);

  // Persist form configuration
  PropertiesService.getScriptProperties().setProperties({
    FORM_ID: form.getId(),
    FORM_ITEM_MAP: JSON.stringify(itemMap)
  });

  return form;
}
```

---

## 2. Variable Type to Question Mapping

Match template variable semantics to Google Form item types:

| Variable Type | Form Item Type | FormApp Method | Notes |
|---|---|---|---|
| Plain Text / Name | Text Item | `form.addTextItem()` | Single-line short answer |
| Long Description | Paragraph Text | `form.addParagraphTextItem()` | Multi-line text |
| Category / Choice | Multiple Choice | `form.addMultipleChoiceItem()` | Single selection from predefined options |
| Features / Tags | Checkbox | `form.addCheckboxItem()` | Multi-selection; joined with commas |
| Due Date / Event | Date Item | `form.addDateItem()` | Validates year, month, day |
| Time / Slot | Time Item | `form.addTimeItem()` | Hours and minutes |

```javascript
function createQuestionForVariable(form, variable) {
  const name = String(variable.name || variable.label || 'Value').trim();
  if (/date/i.test(name)) {
    return form.addDateItem().setTitle(name).setRequired(true);
  }
  if (/time/i.test(name)) {
    return form.addTimeItem().setTitle(name).setRequired(true);
  }
  return form.addTextItem().setTitle(name).setRequired(true);
}
```

---

## 3. Self-Healing Form Repair Engine

Users frequently edit Google Forms directly and inadvertently delete required fields, remove the "Required" flag, or change question titles. 

**Core Principle**: Track questions by **Item ID**, never by question title. This allows owners to reword questions freely without breaking backend automation.

```javascript
function repairFormEssentials(form, itemMap) {
  const repairs = [];
  const existingItems = form.getItems();
  const existingById = new Map(existingItems.map(i => [i.getId(), i]));

  // Check phone item
  if (!existingById.has(itemMap.phone)) {
    const phone = form.addTextItem().setTitle('WhatsApp Phone Number').setRequired(true);
    itemMap.phone = phone.getId();
    repairs.push('Restored deleted WhatsApp phone question.');
  } else {
    const pItem = existingById.get(itemMap.phone).asTextItem();
    if (!pItem.isRequired()) {
      pItem.setRequired(true);
      repairs.push('Re-enforced Required constraint on phone question.');
    }
  }

  // Check template variable items
  for (const [varName, itemId] of Object.entries(itemMap.vars)) {
    if (!existingById.has(itemId)) {
      const item = form.addTextItem().setTitle(varName).setRequired(true);
      itemMap.vars[varName] = item.getId();
      repairs.push(`Restored deleted question for variable "${varName}".`);
    }
  }

  if (repairs.length > 0) {
    PropertiesService.getScriptProperties().setProperty('FORM_ITEM_MAP', JSON.stringify(itemMap));
  }
  return repairs;
}
```

---

## 4. On-Form-Submit Trigger Pipeline

When a respondent submits the form, immediately extract answers, format the template payload, and dispatch via WhatsApp:

```javascript
function onFormSubmit(e) {
  const itemResponses = e.response.getItemResponses();
  const answersById = {};
  for (const r of itemResponses) {
    answersById[r.getItem().getId()] = r.getResponse();
  }

  const itemMap = JSON.parse(PropertiesService.getScriptProperties().getProperty('FORM_ITEM_MAP') || '{}');
  const rawPhone = answersById[itemMap.phone];
  if (!rawPhone) return;

  // Extract template variables in order
  const templateVars = [];
  for (const itemId of Object.values(itemMap.vars)) {
    templateVars.push(String(answersById[itemId] || ''));
  }

  const templateId = PropertiesService.getScriptProperties().getProperty('ACTIVE_TEMPLATE_ID');
  AutomateChats.sendTemplate(rawPhone, templateId, templateVars);
}
```

---

## 5. Best Practices & Safety Rules

1. **Link Destination After Schema Setup**: Always create form questions *before* calling `setDestination()`, ensuring Google Sheets initializes column headers matching question titles.
2. **Never Delete Response Data**: When a template removes a variable, mark the question as optional (`setRequired(false)`) rather than deleting it, preventing data loss in the linked sheet.
3. **Trigger Deduplication**: Install form submit triggers idempotently using `ScriptApp.newTrigger('onFormSubmit').forForm(form).onFormSubmit().create()`.
