/**
 * Events.gs — Event management, registration, ticket generation, and check-in scanner.
 *
 * Routes:
 *   events.create    editor  { title, eventDate, capacity, location?, description? } → event
 *   events.register  viewer  { eventId, name, email, phone? } → attendee with ticketCode
 *   events.checkIn   editor  { ticketCode } → { attendee, event, message }
 *   events.stats     viewer  { eventId } → { capacity, registered, checkedIn, percentCheckedIn }
 *
 * Tables: Events, EventAttendees (Schemas.gs).
 */
const EventsModule = {
  name: 'events',
  tables: ['Events', 'EventAttendees'],

  routes: {
    'events.create': { role: 'editor', handler: (p, ctx) => EventsModule.create_(p, ctx) },
    'events.createEvent': { role: 'editor', handler: (p, ctx) => EventsModule.create_(p, ctx) },
    'events.register': { role: 'viewer', handler: (p, ctx) => EventsModule.register_(p, ctx) },
    'events.checkIn': { role: 'editor', handler: (p, ctx) => EventsModule.checkIn_(p, ctx) },
    'events.stats': { role: 'viewer', handler: (p, ctx) => EventsModule.stats_(p, ctx) }
  },

  create_: function (p, ctx) {
    const title = Validate.value({ type: 'string', required: true, max: 200 }, p.title);
    const capacity = Number(p.capacity);
    if (title.error || !capacity || capacity <= 0) {
      throw new AppError('VALIDATION', 'Title and valid positive capacity are required.', {
        title: title.error,
        capacity: !capacity || capacity <= 0 ? 'Capacity must be greater than 0.' : null
      });
    }

    return Db.withLock_(() => {
      return Db.create('Events', {
        title: title.value,
        description: p.description ? String(p.description).slice(0, 2000) : '',
        location: p.location ? String(p.location).slice(0, 200) : 'Main Hall',
        eventDate: p.eventDate || (new Date()).toISOString(),
        capacity: capacity,
        registeredCount: 0,
        status: 'Open'
      }, ctx);
    });
  },

  register_: function (p, ctx) {
    const name = Validate.value({ type: 'string', required: true, max: 120 }, p.name);
    const email = Validate.value({ type: 'email', required: true }, p.email);
    if (!p.eventId || name.error || email.error) {
      throw new AppError('VALIDATION', 'eventId, name and valid email are required.', {
        name: name.error,
        email: email.error
      });
    }

    return Db.withLock_(() => {
      const event = Db.get('Events', p.eventId, ctx);
      if (!event) throw new AppError('NOT_FOUND', 'Event not found.');
      if (event.status === 'Cancelled' || event.status === 'Completed') {
        throw new AppError('CONFLICT', 'Event is ' + event.status + '.');
      }

      const regCount = Number(event.registeredCount || 0);
      const cap = Number(event.capacity || 0);
      if (regCount >= cap) {
        Db.setFields('Events', event.id, { status: 'Sold Out' });
        throw new AppError('CONFLICT', 'Event is sold out.');
      }

      // Generate unique ticket code
      const randHex = Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + Math.floor(1000 + Math.random() * 9000);
      const ticketCode = 'EVT-' + randHex;

      // Trusted write: events.register (viewer) is the permission; EventAttendees itself is editor-only.
      const attendee = Db.create('EventAttendees', {
        eventId: event.id,
        ticketCode: ticketCode,
        name: name.value,
        email: email.value,
        phone: p.phone ? String(p.phone) : null,
        checkedIn: false
      });

      const nextCount = regCount + 1;
      Db.setFields('Events', event.id, {
        registeredCount: nextCount,
        status: nextCount >= cap ? 'Sold Out' : 'Open'
      });

      return attendee;
    });
  },

  checkIn_: function (p, ctx) {
    const code = String(p.ticketCode || '').trim().toUpperCase(); // codes are issued in upper case; people type them any way
    if (!code) throw new AppError('VALIDATION', 'Ticket code is required.', { ticketCode: 'Enter or scan a ticket code.' });

    return Db.withLock_(() => {
      const attendeeQuery = Db.query('EventAttendees', { filters: { ticketCode: code } }, ctx);
      const attendee = (attendeeQuery.rows || [])[0];
      if (!attendee) throw new AppError('NOT_FOUND', 'Invalid ticket code: ' + code);

      if (attendee.checkedIn) {
        return {
          success: false,
          alreadyCheckedIn: true,
          attendee: attendee,
          message: 'Attendee ' + attendee.name + ' was already checked in at ' + attendee.checkedInAt
        };
      }

      const updated = Db.setFields('EventAttendees', attendee.id, {
        checkedIn: true,
        checkedInAt: new Date().toISOString()
      });

      return {
        success: true,
        alreadyCheckedIn: false,
        attendee: updated,
        message: 'Welcome ' + updated.name + '! Check-in successful.'
      };
    });
  },

  stats_: function (p, ctx) {
    if (!p.eventId) throw new AppError('VALIDATION', 'eventId is required.');

    const event = Db.get('Events', p.eventId, ctx);
    if (!event) throw new AppError('NOT_FOUND', 'Event not found.');

    const attendees = Db.query('EventAttendees', { filters: { eventId: p.eventId }, pageSize: 500 }, ctx);
    const rows = attendees.rows || [];
    const checkedInCount = rows.filter(a => a.checkedIn).length;
    const regCount = Number(event.registeredCount || rows.length);
    const capacity = Number(event.capacity || 0);

    return {
      eventId: event.id,
      title: event.title,
      capacity: capacity,
      registered: regCount,
      checkedIn: checkedInCount,
      percentCheckedIn: regCount > 0 ? Math.round((checkedInCount / regCount) * 100) : 0
    };
  }
};
