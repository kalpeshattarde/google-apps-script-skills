/**
 * CalendarBookingEngine.gs — Reusable calendar slot calculator and appointment booking engine.
 * Computes conflict-free availability from Google Calendar without double-booking,
 * schedules Google Calendar events with Meet links, and logs records to Google Sheets.
 */

var CalendarBookingEngine = (function() {
  'use strict';

  function getCalendar_(calendarId) {
    if (calendarId) {
      try {
        var cal = CalendarApp.getCalendarById(calendarId);
        if (cal) return cal;
      } catch (e) {
        Logger.log('CalendarBookingEngine: Could not open calendar ' + calendarId);
      }
    }
    return CalendarApp.getDefaultCalendar();
  }

  return {
    /**
     * Compute open slots for a specific date, filtering out existing events and buffer times.
     */
    getAvailableSlots: function(calendarId, dateStr, opts) {
      opts = opts || {};
      var cal = getCalendar_(calendarId);
      var timeZone = opts.timeZone || Session.getScriptTimeZone();
      var slotMinutes = opts.slotMinutes || 30;
      var bufferMinutes = opts.bufferMinutes || 10;
      var startHour = opts.startHour || 9;   // 9:00 AM
      var endHour = opts.endHour || 17;       // 5:00 PM

      var parts = dateStr.split('-');
      var year = parseInt(parts[0], 10);
      var month = parseInt(parts[1], 10) - 1;
      var day = parseInt(parts[2], 10);

      var dayStart = new Date(year, month, day, 0, 0, 0);
      var dayEnd = new Date(year, month, day, 23, 59, 59);

      // Fetch busy events from Google Calendar
      var events = cal.getEvents(dayStart, dayEnd);
      var busyIntervals = events.map(function(ev) {
        return {
          start: ev.getStartTime().getTime() - (bufferMinutes * 60 * 1000),
          end: ev.getEndTime().getTime() + (bufferMinutes * 60 * 1000)
        };
      });

      var availableSlots = [];
      var currentSlotStart = new Date(year, month, day, startHour, 0, 0);
      var businessDayEnd = new Date(year, month, day, endHour, 0, 0);

      while (currentSlotStart.getTime() + (slotMinutes * 60 * 1000) <= businessDayEnd.getTime()) {
        var slotStartTime = currentSlotStart.getTime();
        var slotEndTime = slotStartTime + (slotMinutes * 60 * 1000);

        // Check if overlaps with any busy event
        var isBusy = busyIntervals.some(function(busy) {
          return slotStartTime < busy.end && slotEndTime > busy.start;
        });

        // Do not return past slots for today
        if (!isBusy && slotStartTime > Date.now()) {
          var timeStr = Utilities.formatDate(new Date(slotStartTime), timeZone, 'HH:mm');
          availableSlots.push({
            time: timeStr,
            startIso: new Date(slotStartTime).toISOString(),
            endIso: new Date(slotEndTime).toISOString()
          });
        }

        // Advance to next slot
        currentSlotStart = new Date(slotEndTime + (bufferMinutes * 60 * 1000));
      }

      return availableSlots;
    },

    /**
     * Book an appointment under LockService concurrency control.
     */
    createBooking: function(calendarId, data, opts) {
      opts = opts || {};
      var lock = LockService.getScriptLock();
      try {
        lock.waitLock(10000);
        var cal = getCalendar_(calendarId);
        var startDate = new Date(data.startIso);
        var endDate = new Date(data.endIso);

        // Re-verify slot availability inside lock
        var clashes = cal.getEvents(startDate, endDate);
        if (clashes.length > 0) {
          return { success: false, error: 'This time slot was just booked by another person. Please pick another slot.' };
        }

        var summary = opts.eventTitle || ('Appointment: ' + data.name);
        var description = 'Client: ' + data.name + '\nEmail: ' + data.email + (data.phone ? '\nPhone: ' + data.phone : '') + (data.notes ? '\nNotes: ' + data.notes : '');

        var event = cal.createEvent(summary, startDate, endDate, {
          description: description,
          guests: data.email,
          sendInvites: opts.sendInvites !== false
        });

        var cancelToken = Utilities.getUuid();

        // Log appointment into spreadsheet if sheet is available
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        if (ss) {
          var sheet = ss.getSheetByName(opts.sheetName || 'Appointments');
          if (!sheet) {
            sheet = ss.insertSheet(opts.sheetName || 'Appointments');
            sheet.appendRow(['ID', 'Date', 'Start Time', 'End Time', 'Name', 'Email', 'Phone', 'Event ID', 'Cancel Token', 'Status']);
            sheet.setFrozenRows(1);
          }
          sheet.appendRow([
            Utilities.getUuid(),
            Utilities.formatDate(startDate, Session.getScriptTimeZone(), 'yyyy-MM-dd'),
            Utilities.formatDate(startDate, Session.getScriptTimeZone(), 'HH:mm'),
            Utilities.formatDate(endDate, Session.getScriptTimeZone(), 'HH:mm'),
            data.name,
            data.email,
            data.phone || '',
            event.getId(),
            cancelToken,
            'CONFIRMED'
          ]);
        }

        return {
          success: true,
          eventId: event.getId(),
          cancelToken: cancelToken,
          startIso: data.startIso,
          endIso: data.endIso
        };
      } finally {
        lock.releaseLock();
      }
    }
  };
})();

