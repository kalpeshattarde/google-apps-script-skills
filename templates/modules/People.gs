/**
 * People.gs — users, roles and attendance for mockups/admin/user-management.html.
 *
 * Routes:
 *   users.list          admin   rows of _Users (lastSeen is not tracked → null)
 *   users.save          admin   add or change a user; never removes the last active admin
 *   permissions.matrix  admin   who may read/write/delete each table, from SCHEMAS[*].access
 *   attendance.today    viewer  every active staff member with today's check-in/out
 *   attendance.checkIn  viewer  check in the caller, server time, once per day
 *
 * Needs: core backend; SCHEMAS Users and Attendance (Schemas.gs).
 *
 * Role changes reach Auth.gs immediately on this server (Users.afterWrite clears
 * the role cache); other running executions can keep the old role for up to
 * AUTH_CACHE_SECONDS (5 minutes).
 * Adding a user here does not share the spreadsheet or the script with them.
 */
const PeopleModule = {
  name: 'people',
  tables: ['Users', 'Attendance'], // must exist in SCHEMAS (Schemas.gs)

  /** Roles that count as staff for attendance (lowest first). */
  STAFF_ROLES: ['viewer', 'editor', 'admin'],

  routes: {
    'users.list': { role: 'admin', handler: (p, ctx) => PeopleModule.listUsers_(ctx) },
    'users.save': { role: 'admin', handler: (p, ctx) => PeopleModule.saveUser_(p, ctx) },
    'permissions.matrix': { role: 'admin', handler: () => PeopleModule.matrix_() },
    'attendance.today': { role: 'viewer', handler: () => PeopleModule.today_() },
    'attendance.checkIn': { role: 'viewer', handler: (p, ctx) => PeopleModule.checkIn_(ctx) }
  },

  listUsers_: function (ctx) {
    // App passwords (modules/Accounts.gs), when that module is part of the project.
    const accounts = typeof AccountsModule !== 'undefined' ? AccountsModule.summary_() : {};
    return Db.all('Users', ctx).map(u => this.userOut_(u, accounts[String(u.email).toLowerCase()]));
  },

  /** { email, name?, role, active, isNew } — isNew true = must not exist yet, false = must exist. */
  saveUser_: function (p, ctx) {
    const errors = {};
    const email = Validate.value({ type: 'email' }, p.email);
    if (email.error || !email.value) errors.email = 'Enter a valid email address.';
    if (APP.ROLES.indexOf(p.role) === -1) errors.role = 'Choose a role.';
    const name = Validate.value({ type: 'string', max: 120 }, p.name);
    if (name.error) errors.name = name.error;
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Please fix the highlighted fields.', errors);
    const active = p.active !== false && p.active !== 'false';

    return Db.withLock_(() => {
      const users = Db.all('Users'); // trusted read inside the lock
      const existing = users.filter(u => String(u.email).toLowerCase() === email.value)[0] || null;
      if (p.isNew === true && existing) throw new AppError('VALIDATION', 'User already exists.', { email: 'Already exists.' });
      if (p.isNew === false && !existing) throw new AppError('NOT_FOUND', 'User not found.');

      const activeAdmins = users.filter(u => u.role === 'admin' && u.active === true);
      const losesAdmin = existing && existing.role === 'admin' && existing.active === true && (p.role !== 'admin' || !active);
      if (losesAdmin && activeAdmins.length <= 1) throw new AppError('CONFLICT', 'You cannot remove the last active admin.');

      const changes = { role: p.role, active: active };
      if (p.name !== undefined) changes.name = name.value;
      const saved = existing ? Db.setFields('Users', existing.email, changes)
        : Db.create('Users', Object.assign({ email: email.value }, changes));
      Log.info('people', existing ? 'User updated' : 'User added', { email: email.value, role: p.role, active: active });
      // A deactivated person loses access at once, also in app sessions that are already open.
      if (!active && typeof AccountsModule !== 'undefined') AccountsModule.revokeSessions_(email.value);
      return this.userOut_(saved);
    });
  },

  /** Table permissions straight from SCHEMAS, so the screen can never disagree with what Db enforces. */
  matrix_: function () {
    return {
      roles: APP.ROLES.filter(r => r !== 'none'),
      tables: Object.keys(SCHEMAS).filter(n => !SCHEMAS[n].internal).map(n => {
        const a = SCHEMAS[n].access || {};
        const row = { table: n, read: a.read || 'admin', write: a.write || 'admin', delete: a.delete || 'admin' };
        if (a.ownRows) row.own = { role: a.ownRows.role, ops: (a.ownRows.ops || ['read']).slice() };
        return row;
      })
    };
  },

  /** Active staff with today's check-in times (script time zone). */
  today_: function () {
    const day = formatDate_(new Date(), 'yyyy-MM-dd');
    const rows = Db.all('Attendance').filter(r => r.date && formatDate_(new Date(r.date), 'yyyy-MM-dd') === day);
    return Db.all('Users')
      .filter(u => u.active === true && this.STAFF_ROLES.indexOf(u.role) !== -1)
      .map(u => {
        const a = rows.filter(r => String(r.email).toLowerCase() === String(u.email).toLowerCase())[0] || {};
        return { email: u.email, name: u.name || u.email, inAt: a.inAt || null, outAt: a.outAt || null };
      })
      .sort((x, y) => String(x.name).localeCompare(String(y.name)));
  },

  /** Check-in time comes from the server clock, never from the device. */
  checkIn_: function (ctx) {
    if (!ctx.email) throw new AppError('FORBIDDEN', 'Sign in with your Google account to check in.');
    const now = new Date();
    const day = formatDate_(now, 'yyyy-MM-dd');
    return Db.withLock_(() => {
      const mine = Db.all('Attendance').filter(r => String(r.email).toLowerCase() === ctx.email &&
        r.date && formatDate_(new Date(r.date), 'yyyy-MM-dd') === day)[0];
      if (mine && mine.inAt) throw new AppError('CONFLICT', 'Already checked in at ' + formatDate_(new Date(mine.inAt), 'h:mm a') + '.');
      const user = Db.all('Users').filter(u => String(u.email).toLowerCase() === ctx.email)[0];
      const rec = Db.create('Attendance', { email: ctx.email, name: (user && user.name) || '', date: day, inAt: now });
      return { email: rec.email, name: rec.name || rec.email, inAt: rec.inAt, outAt: null };
    });
  },

  /** `account` (Accounts.gs summary) adds the sign-in method; lastSeen = last password sign-in (Google sign-ins are not tracked). */
  userOut_: function (u, account) {
    const a = account || null;
    return {
      id: u.email, email: u.email, name: u.name || '', role: u.role, active: u.active === true,
      lastSeen: a ? a.lastLoginAt : null,
      account: a ? { hasPassword: a.hasPassword, username: a.username, locked: a.locked, mustChange: a.mustChange } : null
    };
  }
};
