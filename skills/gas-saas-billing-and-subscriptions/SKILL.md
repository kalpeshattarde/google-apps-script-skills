---
name: gas-saas-billing-and-subscriptions
description: Implements recurring billing, subscription lifecycles, plan tiers, license seat caps, and payment gateway reconciliation in Google Apps Script. Use when building micro-SaaS, membership portals, client billing engines, or automated recurring invoice generators.
---

Kit root: `../google-apps-script/` in an installed skill pack, otherwise `../../` (from `skills/<name>/`).

# SaaS Billing, Subscriptions & License Management

This skill provides an enterprise subscription engine for Google Apps Script applications. It manages recurring billing lifecycles (`TRIAL` $\to$ `ACTIVE` $\to$ `PAST_DUE` $\to$ `SUSPENDED`), plan tier limits (seat caps, feature flags), automated recurring invoice generation, and gateway payment reconciliation (Razorpay / Stripe webhooks).

---

## 1. When to use this skill

Activate this skill when:
- Building a paid Google Sheets template or web app with recurring monthly/annual plans.
- Enforcing seat limits (e.g. Starter: 3 users, Pro: 15 users, Enterprise: unlimited).
- Generating recurring renewal invoices automatically 7 days before subscription expiration.
- Handling payment failures with progressive dunning (7-day grace period before account suspension).
- Reconciling subscription webhook events from Razorpay Subscriptions or Stripe Billing.

---

## 2. Subscription State Machine

Subscriptions follow an immutable, deterministic state machine:

```mermaid
stateDiagram-v2
  [*] --> TRIAL: Free trial signup (14 days)
  TRIAL --> ACTIVE: First payment confirmed
  TRIAL --> EXPIRED: Trial ends without payment
  ACTIVE --> ACTIVE: Successful renewal charge
  ACTIVE --> PAST_DUE: Renewal charge fails (Grace period 7d)
  PAST_DUE --> ACTIVE: Retry succeeds / invoice paid
  PAST_DUE --> SUSPENDED: Grace period ends (Read-only lock)
  SUSPENDED --> ACTIVE: Delinquent dues settled
  ACTIVE --> CANCELED: User cancels (active until period end)
  CANCELED --> [*]
```

### State Definitions:
- `TRIAL`: 14 days full access, `trialEndsAt` timestamp enforced.
- `ACTIVE`: Paid in full, active period valid until `currentPeriodEnd`.
- `PAST_DUE`: Payment failed; user receives warning banner, but access remains enabled for 7 days.
- `SUSPENDED`: Access revoked or locked to Read-Only; webhooks and write actions throw `FORBIDDEN`.
- `CANCELED`: Subscription will not renew; access persists until `currentPeriodEnd`.

---

## 3. Schema Design for Subscriptions & Plans

Add the following entities to `Schemas.gs`:

```javascript
// Schemas.gs (deltas)
const SUBSCRIPTION_TABLES = {
  Plans: {
    name: 'Plans',
    fields: [
      { name: 'id', type: 'string', required: true }, // e.g. "plan_pro_monthly"
      { name: 'name', type: 'string', required: true }, // "Pro Plan"
      { name: 'interval', type: 'string', default: 'MONTHLY' }, // MONTHLY, YEARLY
      { name: 'price', type: 'number', required: true }, // 2499
      { name: 'currency', type: 'string', default: 'INR' },
      { name: 'seatCap', type: 'number', default: 5 }, // Max active users
      { name: 'features', type: 'string' } // JSON array of feature slugs
    ]
  },
  Subscriptions: {
    name: 'Subscriptions',
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'customerId', type: 'ref', table: 'Customers', required: true },
      { name: 'planId', type: 'ref', table: 'Plans', required: true },
      { name: 'status', type: 'string', default: 'TRIAL' },
      { name: 'currentPeriodStart', type: 'datetime', required: true },
      { name: 'currentPeriodEnd', type: 'datetime', required: true },
      { name: 'graceUntil', type: 'datetime' },
      { name: 'gatewaySubscriptionId', type: 'string' },
      { name: 'cancelAtPeriodEnd', type: 'boolean', default: false }
    ]
  }
};
```

---

## 4. Seat Cap & Entitlement Enforcement

Before creating a new user in `Users` or starting a feature workflow, enforce tenant plan limits:

```javascript
// SubscriptionGuard.gs
const SubscriptionGuard = {
  /**
   * Validates whether tenant has available seats under their subscription plan.
   * @param {string} customerId
   */
  assertSeatAvailable: function(customerId) {
    const sub = this.getActiveSubscription_(customerId);
    const plan = Db.get('Plans', sub.planId);
    if (!plan) throw AppError('CONFIG', 'Subscription plan configuration missing');

    const activeUsers = Db.query('Users', {
      where: { customerId: customerId, status: 'ACTIVE' }
    });

    if (plan.seatCap > 0 && activeUsers.items.length >= plan.seatCap) {
      throw AppError('FORBIDDEN', 'Seat limit reached (' + activeUsers.items.length + '/' + plan.seatCap + '). Upgrade plan to add users.');
    }
  },

  /**
   * Verifies that the tenant subscription is in an active, usable state.
   */
  assertSubscriptionUsable: function(customerId) {
    const sub = this.getActiveSubscription_(customerId);
    const now = new Date();

    if (sub.status === 'SUSPENDED') {
      throw AppError('FORBIDDEN', 'Account is suspended due to unpaid invoices. Please settle payment to restore access.');
    }

    if (sub.status === 'PAST_DUE' && sub.graceUntil && new Date(sub.graceUntil) < now) {
      // Transition from PAST_DUE to SUSPENDED under lock
      Db.withLock_('sub-' + sub.id, function() {
        Db.update('Subscriptions', sub.id, { status: 'SUSPENDED' });
      });
      throw AppError('FORBIDDEN', 'Grace period expired. Account suspended.');
    }

    return sub;
  },

  getActiveSubscription_: function(customerId) {
    const subs = Db.query('Subscriptions', {
      where: { customerId: customerId },
      limit: 1
    });
    if (!subs.items.length) {
      throw AppError('NOT_FOUND', 'No active subscription found for customer');
    }
    return subs.items[0];
  }
};
```

---

## 5. Daily Dunning & Renewal Trigger

Run a daily trigger at 08:00 AM to process upcoming renewals and delinquent accounts:

```javascript
// SubscriptionJobs.gs
function processSubscriptionLifecycleSweep() {
  const tz = Session.getScriptTimeZone();
  const today = new Date();
  const todayIso = Utilities.formatDate(today, tz, 'yyyy-MM-dd');

  // 1. Process Expiring Trials
  const expiringTrials = Db.query('Subscriptions', {
    where: { status: 'TRIAL' },
    limit: 100
  });

  expiringTrials.items.forEach(function(sub) {
    if (new Date(sub.currentPeriodEnd) <= today) {
      Db.update('Subscriptions', sub.id, { status: 'SUSPENDED' });
      // Notify customer trial ended
      notifyTrialExpired_(sub.customerId);
    }
  });

  // 2. Generate Renewal Invoices 7 Days in Advance
  const advanceTarget = new Date();
  advanceTarget.setDate(advanceTarget.getDate() + 7);
  const targetDateStr = Utilities.formatDate(advanceTarget, tz, 'yyyy-MM-dd');

  const upcomingRenewals = Db.query('Subscriptions', {
    where: { status: 'ACTIVE' },
    limit: 100
  });

  upcomingRenewals.items.forEach(function(sub) {
    const periodEndStr = Utilities.formatDate(new Date(sub.currentPeriodEnd), tz, 'yyyy-MM-dd');
    if (periodEndStr === targetDateStr && !sub.cancelAtPeriodEnd) {
      createRenewalInvoice_(sub);
    }
  });
}
```

---

## 6. Gateway Webhook Reconciliation

When Razorpay or Stripe charges succeed or fail:

```javascript
// WebhookBilling.gs
function handleBillingWebhook(event) {
  const eventType = event.event || event.type;
  const payload = event.payload || event.data.object;

  return Db.withLock_('webhook-bill-' + payload.id, function() {
    if (eventType === 'subscription.charged' || eventType === 'invoice.payment_succeeded') {
      const subId = payload.subscription_id || payload.subscription;
      const sub = Db.query('Subscriptions', { where: { gatewaySubscriptionId: subId }, limit: 1 }).items[0];
      if (sub) {
        const nextEnd = new Date(payload.current_end * 1000).toISOString();
        Db.update('Subscriptions', sub.id, {
          status: 'ACTIVE',
          currentPeriodEnd: nextEnd,
          graceUntil: null
        });
        Log.info('billing', 'Subscription renewed: ' + sub.id);
      }
    } else if (eventType === 'subscription.halted' || eventType === 'invoice.payment_failed') {
      const subId = payload.subscription_id || payload.subscription;
      const sub = Db.query('Subscriptions', { where: { gatewaySubscriptionId: subId }, limit: 1 }).items[0];
      if (sub) {
        const graceDate = new Date();
        graceDate.setDate(graceDate.getDate() + 7);
        Db.update('Subscriptions', sub.id, {
          status: 'PAST_DUE',
          graceUntil: graceDate.toISOString()
        });
        Log.warn('billing', 'Subscription delinquent. 7-day grace period started: ' + sub.id);
      }
    }
  });
}
```

---

## 7. Checklist for SaaS Billing

- [ ] Define plan tiers and seat caps in `Schemas.gs`.
- [ ] Enforce seat availability checks before adding user accounts.
- [ ] Implement 7-day grace period before hard account suspension.
- [ ] Run daily lifecycle sweep to suspend expired trials and generate advance renewal invoices.
- [ ] Reconcile gateway webhooks under `Db.withLock_` for payment confirmation.
