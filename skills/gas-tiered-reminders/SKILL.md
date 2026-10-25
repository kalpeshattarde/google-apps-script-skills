---
name: gas-tiered-reminders
description: Progressive multi-tier payment, invoice, and renewal reminders: relative due date offsets (-3, 0, +3, +7), integer-day state machine immune to timezone drift, status lifecycle tracking, repeat escalations, and payment webhook reconciliation.
---

# Progressive Multi-Tier Payment Reminders Engine

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` from this file. Concurrency and locks: [recipes/09-locks-concurrency.md](../../recipes/09-locks-concurrency.md). Payment webhooks: [recipes/13-webhook-ingestion.md](../../recipes/13-webhook-ingestion.md). Messaging client: [AutomateChats.gs](../../templates/integrations/AutomateChats.gs).

Use this skill when building automated payment collections, invoice follow-ups, subscription renewal sequences, or tiered reminder escalations in Google Sheets and Apps Script.

---

## 1. Multi-Tier Offset Architecture

Progressive reminders schedule outreach based on relative day offsets around a target due date:

```text
Schedule Configuration:
| Step | Day Offset | Label               | Template ID        | Escalation Tone |
|------|------------|---------------------|--------------------|-----------------|
| 1    | -3         | 3 Days Before Due   | tpl_predue_soft    | Polite Notice   |
| 2    | 0          | Due Today           | tpl_due_today      | Action Request  |
| 3    | +3         | 3 Days Overdue      | tpl_overdue_warm   | Gentle Followup |
| 4    | +7         | 7 Days Overdue      | tpl_overdue_urgent | Urgent Final    |
Repeat: Every 7 days for the final tier until resolved.
```

---

## 2. Timezone-Immune Integer Day Arithmetic

Date arithmetic using JavaScript `Date` objects frequently introduces off-by-one errors across daylight saving time shifts or spreadsheet vs script timezone differences.

Use integer epoch days (`Math.floor(ms / 86400000)`):

```javascript
/** Converts YYYY-MM-DD or Date to epoch day integer. */
function isoToDay(val) {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86400000);
}

/** Formats integer day back to ISO YYYY-MM-DD. */
function dayToIso(epochDay) {
  if (epochDay === null || epochDay === undefined) return '';
  return new Date(epochDay * 86400000).toISOString().slice(0, 10);
}
```

---

## 3. Pure Tier Planning Engine

The planning function determines the exact reminder action for an invoice without side effects:

```javascript
/**
 * @param {{status: string, balance: number, dueDay: number, lastOffset: number, lastSentDay: number}} inv
 * @param {Array<{offset: number, template: string, label: string}>} sortedTiers
 * @param {{today: number, repeatEveryDays: number}} ctx
 * @return {{action: 'send'|'wait'|'done'|'skip', tier?: Object, repeat?: boolean, nextDay?: number, reason: string}}
 */
function planReminder(inv, sortedTiers, ctx) {
  const status = String(inv.status || 'Active').trim();
  if (['Paid', 'Cancelled'].includes(status)) return { action: 'done', reason: status };
  if (['Paused', 'OnHold'].includes(status)) return { action: 'skip', reason: status };
  if (inv.balance <= 0) return { action: 'done', reason: 'Nothing due' };
  if (inv.dueDay === null) return { action: 'skip', reason: 'Due date missing' };

  const daysDiff = ctx.today - inv.dueDay;
  const lastOffset = inv.lastOffset ?? -Infinity;
  const finalTier = sortedTiers[sortedTiers.length - 1];
  const sentToday = inv.lastSentDay && inv.lastSentDay >= ctx.today;

  // Find target tier whose offset has arrived
  const target = sortedTiers.slice().reverse().find(t => daysDiff >= t.offset);

  // New tier milestone reached
  if (target && target.offset > lastOffset) {
    if (sentToday) return { action: 'wait', nextDay: ctx.today + 1, reason: `Next: ${target.label}` };
    return {
      action: 'send',
      tier: target,
      repeat: false,
      nextDay: ctx.today + 1,
      reason: `Due: ${target.label}`
    };
  }

  // Repeating final overdue tier
  if (target === finalTier && lastOffset >= finalTier.offset && ctx.repeatEveryDays > 0) {
    const repeatDay = (inv.lastSentDay || -Infinity) + ctx.repeatEveryDays;
    if (repeatDay <= ctx.today && !sentToday) {
      return { action: 'send', tier: finalTier, repeat: true, nextDay: ctx.today + ctx.repeatEveryDays, reason: `Repeat: ${finalTier.label}` };
    }
    return { action: 'wait', nextDay: Math.max(repeatDay, ctx.today + 1), reason: 'Waiting for next repeat cycle' };
  }

  return { action: 'wait', reason: 'All eligible reminders sent' };
}
```

---

## 4. Execution & Webhook Reconciliation

### Batch Dispatch Loop
```javascript
function runDailyReminders() {
  const ctx = {
    today: isoToDay(new Date()),
    repeatEveryDays: 7
  };
  const tiers = loadTiersConfig();
  const invoices = loadActiveInvoices();

  for (const inv of invoices) {
    const plan = planReminder(inv, tiers, ctx);
    if (plan.action === 'send') {
      const vars = [inv.clientName, `₹${inv.balance}`, dayToIso(inv.dueDay), inv.paymentLink];
      const res = AutomateChats.sendTemplate(inv.phone, plan.tier.template, vars);

      if (res.ok) {
        updateInvoiceRecord(inv.id, {
          lastOffset: plan.tier.offset,
          lastSentDay: ctx.today,
          lastMessageId: res.messageId
        });
      }
    }
  }
}
```

### Real-Time Payment Settlement Webhook
When Razorpay, Stripe, or a bank webhook delivers a payment confirmation, immediately clear the invoice balance to prevent subsequent reminders:

```javascript
function handlePaymentWebhook(payload) {
  const invoiceId = payload.notes?.invoice_id || payload.metadata?.invoice_id;
  const amountPaid = payload.amount / 100;

  Db.withLock_(() => {
    const inv = Db.get('Invoices', invoiceId);
    const newBalance = Math.max(0, inv.balance - amountPaid);
    Db.update('Invoices', invoiceId, {
      balance: newBalance,
      status: newBalance === 0 ? 'Paid' : 'Active',
      paidAt: new Date().toISOString()
    });
  });
}
```

---

## 5. Decision & Safety Rules

1. **One Send Per Day Max**: Never send more than one reminder to the same recipient in a single calendar day (`sentToday` guard).
2. **Atomic Invoicing Updates**: Always wrap reminder status and payment reconciliation writes in `Db.withLock_`.
3. **Grace Periods**: Always honour manual `Paused` status when an invoice is under dispute or an offline cheque is clearing.
