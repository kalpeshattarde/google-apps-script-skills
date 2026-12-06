/**
 * Password Locker
 * AuthService.gs — Identity Verification, Enrollment, RBAC & Instant Revocation
 *
 * Strict Security Principles:
 *  - Enrolled Whitelist Only: No self-registration bypasses administrative verification.
 *  - First Administrator: setup enrolls the script owner as the first super admin, and only while the
 *    roster is empty. Further super admins are added in the app or from the spreadsheet menu.
 *  - Mixed Identity Support: Corporate Google accounts and enrolled personal Gmail accounts.
 *  - Instant Revocation: Every request re-reads the user record; suspension purges sessions (0ms latency).
 *  - Brute-Force Lockout: Failed attempts are tracked in CacheService so they persist across requests.
 *  - Admin Hierarchy: Department admins manage only members of their own department, never other admins.
 *  - Fail-Closed: Unauthenticated or forbidden requests throw immediately and log security alerts.
 */

var AuthService = (function() {

  var ROLES = {
    SUPER_ADMIN: 'SUPER_ADMIN',
    DEPT_ADMIN:  'DEPT_ADMIN',
    DEPT_MEMBER: 'DEPT_MEMBER',
    AUDITOR:     'AUDITOR',
    VIEWER:      'VIEWER'
  };

  var STATUSES = {
    ACTIVE:           'ACTIVE',
    SUSPENDED:        'SUSPENDED',
    INACTIVE:         'INACTIVE',
    PENDING_APPROVAL: 'PENDING_APPROVAL'
  };

  var LOCKOUT_THRESHOLD = 5;
  var LOCKOUT_MINUTES = 15;
  var DEFAULT_SESSION_HOURS = 12;
  var CACHE_MAX_SECONDS = 21600; // CacheService hard limit (6 hours)
  var MIN_PASSWORD_LENGTH = 8;
  var TIMING_SALT_HEX = '00000000000000000000000000000000';
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Node.js fallback for CacheService (unit tests only)
  var memoryCache = {};

  function hasCacheService_() {
    return typeof CacheService !== 'undefined';
  }

  function cacheGet_(key) {
    if (hasCacheService_()) {
      try { return CacheService.getScriptCache().get(key); } catch (e) { return null; }
    }
    var hit = memoryCache[key];
    if (!hit) return null;
    if (hit.expiresAt < Date.now()) {
      delete memoryCache[key];
      return null;
    }
    return hit.value;
  }

  function cachePut_(key, value, seconds) {
    var ttl = Math.max(1, Math.min(CACHE_MAX_SECONDS, Math.floor(seconds)));
    if (hasCacheService_()) {
      try { CacheService.getScriptCache().put(key, value, ttl); } catch (e) {}
      return;
    }
    memoryCache[key] = { value: value, expiresAt: Date.now() + ttl * 1000 };
  }

  function cacheRemove_(key) {
    if (hasCacheService_()) {
      try { CacheService.getScriptCache().remove(key); } catch (e) {}
      return;
    }
    delete memoryCache[key];
  }

  function publicUser_(u) {
    return {
      userId: u.userId,
      email: u.email,
      fullName: u.fullName,
      departmentId: u.departmentId,
      role: u.role,
      status: u.status
    };
  }

  function findUserByEmail_(email) {
    var clean = String(email || '').trim().toLowerCase();
    if (!clean) return null;
    var matches = Database.query('_Users', function(u) {
      return String(u.email || '').trim().toLowerCase() === clean;
    });
    return matches.length > 0 ? matches[0] : null;
  }

  function validatePassword_(password) {
    if (!password || String(password).length < MIN_PASSWORD_LENGTH) {
      throw new Error('WEAK_PASSWORD: Passwords must be at least ' + MIN_PASSWORD_LENGTH + ' characters long.');
    }
  }

  // deleteUser needs this; the copies in CredentialService/OfficeAppService are private to those files.
  function sameText_(a, b) {
    return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  }

  function validateEmail_(email) {
    if (!EMAIL_PATTERN.test(String(email || ''))) {
      throw new Error('INVALID_INPUT: "' + email + '" is not a valid email address.');
    }
  }

  function sessionHours_() {
    var hours = DEFAULT_SESSION_HOURS;
    try {
      hours = Number(SettingsService.getSettings().sessionTimeoutHours) || DEFAULT_SESSION_HOURS;
    } catch (e) {}
    return Math.max(1, Math.min(24, hours));
  }

  // --- Session Token Management ---

  function generateSessionToken_() {
    return CryptoService.bytesToHex(CryptoService.getRandomBytes(32));
  }

  function hashToken_(token) {
    return CryptoService.digestSha256Hex(token);
  }

  function createSession(user, userAgent) {
    if (user.status !== STATUSES.ACTIVE) {
      throw new Error('USER_INACTIVE: Cannot create a session for an inactive or suspended account.');
    }

    var token = generateSessionToken_();
    var tokenHash = hashToken_(token);
    var now = new Date();
    var hours = sessionHours_();
    var expiresAt = new Date(now.getTime() + hours * 3600 * 1000).toISOString();

    Database.insert('_Sessions', {
      tokenHash: tokenHash,
      userId: user.userId,
      email: user.email,
      expiresAt: expiresAt,
      ipAddress: 'web',
      userAgent: String(userAgent || '').substring(0, 150),
      createdAt: now.toISOString()
    });

    cachePut_('sess_' + tokenHash, JSON.stringify({ userId: user.userId, expiresAt: expiresAt }), hours * 3600);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'AUTH_LOGIN',
      entityType: 'AUTH',
      entityId: user.userId,
      entityTitle: user.fullName,
      status: 'SUCCESS',
      userAgent: userAgent,
      detailsDigest: 'Session created'
    });

    return {
      token: token,
      expiresAt: expiresAt,
      user: publicUser_(user)
    };
  }

  function validateSession(token) {
    if (!token || typeof token !== 'string') {
      throw new Error('UNAUTHENTICATED: Please sign in to continue.');
    }

    var tokenHash = hashToken_(token);
    var sessionRow = null;
    var rawCached = cacheGet_('sess_' + tokenHash);
    if (rawCached) {
      try { sessionRow = JSON.parse(rawCached); } catch (e) {}
    }
    if (!sessionRow) {
      sessionRow = Database.getById('_Sessions', 'tokenHash', tokenHash);
      if (!sessionRow) {
        throw new Error('UNAUTHENTICATED: Your session has ended. Please sign in again.');
      }
    }

    if (new Date(sessionRow.expiresAt).getTime() < Date.now()) {
      revokeSession(token);
      throw new Error('UNAUTHENTICATED: Your session has expired. Please sign in again.');
    }

    // Always re-verify user status from the database to enforce instant suspension
    var user = Database.getById('_Users', 'userId', sessionRow.userId);
    if (!user) {
      revokeSession(token);
      throw new Error('UNAUTHENTICATED: This account is no longer enrolled.');
    }

    if (user.status === STATUSES.SUSPENDED) {
      revokeSession(token);
      AuditService.log({
        userId: user.userId,
        userEmail: user.email,
        action: 'SECURITY_ALERT',
        entityType: 'AUTH',
        entityId: user.userId,
        status: 'DENIED',
        detailsDigest: 'Suspended user attempted authenticated API access.'
      });
      throw new Error('USER_SUSPENDED: Your account has been suspended by an administrator. Access is revoked.');
    }

    if (user.status !== STATUSES.ACTIVE) {
      revokeSession(token);
      throw new Error('USER_INACTIVE: Your account is currently inactive.');
    }

    return publicUser_(user);
  }

  function revokeSession(token) {
    if (!token) return false;
    var tokenHash = hashToken_(token);
    cacheRemove_('sess_' + tokenHash);
    Database.remove('_Sessions', 'tokenHash', tokenHash);
    return true;
  }

  function revokeAllUserSessions(userId, keepToken) {
    var keepHash = keepToken ? hashToken_(keepToken) : null;
    var sessions = Database.query('_Sessions', function(s) {
      return s.userId === userId && s.tokenHash !== keepHash;
    });
    if (sessions.length === 0) return 0;
    sessions.forEach(function(s) { cacheRemove_('sess_' + s.tokenHash); });
    return Database.removeWhere('_Sessions', function(s) {
      return s.userId === userId && s.tokenHash !== keepHash;
    });
  }

  function purgeExpiredSessions_() {
    var now = Date.now();
    return Database.removeWhere('_Sessions', function(s) {
      var exp = new Date(s.expiresAt).getTime();
      return !exp || exp < now;
    });
  }

  // --- Brute-Force Lockout (persists across requests via CacheService) ---

  function attemptsKey_(email) {
    return 'login_fail_' + CryptoService.digestSha256Hex(email).substring(0, 40);
  }

  function readAttempts_(key) {
    var raw = cacheGet_(key);
    if (!raw) return { count: 0, lockedUntil: 0 };
    try { return JSON.parse(raw); } catch (e) { return { count: 0, lockedUntil: 0 }; }
  }

  function recordFailure_(key) {
    var attempts = readAttempts_(key);
    attempts.count++;
    if (attempts.count >= LOCKOUT_THRESHOLD) {
      attempts.lockedUntil = Date.now() + LOCKOUT_MINUTES * 60000;
    }
    cachePut_(key, JSON.stringify(attempts), LOCKOUT_MINUTES * 60);
    return attempts;
  }

  // --- Login & Authentication Gateway ---

  function assertCanSignIn_(user) {
    if (user.status === STATUSES.SUSPENDED) {
      AuditService.log({
        userId: user.userId,
        userEmail: user.email,
        action: 'AUTH_FAILED',
        entityType: 'AUTH',
        status: 'DENIED',
        detailsDigest: 'Login rejected: account is suspended'
      });
      throw new Error('USER_SUSPENDED: Your account has been suspended. Contact an administrator at ' + SettingsService.organizationLabel() + '.');
    }
    if (user.status !== STATUSES.ACTIVE) {
      throw new Error('USER_INACTIVE: Your account is pending administrator approval or inactive.');
    }
  }

  function authenticateWithPassword(email, password, userAgent) {
    var cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('INVALID_INPUT: Email and password are required.');
    }

    var lockKey = attemptsKey_(cleanEmail);
    var attempts = readAttempts_(lockKey);
    if (attempts.lockedUntil && Date.now() < attempts.lockedUntil) {
      var remainingMin = Math.ceil((attempts.lockedUntil - Date.now()) / 60000);
      throw new Error('ACCOUNT_LOCKED: Too many failed sign-in attempts. Try again in ' + remainingMin + ' minute(s).');
    }

    var user = findUserByEmail_(cleanEmail);
    var stored = user ? String(user.passwordHash || '').trim() : '';
    var valid = !!user && !!stored && CryptoService.verifyPassword(String(password), stored);
    if (!user || !stored) {
      // Same work as a real check, so the response time does not reveal which emails are enrolled
      CryptoService.hashPassword(String(password), TIMING_SALT_HEX);
    }

    if (!valid) {
      var failed = recordFailure_(lockKey);
      AuditService.log({
        userId: user ? user.userId : 'ANONYMOUS',
        userEmail: cleanEmail,
        action: 'AUTH_FAILED',
        entityType: 'AUTH',
        status: 'DENIED',
        userAgent: userAgent,
        detailsDigest: (user ? 'Incorrect password' : 'Email not on the approved roster') + '. Failed attempt count: ' + failed.count
      });
      throw new Error('INVALID_CREDENTIALS: Email or password is incorrect.');
    }

    cacheRemove_(lockKey);
    assertCanSignIn_(user);

    var patch = { lastLoginAt: new Date().toISOString() };
    if (!CryptoService.isPasswordHash(stored)) {
      // Password was typed directly into the sheet: replace it with a salted hash now
      patch.passwordHash = CryptoService.hashPassword(String(password));
    }
    Database.update('_Users', 'userId', user.userId, patch);
    purgeExpiredSessions_();

    return createSession(user, userAgent);
  }

  function authenticateWithGoogle(userAgent) {
    var googleEmail = '';
    try {
      if (typeof Session !== 'undefined') googleEmail = Session.getActiveUser().getEmail();
    } catch (e) {}

    if (!googleEmail) {
      throw new Error('NO_GOOGLE_IDENTITY: Google did not share your account with this app. Sign in with your email and password instead.');
    }

    var user = findUserByEmail_(googleEmail);
    if (!user) {
      AuditService.log({
        userId: 'ANONYMOUS',
        userEmail: googleEmail,
        action: 'AUTH_FAILED',
        entityType: 'AUTH',
        status: 'DENIED',
        userAgent: userAgent,
        detailsDigest: 'Google identity is not on the approved roster'
      });
      throw new Error('NOT_ENROLLED: ' + googleEmail + ' is not on the approved roster for ' + SettingsService.organizationLabel() + '.');
    }

    assertCanSignIn_(user);
    Database.update('_Users', 'userId', user.userId, { lastLoginAt: new Date().toISOString() });
    purgeExpiredSessions_();
    return createSession(user, userAgent);
  }

  function changeOwnPassword(user, currentPassword, newPassword, sessionToken) {
    var record = Database.getById('_Users', 'userId', user.userId);
    if (!record) throw new Error('UNAUTHENTICATED: Account not found.');

    var stored = String(record.passwordHash || '').trim();
    if (stored && !CryptoService.verifyPassword(String(currentPassword || ''), stored)) {
      throw new Error('INVALID_CREDENTIALS: Your current password is incorrect.');
    }
    validatePassword_(newPassword);

    Database.update('_Users', 'userId', user.userId, {
      passwordHash: CryptoService.hashPassword(String(newPassword)),
      updatedAt: new Date().toISOString()
    });
    var revoked = revokeAllUserSessions(user.userId, sessionToken);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'USER_PASSWORD_CHANGED',
      entityType: 'USER',
      entityId: user.userId,
      entityTitle: record.fullName,
      status: 'SUCCESS',
      detailsDigest: 'Own sign-in secret changed. Other sessions signed out: ' + revoked
    });

    return { success: true, otherSessionsRevoked: revoked };
  }

  // --- Administration Helpers ---

  /**
   * Super admins manage everyone. Department admins manage only members/viewers of their own department.
   */
  function canAdministerUser_(admin, target) {
    if (!admin || !target) return false;
    if (admin.role === ROLES.SUPER_ADMIN) return true;
    if (admin.role !== ROLES.DEPT_ADMIN) return false;
    if (admin.departmentId !== target.departmentId) return false;
    return target.role === ROLES.DEPT_MEMBER || target.role === ROLES.VIEWER;
  }

  function assignableRoles_(admin) {
    if (admin.role === ROLES.SUPER_ADMIN) {
      return [ROLES.SUPER_ADMIN, ROLES.DEPT_ADMIN, ROLES.DEPT_MEMBER, ROLES.AUDITOR, ROLES.VIEWER];
    }
    if (admin.role === ROLES.DEPT_ADMIN) {
      return [ROLES.DEPT_MEMBER, ROLES.VIEWER];
    }
    return [];
  }

  function permissionsFor(user) {
    var isSuper = user.role === ROLES.SUPER_ADMIN;
    var isDeptAdmin = user.role === ROLES.DEPT_ADMIN;
    var isAuditor = user.role === ROLES.AUDITOR;
    var settings = SettingsService.getSettings();

    var canCreateCred = isSuper || isDeptAdmin || (user.role === ROLES.DEPT_MEMBER && settings.allowMemberCredentialCreation !== false);
    var canCreateApp = isSuper || isDeptAdmin || (user.role === ROLES.DEPT_MEMBER && settings.allowMemberAppCreation !== false);

    return {
      isSuperAdmin: isSuper,
      canViewVault: true,
      canRevealSecrets: !isAuditor,
      canCreateCredential: canCreateCred,
      canManageCredentials: isSuper || isDeptAdmin,
      canShareCredentials: isSuper || isDeptAdmin || (settings.allowMemberSharing !== false && user.role === ROLES.DEPT_MEMBER),
      canViewApps: true,
      canCreateApp: canCreateApp,
      canManageApps: isSuper || isDeptAdmin,
      canShareApps: isSuper || isDeptAdmin || (settings.allowMemberAppSharing !== false && user.role === ROLES.DEPT_MEMBER),
      canViewPeople: isSuper || isDeptAdmin || isAuditor,
      canManageUsers: isSuper || isDeptAdmin,
      canEnrollUsers: isSuper,
      canViewAudit: isSuper || isDeptAdmin || isAuditor,
      canManageDepartments: isSuper,
      canManageSettings: isSuper,
      canManageBackups: isSuper,
      canRunSelfTests: isSuper || isAuditor,
      assignableRoles: assignableRoles_(user)
    };
  }

  function getProfile(user) {
    var record = Database.getById('_Users', 'userId', user.userId) || {};
    var dept = Database.getById('_Departments', 'deptId', user.departmentId);
    var profile = publicUser_(user);
    profile.departmentName = dept ? dept.name : user.departmentId;
    profile.hasPassword = !!String(record.passwordHash || '').trim();
    profile.avatarUrl = record.avatarUrl || '';
    profile.lastLoginAt = record.lastLoginAt || '';
    return profile;
  }

  function updateOwnProfile(user, patch) {
    if (!user || !user.userId) {
      throw new Error('UNAUTHENTICATED: Invalid user context.');
    }
    var current = Database.getById('_Users', 'userId', user.userId);
    if (!current) {
      throw new Error('NOT_FOUND: User account not found.');
    }
    var p = patch || {};
    var updates = { updatedAt: new Date().toISOString() };

    if (p.fullName !== undefined) {
      var cleanName = String(p.fullName || '').trim();
      if (!cleanName) throw new Error('INVALID_INPUT: Full name cannot be empty.');
      updates.fullName = cleanName;
    }

    // The e-mail is the sign-in identity ("Continue with Google" matches on it), so only a Super
    // Admin changes it, through users.update (owner's decision, 2026-11-07).
    if (p.email !== undefined && String(p.email || '').trim().toLowerCase() !== String(current.email || '').toLowerCase()) {
      throw new Error('FORBIDDEN: Ask a Super Administrator to change your sign-in email.');
    }

    if (p.avatarUrl !== undefined) {
      var av = String(p.avatarUrl || '').trim();
      if (av) {
        if (av.indexOf('data:image/') === 0) {
          if (av.length > 70000) {
            throw new Error('INVALID_INPUT: Profile photo is too large (maximum 64 KB).');
          }
        } else if (!/^https:\/\//i.test(av)) {
          throw new Error('INVALID_INPUT: Profile photo must be an uploaded image or https link.');
        }
      }
      updates.avatarUrl = av;
    }

    Database.update('_Users', 'userId', user.userId, updates);
    var updated = Database.getById('_Users', 'userId', user.userId);

    AuditService.log({
      userId: user.userId,
      userEmail: current.email,
      action: 'USER_UPDATED',
      entityType: 'USER',
      entityId: user.userId,
      entityTitle: updated.fullName,
      status: 'SUCCESS',
      detailsDigest: 'User updated personal profile details' + (updates.email ? ' (new email: ' + updates.email + ')' : '')
    });

    return publicUser_(updated);
  }

  // --- User Administration ---

  function newUserRecord_(email, fullName, departmentId, role, passwordHash) {
    var now = new Date().toISOString();
    return {
      userId: 'USER-' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1000),
      email: email,
      fullName: fullName,
      departmentId: departmentId,
      role: role,
      status: STATUSES.ACTIVE,
      authMode: 'both',
      passwordHash: passwordHash || '',
      lastLoginAt: '',
      createdAt: now,
      updatedAt: now
    };
  }

  // "jane.doe@company.com" -> "Jane Doe"
  function nameFromEmail_(email) {
    var local = String(email || '').split('@')[0] || 'Administrator';
    return local.split(/[._-]+/).filter(Boolean).map(function(w) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ') || 'Administrator';
  }

  function firstActiveDepartmentId_() {
    var depts = Database.query('_Departments', function(d) {
      return d.isActive === true || String(d.isActive).toLowerCase() === 'true';
    }).sort(function(a, b) {
      return (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99);
    });
    return depts.length ? depts[0].deptId : '';
  }

  /**
   * Setup: enrolls the script owner as the first super admin, only while the roster is empty.
   * No password is stored; they sign in with Google, or set one from the spreadsheet menu.
   * The email always comes from the server (Session.getEffectiveUser), never from a visitor.
   */
  function bootstrapOwner(email, fullName) {
    var existing = Database.query('_Users');
    if (existing.length > 0) {
      return { enrolled: false, count: existing.length, reason: 'People are already enrolled.' };
    }
    var clean = String(email || '').trim().toLowerCase();
    if (!EMAIL_PATTERN.test(clean)) {
      return { enrolled: false, count: 0, reason: 'The script owner\'s email was not available. Add a super admin from the spreadsheet menu.' };
    }
    var deptId = firstActiveDepartmentId_();
    if (!deptId) {
      return { enrolled: false, count: 0, reason: 'No active department exists yet.' };
    }

    var record = newUserRecord_(clean, String(fullName || '').trim() || nameFromEmail_(clean), deptId, ROLES.SUPER_ADMIN, '');
    Database.insert('_Users', record);

    AuditService.log({
      userId: 'SYSTEM',
      userEmail: 'setup',
      action: 'USER_ENROLLED',
      entityType: 'USER',
      entityId: record.userId,
      entityTitle: record.fullName + ' (' + clean + ')',
      status: 'SUCCESS',
      detailsDigest: 'First super admin enrolled by setup (the script owner).'
    });

    return { enrolled: true, count: 1, userId: record.userId, email: clean };
  }

  /**
   * Spreadsheet menu only (the sheet owner): adds a super admin, or promotes and reactivates an
   * existing person. Their password is left unchanged.
   */
  function addSuperAdminFromSheet_(email, fullName, actorEmail) {
    var clean = String(email || '').trim().toLowerCase();
    validateEmail_(clean);
    var now = new Date().toISOString();
    var existing = findUserByEmail_(clean);
    var result;

    if (existing) {
      Database.update('_Users', 'userId', existing.userId, { role: ROLES.SUPER_ADMIN, status: STATUSES.ACTIVE, updatedAt: now });
      result = { created: false, userId: existing.userId, email: clean, fullName: existing.fullName, hasPassword: !!String(existing.passwordHash || '').trim() };
    } else {
      var deptId = firstActiveDepartmentId_();
      if (!deptId) throw new Error('INVALID_INPUT: Run setup first so at least one department exists.');
      var record = newUserRecord_(clean, String(fullName || '').trim() || nameFromEmail_(clean), deptId, ROLES.SUPER_ADMIN, '');
      Database.insert('_Users', record);
      result = { created: true, userId: record.userId, email: clean, fullName: record.fullName, hasPassword: false };
    }

    AuditService.log({
      userId: 'SHEET_OWNER',
      userEmail: actorEmail || 'spreadsheet-menu',
      action: result.created ? 'USER_ENROLLED' : 'USER_UPDATED',
      entityType: 'USER',
      entityId: result.userId,
      entityTitle: result.fullName + ' (' + clean + ')',
      status: 'SUCCESS',
      detailsDigest: (result.created ? 'Super admin added' : 'Made super admin and set active') + ' from the spreadsheet menu.'
    });

    return result;
  }

  function enrollUser(adminUser, input) {
    requireRole_(adminUser, [ROLES.SUPER_ADMIN]);

    if (!input || !input.email || !input.fullName || !input.departmentId) {
      throw new Error('INVALID_INPUT: Email, full name, and department are required for enrollment.');
    }

    var cleanEmail = String(input.email).trim().toLowerCase();
    validateEmail_(cleanEmail);
    if (findUserByEmail_(cleanEmail)) {
      throw new Error('DUPLICATE: ' + cleanEmail + ' is already enrolled.');
    }

    var dept = Database.getById('_Departments', 'deptId', input.departmentId);
    if (!dept) {
      throw new Error('INVALID_INPUT: Unknown department ' + input.departmentId + '.');
    }

    var role = input.role || ROLES.DEPT_MEMBER;
    if (!ROLES[role]) throw new Error('INVALID_INPUT: Unknown role ' + role + '.');

    var initialPassword = input.initialPassword ? String(input.initialPassword) : CryptoService.generateStrongPassword(16);
    validatePassword_(initialPassword);

    var record = newUserRecord_(cleanEmail, String(input.fullName).trim(), input.departmentId, role,
      CryptoService.hashPassword(initialPassword));
    var userId = record.userId;

    Database.insert('_Users', record);

    AuditService.log({
      userId: adminUser.userId,
      userEmail: adminUser.email,
      action: 'USER_ENROLLED',
      entityType: 'USER',
      entityId: userId,
      entityTitle: record.fullName + ' (' + cleanEmail + ')',
      status: 'SUCCESS',
      detailsDigest: 'Enrolled in ' + dept.name + ' with role ' + record.role
    });

    return {
      user: publicUser_(record),
      initialTemporaryPassword: initialPassword
    };
  }

  function updateUser(adminUser, targetUserId, patch) {
    var user = Database.getById('_Users', 'userId', targetUserId);
    if (!user) throw new Error('NOT_FOUND: User ' + targetUserId + ' not found.');

    var isSuper = adminUser.role === ROLES.SUPER_ADMIN;
    if (!canAdministerUser_(adminUser, user)) {
      throw new Error('FORBIDDEN: You do not have permission to change this account.');
    }

    var updateData = { updatedAt: new Date().toISOString() };
    var p = patch || {};

    if (p.fullName !== undefined && String(p.fullName).trim()) updateData.fullName = String(p.fullName).trim();

    if (p.email !== undefined && String(p.email).trim().toLowerCase() !== String(user.email).toLowerCase()) {
      if (!isSuper) throw new Error('FORBIDDEN: Only Super Administrators can change sign-in emails.');
      var newEmail = String(p.email).trim().toLowerCase();
      validateEmail_(newEmail);
      if (findUserByEmail_(newEmail)) throw new Error('DUPLICATE: ' + newEmail + ' is already enrolled.');
      updateData.email = newEmail;
    }

    if (p.departmentId !== undefined && p.departmentId && p.departmentId !== user.departmentId) {
      if (!isSuper) {
        throw new Error('FORBIDDEN: Only Super Administrators can move people between departments.');
      }
      var dept = Database.getById('_Departments', 'deptId', p.departmentId);
      if (!dept) throw new Error('INVALID_INPUT: Department ' + p.departmentId + ' does not exist.');
      updateData.departmentId = p.departmentId;
    }

    if (p.role !== undefined && p.role && p.role !== user.role) {
      if (!ROLES[p.role]) throw new Error('INVALID_INPUT: Unknown role ' + p.role + '.');
      if (user.userId === adminUser.userId) {
        throw new Error('FORBIDDEN: You cannot change your own role.');
      }
      if (assignableRoles_(adminUser).indexOf(p.role) === -1) {
        throw new Error('FORBIDDEN: You cannot assign the ' + p.role + ' role.');
      }
      updateData.role = p.role;
    }

    var passwordChanged = false;
    if (p.newPassword) {
      validatePassword_(p.newPassword);
      updateData.passwordHash = CryptoService.hashPassword(String(p.newPassword));
      passwordChanged = true;
    }

    var updated = Database.update('_Users', 'userId', targetUserId, updateData);
    if (passwordChanged) revokeAllUserSessions(targetUserId);

    AuditService.log({
      userId: adminUser.userId,
      userEmail: adminUser.email,
      action: 'USER_UPDATED',
      entityType: 'USER',
      entityId: targetUserId,
      entityTitle: user.fullName,
      status: 'SUCCESS',
      detailsDigest: 'Updated fields: ' + Object.keys(updateData).map(function(k) {
        return k === 'passwordHash' ? 'signInSecret' : k;
      }).join(', ')
    });

    return publicUser_(updated);
  }

  /**
   * Immediate user suspension:
   * Sets status to SUSPENDED and revokes ALL active sessions with 0ms latency.
   */
  function suspendUser(adminUser, targetUserId, reason) {
    var user = Database.getById('_Users', 'userId', targetUserId);
    if (!user) throw new Error('NOT_FOUND: User ' + targetUserId + ' not found.');

    if (user.userId === adminUser.userId) {
      throw new Error('FORBIDDEN: You cannot suspend your own account.');
    }
    if (!canAdministerUser_(adminUser, user)) {
      throw new Error('FORBIDDEN: You do not have permission to suspend this account.');
    }

    Database.update('_Users', 'userId', targetUserId, {
      status: STATUSES.SUSPENDED,
      updatedAt: new Date().toISOString()
    });

    // Instant session termination
    var revokedCount = revokeAllUserSessions(targetUserId);

    AuditService.log({
      userId: adminUser.userId,
      userEmail: adminUser.email,
      action: 'USER_SUSPENDED',
      entityType: 'USER',
      entityId: targetUserId,
      entityTitle: user.fullName + ' (' + user.email + ')',
      status: 'SUCCESS',
      detailsDigest: 'Account immediately suspended. ' + revokedCount + ' active session(s) revoked. Reason: ' + (reason || 'Admin action')
    });

    return {
      success: true,
      userId: targetUserId,
      status: STATUSES.SUSPENDED,
      sessionsRevoked: revokedCount
    };
  }

  function reinstateUser(adminUser, targetUserId) {
    var user = Database.getById('_Users', 'userId', targetUserId);
    if (!user) throw new Error('NOT_FOUND: User ' + targetUserId + ' not found.');

    if (!canAdministerUser_(adminUser, user)) {
      throw new Error('FORBIDDEN: You do not have permission to reinstate this account.');
    }

    Database.update('_Users', 'userId', targetUserId, {
      status: STATUSES.ACTIVE,
      updatedAt: new Date().toISOString()
    });

    AuditService.log({
      userId: adminUser.userId,
      userEmail: adminUser.email,
      action: 'USER_REINSTATED',
      entityType: 'USER',
      entityId: targetUserId,
      entityTitle: user.fullName,
      status: 'SUCCESS',
      detailsDigest: 'Account reinstated to ACTIVE status.'
    });

    return { success: true, userId: targetUserId, status: STATUSES.ACTIVE };
  }

  function deleteUser(adminUser, targetUserId) {
    requireRole_(adminUser, [ROLES.SUPER_ADMIN]);

    var user = Database.getById('_Users', 'userId', targetUserId);
    if (!user) throw new Error('NOT_FOUND: User ' + targetUserId + ' not found.');

    if (user.userId === adminUser.userId || sameText_(user.email, adminUser.email)) {
      throw new Error('FORBIDDEN: You cannot delete your own user account.');
    }

    var revokedCount = revokeAllUserSessions(targetUserId);

    Database.removeWhere('_CredentialAcl', function(g) {
      return g.granteeType === 'USER' && (g.granteeId === targetUserId || sameText_(g.granteeId, user.email));
    });
    Database.removeWhere('_OfficeAppAcl', function(g) {
      return g.granteeType === 'USER' && (g.granteeId === targetUserId || sameText_(g.granteeId, user.email));
    });

    Database.remove('_Users', 'userId', targetUserId);

    AuditService.log({
      userId: adminUser.userId,
      userEmail: adminUser.email,
      action: 'USER_UPDATED',
      entityType: 'USER',
      entityId: targetUserId,
      entityTitle: user.fullName + ' (' + user.email + ')',
      status: 'SUCCESS',
      detailsDigest: 'User account permanently deleted by Super Admin. ' + revokedCount + ' active session(s) revoked.'
    });

    return {
      success: true,
      userId: targetUserId,
      email: user.email,
      deleted: true
    };
  }

  function batchSetPasswords(adminUser, input) {
    requireRole_(adminUser, [ROLES.SUPER_ADMIN]);
    var list = [];
    if (Array.isArray(input)) {
      list = input;
    } else if (typeof input === 'string') {
      var lines = input.split(/\r?\n/);
      lines.forEach(function(line) {
        var trimmed = line.trim();
        if (!trimmed) return;
        var parts = trimmed.split(/[\t,;|]/).map(function(p) { return p.trim(); });
        if (parts.length >= 3 && parts[1].indexOf('@') !== -1) {
          list.push({ email: parts[1], password: parts[2] });
        } else if (parts.length >= 2 && parts[0].indexOf('@') !== -1) {
          list.push({ email: parts[0], password: parts[1] });
        } else if (parts.length >= 2 && parts[1].indexOf('@') !== -1) {
          list.push({ email: parts[1], password: parts[0] });
        }
      });
    } else if (input && Array.isArray(input.entries)) {
      list = input.entries;
    } else if (input && typeof input.rawText === 'string') {
      return batchSetPasswords(adminUser, input.rawText);
    } else if (input && typeof input.input === 'string') {
      return batchSetPasswords(adminUser, input.input);
    } else if (input && typeof input.text === 'string') {
      return batchSetPasswords(adminUser, input.text);
    }

    if (!list.length) {
      throw new Error('INVALID_INPUT: No valid email and password entries provided.');
    }

    var allUsers = Database.query('_Users');
    var userByEmail = {};
    allUsers.forEach(function(u) {
      if (u.email) userByEmail[String(u.email).toLowerCase().trim()] = u;
    });

    var updated = 0;
    var skipped = 0;
    var errors = [];
    var updatedEmails = [];
    var now = new Date().toISOString();

    list.forEach(function(entry) {
      var email = String(entry.email || '').toLowerCase().trim();
      var password = String(entry.password || '').trim();
      if (!email || !password) {
        skipped++;
        return;
      }
      var targetUser = userByEmail[email];
      if (!targetUser) {
        errors.push(email + ': User not found in roster.');
        skipped++;
        return;
      }
      try {
        validatePassword_(password); // same minimum length as every other way of setting a password
        var hash = CryptoService.hashPassword(password);
        Database.update('_Users', 'userId', targetUser.userId, {
          passwordHash: hash,
          updatedAt: now
        });
        if (targetUser.userId !== adminUser.userId) {
          revokeAllUserSessions(targetUser.userId);
        }
        updated++;
        updatedEmails.push(email);
      } catch (err) {
        errors.push(email + ': ' + (err.message || String(err)));
        skipped++;
      }
    });

    AuditService.log({
      userId: adminUser.userId,
      userEmail: adminUser.email,
      action: 'USER_UPDATED',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: 'Batch assigned sign-in passwords for ' + updated + ' staff member accounts (' + skipped + ' skipped).'
    });

    return {
      success: true,
      updated: updated,
      totalUpdated: updated,
      skipped: skipped,
      errors: errors,
      notFound: errors,
      updatedEmails: updatedEmails,
      total: list.length
    };
  }

  /**
   * Gives every other active person a new random temporary password (as users.enroll does) and
   * returns the list once, for the Super Admin to hand out. It replaced a "first name + @12"
   * pattern (2026-11-07) because anyone who knew a colleague's name could guess that password.
   * The caller's own password is never changed.
   */
  function assignStandardRosterPasswords(adminUser) {
    requireRole_(adminUser, [ROLES.SUPER_ADMIN]);
    var targets = Database.query('_Users', function(u) {
      return u.status === STATUSES.ACTIVE && u.userId !== adminUser.userId && String(u.email || '').trim();
    });
    if (!targets.length) {
      throw new Error('INVALID_INPUT: There are no other active people to give a password to.');
    }
    var entries = targets.map(function(u) {
      return { email: u.email, fullName: u.fullName, password: CryptoService.generateStrongPassword(16) };
    });
    var res = batchSetPasswords(adminUser, entries.map(function(e) {
      return { email: e.email, password: e.password };
    }));
    res.temporaryPasswords = entries.filter(function(e) {
      return res.updatedEmails.indexOf(String(e.email).toLowerCase().trim()) !== -1;
    }).map(function(e) {
      return { email: String(e.email).toLowerCase().trim(), fullName: e.fullName || '', temporaryPassword: e.password };
    });
    return res;
  }

  function listUsers(adminUser) {
    requireRole_(adminUser, [ROLES.SUPER_ADMIN, ROLES.DEPT_ADMIN, ROLES.AUDITOR]);

    var deptNameMap = {};
    Database.query('_Departments').forEach(function(d) { deptNameMap[d.deptId] = d.name; });

    return Database.query('_Users').map(function(u) {
      return {
        userId: u.userId,
        email: u.email,
        fullName: u.fullName,
        departmentId: u.departmentId,
        departmentName: deptNameMap[u.departmentId] || u.departmentId,
        role: u.role,
        status: u.status,
        hasPassword: !!String(u.passwordHash || '').trim(),
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt
      };
    }).sort(function(a, b) {
      return String(a.fullName).localeCompare(String(b.fullName));
    });
  }

  /**
   * Replaces any plain-text password typed into the _Users sheet with a PBKDF2 hash.
   * Runs before backups so exported files never contain a readable password.
   */
  function upgradePlaintextPasswords_() {
    var upgraded = 0;
    Database.query('_Users').forEach(function(u) {
      var stored = String(u.passwordHash || '').trim();
      if (stored && !CryptoService.isPasswordHash(stored)) {
        Database.update('_Users', 'userId', u.userId, { passwordHash: CryptoService.hashPassword(stored) });
        upgraded++;
      }
    });
    return upgraded;
  }

  // --- Server-side Authorization Guards (Fail-Closed) ---

  function requireRole_(user, allowedRoles) {
    if (!user || !user.role) {
      throw new Error('UNAUTHENTICATED: Invalid user context');
    }
    if (allowedRoles.indexOf(user.role) === -1) {
      AuditService.log({
        userId: user.userId,
        userEmail: user.email,
        action: 'SECURITY_ALERT',
        entityType: 'AUTH',
        status: 'DENIED',
        detailsDigest: 'Forbidden: Role ' + user.role + ' attempted access requiring [' + allowedRoles.join(', ') + ']'
      });
      throw new Error('FORBIDDEN: Insufficient administrative privileges.');
    }
  }

  return {
    ROLES: ROLES,
    STATUSES: STATUSES,
    createSession: createSession,
    validateSession: validateSession,
    revokeSession: revokeSession,
    revokeAllUserSessions: revokeAllUserSessions,
    authenticateWithPassword: authenticateWithPassword,
    authenticateWithGoogle: authenticateWithGoogle,
    changeOwnPassword: changeOwnPassword,
    permissionsFor: permissionsFor,
    getProfile: getProfile,
    enrollUser: enrollUser,
    updateUser: updateUser,
    suspendUser: suspendUser,
    reinstateUser: reinstateUser,
    deleteUser: deleteUser,
    batchSetPasswords: batchSetPasswords,
    assignStandardRosterPasswords: assignStandardRosterPasswords,
    updateOwnProfile: updateOwnProfile,
    listUsers: listUsers,
    bootstrapOwner: bootstrapOwner,
    addSuperAdminFromSheet_: addSuperAdminFromSheet_,
    canAdministerUser_: canAdministerUser_,
    upgradePlaintextPasswords_: upgradePlaintextPasswords_,
    requireRole_: requireRole_
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AuthService;
}
