/**
 * Accounts.gs — sign-in with a login ID and password, for people who should not
 * (or cannot) use a Google account: customers, field staff with personal email,
 * kiosks. Google sign-in stays the default and the safer choice when everyone has
 * a Google account (no passwords to store, Google's own 2-step verification).
 *
 * Turn it on: keep this file, then set the Script Property AUTH_MODE (or APP.AUTH_MODE
 * in Config.gs) to 'password' (only app accounts) or 'both' (Google or app account).
 * Deploy the web app as "Execute as: Me" with access "Anyone" or "Anyone, even
 * anonymous" (manifest webapp.access ANYONE / ANYONE_ANONYMOUS): people without a
 * Google account can only reach an anonymous deployment.
 *
 * Routes (api(action, payload, sessionToken) — the client sends the token for you):
 *   auth.config          none      { mode, appName, allowReset }
 *   auth.login           none      { login, password, remember } → { token, expiresAt, mustChange, user, pages }
 *   auth.me              none      { user | null, mode, pages }
 *   auth.logout          none      revokes the current session
 *   auth.changePassword  customer  { current, password } — keeps this session, ends the others
 *   auth.requestReset    none      { login } → { sent: true } whether or not the account exists
 *   auth.resetPassword   none      { login, code, password }
 *   accounts.setPassword admin     { email, password? , username? } → { tempPassword? } — user must change it
 *   accounts.unlock / accounts.revokeSessions / accounts.removePassword   admin  { email }
 * Trigger: pruneSessions (daily) deletes sessions that ended more than a day ago.
 *
 * How passwords are stored (tables Credentials and Sessions in Schemas.gs):
 *  - Apps Script has no bcrypt, scrypt or Argon2. This file builds PBKDF2-HMAC-SHA256
 *    (RFC 8018) on Utilities.computeHmacSha256Signature(Byte[], Byte[]). OWASP recommends
 *    600,000 iterations for PBKDF2-HMAC-SHA256; the kit default (ACCOUNTS.DEFAULT_ITERATIONS)
 *    is far lower because every iteration is a service call. Its real speed is NOT measured
 *    by the kit's tests (fakes): run measurePasswordHashing() in the editor and set the Script
 *    Property AUTH_PBKDF2_ITERATIONS as high as a sign-in can afford. Each hash stores its
 *    own count, so raising it later upgrades passwords at their next sign-in.
 *  - Pepper: the password is first HMAC'd with AUTH_PEPPER (a Script Property, generated on
 *    first use). Spreadsheet editors who are not script editors can read _Credentials but
 *    not the pepper. Changing or deleting AUTH_PEPPER invalidates every password.
 *  - Salts and session tokens come from Utilities.getUuid(), documented as
 *    java.util.UUID.randomUUID(); the docs do not promise cryptographic randomness
 *    (unverified). A token joins two UUIDs (244 random bits); only its SHA-256 is stored.
 *  - Sessions live in the page's sessionStorage ("Remember me": localStorage) inside the
 *    HtmlService iframe. Whether that storage is isolated per script is not documented
 *    (unverified) — keep sessions short and prefer Google sign-in for sensitive data.
 *  - 5 wrong passwords lock an account for 15 minutes (this also lets anyone who knows a
 *    login ID lock it out for 15 minutes — the usual trade-off).
 *  - Reset codes go by email (MailApp quota applies), are 8 digits, single use, valid 30
 *    minutes, 5 attempts. Set AUTH_ALLOW_RESET = 'false' to turn email reset off.
 *
 * Script Properties: AUTH_MODE, AUTH_PEPPER (auto), AUTH_PBKDF2_ITERATIONS, AUTH_ALLOW_RESET.
 * Needs: core backend, People.gs (Users). Optional: Messaging.gs (reset emails; else MailApp).
 */
const ACCOUNTS = {
  DEFAULT_ITERATIONS: 20000, // kit convention, below OWASP's 600,000 — measure and raise (see header)
  MIN_LENGTH: 15, // NIST SP 800-63-4 sec. 3.1.1.2: at least 15 characters for a password used without a second factor
  MAX_LENGTH: 128,
  MAX_FAILED: 5,
  LOCK_MINUTES: 15,
  SESSION_HOURS: 12,
  REMEMBER_DAYS: 14,
  RESET_MINUTES: 30,
  RESET_MAX_ATTEMPTS: 5,
  RESET_RESEND_SECONDS: 120,
  // A few very common long passwords: NIST SP 800-63-4 asks for a blocklist of common and compromised passwords (extend it).
  // Examples only: add a list of breached passwords for real protection.
  COMMON: ['passwordpassword', 'password1234567', 'password12345678', '123456789012345', '1234567890123456',
    'qwertyuiopasdfg', 'qwertyuiopasdfgh', '1q2w3e4r5t6y7u8i', 'iloveyouiloveyou', 'abcdefghijklmnop',
    'welcome123456789', 'changeme12345678', 'letmeinletmein12', 'administrator123'],
  TEMP_ALPHABET: 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789' // no 0/O, 1/l/I
};

const AccountsModule = {
  name: 'accounts',
  tables: ['Credentials', 'Sessions', 'Users'], // must exist in SCHEMAS (Schemas.gs)

  routes: {
    'auth.config': { role: 'none', handler: () => AccountsModule.config_() },
    'auth.login': { role: 'none', handler: (p) => AccountsModule.login_(p) },
    'auth.me': { role: 'none', handler: (p, ctx) => AccountsModule.me_(ctx) },
    'auth.logout': { role: 'none', handler: (p, ctx) => AccountsModule.logout_(ctx) },
    'auth.changePassword': { role: 'customer', handler: (p, ctx) => AccountsModule.changePassword_(p, ctx) },
    'auth.requestReset': { role: 'none', handler: (p) => AccountsModule.requestReset_(p) },
    'auth.resetPassword': { role: 'none', handler: (p) => AccountsModule.resetPassword_(p) },
    'accounts.setPassword': { role: 'admin', handler: (p) => AccountsModule.adminSetPassword_(p) },
    'accounts.unlock': { role: 'admin', handler: (p) => AccountsModule.unlock_(p.email) },
    'accounts.revokeSessions': { role: 'admin', handler: (p) => ({ revoked: AccountsModule.revokeSessions_(p.email) }) },
    'accounts.removePassword': { role: 'admin', handler: (p) => AccountsModule.removePassword_(p.email) }
  },

  triggers: [{ handler: 'pruneSessions', type: 'daily', atHour: 3 }],

  // ------------------------------------------------------------ routes

  config_: function () {
    return { mode: authMode_(), appName: appName_(), allowReset: this.resetAllowed_() };
  },

  /** Sign-in, reset and logout answer CONFIG while AUTH_MODE is 'google' (admins can still prepare passwords). */
  requireOn_: function () {
    if (authMode_() === 'google') throw new AppError('CONFIG', 'Password sign-in is off. An admin can turn it on with the Script Property AUTH_MODE.');
  },

  login_: function (p) {
    this.requireOn_();
    const login = this.loginId_(p.login);
    const password = String(p.password === undefined || p.password === null ? '' : p.password);
    if (!login || !password) {
      throw new AppError('VALIDATION', 'Enter your email (or username) and password.', { login: login ? undefined : 'Required.', password: password ? undefined : 'Required.' });
    }
    const wrong = () => new AppError('VALIDATION', 'Email or password is incorrect.', { password: 'Email or password is incorrect.' });
    const cred = this.findCredential_(login);
    const now = new Date();
    if (cred && cred.lockedUntil && new Date(cred.lockedUntil).getTime() > now.getTime()) {
      throw new AppError('RATE_LIMIT', 'Too many wrong passwords. Try again in ' + Math.ceil((new Date(cred.lockedUntil).getTime() - now.getTime()) / 60000) + ' minutes, or reset your password.');
    }
    // Hash outside the lock (it takes time) and also for unknown accounts, so a reply's timing
    // does not reveal whether an account exists.
    const okPassword = password.length <= ACCOUNTS.MAX_LENGTH && (cred ? this.verify_(password, cred) : (this.verify_(password, this.dummy_()), false));
    const user = cred ? Auth.users_()[cred.email] : null;
    if (!okPassword || !user || !user.active) {
      if (cred && okPassword === false) this.recordFailure_(cred.email);
      throw wrong();
    }
    const token = this.newToken_();
    const expiresAt = new Date(now.getTime() + (p.remember === true ? ACCOUNTS.REMEMBER_DAYS * 86400000 : ACCOUNTS.SESSION_HOURS * 3600000));
    const upgrade = Number(cred.iterations) < this.iterations_() ? this.hashNew_(password) : null; // raise old hashes to today's count
    Db.withLock_(() => {
      Db.create('Sessions', { id: this.sha256Hex_(token), email: cred.email, expiresAt: expiresAt });
      Db.setFields('Credentials', cred.email, Object.assign({ failedCount: 0, lockedUntil: null, lastLoginAt: now }, upgrade || {}));
    });
    Log.info('accounts', 'Signed in', { email: cred.email });
    const ctx = { email: cred.email, role: user.role };
    return {
      token: token,
      expiresAt: expiresAt.toISOString(),
      remember: p.remember === true,
      mustChange: cred.mustChange === true,
      user: this.userOut_(cred.email, user.role, cred.mustChange === true),
      pages: navPages_(ctx)
    };
  },

  me_: function (ctx) {
    const signedIn = !!(ctx && ctx.email && ctx.role !== 'none');
    return {
      mode: authMode_(),
      user: signedIn ? this.userOut_(ctx.email, ctx.role, ctx.mustChange === true, ctx.via) : null,
      pages: navPages_(signedIn ? ctx : { email: '', role: 'none' })
    };
  },

  logout_: function (ctx) {
    if (ctx && ctx.sessionId) this.endSessions_(s => s.id === ctx.sessionId);
    return { signedOut: true };
  },

  changePassword_: function (p, ctx) {
    const cred = this.findCredential_(ctx.email);
    if (!cred) throw new AppError('NOT_FOUND', 'This account signs in with Google; it has no app password.');
    if (!this.verify_(String(p.current || ''), cred)) throw new AppError('VALIDATION', 'Your current password is not correct.', { current: 'Not correct.' });
    this.checkPolicy_(p.password, cred.email, 'password');
    if (String(p.password) === String(p.current)) throw new AppError('VALIDATION', 'Choose a password you have not used here.', { password: 'Same as the current password.' });
    Db.withLock_(() => Db.setFields('Credentials', cred.email, Object.assign(this.hashNew_(p.password), { mustChange: false, failedCount: 0, lockedUntil: null })));
    const ended = this.endSessions_(s => s.email === cred.email && s.id !== ctx.sessionId);
    if (ctx.sessionId) CacheService.getScriptCache().remove('sess:' + ctx.sessionId); // mustChange is cached with the session
    Log.info('accounts', 'Password changed', { email: cred.email, otherSessionsEnded: ended });
    return { changed: true, otherSessionsEnded: ended };
  },

  requestReset_: function (p) {
    this.requireOn_();
    if (!this.resetAllowed_()) throw new AppError('CONFIG', 'Password reset by email is turned off. Ask an admin to set a new password for you.');
    const login = this.loginId_(p.login);
    if (!login) throw new AppError('VALIDATION', 'Enter your email or username.', { login: 'Required.' });
    // Same answer whether or not the account exists, and at most one email per login per 2 minutes.
    const cache = CacheService.getScriptCache();
    const key = 'reset:' + this.sha256Hex_(login).slice(0, 40);
    if (cache.get(key)) return { sent: true };
    cache.put(key, '1', ACCOUNTS.RESET_RESEND_SECONDS);
    const cred = this.findCredential_(login);
    const user = cred ? Auth.users_()[cred.email] : null;
    if (cred && user && user.active) {
      const code = this.newCode_();
      Db.withLock_(() => Db.setFields('Credentials', cred.email, {
        resetHash: this.sha256Hex_(cred.email + ':' + code), resetExpires: new Date(Date.now() + ACCOUNTS.RESET_MINUTES * 60000), resetAttempts: 0
      }));
      this.sendResetEmail_(cred.email, code);
    }
    return { sent: true };
  },

  resetPassword_: function (p) {
    this.requireOn_();
    const login = this.loginId_(p.login);
    const code = String(p.code || '').replace(/\s+/g, '');
    const invalid = () => new AppError('VALIDATION', 'That code is not valid or has expired. Ask for a new one.', { code: 'Not valid or expired.' });
    const cred = login ? this.findCredential_(login) : null;
    if (!cred || !cred.resetHash || !cred.resetExpires || new Date(cred.resetExpires).getTime() < Date.now() ||
        Number(cred.resetAttempts || 0) >= ACCOUNTS.RESET_MAX_ATTEMPTS || !/^\d{8}$/.test(code)) throw invalid();
    if (!safeEqual_(this.sha256Hex_(cred.email + ':' + code), cred.resetHash)) {
      Db.withLock_(() => Db.setFields('Credentials', cred.email, { resetAttempts: Number(cred.resetAttempts || 0) + 1 }));
      throw invalid();
    }
    this.checkPolicy_(p.password, cred.email, 'password');
    Db.withLock_(() => Db.setFields('Credentials', cred.email, Object.assign(this.hashNew_(p.password), {
      resetHash: '', resetExpires: null, resetAttempts: 0, mustChange: false, failedCount: 0, lockedUntil: null
    })));
    this.endSessions_(s => s.email === cred.email);
    Log.info('accounts', 'Password reset with an emailed code', { email: cred.email });
    return { reset: true };
  },

  /** Admin: set a password (or generate a temporary one, shown once). The user must change it at next sign-in. */
  adminSetPassword_: function (p) {
    const email = this.existingUser_(p.email);
    const changes = { mustChange: true, failedCount: 0, lockedUntil: null, resetHash: '', resetExpires: null };
    let temp = null;
    if (p.password) {
      this.checkPolicy_(p.password, email, 'password');
      Object.assign(changes, this.hashNew_(p.password));
    } else {
      temp = this.tempPassword_();
      Object.assign(changes, this.hashNew_(temp));
    }
    if (p.username !== undefined && p.username !== null && p.username !== '') {
      const u = Validate.value(SCHEMAS.Credentials.fields.username, String(p.username).trim().toLowerCase());
      if (u.error) throw new AppError('VALIDATION', u.error, { username: u.error });
      changes.username = u.value;
    }
    Db.withLock_(() => {
      if (this.findCredential_(email)) Db.setFields('Credentials', email, changes);
      else Db.create('Credentials', Object.assign({ email: email }, changes));
    });
    this.endSessions_(s => s.email === email);
    Log.info('accounts', 'Password set by an admin', { email: email, generated: !p.password });
    return { email: email, username: changes.username || (this.findCredential_(email) || {}).username || '', mustChange: true, tempPassword: temp };
  },

  unlock_: function (email) {
    const e = this.existingUser_(email);
    if (!this.findCredential_(e)) throw new AppError('NOT_FOUND', 'This user has no app password.');
    Db.withLock_(() => Db.setFields('Credentials', e, { failedCount: 0, lockedUntil: null }));
    return { email: e, locked: false };
  },

  revokeSessions_: function (email) {
    const e = String(email || '').trim().toLowerCase();
    return this.endSessions_(s => s.email === e);
  },

  removePassword_: function (email) {
    const e = this.existingUser_(email);
    if (!this.findCredential_(e)) throw new AppError('NOT_FOUND', 'This user has no app password.');
    if (authMode_() === 'password') {
      const users = Auth.users_();
      const adminsWithPassword = Db.all('Credentials').filter(c => users[c.email] && users[c.email].active && users[c.email].role === 'admin');
      if (users[e] && users[e].role === 'admin' && adminsWithPassword.length <= 1) {
        throw new AppError('CONFLICT', 'This is the last admin who can sign in with a password. Add another first.');
      }
    }
    Db.withLock_(() => Db.remove('Credentials', e));
    const ended = this.endSessions_(s => s.email === e);
    return { email: e, removed: true, sessionsEnded: ended };
  },

  // ------------------------------------------------------------ used by Auth.gs and People.gs

  /**
   * The session for a token, or null when it is unknown, expired or revoked.
   * Cached for up to 5 minutes; revoking clears the cache entry.
   * @return {{id:string, email:string, mustChange:boolean}|null}
   */
  session_: function (token) {
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null;
    const id = this.sha256Hex_(token);
    const cache = CacheService.getScriptCache();
    const now = Date.now();
    const hit = safeJsonParse_(cache.get('sess:' + id) || '', null);
    if (hit) return hit.exp > now ? { id: id, email: hit.email, mustChange: hit.mustChange === true } : null;
    const s = Db.get('Sessions', id);
    if (!s || s.revokedAt || !s.expiresAt) return null;
    const exp = new Date(s.expiresAt).getTime();
    if (!(exp > now)) return null;
    const email = String(s.email).toLowerCase();
    const cred = this.findCredential_(email);
    if (!cred) return null; // password removed since this session started
    const out = { id: id, email: email, mustChange: cred.mustChange === true };
    cache.put('sess:' + id, JSON.stringify({ email: email, exp: exp, mustChange: out.mustChange }), Math.max(1, Math.min(300, Math.floor((exp - now) / 1000))));
    return out;
  },

  /** { email: { hasPassword, username, locked, mustChange, lastLoginAt } } for the Users screen. */
  summary_: function () {
    const now = Date.now();
    const out = {};
    Db.all('Credentials').forEach(c => {
      out[String(c.email).toLowerCase()] = {
        hasPassword: !!c.hash, username: c.username || '', mustChange: c.mustChange === true,
        locked: !!(c.lockedUntil && new Date(c.lockedUntil).getTime() > now), lastLoginAt: c.lastLoginAt || null
      };
    });
    return out;
  },

  // ------------------------------------------------------------ hashing

  /** PBKDF2-HMAC-SHA256 with one 32-byte block (RFC 8018 section 5.2). Byte arrays in, Byte array out. */
  pbkdf2Bytes_: function (passwordBytes, saltBytes, iterations) {
    let u = Utilities.computeHmacSha256Signature(saltBytes.concat([0, 0, 0, 1]), passwordBytes);
    const t = u.slice();
    for (let i = 1; i < iterations; i++) {
      u = Utilities.computeHmacSha256Signature(u, passwordBytes);
      for (let j = 0; j < t.length; j++) t[j] ^= u[j]; // signed bytes stay within -128..127 under XOR
    }
    return t;
  },

  hash_: function (password, saltHex, iterations) {
    const peppered = Utilities.computeHmacSha256Signature(String(password), this.pepper_());
    return bytesToHex_(this.pbkdf2Bytes_(peppered, this.hexToBytes_(saltHex), iterations));
  },

  hashNew_: function (password) {
    const salt = this.randomHex_(1); // 128 bits (122 random)
    const iterations = this.iterations_();
    return { hash: this.hash_(password, salt, iterations), salt: salt, iterations: iterations, passwordSetAt: new Date() };
  },

  verify_: function (password, cred) {
    if (!cred || !cred.hash || !cred.salt) return false;
    const n = Math.max(1, Math.min(Number(cred.iterations) || this.iterations_(), 2000000));
    return safeEqual_(this.hash_(password, String(cred.salt), n), String(cred.hash));
  },

  dummy_: function () {
    return { hash: '0'.repeat(64), salt: '00000000000000000000000000000000', iterations: this.iterations_() };
  },

  iterations_: function () {
    const n = Number(getSetting_('AUTH_PBKDF2_ITERATIONS', '')) || ACCOUNTS.DEFAULT_ITERATIONS;
    return Math.max(1000, Math.min(Math.floor(n), 2000000));
  },

  pepper_: function () {
    const props = PropertiesService.getScriptProperties();
    let pepper = props.getProperty('AUTH_PEPPER');
    if (pepper) return pepper;
    return Db.withLock_(() => {
      pepper = props.getProperty('AUTH_PEPPER');
      if (!pepper) {
        pepper = this.randomHex_(2);
        props.setProperty('AUTH_PEPPER', pepper);
      }
      return pepper;
    });
  },

  // ------------------------------------------------------------ helpers

  checkPolicy_: function (password, email, field) {
    const pw = String(password === undefined || password === null ? '' : password);
    const fail = (msg) => { throw new AppError('VALIDATION', msg, { [field]: msg }); };
    if (pw.length < ACCOUNTS.MIN_LENGTH) fail('Use at least ' + ACCOUNTS.MIN_LENGTH + ' characters.');
    if (pw.length > ACCOUNTS.MAX_LENGTH) fail('Use at most ' + ACCOUNTS.MAX_LENGTH + ' characters.');
    if (/^(.)\1+$/.test(pw)) fail('Do not repeat one character.');
    if (ACCOUNTS.COMMON.indexOf(pw.toLowerCase()) !== -1) fail('That password is too common.');
    const local = String(email || '').split('@')[0].toLowerCase();
    if (local.length >= 4 && pw.toLowerCase().indexOf(local) !== -1) fail('Do not use your email name in the password.');
  },

  loginId_: function (v) {
    return String(v === undefined || v === null ? '' : v).trim().toLowerCase().slice(0, 254);
  },

  findCredential_: function (login) {
    const id = this.loginId_(login);
    if (!id) return null;
    const byEmail = id.indexOf('@') !== -1;
    return Db.all('Credentials').filter(c => (byEmail ? String(c.email).toLowerCase() : String(c.username || '').toLowerCase()) === id)[0] || null;
  },

  existingUser_: function (email) {
    const e = String(email || '').trim().toLowerCase();
    if (!e || !Db.get('Users', e)) throw new AppError('NOT_FOUND', 'Add this person on the Users screen first.');
    return e;
  },

  recordFailure_: function (email) {
    Db.withLock_(() => {
      const cred = this.findCredential_(email);
      if (!cred) return;
      const failed = Number(cred.failedCount || 0) + 1;
      const changes = { failedCount: failed };
      if (failed >= ACCOUNTS.MAX_FAILED) {
        changes.failedCount = 0;
        changes.lockedUntil = new Date(Date.now() + ACCOUNTS.LOCK_MINUTES * 60000);
        Log.warn('accounts', 'Account locked after wrong passwords', { email: cred.email, minutes: ACCOUNTS.LOCK_MINUTES });
      }
      Db.setFields('Credentials', cred.email, changes);
    });
  },

  /** Marks matching live sessions revoked and drops their cache entries; returns how many. */
  endSessions_: function (match) {
    const now = new Date();
    const ended = [];
    Db.updateWhere('Sessions', s => {
      if (s.revokedAt || !match(s)) return false;
      s.revokedAt = now;
      ended.push(s.id);
    });
    const cache = CacheService.getScriptCache();
    ended.forEach(id => cache.remove('sess:' + id));
    return ended.length;
  },

  userOut_: function (email, role, mustChange, via) {
    const u = Db.get('Users', email);
    return { email: email, name: (u && u.name) || '', role: role, mustChange: mustChange === true, via: via || 'password' };
  },

  resetAllowed_: function () {
    return String(getSetting_('AUTH_ALLOW_RESET', 'true')).toLowerCase() !== 'false';
  },

  sendResetEmail_: function (email, code) {
    const name = escapeHtml_(appName_());
    const html = '<p>Your ' + name + ' password reset code is:</p><p style="font-size:24px;letter-spacing:4px"><strong>' +
      escapeHtml_(code) + '</strong></p><p>It works once and expires in ' + ACCOUNTS.RESET_MINUTES +
      ' minutes. If you did not ask for it, ignore this email: your password has not changed.</p>';
    const subject = appName_() + ' password reset code';
    if (typeof Messaging !== 'undefined') Messaging.sendEmail(email, subject, html);
    else MailApp.sendEmail({ to: email, subject: subject, htmlBody: html, body: html.replace(/<[^>]+>/g, ' ') });
  },

  /** 64 hex characters from two UUIDs (the docs do not promise cryptographic randomness: see header). */
  newToken_: function () {
    return this.randomHex_(2);
  },

  randomHex_: function (uuids) {
    let s = '';
    for (let i = 0; i < uuids; i++) s += Utilities.getUuid().replace(/-/g, '').toLowerCase();
    return s;
  },

  /** 8 decimal digits, from UUID hex with rejection sampling (no modulo bias). */
  newCode_: function () {
    let digits = '';
    while (digits.length < 8) {
      const hex = Utilities.getUuid().replace(/-/g, '');
      for (let i = 0; i < hex.length && digits.length < 8; i++) {
        const v = parseInt(hex[i], 16);
        if (v < 10) digits += String(v);
      }
    }
    return digits;
  },

  /** 16 characters from TEMP_ALPHABET (no look-alike characters), rejection-sampled from UUID bytes. */
  tempPassword_: function () {
    const a = ACCOUNTS.TEMP_ALPHABET;
    const limit = Math.floor(256 / a.length) * a.length;
    let out = '';
    while (out.length < 16) {
      const bytes = this.hexToBytes_(Utilities.getUuid().replace(/-/g, '')).map(b => b & 0xff);
      for (let i = 0; i < bytes.length && out.length < 16; i++) if (bytes[i] < limit) out += a[bytes[i] % a.length];
    }
    return out;
  },

  sha256Hex_: function (s) {
    return bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s)));
  },

  hexToBytes_: function (hex) {
    const out = [];
    for (let i = 0; i + 1 < hex.length; i += 2) {
      const v = parseInt(hex.substr(i, 2), 16);
      out.push(v > 127 ? v - 256 : v); // Apps Script Byte[] values are signed
    }
    return out;
  }
};

/** Trigger (daily): deletes sessions that expired or were revoked more than a day ago. */
function pruneSessions() {
  const started = Date.now();
  try {
    const cutoff = Date.now() - 86400000;
    const old = Db.all('Sessions').filter(s => {
      const end = s.revokedAt ? new Date(s.revokedAt).getTime() : new Date(s.expiresAt).getTime();
      return end < cutoff;
    }).map(s => s.id);
    if (old.length) {
      for (let i = 0; i < old.length; i += 200) Db.bulkRemove('Sessions', old.slice(i, i + 200));
      Log.info('accounts', 'Pruned ' + old.length + ' old sessions');
    }
  } finally {
    Log.flush();
    usageAdd_('TRIGGER_MS', Date.now() - started);
  }
}

/**
 * Run from the editor once: times password hashing on Google's servers and logs an
 * iteration count for about one second per sign-in. Harmless (computes, stores nothing).
 */
function measurePasswordHashing() {
  const n = 2000;
  const t0 = Date.now();
  AccountsModule.pbkdf2Bytes_(AccountsModule.hexToBytes_('00112233445566778899aabbccddeeff'), AccountsModule.hexToBytes_('0011223344556677'), n);
  const ms = Math.max(1, Date.now() - t0);
  const perSecond = Math.floor(n * 1000 / ms);
  const msg = n + ' iterations took ' + ms + ' ms. For about 1 s per sign-in set the Script Property AUTH_PBKDF2_ITERATIONS to ' +
    Math.max(1000, Math.round(perSecond / 1000) * 1000) + ' (current: ' + AccountsModule.iterations_() + '; OWASP recommends 600,000 for PBKDF2-HMAC-SHA256).';
  console.log(msg);
  return msg;
}
