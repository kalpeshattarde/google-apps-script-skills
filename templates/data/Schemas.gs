/**
 * Schemas.gs — table definitions used by Db.gs, Validate.gs and setupDatabase().
 *
 * Copy only the tables your project needs. Each table maps to one sheet whose
 * row 1 holds the field names (in this order for new sheets).
 *
 * access: minimum role per operation (APP.ROLES order). Optional ownRows lets
 * lower roles see/edit only rows whose `field` equals their email — the basis
 * of customer portals. Row-level rules are enforced in Db, not in the UI.
 *
 * Field flags: see Validate.gs. `unique` is checked inside the write lock.
 * `computed` columns are never written by Db; give `formula` with {row} to
 * have Db write a per-row formula on insert (keep column letters in sync).
 *
 * Do not reference other files' constants at the top level of this file
 * (load order across .gs files is not guaranteed).
 */
const SCHEMAS = {
  Customers: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['name', 'email', 'phone', 'city', 'tags'],
    fields: {
      id: { type: 'id' },
      name: { type: 'string', required: true, max: 120 },
      email: { type: 'email', unique: true },
      phone: { type: 'phone' },
      city: { type: 'string', max: 80 },
      status: { type: 'enum', values: ['Lead', 'Active', 'Paused', 'Churned'], default: 'Lead' },
      tags: { type: 'string', max: 300 },
      notes: { type: 'text', max: 4000 },
      plan: { type: 'string', max: 120 },
      source: { type: 'string', max: 40 }, // how they found you (Website, WhatsApp, Referral…) — the "channel" in Analytics.gs
      // Consent. WhatsApp business-initiated messages need the customer's opt-in,
      // so it defaults to false; modules/Payments.gs and Campaigns.gs respect both flags.
      whatsappOptIn: { type: 'boolean', default: false },
      emailOptIn: { type: 'boolean', default: true },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true }
    }
  },

  Members: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['name', 'email', 'phone', 'memberNumber', 'plan', 'status'],
    fields: {
      id: { type: 'id' },
      memberNumber: { type: 'string', required: true, unique: true, max: 40 },
      name: { type: 'string', required: true, max: 120 },
      email: { type: 'email', required: true, unique: true },
      phone: { type: 'phone' },
      plan: { type: 'enum', values: ['Standard', 'Premium', 'VIP', 'Annual', 'Monthly'], default: 'Standard', required: true },
      status: { type: 'enum', values: ['Active', 'Pending', 'Grace Period', 'Expired', 'Cancelled'], default: 'Pending' },
      joinedDate: { type: 'date', required: true },
      renewalDate: { type: 'date', required: true },
      fee: { type: 'money', min: 0 },
      autoRenew: { type: 'boolean', default: false },
      emailOptIn: { type: 'boolean', default: true },
      notes: { type: 'text', max: 4000 },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true }
    }
  },

  Orders: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['id', 'customer', 'city', 'plan'],
    fields: {
      id: { type: 'id' },
      customer: { type: 'string', required: true, max: 120 },
      city: { type: 'string', max: 80 },
      plan: { type: 'string', max: 120 },
      channel: { type: 'string', max: 40 },
      status: { type: 'enum', values: ['Paid', 'Due', 'Overdue', 'Refunded'], default: 'Paid' },
      amount: { type: 'money', min: 0, required: true },
      orderDate: { type: 'date', required: true },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true }
    }
  },

  Deals: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['title', 'customerName', 'owner'],
    fields: {
      id: { type: 'id' },
      title: { type: 'string', required: true, max: 160 },
      customerId: { type: 'string', max: 64 },
      customerName: { type: 'string', max: 120 },
      stage: { type: 'enum', values: ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'], default: 'New' },
      value: { type: 'money', min: 0 },
      probability: { type: 'integer', min: 0, max: 100, default: 10 },
      owner: { type: 'email' },
      expectedClose: { type: 'date' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true }
    }
  },

  Activities: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['note'],
    fields: {
      id: { type: 'id' },
      dealId: { type: 'string', required: true, max: 64 },
      type: { type: 'enum', values: ['Note', 'Call', 'Email', 'Meeting', 'Created'], default: 'Note' },
      note: { type: 'text', required: true, max: 4000 },
      by: { type: 'email' },
      at: { type: 'datetime', auto: 'create' }
    }
  },

  Registrations: {
    key: 'id',
    access: { read: 'editor', write: 'admin', delete: 'admin' }, // public writes go through registrations.submit only
    searchable: ['fullName', 'email', 'city', 'reference'],
    fields: {
      id: { type: 'id' },
      reference: { type: 'string', readOnly: true },
      fullName: { type: 'string', required: true, max: 120 },
      email: { type: 'email', required: true, unique: true },
      phone: { type: 'phone', required: true },
      dob: { type: 'date', required: true },
      city: { type: 'string', max: 80 },
      guardianName: { type: 'string', max: 120 },
      guardianPhone: { type: 'phone' },
      program: { type: 'enum', values: ['Individual coaching', 'Group sessions', 'Corporate wellness'], required: true },
      company: { type: 'string', max: 160 },
      teamSize: { type: 'integer', min: 1, max: 100000 },
      goals: { type: 'string', max: 500 },
      notes: { type: 'text', max: 2000 },
      startDate: { type: 'date', required: true },
      slot: { type: 'string', max: 40 },
      mode: { type: 'enum', values: ['Online', 'In person'], default: 'Online' },
      members: { type: 'json' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },

  Tasks: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'editor' },
    searchable: ['title', 'assignee', 'labels'],
    fields: {
      id: { type: 'id' },
      title: { type: 'string', required: true, max: 200 },
      status: { type: 'enum', values: ['Backlog', 'To do', 'In progress', 'Review', 'Done'], default: 'To do' },
      priority: { type: 'enum', values: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
      assignee: { type: 'email' },
      dueDate: { type: 'date' },
      labels: { type: 'string', max: 200 },
      position: { type: 'number', default: 0 }, // ordering inside a column (fractional indexing)
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true }
    }
  },

  Appointments: {
    key: 'id',
    access: {
      read: 'viewer', write: 'editor', delete: 'admin',
      ownRows: { field: 'customerEmail', role: 'customer', ops: ['read', 'write'] }
    },
    searchable: ['customerName', 'customerEmail', 'service'],
    fields: {
      id: { type: 'id' },
      customerName: { type: 'string', required: true, max: 120 },
      customerEmail: { type: 'email', required: true },
      service: { type: 'enum', values: ['Consultation', 'Follow-up', 'Group session', 'Assessment'], required: true },
      coach: { type: 'string', max: 80 },
      start: { type: 'datetime', required: true },
      end: { type: 'datetime', required: true },
      status: { type: 'enum', values: ['Booked', 'Confirmed', 'Completed', 'Cancelled', 'No-show'], default: 'Booked' },
      calendarEventId: { type: 'string', readOnly: true, hidden: true },
      notes: { type: 'text', max: 2000 },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  Products: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['sku', 'name', 'category'],
    fields: {
      id: { type: 'id' },                                  // A
      sku: { type: 'string', required: true, unique: true, max: 40, pattern: /^[A-Z0-9-]+$/, patternMessage: 'Use A–Z, 0–9 and dashes.' }, // B
      name: { type: 'string', required: true, max: 160 },  // C
      category: { type: 'string', max: 80 },               // D
      price: { type: 'money', min: 0, required: true },    // E
      stock: { type: 'integer', min: 0, default: 0 },      // F
      reorderLevel: { type: 'integer', min: 0, default: 5 }, // G
      stockValue: { type: 'money', computed: true, formula: '=E{row}*F{row}' }, // H — keep letters in sync with order
      status: { type: 'enum', values: ['Active', 'Discontinued'], default: 'Active' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true }
    }
  },

  Payments: {
    key: 'id',
    access: {
      read: 'viewer', write: 'editor', delete: 'admin',
      ownRows: { field: 'customerEmail', role: 'customer', ops: ['read'] }
    },
    searchable: ['invoiceNo', 'customerName', 'customerEmail', 'reference'],
    fields: {
      id: { type: 'id' },
      invoiceNo: { type: 'string', max: 30 },
      customerId: { type: 'string', max: 64 },
      customerName: { type: 'string', required: true, max: 120 },
      customerEmail: { type: 'email' },
      plan: { type: 'string', max: 120 },
      installmentNo: { type: 'integer', min: 1, default: 1 },
      amount: { type: 'money', min: 0, required: true },
      // ISO 4217 code; new rows get the company currency (Settings → Branding, Branding.gs).
      currency: { type: 'string', pattern: /^[A-Z]{3}$/, patternMessage: 'Use a 3-letter currency code like INR or USD.', default: function () { return getBranding_().currency; } },
      dueDate: { type: 'date', required: true },
      status: { type: 'enum', values: ['Due', 'Paid', 'Overdue', 'Failed', 'Refunded', 'Waived'], default: 'Due' },
      paidAt: { type: 'datetime' },
      method: { type: 'string', max: 40 },
      reference: { type: 'string', max: 80 }, // gateway payment id; verify via API before marking Paid
      recordedBy: { type: 'email', readOnly: true },      // staff member who marked it paid by hand (payments.record)
      lastRemindedAt: { type: 'datetime', readOnly: true }, // set by payments.remind; one reminder per invoice per day
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  Requests: {
    key: 'id',
    access: {
      read: 'editor', write: 'editor', delete: 'admin',
      ownRows: { field: 'requester', role: 'viewer', ops: ['read', 'write'] }
    },
    searchable: ['title', 'requester', 'type'],
    fields: {
      id: { type: 'id' },
      title: { type: 'string', required: true, max: 160 },
      type: { type: 'enum', values: ['Purchase', 'Leave', 'Refund', 'Discount', 'Other'], required: true },
      amount: { type: 'money', min: 0 },
      requester: { type: 'email' },
      details: { type: 'text', max: 4000 },
      status: { type: 'enum', values: ['Draft', 'Submitted', 'Approved', 'Rejected', 'Cancelled'], default: 'Submitted', readOnly: true },
      approver: { type: 'email', readOnly: true },
      decisionNote: { type: 'text', max: 1000, readOnly: true },
      decidedAt: { type: 'datetime', readOnly: true },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  // Staff check-ins (modules/People.gs attendance.*). One row per person per day.
  Attendance: {
    key: 'id',
    access: { read: 'viewer', write: 'admin', delete: 'admin' }, // check-ins go through attendance.checkIn only
    searchable: ['email', 'name'],
    fields: {
      id: { type: 'id' },
      email: { type: 'email', required: true },
      name: { type: 'string', max: 120 },
      date: { type: 'date', required: true },
      inAt: { type: 'datetime' },
      outAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },

  // Stock changes (modules/Inventory.gs). Append-only audit trail: writes only through
  // inventory.adjust (trusted), so records.* cannot edit history (write: admin).
  StockMovements: {
    key: 'id',
    access: { read: 'viewer', write: 'admin', delete: 'admin' },
    searchable: ['productId', 'reason', 'by'],
    fields: {
      id: { type: 'id' },
      productId: { type: 'string', required: true, max: 64 },
      type: { type: 'enum', values: ['in', 'out', 'set'], required: true },
      quantity: { type: 'integer', min: 0, required: true },
      before: { type: 'integer' },
      after: { type: 'integer', min: 0 },
      reason: { type: 'string', required: true, max: 200 },
      by: { type: 'email' },
      at: { type: 'datetime', auto: 'create' }
    }
  },

  // Emailed reports (modules/Analytics.gs reports.schedule + runScheduledReports trigger).
  ReportSchedules: {
    sheet: '_ReportSchedules',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      owner: { type: 'email', required: true },          // the report runs with this person's access rights
      config: { type: 'json', required: true },          // { dataset, from, to, groupBy, metric, statuses }
      frequency: { type: 'enum', values: ['daily', 'weekly'], required: true },
      recipients: { type: 'string', required: true, max: 2000 },
      active: { type: 'boolean', default: true },
      nextRunAt: { type: 'datetime' },
      lastRunAt: { type: 'datetime' },
      lastError: { type: 'string', max: 300 },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },

  // WhatsApp campaigns (modules/Campaigns.gs). One row per campaign …
  Campaigns: {
    sheet: '_Campaigns',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      template: { type: 'string', required: true, max: 120 },
      lang: { type: 'string', max: 20 },
      filters: { type: 'json' },
      variables: { type: 'json' },
      emailSubject: { type: 'string', max: 200 },
      emailBody: { type: 'text', max: 4000 },
      rate: { type: 'integer', min: 1, max: 600, default: 60 },
      total: { type: 'integer', min: 0 },
      scheduledFor: { type: 'datetime' },
      jobId: { type: 'string', max: 64 },
      createdBy: { type: 'email' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },

  // … and one row per recipient: makes sending idempotent and feeds the stats.
  CampaignSends: {
    sheet: '_CampaignSends',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      campaignId: { type: 'string', required: true, max: 64 },
      customerId: { type: 'string', required: true, max: 64 },
      channel: { type: 'enum', values: ['WHATSAPP', 'EMAIL', 'NONE'], default: 'NONE' },
      messageId: { type: 'string', max: 200 },
      status: { type: 'enum', values: ['sending', 'accepted', 'failed'], default: 'sending' },
      error: { type: 'string', max: 300 },
      at: { type: 'datetime', auto: 'create' }
    }
  },

  // Form definitions built in the form builder (modules/Forms.gs). Data, never code.
  FormDefinitions: {
    sheet: '_FormDefinitions',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      title: { type: 'string', required: true, max: 160 },
      version: { type: 'integer', min: 1, default: 1 },
      fields: { type: 'json', required: true },
      updatedBy: { type: 'email' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  // In-app notifications (modules/Notifications.gs). internal: not reachable through records.*;
  // the notifications.* routes filter by the signed-in user's email.
  Notifications: {
    sheet: '_Notifications',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      recipient: { type: 'email', required: true },
      event: { type: 'string', max: 40 },
      kind: { type: 'enum', values: ['info', 'success', 'warning', 'danger'], default: 'info' },
      title: { type: 'string', required: true, max: 160 },
      body: { type: 'text', max: 1000 },
      link: { type: 'string', max: 500 }, // only '#…', '?…' or https:// (checked in Notifications.gs)
      at: { type: 'datetime', auto: 'create' },
      readAt: { type: 'datetime' }
    }
  },

  // Per-user delivery preferences. A sheet, not UserProperties: in an "Execute as me"
  // web app, user properties belong to the owner, so every visitor would share one set.
  NotificationPrefs: {
    sheet: '_NotificationPrefs',
    internal: true,
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      email: { type: 'email', required: true, unique: true },
      prefs: { type: 'json' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  // WhatsApp messages through an OpenWA gateway (integrations/OpenWA.gs, modules/WaPanel.gs).
  // Personal data (numbers, names, message text): internal, never reachable through records.*;
  // share the spreadsheet with as few people as possible. Pruned after OPENWA_KEEP_DAYS (90).
  WaMessages: {
    sheet: '_WaMessages',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'id' },
      waId: { type: 'string', required: true, unique: true, max: 200 }, // WhatsApp message id: de-duplicates poll, webhook and sends
      chatId: { type: 'string', required: true, max: 120 },
      direction: { type: 'enum', values: ['incoming', 'outgoing'], required: true },
      fromId: { type: 'string', max: 120 }, // the sender; in a group, the member who wrote
      name: { type: 'string', max: 120 },
      type: { type: 'string', max: 30 },
      body: { type: 'text', max: 4096 },
      status: { type: 'enum', values: ['received', 'sent', 'delivered', 'read', 'failed'], default: 'received' },
      at: { type: 'datetime' },
      sentBy: { type: 'email' },
      seenAt: { type: 'datetime' },
      storedAt: { type: 'datetime', auto: 'create' }
    }
  },

  // Password sign-in (modules/Accounts.gs). internal: never reachable through records.*,
  // and Accounts.gs never returns these rows to a client. Anyone who can edit the
  // spreadsheet can read this sheet: hashes are salted, iterated and peppered (the pepper
  // lives in Script Properties), but share the spreadsheet with as few people as possible.
  Credentials: {
    sheet: '_Credentials',
    internal: true,
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      email: { type: 'email', required: true, unique: true },
      username: { type: 'string', max: 40, unique: true, pattern: /^[a-z0-9._-]{3,40}$/, patternMessage: '3–40 characters: a-z, 0-9, dot, dash, underscore.' },
      hash: { type: 'string', max: 128 },
      salt: { type: 'string', max: 64 },
      iterations: { type: 'integer', min: 1 },
      mustChange: { type: 'boolean', default: false },
      failedCount: { type: 'integer', default: 0 },
      lockedUntil: { type: 'datetime' },
      resetHash: { type: 'string', max: 128 },
      resetExpires: { type: 'datetime' },
      resetAttempts: { type: 'integer', default: 0 },
      passwordSetAt: { type: 'datetime' },
      lastLoginAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  // One row per sign-in. id = SHA-256 of the session token; the token itself is never stored.
  Sessions: {
    sheet: '_Sessions',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    fields: {
      id: { type: 'string', required: true, max: 64 },
      email: { type: 'email', required: true },
      expiresAt: { type: 'datetime', required: true },
      revokedAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },

  // Must stay first three columns email | role | active (Auth.gs reads them by position).
  Tickets: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['ticketNumber', 'subject', 'customerEmail', 'customerName'],
    fields: {
      id: { type: 'id' },
      ticketNumber: { type: 'string' },
      subject: { type: 'string', required: true, max: 200 },
      customerEmail: { type: 'email', required: true },
      customerName: { type: 'string', max: 100 },
      priority: { type: 'enum', values: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
      status: { type: 'enum', values: ['Open', 'Pending', 'Resolved', 'Closed'], default: 'Open' },
      assignedTo: { type: 'email' },
      slaHours: { type: 'integer', default: 24 },
      slaDueAt: { type: 'datetime' },
      slaBreached: { type: 'boolean', default: false },
      resolvedAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  TicketComments: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['authorEmail', 'authorName', 'body'],
    fields: {
      id: { type: 'id' },
      ticketId: { type: 'string', required: true },
      authorEmail: { type: 'email', required: true },
      authorName: { type: 'string', max: 100 },
      isInternal: { type: 'boolean', default: false },
      body: { type: 'text', required: true, max: 5000 },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },

  Employees: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['employeeId', 'name', 'email', 'department'],
    fields: {
      id: { type: 'id' },
      employeeId: { type: 'string' },
      name: { type: 'string', required: true, max: 120 },
      email: { type: 'email', required: true, unique: true },
      department: { type: 'enum', values: ['Engineering', 'Marketing', 'Sales', 'HR', 'Finance', 'Operations'], default: 'Engineering' },
      role: { type: 'string', max: 100 },
      managerEmail: { type: 'email' },
      status: { type: 'enum', values: ['Active', 'Onboarding', 'Leave', 'Terminated'], default: 'Active' },
      annualLeaveQuota: { type: 'integer', default: 20 },
      leaveUsed: { type: 'integer', default: 0 },
      joinedAt: { type: 'date' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  LeaveRequests: {
    key: 'id',
    // Viewers file their own requests (hr.requestLeave); editors file and decide anyone's.
    access: { read: 'viewer', write: 'editor', delete: 'admin', ownRows: { field: 'employeeEmail', role: 'viewer', ops: ['write'] } },
    searchable: ['employeeEmail', 'employeeName', 'leaveType'],
    fields: {
      id: { type: 'id' },
      employeeEmail: { type: 'email', required: true },
      employeeName: { type: 'string', max: 120 },
      leaveType: { type: 'enum', values: ['Vacation', 'Sick', 'Personal', 'Maternity/Paternity'], default: 'Vacation' },
      startDate: { type: 'date', required: true },
      endDate: { type: 'date', required: true },
      days: { type: 'integer', required: true, min: 1 },
      reason: { type: 'text', max: 1000 },
      status: { type: 'enum', values: ['Pending', 'Approved', 'Rejected', 'Cancelled'], default: 'Pending' },
      decidedBy: { type: 'email' },
      decidedAt: { type: 'datetime' },
      decisionNotes: { type: 'text', max: 1000 },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  Events: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['title', 'location', 'status'],
    fields: {
      id: { type: 'id' },
      title: { type: 'string', required: true, max: 200 },
      description: { type: 'text', max: 2000 },
      location: { type: 'string', max: 200 },
      eventDate: { type: 'datetime', required: true },
      capacity: { type: 'integer', required: true, min: 1 },
      registeredCount: { type: 'integer', default: 0 },
      status: { type: 'enum', values: ['Draft', 'Open', 'Sold Out', 'Cancelled', 'Completed'], default: 'Open' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  EventAttendees: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['ticketCode', 'name', 'email'],
    fields: {
      id: { type: 'id' },
      eventId: { type: 'string', required: true },
      ticketCode: { type: 'string', required: true, unique: true },
      name: { type: 'string', required: true, max: 120 },
      email: { type: 'email', required: true },
      phone: { type: 'phone' },
      checkedIn: { type: 'boolean', default: false },
      checkedInAt: { type: 'datetime' },
      createdAt: { type: 'datetime', auto: 'create' }
    }
  },

  // Pictures uploaded through modules/Images.gs. The file itself is in Drive (IMAGES_FOLDER_ID);
  // fileId never leaves the server; shared/src change only through images.update (trusted writes).
  Images: {
    key: 'id',
    access: { read: 'viewer', write: 'editor', delete: 'admin' },
    searchable: ['name', 'alt'],
    fields: {
      id: { type: 'id' },
      name: { type: 'string', required: true, max: 120 },
      alt: { type: 'string', max: 250 },
      mimeType: { type: 'enum', values: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'], required: true },
      bytes: { type: 'integer', min: 0 },
      width: { type: 'integer', min: 0 },
      height: { type: 'integer', min: 0 },
      fileId: { type: 'string', readOnly: true, hidden: true },
      shared: { type: 'boolean', default: false, readOnly: true },
      src: { type: 'url', readOnly: true },
      uploadedBy: { type: 'email', readOnly: true },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' },
      archivedAt: { type: 'datetime', readOnly: true }
    }
  },

  Shards: {
    sheet: '_Shards',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    searchable: ['shardKey', 'description'],
    fields: {
      id: { type: 'id' },
      shardKey: { type: 'string', required: true, unique: true, max: 80 },
      spreadsheetId: { type: 'string', required: true },
      description: { type: 'string', max: 200 },
      status: { type: 'enum', values: ['Active', 'ReadOnly', 'Archived'], default: 'Active' },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  WebhookSubscriptions: {
    sheet: '_WebhookSubscriptions',
    internal: true,
    key: 'id',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    searchable: ['name', 'url'],
    fields: {
      id: { type: 'id' },
      name: { type: 'string', required: true, max: 100 },
      url: { type: 'string', required: true, max: 500 },
      secret: { type: 'string', required: true, max: 200 },
      events: { type: 'string', default: '*' },
      active: { type: 'boolean', default: true },
      failureCount: { type: 'integer', default: 0 },
      lastDeliveredAt: { type: 'datetime' },
      lastError: { type: 'string', max: 500 },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  },

  

  Users: {
    sheet: '_Users', // = APP.USERS_SHEET
    key: 'email',
    access: { read: 'admin', write: 'admin', delete: 'admin' },
    searchable: ['email', 'name', 'role'],
    afterWrite: function () { Auth.invalidate(); },
    fields: {
      email: { type: 'email', required: true, unique: true },
      role: { type: 'enum', values: ['none', 'customer', 'viewer', 'editor', 'admin'], default: 'viewer' },
      active: { type: 'boolean', default: true },
      name: { type: 'string', max: 120 },
      createdAt: { type: 'datetime', auto: 'create' },
      updatedAt: { type: 'datetime', auto: 'update' }
    }
  }
};

/**
 * Creates missing sheets and missing columns. Never deletes, renames or
 * reorders existing columns (safe to re-run on a live spreadsheet).
 * Run from the editor or the custom menu. Also pins the app's ids in Script
 * Properties (pinAppIds_, Config.gs) so every later run opens this spreadsheet.
 */
function setupDatabase() {
  const pinned = pinAppIds_();
  const ss = getSpreadsheet_();
  const report = [];
  if (pinned.copied) report.push('This project is a copy: replaced the ids it inherited from the original project');
  Object.keys(pinned.written).forEach(key => report.push('Script Property ' + key + ' = ' + pinned.written[key]));
  pinned.removed.forEach(key => report.push('Removed Script Property ' + key + ' (it belonged to the original project)'));
  Object.keys(SCHEMAS).forEach(name => {
    const schema = SCHEMAS[name];
    const sheetName = schema.sheet || name;
    let sheet = ss.getSheetByName(sheetName);
    const fields = Object.keys(schema.fields);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      report.push('Created sheet ' + sheetName);
    }
    const lastCol = sheet.getLastColumn();
    const headers = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim()) : [];
    const missing = fields.filter(f => headers.indexOf(f) === -1);
    if (missing.length) {
      sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
      report.push(sheetName + ': added columns ' + missing.join(', '));
    }
    const allHeaders = headers.concat(missing);
    sheet.getRange(1, 1, 1, allHeaders.length).setFontWeight('bold');
    sheet.setFrozenRows(1);

    const maxRows = Math.max(sheet.getMaxRows() - 1, 1);
    fields.forEach(f => {
      const field = schema.fields[f];
      const col = allHeaders.indexOf(f) + 1;
      const range = sheet.getRange(2, col, maxRows, 1);
      if (field.type === 'id' || field.type === 'phone' || field.type === 'autonumber' || field.type === 'image' || (field.type === 'string' && /sku|invoice|reference|Id$/i.test(f))) {
        range.setNumberFormat('@'); // keep as text: no scientific notation, no lost leading zeros
      } else if (field.type === 'date') {
        range.setNumberFormat('yyyy-mm-dd');
      } else if (field.type === 'datetime') {
        range.setNumberFormat('yyyy-mm-dd hh:mm');
      } else if (field.type === 'money') {
        range.setNumberFormat('#,##0.00');
      }
      if (field.type === 'enum' && field.values) {
        range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(field.values, true).setAllowInvalid(false).build());
      } else if (field.type === 'boolean') {
        range.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
      }
    });
  });

  ensureSheet_(APP.LOG_SHEET, LOG_HEADERS);
  // Jobs.gs and Webhook.gs are optional modules: create their sheets only when they are in the project.
  if (typeof JOBS_HEADERS !== 'undefined') ensureSheet_(APP.JOBS_SHEET, JOBS_HEADERS);
  if (typeof INBOX_HEADERS !== 'undefined') ensureSheet_(APP.INBOX_SHEET, INBOX_HEADERS);

  // Bootstrap: the first person to run setup becomes admin.
  const users = ss.getSheetByName(SCHEMAS.Users.sheet);
  const email = Auth.email_();
  if (users && users.getLastRow() < 2 && email) {
    users.getRange(2, 1, 1, 3).setValues([[email, 'admin', true]]);
    Auth.invalidate();
    report.push('Added ' + email + ' as admin');
  }
  Log.info('setup', 'setupDatabase finished', { changes: report });
  Log.flush();
  return report;
}
