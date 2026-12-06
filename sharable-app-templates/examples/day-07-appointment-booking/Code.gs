/**
 * Appointment Booking & Slot Scheduling Hub (Day 7 Sharable Template)
 * Automated slot generation, buffer time protection, CalendarApp sync,
 * and LockService-guaranteed double-booking prevention.
 *
 * WHO CAN DO WHAT — checked on the server for every call:
 * - Clients (anyone who opens the web app, signed in or not): see services, staff names and free
 *   slots, book a free slot, and read or cancel THEIR booking with its booking number and the
 *   cancellation code they receive once.
 * - Staff: anyone running the script as themselves — the owner on the web app, or an editor of the
 *   spreadsheet in the in-sheet panel. Only they can list all bookings and run the setup.
 *   On a web app deployed "Execute as: Me", a visitor is a different person from the account the
 *   script runs as, and Google tells the script nothing (blank) for anonymous visitors.
 * All data functions end with "_" (private: not callable with google.script.run); the page uses api().
 *
 * Dates and times are wall-clock values in the script time zone (appsscript.json → timeZone).
 * The Bookings and Staff time columns are formatted as plain text at setup, so Sheets keeps "10:00"
 * and "2026-11-20" as typed; values that Sheets already turned into dates are read back by type.
 */

var BOOKING_HEADERS = ['id', 'serviceId', 'staffId', 'clientName', 'clientEmail', 'clientPhone', 'date', 'startTime', 'endTime', 'status', 'notes', 'cancellationToken', 'calendarEventId', 'createdAt'];
var COL = {}; BOOKING_HEADERS.forEach(function (h, i) { COL[h] = i; });

function onOpen(e) {
  SpreadsheetApp.getUi()
    .createMenu('📅 Appointment Hub')
    .addItem('Open Booking Portal', 'openAppPanel')
    .addItem('Operations Manual', 'openUserGuideModal')
    .addSeparator()
    .addItem('1-Click Master Auto-Setup', 'autoSetupAllAtOnce')
    .addToUi();
}

function doGet(e) {
  var page = e && e.parameter && e.parameter.page;
  if (page === 'setup' || page === 'manual') {
    return HtmlService.createHtmlOutputFromFile('usersetup')
      .setTitle('Appointment Hub Operations Manual')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  // HtmlService ignores a viewport tag inside the file; without this, phones get a 980 px layout.
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Appointment Booking Portal')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var raw = e && e.postData ? e.postData.contents : '';
    var data = raw ? JSON.parse(raw) : {};
    var res = api(String(data.action || ''), data.payload || {});
    return ContentService.createTextOutput(JSON.stringify(res))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function openAppPanel() {
  var html = HtmlService.createHtmlOutputFromFile('Index')
    .setWidth(1000)
    .setHeight(700)
    .setTitle('Appointment Booking Hub');
  SpreadsheetApp.getUi().showModalDialog(html, 'Appointment Booking Hub');
}

function openUserGuideModal() {
  var html = HtmlService.createHtmlOutputFromFile('usersetup')
    .setWidth(900)
    .setHeight(650)
    .setTitle('Appointment Hub Setup & Manual');
  SpreadsheetApp.getUi().showModalDialog(html, 'Appointment Hub Setup & Manual');
}

/**
 * Universal RPC Dispatcher for client calls (the page's only server entry point).
 */
function api(action, payload) {
  payload = payload || {};
  try {
    switch (action) {
      case 'services.list':
        return { status: 'success', data: getServicesList_() };
      case 'staff.list':
        return { status: 'success', data: getStaffList_().map(function (s) { return { id: s.id, name: s.name, role: s.role, workStart: s.workStart, workEnd: s.workEnd }; }) };
      case 'slots.available':
        return { status: 'success', data: getAvailableSlots_(payload.serviceId, payload.staffId, payload.date) };
      case 'booking.create':
        return bookAppointment_(payload);
      case 'booking.cancel':
        return cancelAppointment_(payload.bookingId, payload.cancellationToken, payload.reason);
      case 'booking.details':
        return getBookingDetails_(payload.bookingId, payload.cancellationToken);
      case 'booking.adminList':
        if (!isStaff_()) return { status: 'error', code: 'FORBIDDEN', message: 'Only staff can list bookings. Open the portal from the spreadsheet menu.' };
        return { status: 'success', data: getBookingsList_(payload.date) };
      default:
        return { status: 'error', message: 'Unknown action: ' + action };
    }
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

/**
 * Staff = someone running the script as themselves (the owner, or an editor in the in-sheet panel).
 * Anonymous visitors of an "Execute as me" web app have a blank active user; other visitors differ
 * from the effective user (the owner).
 */
function isStaff_() {
  var active = '', effective = '';
  try { active = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) { active = ''; }
  try { effective = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { effective = ''; }
  return !!active && active === effective;
}

/**
 * 1-Click Master Auto-Setup: Sets up sheets, pins script properties, and seeds sample services & staff.
 */
function autoSetupAllAtOnce() {
  if (!isStaff_()) return { status: 'error', code: 'FORBIDDEN', message: 'Run the setup from the spreadsheet menu.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = Session.getScriptTimeZone();
  var tomorrow = Utilities.formatDate(new Date(Date.now() + 86400000), tz, 'yyyy-MM-dd');
  var sheets = [
    {
      name: 'Services',
      headers: ['id', 'name', 'durationMinutes', 'bufferMinutes', 'pricePaise', 'description', 'color', 'active'],
      textColumns: [],
      rows: [
        ['SRV-01', 'Strategy & Architecture Consultation', 45, 15, 500000, 'Comprehensive system review, architecture roadmap, and scaling strategy.', '#2563eb', 'TRUE'],
        ['SRV-02', 'Performance & Security Audit', 60, 15, 750000, 'In-depth code audit, security vulnerability scan, and latency profiling.', '#059669', 'TRUE'],
        ['SRV-03', 'Quick Technical Advisory', 30, 10, 300000, 'Focused problem-solving session for blocking bugs and technical decisions.', '#7c3aed', 'TRUE']
      ]
    },
    {
      name: 'Staff',
      headers: ['id', 'name', 'email', 'role', 'workStart', 'workEnd', 'active'],
      textColumns: ['workStart', 'workEnd'],
      rows: [
        ['STF-01', 'Dr. Sarah Chen', 'sarah.chen@example.com', 'Principal Architect', '09:00', '17:00', 'TRUE'],
        ['STF-02', 'Alex Mercer', 'alex.mercer@example.com', 'Lead Systems Engineer', '10:00', '18:00', 'TRUE']
      ]
    },
    {
      name: 'Bookings',
      headers: BOOKING_HEADERS,
      textColumns: ['clientPhone', 'date', 'startTime', 'endTime', 'cancellationToken'],
      rows: [
        ['BK-SAMPLE-01', 'SRV-01', 'STF-01', 'Jane Doe (sample)', 'jane.doe@example.com', '+15550000001',
          tomorrow, '10:00', '10:45', 'confirmed', 'Sample booking', Utilities.getUuid().replace(/-/g, ''), '', new Date().toISOString()]
      ]
    },
    {
      name: 'Settings',
      headers: ['key', 'value', 'description'],
      textColumns: [],
      rows: [
        ['COMPANY_NAME', 'Apex Technical Advisors', 'Business title on booking portal'],
        ['CURRENCY', 'USD', 'Three-letter currency code'],
        ['TIME_ZONE', tz, 'Script time zone (appsscript.json); all dates and times use it'],
        ['CALENDAR_SYNC', 'TRUE', 'Add each confirmed booking to the owner\'s default calendar (no guests, no email)']
      ]
    }
  ];

  for (var i = 0; i < sheets.length; i++) {
    var spec = sheets[i];
    var sheet = ss.getSheetByName(spec.name);
    if (!sheet) {
      sheet = ss.insertSheet(spec.name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(spec.headers);
      var headerRange = sheet.getRange(1, 1, 1, spec.headers.length);
      headerRange.setFontWeight('bold');
      headerRange.setBackground('#f1f5f9');
      // Plain text (@) so Sheets keeps "10:00", "2026-11-20" and "+1555…" exactly as written.
      spec.textColumns.forEach(function (name) {
        sheet.getRange(2, spec.headers.indexOf(name) + 1, sheet.getMaxRows() - 1, 1).setNumberFormat('@');
      });
      if (spec.rows && spec.rows.length) {
        sheet.getRange(2, 1, spec.rows.length, spec.headers.length).setValues(spec.rows);
      }
    }
  }

  // Pin spreadsheet ID
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SPREADSHEET_ID', ss.getId());

  return { status: 'success', message: 'Appointment Hub setup completed successfully.' };
}

/**
 * Returns list of active services.
 */
function getServicesList_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Services');
  if (!sheet || sheet.getLastRow() < 2) return [];

  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
  var list = [];
  for (var i = 0; i < data.length; i++) {
    var r = data[i];
    if (String(r[7]).toUpperCase() === 'TRUE') {
      list.push({
        id: String(r[0]),
        name: String(r[1]),
        durationMinutes: Number(r[2]),
        bufferMinutes: Number(r[3]),
        pricePaise: Number(r[4]),
        description: String(r[5]),
        color: String(r[6])
      });
    }
  }
  return list;
}

/**
 * Returns list of active staff members (with emails; api() leaves the emails out for clients).
 */
function getStaffList_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Staff');
  if (!sheet || sheet.getLastRow() < 2) return [];

  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).getValues();
  var list = [];
  for (var i = 0; i < data.length; i++) {
    var r = data[i];
    if (String(r[6]).toUpperCase() === 'TRUE') {
      list.push({
        id: String(r[0]),
        name: String(r[1]),
        email: String(r[2]),
        role: String(r[3]),
        workStart: cellTime_(r[4]),
        workEnd: cellTime_(r[5])
      });
    }
  }
  return list;
}

/**
 * Free slots for a service, staff member and date. Unknown service or staff, a malformed or past
 * date → no slots (never someone else's calendar). Today's slots that already started are left out.
 */
function getAvailableSlots_(serviceId, staffId, dateStr) {
  var srv = getServicesList_().filter(function (s) { return s.id === serviceId; })[0];
  var stf = getStaffList_().filter(function (s) { return s.id === staffId; })[0];
  if (!srv || !stf || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return [];

  var tz = Session.getScriptTimeZone();
  var now = new Date();
  var today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  if (dateStr < today) return [];
  var earliest = dateStr === today ? BookingService.timeToMinutes(Utilities.formatDate(now, tz, 'HH:mm')) + 1 : 0;

  return BookingService.computeAvailableSlots({
    workStart: stf.workStart || '09:00',
    workEnd: stf.workEnd || '17:00',
    slotDuration: srv.durationMinutes || 30,
    bufferMinutes: srv.bufferMinutes || 0,
    busyIntervals: getBookingsForStaffDate_(stf.id, dateStr),
    earliestStartMinutes: earliest
  });
}

/**
 * Busy intervals (confirmed bookings) of a staff member on a date.
 */
function getBookingsForStaffDate_(staffId, dateStr) {
  return readBookingRows_().filter(function (b) {
    return b.staffId === staffId && b.date === dateStr && b.status.toLowerCase() !== 'cancelled';
  }).map(function (b) { return { start: b.startTime, end: b.endTime }; });
}

/**
 * Books a free slot. The requested start must be one of the free slots the server computes inside
 * the lock, so a crafted call cannot book outside working hours, in the past or over a booking.
 * The row is written first; the Calendar event is added after the lock (a failed row never leaves
 * an orphan event, and a slow Calendar call never holds the lock).
 */
function bookAppointment_(payload) {
  var p = payload || {};
  var clientName = clip_(p.clientName, 120);
  var clientEmail = clip_(p.clientEmail, 254).toLowerCase();
  if (!p.serviceId || !p.staffId || !p.date || !p.startTime) {
    return { status: 'error', message: 'Missing required booking details (service, staff, date, time).' };
  }
  if (!clientName || !clientEmail) {
    return { status: 'error', message: 'Client name and email address are required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clientEmail)) {
    return { status: 'error', message: 'Please enter a valid email address.' };
  }

  var lock = LockService.getScriptLock();
  var booking;
  lock.waitLock(10000);
  try {
    var free = getAvailableSlots_(p.serviceId, p.staffId, p.date);
    var slot = free.filter(function (s) { return s.start === String(p.startTime); })[0];
    if (!slot) {
      return { status: 'error', message: 'This time is no longer available. Please choose another slot.' };
    }
    var srv = getServicesList_().filter(function (s) { return s.id === p.serviceId; })[0];
    booking = {
      id: BookingService.generateBookingId(p.date),
      serviceId: p.serviceId,
      serviceName: srv.name,
      staffId: p.staffId,
      clientName: clientName,
      clientEmail: clientEmail,
      clientPhone: clip_(p.clientPhone, 30),
      date: p.date,
      startTime: slot.start,
      endTime: slot.end,
      notes: clip_(p.notes, 1000),
      cancellationToken: BookingService.generateCancellationToken()
    };
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Bookings');
    sheet.appendRow([
      booking.id,
      booking.serviceId,
      booking.staffId,
      sanitize_(booking.clientName),
      sanitize_(booking.clientEmail),
      sanitize_(booking.clientPhone),
      booking.date,
      booking.startTime,
      booking.endTime,
      'confirmed',
      sanitize_(booking.notes),
      booking.cancellationToken,
      '',
      new Date().toISOString()
    ]);
    SpreadsheetApp.flush();
  } catch (err) {
    return { status: 'error', message: 'Unable to reserve slot: ' + err.message };
  } finally {
    lock.releaseLock();
  }

  var calendarSynced = addCalendarEvent_(booking);
  return {
    status: 'success',
    message: 'Appointment confirmed.',
    calendarSynced: calendarSynced,
    booking: {
      id: booking.id,
      serviceName: booking.serviceName,
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      clientName: booking.clientName,
      clientEmail: booking.clientEmail,
      cancellationToken: booking.cancellationToken
    }
  };
}

/** Adds the booking to the owner's default calendar when CALENDAR_SYNC is TRUE; true when it worked. */
function addCalendarEvent_(b) {
  if (String(getSetting_('CALENDAR_SYNC', 'TRUE')).toUpperCase() !== 'TRUE') return false;
  var event = null;
  try {
    var tz = Session.getScriptTimeZone();
    var start = Utilities.parseDate(b.date + 'T' + b.startTime, tz, "yyyy-MM-dd'T'HH:mm");
    var end = Utilities.parseDate(b.date + 'T' + b.endTime, tz, "yyyy-MM-dd'T'HH:mm");
    event = CalendarApp.getDefaultCalendar().createEvent(b.serviceName + ' - ' + b.clientName, start, end, {
      description: 'Booking ID: ' + b.id + '\nClient: ' + b.clientName + ' (' + b.clientEmail + ')\nPhone: ' + (b.clientPhone || 'N/A') + '\nNotes: ' + (b.notes || 'None')
    });
    var found = findBookingRow_(b.id);
    if (!found) throw new Error('booking row missing');
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Bookings').getRange(found.rowIndex, COL.calendarEventId + 1).setValue(event.getId());
    return true;
  } catch (err) {
    // Keep the booking; remove an event we could not link to it so cancelling cannot miss it.
    if (event) { try { event.deleteEvent(); } catch (e) { /* already gone */ } }
    console.warn('Calendar sync failed for ' + b.id + ': ' + (err && err.message));
    return false;
  }
}

/**
 * Cancels a booking with its cancellation code. The row changes under the lock; the Calendar event
 * is removed after it.
 */
function cancelAppointment_(bookingId, cancellationToken, reason) {
  if (!bookingId || !cancellationToken) {
    return { status: 'error', message: 'Booking ID and cancellation code are required.' };
  }
  var lock = LockService.getScriptLock();
  var eventId = '';
  lock.waitLock(10000);
  try {
    var found = findBookingRow_(String(bookingId));
    if (!found || found.booking.cancellationToken !== String(cancellationToken)) {
      return { status: 'error', message: 'No booking matches that number and code.' };
    }
    if (found.booking.status.toLowerCase() === 'cancelled') {
      return { status: 'success', message: 'Booking ' + bookingId + ' was already cancelled.' };
    }
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Bookings');
    sheet.getRange(found.rowIndex, COL.status + 1).setValue('cancelled');
    if (reason) sheet.getRange(found.rowIndex, COL.notes + 1).setValue(sanitize_(clip_((found.booking.notes ? found.booking.notes + ' | ' : '') + 'Cancelled: ' + reason, 1000)));
    eventId = found.booking.calendarEventId;
  } finally {
    lock.releaseLock();
  }

  if (eventId) {
    try {
      var evt = CalendarApp.getDefaultCalendar().getEventById(eventId);
      if (evt) evt.deleteEvent();
    } catch (calErr) {
      console.warn('Calendar event not removed for ' + bookingId + ': ' + (calErr && calErr.message));
    }
  }
  return { status: 'success', message: 'Booking ' + bookingId + ' has been cancelled.' };
}

/**
 * Returns booking details for view/cancellation verification (number + code).
 */
function getBookingDetails_(bookingId, cancellationToken) {
  var found = bookingId ? findBookingRow_(String(bookingId)) : null;
  if (!found || !cancellationToken || found.booking.cancellationToken !== String(cancellationToken)) {
    return { status: 'error', message: 'No booking matches that number and code.' };
  }
  var b = found.booking;
  return {
    status: 'success',
    booking: { id: b.id, serviceId: b.serviceId, staffId: b.staffId, clientName: b.clientName, clientEmail: b.clientEmail, clientPhone: b.clientPhone, date: b.date, startTime: b.startTime, endTime: b.endTime, status: b.status, notes: b.notes }
  };
}

/**
 * Staff: list of bookings, optionally filtered by date (no cancellation codes).
 */
function getBookingsList_(filterDate) {
  return readBookingRows_().filter(function (b) { return !filterDate || b.date === filterDate; }).map(function (b) {
    return { id: b.id, serviceId: b.serviceId, staffId: b.staffId, clientName: b.clientName, clientEmail: b.clientEmail, clientPhone: b.clientPhone, date: b.date, startTime: b.startTime, endTime: b.endTime, status: b.status, notes: b.notes };
  });
}

// ------------------------------------------------------------- helpers

function readBookingRows_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Bookings');
  if (!sheet || sheet.getLastRow() < 2) return [];
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, BOOKING_HEADERS.length).getValues();
  return data.map(function (r) {
    return {
      id: String(r[COL.id]), serviceId: String(r[COL.serviceId]), staffId: String(r[COL.staffId]),
      clientName: String(r[COL.clientName]), clientEmail: String(r[COL.clientEmail]), clientPhone: String(r[COL.clientPhone]),
      date: cellDate_(r[COL.date]), startTime: cellTime_(r[COL.startTime]), endTime: cellTime_(r[COL.endTime]),
      status: String(r[COL.status]), notes: String(r[COL.notes]), cancellationToken: String(r[COL.cancellationToken]),
      calendarEventId: String(r[COL.calendarEventId] || '')
    };
  });
}

function findBookingRow_(bookingId) {
  var rows = readBookingRows_();
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === bookingId) return { booking: rows[i], rowIndex: i + 2 };
  }
  return null;
}

/** "2026-11-20" from a text cell, or from a date cell Sheets created from typed text. */
function cellDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  return String(v || '').trim();
}

/** "09:30" from a text cell, or from a time cell (Sheets returns a Date in the spreadsheet's zone). */
function cellTime_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'HH:mm');
  var m = /^(\d{1,2}):(\d{2})/.exec(String(v || '').trim());
  return m ? (m[1].length === 1 ? '0' + m[1] : m[1]) + ':' + m[2] : '';
}

function getSetting_(key, fallback) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Settings');
  if (!sheet || sheet.getLastRow() < 2) return fallback;
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (var i = 0; i < data.length; i++) if (String(data[i][0]) === key) return data[i][1];
  return fallback;
}

function clip_(v, max) {
  return String(v === null || v === undefined ? '' : v).trim().slice(0, max);
}

/** Text from the public form is stored as text: a leading = + - @ would make Sheets run a formula. */
function sanitize_(val) {
  var s = String(val === null || val === undefined ? '' : val);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
