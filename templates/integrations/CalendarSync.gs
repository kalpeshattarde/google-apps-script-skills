/**
 * CalendarSync.gs — Google Calendar integration, event scheduling, and conflict detection.
 *
 * Capabilities:
 *  - scheduleEvent(title, startTime, endTime, attendees, opts): schedules meeting with conflict checks.
 *  - checkConflicts(startTime, endTime): checks if a time slot has existing calendar events.
 *  - cancelEvent(eventId): deletes calendar event.
 */

const CalendarSync = {
  /**
   * Schedules a Google Calendar event with guest invites and conflict detection.
   *
   * @param {string} title event title
   * @param {Date|string} startTime start time
   * @param {Date|string} endTime end time
   * @param {Array<string>} attendees guest email list
   * @param {{description?: string, location?: string, allowConflicts?: boolean}} opts
   * @return {{eventId: string, title: string, startTime: string, endTime: string, attendees: Array<string>}}
   */
  scheduleEvent: function (title, startTime, endTime, attendees, opts) {
    if (typeof CalendarApp === 'undefined') {
      throw new AppError('CONFIG', 'CalendarApp service is not available.');
    }

    const o = opts || {};
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) {
      throw new AppError('VALIDATION', 'Valid start and end times are required.');
    }

    const cal = CalendarApp.getDefaultCalendar();
    if (!cal) throw new AppError('CONFIG', 'Default calendar not found.');

    // Check for scheduling conflicts unless explicitly permitted
    if (!o.allowConflicts) {
      const existing = cal.getEvents(start, end);
      if (existing && existing.length > 0) {
        throw new AppError('CONFLICT', 'Calendar conflict: ' + existing.length + ' event(s) already scheduled during this time slot.');
      }
    }

    const guests = Array.isArray(attendees) ? attendees.filter(Boolean).join(',') : (attendees || '');
    const event = cal.createEvent(String(title), start, end, {
      guests: guests,
      description: o.description ? String(o.description).slice(0, 2000) : '',
      location: o.location ? String(o.location).slice(0, 200) : ''
    });

    return {
      eventId: event.getId(),
      title: title,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      attendees: Array.isArray(attendees) ? attendees : [attendees].filter(Boolean),
      location: o.location || ''
    };
  },

  /**
   * Checks whether a time window has any conflicting events.
   *
   * @param {Date|string} startTime
   * @param {Date|string} endTime
   * @return {{hasConflict: boolean, count: number, events: Array<string>}}
   */
  checkConflicts: function (startTime, endTime) {
    if (typeof CalendarApp === 'undefined') throw new AppError('CONFIG', 'CalendarApp is not available.');
    const start = new Date(startTime);
    const end = new Date(endTime);
    const cal = CalendarApp.getDefaultCalendar();
    const events = cal.getEvents(start, end);

    return {
      hasConflict: events.length > 0,
      count: events.length,
      events: events.map(e => e.getTitle())
    };
  },

  /**
   * Cancels/deletes an existing calendar event.
   *
   * @param {string} eventId
   * @return {{success: boolean, message: string}}
   */
  cancelEvent: function (eventId) {
    if (typeof CalendarApp === 'undefined') throw new AppError('CONFIG', 'CalendarApp is not available.');
    const cal = CalendarApp.getDefaultCalendar();
    const event = cal.getEventById(eventId);
    if (!event) throw new AppError('NOT_FOUND', 'Calendar event not found.');

    event.deleteEvent();
    return { success: true, message: 'Event successfully cancelled.' };
  }
};

