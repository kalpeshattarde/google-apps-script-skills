---
name: gas-festival-greetings
description: Automated festival, holiday, birthday, and periodic calendar greetings in Google Sheets: multi-year date tracking, lunar/solar calendars, contact group segmentation, personalized greeting variants, scheduled dispatch and duplicate suppression.
---

# Festival & Periodic Calendar Greetings Engine

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Batching and trigger rules: [recipes/10-checkpointed-batch-jobs.md](../../recipes/10-checkpointed-batch-jobs.md). Messaging integration: [AutomateChats.gs](../../templates/integrations/AutomateChats.gs).

Use this skill when building or maintaining automated greeting systems in Google Sheets for festivals (Diwali, Eid, Christmas, New Year), birthdays, corporate anniversaries, and scheduled customer milestones.

---

## 1. Calendar Data Architecture

Festivals occur on variable dates across lunar, luni-solar, and solar calendars. To maintain reliable multi-year scheduling:

```text
Festivals Sheet:
| Festival ID | Festival Name | Active | Send To Groups | 2026       | 2027       | 2028       |
|-------------|---------------|--------|----------------|------------|------------|------------|
| f_diwali    | Diwali        | TRUE   | All, Clients   | 2026-11-08 | 2027-10-29 | 2028-10-17 |
| f_ny        | New Year      | TRUE   | All            | 2026-01-01 | 2027-01-01 | 2028-01-01 |
```

### Date Normalization Rules
1. **Year Columns**: Name columns as 4-digit years (`2026`, `2027`, etc.).
2. **Date Parsing**: Use `Utilities.formatDate(cell, tz, 'yyyy-MM-dd')` for Date objects; parse strings strictly with script timezone.
3. **Upcoming Target Resolution**:
   ```javascript
   function getNextFestivalDate(festivalDates, todayIso) {
     return festivalDates.filter(d => d >= todayIso).sort()[0] || null;
   }
   ```

---

## 2. Audience Segmentation & Contact Groups

Contacts belong to multiple target groups. Match festival `Send To` groups with contact membership:

```javascript
function parseGroups(raw) {
  return String(raw || '')
    .split(/[,;\n]/)
    .map(g => g.trim().toLowerCase())
    .filter(Boolean);
}

function shouldReceiveGreeting(contactGroups, festivalGroups) {
  if (festivalGroups.includes('all')) return true;
  return contactGroups.some(g => festivalGroups.includes(g));
}
```

---

## 3. Greeting Personalization & Tone Variants

Different audiences need tailored tones (e.g., Warm for friends/family, Professional for corporate clients):

```text
Greetings Sheet:
| Greeting ID | Festival ID | Group Code | Language | Template Text / Template ID |
|-------------|-------------|------------|----------|-----------------------------|
| g_01        | f_diwali    | clients    | en       | Wishing you and %NAME% a prosperous Diwali! |
| g_02        | f_diwali    | family     | hi       | दिवाली की हार्दिक शुभकामनाएं! |
```

### Token Replacement
- `%F%` -> Festival Name (e.g. `Diwali`)
- `%NAME%` -> Contact First Name or Full Name
- `%COMPANY%` -> Sender brand/business name

---

## 4. Daily Dispatch & Anti-Duplicate Pipeline

Trigger-driven runs scan for festivals occurring today (`todayIso === festivalNextDate`):

```javascript
function runDailyGreetings() {
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const activeFestivals = getFestivalsDueOn(today);
  if (!activeFestivals.length) return;

  const contacts = getEligibleContacts();
  const sentLog = getSentLogSheet();

  for (const festival of activeFestivals) {
    for (const contact of contacts) {
      if (!shouldReceiveGreeting(contact.groups, festival.sendTo)) continue;

      // Duplicate prevention key: <Year>_<FestivalID>_<Phone>
      const logKey = `${today.slice(0, 4)}_${festival.id}_${contact.phone}`;
      if (sentLog.has(logKey)) continue;

      // Send via WhatsApp or Email
      const greeting = resolveGreeting(festival.id, contact.group);
      const res = AutomateChats.sendTemplate(contact.phone, greeting.templateId, [contact.name, festival.name]);

      sentLog.record(logKey, {
        timestamp: new Date(),
        messageId: res.messageId,
        status: res.ok ? 'SENT' : 'FAILED'
      });
    }
  }
}
```

---

## 5. Duplicate Row & Copy Protection

When spreadsheet users copy-paste entire rows, hidden IDs can duplicate across festivals. Handle this with copy detection:

```javascript
function detectAndRepairCopiedRows(festivalsTable) {
  const seenIds = new Set();
  for (let i = 0; i < festivalsTable.size(); i++) {
    const id = festivalsTable.get(i, 'id');
    if (!id || seenIds.has(id)) {
      // Regenerate unique ID for duplicated row
      const newId = 'f_' + Utilities.getUuid().slice(0, 8);
      festivalsTable.set(i, 'id', newId);
    } else {
      seenIds.add(id);
    }
  }
}
```

---

## 6. Execution Checklist

- [ ] Daily time-driven trigger configured between 07:00 and 09:00 local time.
- [ ] Script Property `AUTOMATE_CHATS_API_KEY` set and verified.
- [ ] Time zone in `appsscript.json` matches business target audience.
- [ ] Sent Log sheet exists to prevent duplicate messages across re-runs.
- [ ] WhatsApp templates pre-approved in Automate Chats dashboard.
