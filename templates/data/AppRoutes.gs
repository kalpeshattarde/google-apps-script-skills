/**
 * AppRoutes.gs — domain workflows on top of the generic records.* routes.
 * Api.gs picks these up through getRoute_() (no load-order dependency).
 *
 * Extra scopes these routes need in appsscript.json:
 *   https://www.googleapis.com/auth/calendar   (appointments.*)
 *   https://www.googleapis.com/auth/script.send_mail (notifications)
 */
const BOOKING = {
  CALENDAR_ID: '',          // '' = default calendar of the executing account
  OPEN_HOUR: 9,             // first slot (project time zone)
  CLOSE_HOUR: 18,           // no slot may end after this
  SLOT_STEP_MINUTES: 30,
  DURATIONS: { Consultation: 45, 'Follow-up': 30, 'Group session': 60, Assessment: 60 },
  MAX_DAYS_AHEAD: 60
};

const APP_ROUTES = {
  // ---- Approval workflow (mockups/business/approval-workflow.html)
  'requests.submit': {
    role: 'viewer',
    handler: (p, ctx) => Db.create('Requests', Object.assign({}, p.record, { requester: ctx.email }))
  },
  'requests.list': {
    role: 'viewer',
    handler: (p, ctx) => {
      const me = String(ctx.email).toLowerCase();
      const rows = Db.query('Requests', { sort: { field: 'createdAt', dir: 'desc' }, pageSize: 200 }, ctx).rows; // Db applies ownRows for viewers
      if (p.view === 'mine') return rows.filter(r => String(r.requester).toLowerCase() === me);
      if (p.view === 'inbox') return rows.filter(r => r.status === 'Submitted' && String(r.requester).toLowerCase() !== me);
      return rows;
    }
  },
  'requests.decide': {
    role: 'editor',
    handler: (p, ctx) => decideRequest_(p.id, p.decision, p.note, ctx)
  },

  // ---- Scheduling (mockups/calendars/calendar-scheduler.html, portals/customer-portal.html)
  'appointments.range': {
    role: 'viewer',
    handler: (p, ctx) => appointmentsInRange_(p.from, p.to, ctx)
  },
  'appointments.availability': {
    role: 'customer',
    handler: (p) => getAvailability_(p.date, p.service)
  },
  'appointments.book': {
    role: 'customer',
    handler: (p, ctx) => bookAppointment_(p, ctx)
  },

  // ---- CRM (mockups/crm/crm-pipeline.html)
  'deals.activities': {
    role: 'viewer',
    handler: (p, ctx) => {
      if (!Db.get('Deals', p.dealId, ctx)) throw new AppError('NOT_FOUND', 'Deal not found.');
      return Db.query('Activities', { filters: { dealId: String(p.dealId) }, sort: { field: 'at', dir: 'asc' }, pageSize: 200 }, ctx).rows;
    }
  },
  'deals.logActivity': {
    role: 'editor',
    handler: (p, ctx) => {
      if (!Db.get('Deals', p.dealId, ctx)) throw new AppError('NOT_FOUND', 'Deal not found.');
      return Db.create('Activities', { dealId: String(p.dealId), type: p.type, note: p.note, by: ctx.email }, ctx);
    }
  },

  // ---- Public registration (mockups/forms/multi-step-form.html). role 'none':
  // anyone who can open the web app may call it, so it validates everything.
  'registrations.submit': {
    role: 'none',
    handler: (p) => submitRegistration_(p.data || {})
  },

  // ---- Drive uploads (mockups/forms/file-upload-manager.html; needs templates/integrations/DriveFiles.gs)
  'files.upload': { role: 'editor', handler: (p, ctx) => optionalModule_('DriveFiles').upload(p.name, p.mimeType, p.base64, ctx) },
  'files.list': { role: 'viewer', handler: (p) => optionalModule_('DriveFiles').list(p.limit) },
  'files.trash': { role: 'editor', handler: (p) => optionalModule_('DriveFiles').trash(p.id) },

  // ---- Kanban (mockups/kanban/kanban-board.html)
  'tasks.move': {
    role: 'editor',
    handler: (p, ctx) => Db.update('Tasks', p.id, { status: p.status, position: p.position }, ctx, { expectedUpdatedAt: p.expectedUpdatedAt })
  },

  // ---- Dashboards (mockups/dashboards/*)
  'dashboard.kpis': {
    role: 'viewer',
    handler: (p) => dashboardKpis_(p.range)
  },

  // ---- AI Copilot & Sheet Assistant (mockups/business/ai-copilot.html)
  // Needs AiTools.gs + AiClient.gs and the AGENT_TABLES allowlist. Errors reach the page as errors:
  // a made-up answer would look like a working AI.
  'ai.chat': {
    role: 'viewer',
    handler: (p, ctx) => {
      const msg = aiPrompt_(p.message, 'Message');
      const out = aiTools_().queryByNaturalLanguage(msg, { summarize: true }, ctx);
      const answer = out.summary || (out.count
        ? 'Found ' + out.count + ' record(s) in ' + out.table + '.'
        : 'No matching records in ' + out.table + '.');
      return { answer: answer, table: out.table, plan: out.query, count: out.count, records: (out.records || []).slice(0, 10) };
    }
  },
  'ai.query': {
    role: 'viewer',
    handler: (p, ctx) => aiTools_().queryByNaturalLanguage(aiPrompt_(p.prompt, 'Prompt'), {}, ctx)
  },
  'ai.executeTool': {
    role: 'editor',
    handler: (p, ctx) => {
      if (!p.tool || !p.args) throw new AppError('VALIDATION', 'tool and args are required.');
      return aiTools_().dispatch(p.tool, p.args, ctx);
    }
  },

  // ---- Sheets sidebar (templates/frontend/Sidebar.html, mockups/navigation/sheets-sidebar.html)
  'sheet.selection': {
    role: 'none', // access is checked per table inside (Db.get)
    handler: (p, ctx) => sheetSelection_(ctx)
  }
};

/**
 * The record on the row the user has selected, when the active sheet is a
 * schema table they may read. Only meaningful from a sidebar/dialog of the
 * bound spreadsheet (getActiveRange reflects the user's selection there); in
 * a web app there is no selection and this returns { row: null }.
 * Sidebars receive no selection events: the client refreshes on demand.
 */
/** AiTools when the project has it (resolved at call time); otherwise a CONFIG error, never a stand-in answer. */
function aiTools_() {
  if (typeof AiTools === 'undefined') {
    throw new AppError('CONFIG', 'AI is not set up: add AiTools.gs and AiClient.gs, and set ANTHROPIC_API_KEY (or enable the Vertex AI service).');
  }
  return AiTools;
}

/** The user's question: required, at most 2,000 characters (AiTools truncates at that length anyway). */
function aiPrompt_(value, label) {
  const text = String(value || '').trim();
  if (!text) throw new AppError('VALIDATION', label + ' is required.');
  if (text.length > 2000) throw new AppError('VALIDATION', label + ' is too long (2,000 characters at most).');
  return text;
}

function sheetSelection_(ctx) {
  const empty = { sheet: '', row: null, table: null, record: null, reason: 'no_selection' };
  const active = SpreadsheetApp.getActiveSpreadsheet();
  const range = active ? active.getActiveRange() : null;
  if (!range) return empty;
  // Db reads getSpreadsheet_(); a selection in some other file is not ours.
  if (active.getId() !== getSpreadsheet_().getId()) return Object.assign({}, empty, { reason: 'other_spreadsheet' });

  const sheet = range.getSheet();
  const sheetName = sheet.getName();
  const row = range.getRow();
  const table = Object.keys(SCHEMAS).find(n => (SCHEMAS[n].sheet || n) === sheetName) || null;
  const base = { sheet: sheetName, row: row, table: table, record: null };
  if (!table) return Object.assign(base, { reason: 'not_a_table' });
  if (row < 2) return Object.assign(base, { reason: 'header_row' });

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const keyCol = headers.indexOf(SCHEMAS[table].key);
  const id = keyCol >= 0 ? sheet.getRange(row, keyCol + 1).getValue() : '';
  if (!id) return Object.assign(base, { reason: 'empty_row' });
  try {
    const record = Db.get(table, String(id), ctx);
    return Object.assign(base, { record: record, reason: record ? null : 'not_visible' });
  } catch (err) {
    if (err && err.code === 'FORBIDDEN') return Object.assign(base, { reason: 'forbidden' });
    throw err;
  }
}

/**
 * Public sign-up. Defenses for an anonymous endpoint: honeypot field,
 * per-email throttle (CacheService), full server-side validation, unique
 * email, sanitized cells (Db), no client-controlled reference/ids.
 */
function submitRegistration_(data) {
  if (data.website) throw new AppError('VALIDATION', 'Submission rejected.'); // honeypot: humans never see this field
  const email = String(data.email || '').trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const key = ('reg:' + email).slice(0, 250);
  const attempts = Number(cache.get(key) || 0);
  if (email && attempts >= 5) throw new AppError('RATE_LIMIT', 'Too many attempts. Please try again in an hour.');
  if (email) cache.put(key, String(attempts + 1), 3600);

  const record = Object.assign({}, data, {
    goals: Array.isArray(data.goals) ? data.goals.join(', ') : data.goals,
    members: Array.isArray(data.members) ? data.members.slice(0, 4).map(m => ({ name: String(m.name || '').slice(0, 80), relation: String(m.relation || '').slice(0, 20), age: Number(m.age) || null })) : []
  });
  delete record.website;
  delete record.consent;
  if (!data.consent) throw new AppError('VALIDATION', 'Please accept the terms.', { consent: 'Required.' });

  return Db.withLock_(() => {
    const created = Db.create('Registrations', record);
    const reference = Db.nextNumber_('REG', 'REG-', 5);
    Db.setFields('Registrations', created.id, { reference: reference });
    try {
      MailApp.sendEmail({ to: created.email, subject: 'Registration received — ' + reference,
        htmlBody: '<p>Hi ' + escapeHtml_(created.fullName) + ',</p><p>Thanks for registering. Your reference is <b>' + escapeHtml_(reference) + '</b>. We will contact you within one working day.</p>' });
    } catch (e) {
      Log.warn('registrations', 'Confirmation email failed', { reference: reference, error: String(e.message) });
    }
    return { reference: reference, email: created.email };
  });
}

/** Approve or reject a submitted request. No self-approval; requester is emailed. */
function decideRequest_(id, decision, note, ctx) {
  if (['Approved', 'Rejected'].indexOf(decision) === -1) {
    throw new AppError('VALIDATION', 'Decision must be Approved or Rejected.', { decision: 'Invalid' });
  }
  const cleanNote = Validate.value({ type: 'text', max: 1000 }, note || '');
  if (cleanNote.error) throw new AppError('VALIDATION', cleanNote.error, { note: cleanNote.error });
  if (decision === 'Rejected' && !cleanNote.value) {
    throw new AppError('VALIDATION', 'Add a note explaining the rejection.', { note: 'Required when rejecting.' });
  }

  const updated = Db.withLock_(() => {
    const req = Db.get('Requests', id); // trusted read inside the lock
    if (!req) throw new AppError('NOT_FOUND', 'Request not found.');
    if (req.status !== 'Submitted') throw new AppError('CONFLICT', 'This request was already ' + String(req.status).toLowerCase() + '.');
    if (String(req.requester).toLowerCase() === String(ctx.email).toLowerCase()) {
      throw new AppError('FORBIDDEN', 'You cannot approve your own request.');
    }
    return Db.setFields('Requests', id, { status: decision, approver: ctx.email, decisionNote: cleanNote.value, decidedAt: new Date() });
  });

  if (updated.requester) {
    try {
      MailApp.sendEmail({
        to: updated.requester,
        subject: 'Your request "' + updated.title + '" was ' + decision.toLowerCase(),
        htmlBody: '<p>Your request <b>' + escapeHtml_(updated.title) + '</b> was <b>' + escapeHtml_(decision.toLowerCase()) + '</b>.</p>' +
          (cleanNote.value ? '<p>Note: ' + escapeHtml_(cleanNote.value) + '</p>' : '')
      });
    } catch (e) {
      Log.warn('requests', 'Decision email failed', { id: id, error: String(e.message) });
    }
  }
  return updated;
}

/** Free slots for a date: working hours minus calendar events minus booked rows. */
function getAvailability_(date, service) {
  const duration = BOOKING.DURATIONS[service];
  if (!duration) throw new AppError('VALIDATION', 'Choose a service.', { service: 'Required' });
  const dayStart = parseDateInput_(date);
  if (!dayStart) throw new AppError('VALIDATION', 'Choose a valid date.', { date: 'Invalid' });
  const today = parseDateInput_(formatDate_(new Date(), 'yyyy-MM-dd'));
  if (dayStart < today || dayStart.getTime() - today.getTime() > BOOKING.MAX_DAYS_AHEAD * 86400000) {
    throw new AppError('VALIDATION', 'Choose a date within the next ' + BOOKING.MAX_DAYS_AHEAD + ' days.', { date: 'Out of range' });
  }

  const busy = busyIntervals_(dayStart, parseDateInput_(date + 'T23:59'));
  const slots = [];
  const now = Date.now();
  for (let minutes = BOOKING.OPEN_HOUR * 60; minutes + duration <= BOOKING.CLOSE_HOUR * 60; minutes += BOOKING.SLOT_STEP_MINUTES) {
    // Build each slot from wall-clock text so DST changes cannot shift it.
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    const start = parseDateInput_(date + 'T' + hh + ':' + mm);
    const end = new Date(start.getTime() + duration * 60000);
    if (start.getTime() <= now) continue;
    const clash = busy.some(b => start < b.end && end > b.start);
    slots.push({ start: start.toISOString(), end: end.toISOString(), label: formatDate_(start, 'h:mm a'), available: !clash });
  }
  return { date: date, service: service, duration: duration, timeZone: tz_(), slots: slots };
}

/** Books a slot atomically: re-checks clashes inside the lock, then creates the event and the row. */
function bookAppointment_(p, ctx) {
  const avail = getAvailability_(p.date, p.service);
  const slot = avail.slots.filter(s => s.start === p.start)[0];
  if (!slot) throw new AppError('VALIDATION', 'That time is not offered.', { start: 'Invalid' });
  const customerEmail = Auth.atLeast(ctx.role, 'editor') && p.customerEmail ? p.customerEmail : ctx.email;

  const input = {
    customerName: p.customerName, customerEmail: customerEmail, service: p.service,
    start: new Date(slot.start), end: new Date(slot.end), notes: p.notes
  };
  Validate.record(SCHEMAS.Appointments, input, { mode: 'create' }); // fail fast, before touching the calendar

  return Db.withLock_(() => {
    const clash = busyIntervals_(input.start, input.end).some(b => input.start < b.end && input.end > b.start);
    if (clash) throw new AppError('CONFLICT', 'Sorry, that slot was just taken. Please pick another time.');

    const cal = BOOKING.CALENDAR_ID ? CalendarApp.getCalendarById(BOOKING.CALENDAR_ID) : CalendarApp.getDefaultCalendar();
    const event = cal.createEvent(p.service + ' — ' + String(p.customerName).slice(0, 80), input.start, input.end, {
      description: 'Booked via ' + appName_() + (p.notes ? '\n\n' + String(p.notes).slice(0, 500) : ''),
      guests: customerEmail,
      sendInvites: true
    });
    try {
      const record = Db.create('Appointments', input);
      return Db.setFields('Appointments', record.id, { calendarEventId: event.getId(), status: 'Confirmed' });
    } catch (err) {
      try { event.deleteEvent(); } catch (cleanupErr) { Log.warn('appointments', 'Orphan calendar event', { eventId: event.getId() }); }
      throw err;
    }
  });
}

/**
 * Appointments (sheet) plus busy blocks (calendar) for a date range, max 62
 * days. Calendar event titles are NOT returned — only start/end — so staff
 * calendars do not leak private meeting names into the app.
 */
function appointmentsInRange_(fromIso, toIso, ctx) {
  const from = new Date(fromIso), to = new Date(toIso);
  if (isNaN(from.getTime()) || isNaN(to.getTime()) || to <= from) throw new AppError('VALIDATION', 'Invalid date range.');
  if (to.getTime() - from.getTime() > 62 * 86400000) throw new AppError('VALIDATION', 'Range too large (max 62 days).');
  const appointments = Db.all('Appointments', ctx).filter(a => new Date(a.start) < to && new Date(a.end) > from);
  const cal = BOOKING.CALENDAR_ID ? CalendarApp.getCalendarById(BOOKING.CALENDAR_ID) : CalendarApp.getDefaultCalendar();
  const booked = {};
  appointments.forEach(a => { booked[new Date(a.start).getTime() + '|' + new Date(a.end).getTime()] = true; });
  const busy = cal.getEvents(from, to)
    .map(ev => ({ start: ev.getStartTime().toISOString(), end: ev.getEndTime().toISOString() }))
    .filter(b => !booked[new Date(b.start).getTime() + '|' + new Date(b.end).getTime()]); // skip events we created for appointments
  return { appointments: appointments, busy: busy };
}

/** Busy intervals from the calendar and from non-cancelled appointment rows. */
function busyIntervals_(from, to) {
  const cal = BOOKING.CALENDAR_ID ? CalendarApp.getCalendarById(BOOKING.CALENDAR_ID) : CalendarApp.getDefaultCalendar();
  const fromCal = cal.getEvents(from, to).map(ev => ({ start: ev.getStartTime(), end: ev.getEndTime() }));
  // Db.all (not query): aggregates must never be cut off by pagination.
  const fromSheet = Db.all('Appointments')
    .filter(r => r.status === 'Booked' || r.status === 'Confirmed')
    .map(r => ({ start: new Date(r.start), end: new Date(r.end) }))
    .filter(b => b.start < to && b.end > from);
  return fromCal.concat(fromSheet);
}

/**
 * Collections dashboard (mockups/dashboards/dashboard-kpi.html, templates/frontend/App.html).
 * range: '7d' | '30d' | '90d' | 'mtd' (month to date). Days are counted in the project time zone.
 *   collected = Paid by paidAt in the period; collectedPrev = the same number of days before it
 *   due = unpaid, not yet past the due date; overdue = Overdue, or Due past its date (overdueCount = customers)
 *   goal = Script Property SETTING_MONTHLY_GOAL (null when not set); goalDone = collected this calendar month
 * x holds one ISO timestamp per day at 12:00 project time, so every browser time zone shows the right date.
 */
function dashboardKpis_(range) {
  const DAY = 86400000;
  const RANGES = { '7d': 7, '30d': 30, '90d': 90 };
  const round = (n) => Math.round(n * 100) / 100;
  const dayKey = (d) => formatDate_(d, 'yyyy-MM-dd');
  const today = parseDateInput_(dayKey(new Date()));
  const days = range === 'mtd' ? Number(formatDate_(today, 'dd')) : (RANGES[range] || 30);
  const start = new Date(today.getTime() - (days - 1) * DAY);
  const prevStart = new Date(start.getTime() - days * DAY);
  const end = new Date(today.getTime() + DAY);
  const rows = Db.all('Payments');
  if (!rows.length) return { empty: true, days: days };

  const keysFrom = (from) => Array.from({ length: days }, (_, i) => dayKey(new Date(from.getTime() + i * DAY + DAY / 2)));
  const curKeys = keysFrom(start), prevKeys = keysFrom(prevStart);
  const paid = rows.filter(r => r.status === 'Paid' && r.paidAt).map(r => ({ r: r, at: new Date(r.paidAt), amount: Number(r.amount) || 0 }));
  const totalsByDay = (from, to) => {
    const m = {};
    paid.filter(p => p.at >= from && p.at < to).forEach(p => { const k = dayKey(p.at); m[k] = (m[k] || 0) + p.amount; });
    return m;
  };
  const cur = totalsByDay(start, end), prev = totalsByDay(prevStart, start);
  const collectedByDay = curKeys.map(k => round(cur[k] || 0));
  const previousByDay = prevKeys.map(k => round(prev[k] || 0));
  const sum = (list) => round(list.reduce((s, v) => s + v, 0));
  const amounts = (list) => list.map(r => Number(r.amount) || 0);

  const overdue = rows.filter(r => r.status === 'Overdue' || (r.status === 'Due' && r.dueDate && new Date(r.dueDate) < today));
  const due = rows.filter(r => r.status === 'Due' && overdue.indexOf(r) === -1);
  const monthStart = parseDateInput_(formatDate_(today, 'yyyy-MM') + '-01');
  const goal = Number(getSetting_('SETTING_MONTHLY_GOAL', '')) || null;

  const byPlan = {};
  paid.filter(p => p.at >= start && p.at < end).forEach(p => { const k = p.r.plan || 'Other'; byPlan[k] = (byPlan[k] || 0) + p.amount; });

  return {
    days: days,
    x: curKeys.map(k => parseDateInput_(k + 'T12:00').toISOString()),
    collectedByDay: collectedByDay,
    previousByDay: previousByDay,
    kpis: {
      collected: sum(collectedByDay), collectedPrev: sum(previousByDay),
      due: sum(amounts(due)), dueCount: due.length,
      overdue: sum(amounts(overdue)),
      overdueCount: Object.keys(overdue.reduce((o, r) => { o[String(r.customerId || r.customerEmail || r.customerName).toLowerCase()] = true; return o; }, {})).length,
      goal: goal, goalDone: sum(paid.filter(p => p.at >= monthStart && p.at < end).map(p => p.amount))
    },
    byPlan: Object.keys(byPlan).sort((a, b) => byPlan[b] - byPlan[a]).map(k => ({ plan: k, amount: round(byPlan[k]) })),
    recent: paid.slice().sort((a, b) => b.at - a.at).slice(0, 6).map(p => ({ name: p.r.customerName, plan: p.r.plan || '', amount: p.amount, method: p.r.method || '', at: p.at.toISOString() }))
  };
}
