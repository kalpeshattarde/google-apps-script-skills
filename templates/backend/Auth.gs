/**
 * Auth.gs — who is calling, and what may they do?
 *
 * Identity in Apps Script depends on the deployment (verified against the
 * Session reference, 2026-10-17):
 *  - Bound sidebars/dialogs and "Execute as: User accessing" web apps:
 *    Session.getActiveUser().getEmail() is the real user.
 *  - "Execute as: Me" web apps: the email is blank for most visitors unless
 *    they are in the same Google Workspace domain as the owner. Blank email
 *    = role 'none' here. If you need identity for outside users, deploy as
 *    "User accessing" or add your own sign-in (see skills/gas-auth-security).
 *  - Simple triggers and custom functions: never available.
 *
 * Roles are rows in the _Users sheet: email | role | active.
 * The role list and order come from APP.ROLES (lowest → highest).
 */
const AUTH_CACHE_KEY = 'auth:users:v1';
const AUTH_CACHE_SECONDS = 300;

const Auth = {
  /**
   * Who is calling. With password sign-in (modules/Accounts.gs, AUTH_MODE 'password' or
   * 'both') a valid session token from api()'s third argument identifies the user; in
   * 'password' mode the Google account is ignored. Roles always come from _Users.
   * @param {string=} sessionToken
   * @return {{email:string, role:string, via:string, sessionId:string=, mustChange:boolean=, sessionEnded:boolean=}}
   */
  context: function (sessionToken) {
    const mode = authMode_(); // 'google' unless Accounts.gs is in the project
    if (mode !== 'google' && sessionToken) {
      const s = AccountsModule.session_(String(sessionToken));
      if (s) return { email: s.email, role: this.roleFor(s.email), via: 'password', sessionId: s.id, mustChange: s.mustChange };
      if (mode === 'password') return { email: '', role: 'none', via: '', sessionEnded: true };
      const g = this.email_(); // 'both': an ended app session falls back to the Google account
      return { email: g, role: this.roleFor(g), via: g ? 'google' : '', sessionEnded: this.roleFor(g) === 'none' };
    }
    const email = mode === 'password' ? '' : this.email_();
    return { email: email, role: this.roleFor(email), via: email ? 'google' : '' };
  },

  /**
   * Throws unless ctx.role is at least `role`: UNAUTHENTICATED when signing in would
   * help (password sign-in on, nobody or an ended session), otherwise FORBIDDEN.
   */
  require: function (ctx, role) {
    if (!this.atLeast(ctx.role, role || 'none')) {
      if (authMode_() !== 'google' && (ctx.sessionEnded || !ctx.email || ctx.role === 'none')) {
        throw new AppError('UNAUTHENTICATED', ctx.sessionEnded ? 'Your session has ended. Sign in again.' : 'Sign in to continue.');
      }
      throw new AppError('FORBIDDEN', ctx.email ? 'Your account does not have access to this action.' : 'Sign in with an authorized Google account.');
    }
  },

  /**
   * True if `userRole` is at or above `requiredRole`. An unknown REQUIRED
   * role is a configuration error (fail closed); an unknown USER role ranks
   * below everything.
   */
  atLeast: function (userRole, requiredRole) {
    const needed = APP.ROLES.indexOf(requiredRole);
    if (needed === -1) throw new AppError('CONFIG', 'Unknown role "' + requiredRole + '" in configuration.');
    return APP.ROLES.indexOf(userRole) >= needed;
  },

  roleFor: function (email) {
    if (!email) return 'none';
    const e = email.toLowerCase();
    if (APP.BOOTSTRAP_ADMINS.map(x => String(x).toLowerCase()).indexOf(e) !== -1) return 'admin';
    const users = this.users_();
    const u = users[e];
    return u && u.active ? u.role : APP.DEFAULT_ROLE;
  },

  /** Call after editing _Users so changes apply immediately. */
  invalidate: function () {
    CacheService.getScriptCache().remove(AUTH_CACHE_KEY);
  },

  email_: function () {
    try {
      return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    } catch (e) {
      return '';
    }
  },

  /** { email: { role, active } } from the _Users sheet, cached for 5 minutes. */
  users_: function () {
    const cache = CacheService.getScriptCache();
    const cached = cache.get(AUTH_CACHE_KEY);
    if (cached) { const parsed = safeJsonParse_(cached, null); if (parsed) return parsed; } // corrupt cache: rebuild from the sheet rather than throw on every request

    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(APP.USERS_SHEET);
    const map = {};
    if (sheet && sheet.getLastRow() > 1) {
      sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues().forEach(row => {
        const email = String(row[0] || '').trim().toLowerCase();
        const role = String(row[1] || '').trim().toLowerCase();
        if (!email || APP.ROLES.indexOf(role) === -1) return;
        map[email] = { role: role, active: row[2] === true || String(row[2]).toLowerCase() === 'true' };
      });
    }
    const json = JSON.stringify(map);
    if (json.length < 90000) cache.put(AUTH_CACHE_KEY, json, AUTH_CACHE_SECONDS); // cache values max 100 KB
    return map;
  }
};
