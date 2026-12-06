/**
 * Password Locker
 * CredentialService.gs — Encrypted Credential Vault, Granular ACLs & Seed Data
 *
 * Strict Security Principles:
 *  - Encrypted at Rest: All secrets stored as Authenticated Encryption (AES-256 + HMAC-SHA256) envelopes.
 *  - Fail-Closed Authorization: Server-side check on every read, decrypt, update, delete, and share.
 *  - Zero Secret Leakage: Secrets are decrypted strictly on authorized view requests and never logged.
 *  - Metadata Only: List, detail and update responses never include the encrypted envelope.
 *
 * Access precedence: Super Admin -> Department ownership -> Department-wise grant -> User-wise grant.
 */

var CredentialService = (function() {

  var CATEGORIES = [
    'Web Login',
    'Email Account',
    'Social Media',
    'Cloud Service',
    'API Key',
    'Server / SSH',
    'Database',
    'Payment Gateway',
    'Secure Note'
  ];

  var SENSITIVITY_TIERS = [
    'GENERAL',      // Low-risk shared tools
    'CONFIDENTIAL', // Standard departmental access
    'RESTRICTED',   // Members read-only; Dept Admin edits
    'CRITICAL'      // Super Admin and owning Dept Admin only
  ];

  var ACCESS_LEVELS = {
    READ: 'READ',
    EDIT: 'EDIT',
    ADMIN: 'ADMIN'
  };

  var LEVEL_RANK = { READ: 1, EDIT: 2, ADMIN: 3 };
  var RANK_LEVEL = ['NONE', 'READ', 'EDIT', 'ADMIN'];

  function isTrue_(v) {
    return v === true || String(v).toLowerCase() === 'true';
  }

  function sameText_(a, b) {
    return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  }

  // --- Authorization & Permission Checks ---

  function matchingGrants_(user, credId, aclRows) {
    return aclRows.filter(function(g) {
      if (g.credId !== credId) return false;
      if (g.granteeType === 'USER') return g.granteeId === user.userId || sameText_(g.granteeId, user.email);
      if (g.granteeType === 'DEPARTMENT') return g.granteeId === user.departmentId;
      return false;
    });
  }

  /**
   * Resolves the effective access rank (0 none, 1 READ, 2 EDIT, 3 ADMIN) and where it comes from.
   */
  function evaluateAccess_(user, cred, aclRows) {
    var R = AuthService.ROLES;
    if (!user || user.status !== AuthService.STATUSES.ACTIVE) {
      return { rank: 0, source: null, reason: 'User is not active' };
    }
    if (user.role === R.SUPER_ADMIN) {
      return { rank: 3, source: 'SUPER_ADMIN' };
    }
    if (user.role === R.AUDITOR) {
      return { rank: 0, source: null, reason: 'Auditor role is strictly view-only for metadata and audit trails' };
    }

    var isSameDepartment = user.departmentId === cred.departmentId;
    var isCreator = user && (sameText_(user.email, cred.createdBy) || user.userId === cred.createdBy);
    var settings = SettingsService.getSettings();
    if (cred.sensitivityTier === 'CRITICAL') {
      if (settings.strictCriticalTier) {
        if (!(user.role === R.DEPT_ADMIN && isSameDepartment) && user.role !== R.SUPER_ADMIN) {
          return { rank: 0, source: null, reason: 'CRITICAL credentials are restricted strictly to Super Administrators and Department Admins' };
        }
      } else if (!(user.role === R.DEPT_ADMIN && isSameDepartment) && !isCreator) {
        return { rank: 0, source: null, reason: 'CRITICAL credentials are restricted to Super Administrators, the owning Department Admin, and the creator' };
      }
    }

    var rank = 0;
    var source = null;
    if (isSameDepartment && user.role === R.DEPT_ADMIN) {
      rank = 3;
      source = 'DEPARTMENT';
    } else if (isSameDepartment && user.role === R.DEPT_MEMBER) {
      rank = cred.sensitivityTier === 'RESTRICTED' ? 1 : 2;
      source = 'DEPARTMENT';
    }

    if (isCreator && rank < 2) {
      rank = 2;
      source = 'CREATOR';
    }

    matchingGrants_(user, cred.credId, aclRows || Database.query('_CredentialAcl')).forEach(function(g) {
      var r = LEVEL_RANK[g.accessLevel] || 0;
      if (r > rank) {
        rank = r;
        source = g.granteeType === 'USER' ? 'USER_GRANT' : 'DEPT_GRANT';
      }
    });

    if (rank === 0) {
      return { rank: 0, source: null, reason: 'Access denied: credential is outside your department and no access grant exists' };
    }
    return { rank: rank, source: source };
  }

  function checkUserCredentialAccess_(user, credential, requiredLevel) {
    var access = evaluateAccess_(user, credential);
    var needed = LEVEL_RANK[requiredLevel] || 1;
    if (access.rank >= needed) {
      return { allowed: true, viaAcl: access.source === 'USER_GRANT' || access.source === 'DEPT_GRANT' };
    }
    return { allowed: false, reason: access.reason || ('This action requires ' + requiredLevel + ' access') };
  }

  // Super Admins and Auditors may read metadata of every credential; others only what they can open.
  function canSeeMetadata_(viewer, access) {
    return access.rank > 0 || viewer.role === AuthService.ROLES.SUPER_ADMIN || viewer.role === AuthService.ROLES.AUDITOR;
  }

  function toMetadata_(cred, access) {
    var settings = SettingsService.getSettings();
    var isExpiredAge = false;
    if (settings.enforcePasswordMaxAge && cred.updatedAt) {
      var updatedTime = new Date(cred.updatedAt).getTime();
      var maxAgeMs = (settings.passwordMaxAgeDays || 90) * 24 * 60 * 60 * 1000;
      if (Date.now() - updatedTime > maxAgeMs) {
        isExpiredAge = true;
      }
    }

    return {
      credId: cred.credId,
      title: cred.title,
      category: cred.category,
      username: cred.username || '',
      email: cred.email || '',
      url: cred.url,
      notes: cred.notes,
      departmentId: cred.departmentId,
      sensitivityTier: cred.sensitivityTier,
      tags: cred.tags,
      customIcon: cred.customIcon || '',
      needsRotation: isExpiredAge,
      isSynthetic: isTrue_(cred.isSynthetic),
      createdBy: cred.createdBy,
      updatedBy: cred.updatedBy,
      createdAt: cred.createdAt,
      updatedAt: cred.updatedAt,
      access: {
        level: RANK_LEVEL[access.rank],
        source: access.source,
        canReveal: access.rank >= 1,
        canEdit: access.rank >= 2,
        canManage: access.rank >= 3
      }
    };
  }

  function describeGrants_(grants) {
    if (!grants.length) return [];
    var users = Database.query('_Users');
    var depts = Database.query('_Departments');
    return grants.map(function(g) {
      var name = g.granteeId;
      if (g.granteeType === 'USER') {
        var u = users.filter(function(x) { return x.userId === g.granteeId || sameText_(x.email, g.granteeId); })[0];
        if (u) name = u.fullName + ' (' + u.email + ')';
      } else {
        var d = depts.filter(function(x) { return x.deptId === g.granteeId; })[0];
        if (d) name = d.name;
      }
      return {
        grantId: g.grantId,
        credId: g.credId,
        granteeType: g.granteeType,
        granteeId: g.granteeId,
        granteeName: name,
        accessLevel: g.accessLevel,
        grantedBy: g.grantedBy,
        createdAt: g.createdAt
      };
    });
  }

  function denied_(user, action, cred, reason) {
    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'SECURITY_ALERT',
      entityType: 'CREDENTIAL',
      entityId: cred ? cred.credId : '',
      entityTitle: cred ? cred.title : '',
      status: 'DENIED',
      detailsDigest: action + ' denied: ' + reason
    });
    return new Error('FORBIDDEN: ' + reason);
  }

  function getCredentialOrThrow_(credId) {
    var cred = Database.getById('_Credentials', 'credId', credId);
    if (!cred) throw new Error('NOT_FOUND: Credential ' + credId + ' not found.');
    return cred;
  }

  // --- Public Credential Vault Operations ---

  function listCredentials(user, filterOptions) {
    if (!user) throw new Error('UNAUTHENTICATED');
    var opts = filterOptions || {};
    var acl = Database.query('_CredentialAcl');
    var q = opts.search ? String(opts.search).toLowerCase() : '';

    var accessible = [];
    Database.query('_Credentials').forEach(function(cred) {
      var access = evaluateAccess_(user, cred, acl);
      if (!canSeeMetadata_(user, access)) return;
      if (opts.departmentId && cred.departmentId !== opts.departmentId) return;
      if (opts.category && cred.category !== opts.category) return;
      if (q) {
        var haystack = [cred.title, cred.username, cred.url, cred.tags].join(' ').toLowerCase();
        if (haystack.indexOf(q) === -1) return;
      }
      accessible.push(toMetadata_(cred, access));
    });

    return accessible.sort(function(a, b) {
      return String(a.title).localeCompare(String(b.title));
    });
  }

  function getCredentialMetadata(user, credId) {
    var cred = getCredentialOrThrow_(credId);
    var acl = Database.query('_CredentialAcl');
    var access = evaluateAccess_(user, cred, acl);
    if (!canSeeMetadata_(user, access)) {
      throw denied_(user, 'Metadata access', cred, access.reason);
    }

    var meta = toMetadata_(cred, access);
    meta.grants = access.rank >= 3
      ? describeGrants_(acl.filter(function(g) { return g.credId === credId; }))
      : [];
    return meta;
  }

  /**
   * View / Decrypt Secret (Sensitive Operation):
   * Validates server-side authorization, decrypts in memory, logs audit trail with zero secret exposure.
   */
  function viewSecret(user, credId, reason) {
    var cred = getCredentialOrThrow_(credId);
    var access = evaluateAccess_(user, cred);
    if (access.rank < 1) {
      throw denied_(user, 'Secret disclosure', cred, access.reason);
    }

    var settings = SettingsService.getSettings();
    if (settings.requireSecretRevealReason && !String(reason || '').trim()) {
      throw new Error('INVALID_INPUT: Business justification reason is required to decrypt this secret.');
    }

    var cleartextPassword = CryptoService.decryptSecret(cred.encryptedSecret, cred.credId);

    var reasonSuffix = reason ? (' | Reason: ' + String(reason).trim()) : '';
    var details = settings.auditDetailedAccess
      ? ('Tool: ' + cred.title + ' | Category: ' + cred.category + ' | User Role: ' + user.role + ' | Dept: ' + (user.departmentId || cred.departmentId) + reasonSuffix)
      : ('Viewed secret for ' + cred.title + reasonSuffix);

    // Audit log disclosure (CRITICAL: zero cleartext password logged)
    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'CREDENTIAL_VIEW',
      entityType: 'CREDENTIAL',
      entityId: cred.credId,
      entityTitle: cred.title,
      status: 'SUCCESS',
      detailsDigest: details
    });

    return {
      credId: cred.credId,
      secret: cleartextPassword,
      isSynthetic: isTrue_(cred.isSynthetic)
    };
  }

  function newCredId_() {
    var id;
    do {
      id = 'CRED-' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 100);
    } while (Database.getById('_Credentials', 'credId', id));
    return id;
  }

  function validateTier_(tier) {
    if (SENSITIVITY_TIERS.indexOf(tier) === -1) {
      throw new Error('INVALID_INPUT: Sensitivity must be one of ' + SENSITIVITY_TIERS.join(', ') + '.');
    }
  }

  var ICON_MAX_LENGTH = 25000;
  var ICON_KEY_RE = /^[a-z0-9][a-z0-9.-]{0,79}$/;
  var ICON_DATA_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/]+={0,2}$/;

  function normalizeIcon_(value) {
    var s = String(value === null || value === undefined ? '' : value).trim();
    if (!s) return '';
    if (s.indexOf('data:') === 0) {
      if (s.length > ICON_MAX_LENGTH || !ICON_DATA_RE.test(s)) {
        throw new Error('INVALID_INPUT: Uploaded icons must be a PNG, JPEG or WebP image under 18 KB.');
      }
      return s;
    }
    var key = s.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (!ICON_KEY_RE.test(key)) {
      throw new Error('INVALID_INPUT: Icon must be an uploaded image, a preset or a website domain such as canva.com.');
    }
    return key;
  }

  function assertActiveDepartment_(deptId) {
    var dept = Database.getById('_Departments', 'deptId', deptId);
    if (!dept || !isTrue_(dept.isActive)) {
      throw new Error('INVALID_INPUT: Unknown or inactive department ' + deptId + '.');
    }
    return dept;
  }

  function createCredential(user, input) {
    var R = AuthService.ROLES;
    if ([R.SUPER_ADMIN, R.DEPT_ADMIN, R.DEPT_MEMBER].indexOf(user.role) === -1) {
      throw denied_(user, 'Credential creation', null, 'Your role cannot create credentials.');
    }
    var settings = SettingsService.getSettings();
    if (!settings.allowMemberCredentialCreation && user.role === R.DEPT_MEMBER) {
      throw denied_(user, 'Credential creation', null, 'Member credential creation is disabled by security policy.');
    }
    if (!input || !String(input.title || '').trim() || !input.departmentId) {
      throw new Error('INVALID_INPUT: Title and department are required.');
    }

    var dept = assertActiveDepartment_(input.departmentId);
    if (user.role !== R.SUPER_ADMIN && user.departmentId !== input.departmentId) {
      throw denied_(user, 'Credential creation', null, 'You can only create credentials within your own department.');
    }

    var tier = input.sensitivityTier || 'CONFIDENTIAL';
    validateTier_(tier);
    if (tier === 'CRITICAL' && user.role === R.DEPT_MEMBER) {
      throw denied_(user, 'Credential creation', null, 'Only department admins can create CRITICAL credentials.');
    }

    var credId = newCredId_();
    var rawPassword = input.password ? String(input.password) : CryptoService.generateStrongPassword(20);
    var now = new Date().toISOString();
    var record = {
      credId: credId,
      title: String(input.title).trim(),
      category: input.category || 'Web Login',
      username: String(input.username || '').trim(),
      email: String(input.email || '').trim(),
      encryptedSecret: CryptoService.encryptSecret(rawPassword, credId),
      url: String(input.url || '').trim(),
      notes: String(input.notes || '').trim(),
      departmentId: input.departmentId,
      sensitivityTier: tier,
      tags: String(input.tags || '').trim(),
      customIcon: normalizeIcon_(input.customIcon),
      isSynthetic: 'false',
      createdBy: user.email,
      updatedBy: user.email,
      createdAt: now,
      updatedAt: now
    };

    Database.insert('_Credentials', record);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'CREDENTIAL_CREATE',
      entityType: 'CREDENTIAL',
      entityId: credId,
      entityTitle: record.title,
      status: 'SUCCESS',
      detailsDigest: 'Created under ' + dept.name + ' (' + record.category + ', ' + record.sensitivityTier + ')'
    });

    return toMetadata_(record, evaluateAccess_(user, record, []));
  }

  function updateCredential(user, credId, patch) {
    var R = AuthService.ROLES;
    var cred = getCredentialOrThrow_(credId);
    var access = evaluateAccess_(user, cred);
    if (access.rank < 2) {
      throw denied_(user, 'Credential update', cred, access.reason || 'You have read-only access to this credential.');
    }

    var p = patch || {};
    var updateData = {
      updatedBy: user.email,
      updatedAt: new Date().toISOString()
    };

    if (p.title !== undefined) {
      if (!String(p.title).trim()) throw new Error('INVALID_INPUT: Title cannot be empty.');
      updateData.title = String(p.title).trim();
    }
    if (p.category !== undefined) updateData.category = p.category;
    if (p.username !== undefined) updateData.username = String(p.username).trim();
    if (p.email !== undefined) updateData.email = String(p.email).trim();
    if (p.url !== undefined) updateData.url = String(p.url).trim();
    if (p.notes !== undefined) updateData.notes = String(p.notes).trim();
    if (p.tags !== undefined) updateData.tags = String(p.tags).trim();
    if (p.customIcon !== undefined) updateData.customIcon = normalizeIcon_(p.customIcon);
    if (p.sensitivityTier !== undefined && p.sensitivityTier !== cred.sensitivityTier) {
      validateTier_(p.sensitivityTier);
      var ownsDept = user.role === R.DEPT_ADMIN && user.departmentId === cred.departmentId;
      var isCreator = user && (sameText_(user.email, cred.createdBy) || user.userId === cred.createdBy);
      if (p.sensitivityTier === 'CRITICAL' && user.role !== R.SUPER_ADMIN && !ownsDept && !isCreator) {
        throw denied_(user, 'Credential update', cred, 'Only Super Admins, the owning Department Admin, or the creator can mark a credential CRITICAL.');
      }
      updateData.sensitivityTier = p.sensitivityTier;
    }

    if (p.departmentId !== undefined && p.departmentId && p.departmentId !== cred.departmentId) {
      if (user.role !== R.SUPER_ADMIN) {
        throw denied_(user, 'Credential move', cred, 'Moving credentials between departments requires the Super Administrator role.');
      }
      assertActiveDepartment_(p.departmentId);
      updateData.departmentId = p.departmentId;
    }

    // If a new secret is provided, re-encrypt (blank keeps the existing secret)
    var passwordChanged = false;
    if (p.newPassword) {
      updateData.encryptedSecret = CryptoService.encryptSecret(String(p.newPassword), cred.credId);
      passwordChanged = true;
    }

    var updated = Database.update('_Credentials', 'credId', credId, updateData);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'CREDENTIAL_UPDATE',
      entityType: 'CREDENTIAL',
      entityId: credId,
      entityTitle: updated.title,
      status: 'SUCCESS',
      detailsDigest: 'Updated. Secret rotated: ' + passwordChanged + '. Fields: ' + Object.keys(updateData).filter(function(k) {
        return k !== 'encryptedSecret';
      }).join(', ')
    });

    return toMetadata_(updated, evaluateAccess_(user, updated));
  }

  function deleteCredential(user, credId) {
    var cred = getCredentialOrThrow_(credId);
    var access = evaluateAccess_(user, cred);
    if (access.rank < 3) {
      throw denied_(user, 'Credential deletion', cred, 'Deleting credentials requires administrative access.');
    }

    Database.removeWhere('_CredentialAcl', function(g) { return g.credId === credId; });
    Database.remove('_Credentials', 'credId', credId);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'CREDENTIAL_DELETE',
      entityType: 'CREDENTIAL',
      entityId: credId,
      entityTitle: cred.title,
      status: 'SUCCESS',
      detailsDigest: 'Credential deleted by ' + user.email
    });

    return { success: true, credId: credId };
  }

  // --- Granular ACL Sharing Operations ---

  function grantCredentialAccess(user, credId, granteeType, granteeIdOrIds, accessLevel) {
    var cred = getCredentialOrThrow_(credId);
    var acl = Database.query('_CredentialAcl');
    var access = evaluateAccess_(user, cred, acl);
    if (access.rank < 2 && user.role !== AuthService.ROLES.SUPER_ADMIN) {
      throw denied_(user, 'Access grant', cred, 'Managing access grants requires edit or administrative access.');
    }

    var settings = SettingsService.getSettings();
    if (!settings.allowCrossDepartmentSharing && granteeType === 'DEPARTMENT') {
      throw new Error('FORBIDDEN: Cross-department sharing is currently disabled by security policy.');
    }
    if (!settings.allowMemberSharing && user.role === AuthService.ROLES.DEPT_MEMBER) {
      throw denied_(user, 'Access grant', cred, 'Sharing credentials by members is disabled by security policy. Only administrators may share.');
    }

    if (granteeType !== 'USER' && granteeType !== 'DEPARTMENT') {
      throw new Error('INVALID_INPUT: Grantee type must be USER or DEPARTMENT.');
    }
    if (!LEVEL_RANK[accessLevel]) {
      throw new Error('INVALID_INPUT: Invalid access level ' + accessLevel + '.');
    }

    var isArray = Array.isArray(granteeIdOrIds);
    var idsToProcess = isArray ? granteeIdOrIds : [granteeIdOrIds];
    if (idsToProcess.length === 0) {
      throw new Error('INVALID_INPUT: No grantees specified.');
    }

    var records = [];
    idsToProcess.forEach(function(targetId) {
      var resolvedId;
      var targetEmail = '';
      if (granteeType === 'DEPARTMENT') {
        assertActiveDepartment_(targetId);
        if (targetId === cred.departmentId) {
          throw new Error('INVALID_INPUT: This credential already belongs to that department.');
        }
        resolvedId = targetId;
      } else {
        var targetUser = Database.query('_Users', function(u) {
          return u.userId === targetId || sameText_(u.email, targetId);
        })[0];
        if (!targetUser) throw new Error('NOT_FOUND: Person ' + targetId + ' not found.');
        resolvedId = targetUser.userId;
        targetEmail = targetUser.email;
      }

      var existing = acl.filter(function(g) {
        if (g.credId !== credId || g.granteeType !== granteeType) return false;
        return g.granteeId === resolvedId || (targetEmail && sameText_(g.granteeId, targetEmail));
      })[0];

      var grantRecord;
      if (existing) {
        grantRecord = Database.update('_CredentialAcl', 'grantId', existing.grantId, {
          accessLevel: accessLevel,
          grantedBy: user.email,
          createdAt: new Date().toISOString()
        });
      } else {
        grantRecord = {
          grantId: 'ACL-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(Math.random() * 1000).toString(36).toUpperCase(),
          credId: credId,
          granteeType: granteeType,
          granteeId: resolvedId,
          accessLevel: accessLevel,
          grantedBy: user.email,
          createdAt: new Date().toISOString()
        };
        Database.insert('_CredentialAcl', grantRecord);
      }

      AuditService.log({
        userId: user.userId,
        userEmail: user.email,
        action: 'CREDENTIAL_SHARE',
        entityType: 'CREDENTIAL',
        entityId: credId,
        entityTitle: cred.title,
        status: 'SUCCESS',
        detailsDigest: (existing ? 'Changed grant to ' : 'Granted ') + accessLevel + ' to ' + granteeType + ':' + resolvedId
      });

      records.push(grantRecord);
    });

    var described = describeGrants_(records);
    return isArray ? described : (described[0] || null);
  }

  function revokeCredentialAccess(user, grantId) {
    var grant = Database.getById('_CredentialAcl', 'grantId', grantId);
    if (!grant) throw new Error('NOT_FOUND: Access grant ' + grantId + ' not found.');

    var cred = getCredentialOrThrow_(grant.credId);
    var access = evaluateAccess_(user, cred);
    if (access.rank < 3) {
      throw denied_(user, 'Grant revocation', cred, 'Revoking access grants requires administrative access.');
    }

    Database.remove('_CredentialAcl', 'grantId', grantId);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'CREDENTIAL_SHARE',
      entityType: 'CREDENTIAL',
      entityId: cred.credId,
      entityTitle: cred.title,
      status: 'SUCCESS',
      detailsDigest: 'Revoked grant for ' + grant.granteeType + ':' + grant.granteeId
    });

    return { success: true, grantId: grantId };
  }

  function findUser_(idOrEmail) {
    return Database.query('_Users', function(u) {
      return u.userId === idOrEmail || sameText_(u.email, idOrEmail);
    })[0] || null;
  }

  function userGrantsFor_(target, acl) {
    return acl.filter(function(g) {
      return g.granteeType === 'USER' && (g.granteeId === target.userId || sameText_(g.granteeId, target.email));
    });
  }

  /**
   * Individual (user-wise) grants held by one person. Super Admins can query anyone; users can query themselves.
   */
  function getUserGrants(user, targetUserId) {
    var target = findUser_(targetUserId);
    if (!target) throw new Error('NOT_FOUND: Person ' + targetUserId + ' not found.');
    if (user.role !== AuthService.ROLES.SUPER_ADMIN && user.userId !== target.userId) {
      throw new Error('FORBIDDEN: Viewing another person\'s grants requires Super Administrator privileges.');
    }

    var credMap = {};
    Database.query('_Credentials').forEach(function(c) { credMap[c.credId] = c; });

    return userGrantsFor_(target, Database.query('_CredentialAcl')).map(function(g) {
      var cred = credMap[g.credId] || {};
      return {
        grantId: g.grantId,
        credId: g.credId,
        credTitle: cred.title || g.credId,
        credCategory: cred.category || 'General',
        credDepartmentId: cred.departmentId || '',
        accessLevel: g.accessLevel,
        grantedBy: g.grantedBy,
        createdAt: g.createdAt
      };
    });
  }

  /**
   * Person drill-down: every credential the target person can open, filtered to what the viewer may see.
   * Visible to Super Admins, Auditors, the person themself, and Department Admins of the person's department.
   */
  function getUserAccess(viewer, targetUserId) {
    var R = AuthService.ROLES;
    var target = findUser_(targetUserId);
    if (!target) throw new Error('NOT_FOUND: Person ' + targetUserId + ' not found.');

    var allowed = viewer.role === R.SUPER_ADMIN || viewer.role === R.AUDITOR || viewer.userId === target.userId ||
      (viewer.role === R.DEPT_ADMIN && viewer.departmentId === target.departmentId);
    if (!allowed) {
      throw new Error('FORBIDDEN: You can only view people in your own department.');
    }

    var acl = Database.query('_CredentialAcl');
    // Evaluate as an active account so suspended people still show what they would regain
    var targetCtx = {
      userId: target.userId,
      email: target.email,
      role: target.role,
      departmentId: target.departmentId,
      status: AuthService.STATUSES.ACTIVE
    };

    var credentials = [];
    var credMap = {};
    Database.query('_Credentials').forEach(function(cred) {
      credMap[cred.credId] = cred;
      var targetAccess = evaluateAccess_(targetCtx, cred, acl);
      if (targetAccess.rank < 1) return;
      var viewerAccess = evaluateAccess_(viewer, cred, acl);
      if (!canSeeMetadata_(viewer, viewerAccess)) return;
      var meta = toMetadata_(cred, viewerAccess);
      meta.personAccess = { level: RANK_LEVEL[targetAccess.rank], source: targetAccess.source };
      credentials.push(meta);
    });
    credentials.sort(function(a, b) { return String(a.title).localeCompare(String(b.title)); });

    var grants = describeGrants_(userGrantsFor_(target, acl)).map(function(g) {
      var cred = credMap[g.credId];
      g.credTitle = cred ? cred.title : g.credId;
      g.canRevoke = cred ? evaluateAccess_(viewer, cred, acl).rank >= 3 : false;
      return g;
    });

    var dept = Database.getById('_Departments', 'deptId', target.departmentId);
    var accessibleApps = (typeof OfficeAppService !== 'undefined') ? OfficeAppService.listApps(targetCtx, {}) : [];
    return {
      user: {
        userId: target.userId,
        email: target.email,
        fullName: target.fullName,
        departmentId: target.departmentId,
        departmentName: dept ? dept.name : target.departmentId,
        role: target.role,
        status: target.status,
        hasPassword: !!String(target.passwordHash || '').trim(),
        avatarUrl: target.avatarUrl || '',
        lastLoginAt: target.lastLoginAt,
        createdAt: target.createdAt
      },
      credentials: credentials,
      apps: accessibleApps,
      grants: grants,
      permissions: {
        canAdminister: AuthService.canAdministerUser_(viewer, target) && viewer.userId !== target.userId,
        canShare: viewer.role === R.SUPER_ADMIN || viewer.role === R.DEPT_ADMIN
      }
    };
  }

  /**
   * Number of credentials a person can open (used for department member summaries).
   */
  function countAccessible_(person, creds, acl) {
    var ctx = {
      userId: person.userId,
      email: person.email,
      role: person.role,
      departmentId: person.departmentId,
      status: AuthService.STATUSES.ACTIVE
    };
    var count = 0;
    creds.forEach(function(cred) {
      if (evaluateAccess_(ctx, cred, acl).rank > 0) count++;
    });
    return count;
  }

  // --- Seed Data ---

  // Synthetic demo credentials (PROTOTYPE mode and automated tests only). Every secret is fake,
  // and every username and website is a reserved example.com placeholder. No people are seeded:
  // setup enrolls the script owner as the first super admin.
  var SYNTHETIC_CREDENTIALS = [
    { id: 'CRED-MGMT01', title: 'Company Domain Registrar', cat: 'Web Login', user: 'domains@example.com', pass: 'synth_pass_#Domains2026!', url: 'https://registrar.example.com', dept: 'DEPT-MGMT', tier: 'CRITICAL', tags: 'domains, dns' },
    { id: 'CRED-MGMT02', title: 'Board Document Portal', cat: 'Web Login', user: 'board.admin', pass: 'synth_pass_#Board98!', url: 'https://board.example.com', dept: 'DEPT-MGMT', tier: 'RESTRICTED', tags: 'governance' },
    { id: 'CRED-HR01', title: 'Payroll & Benefits Suite', cat: 'Cloud Service', user: 'payroll_admin', pass: 'synth_pass_#Payroll98!', url: 'https://payroll.example.com', dept: 'DEPT-HR', tier: 'RESTRICTED', tags: 'payroll, benefits' },
    { id: 'CRED-HR02', title: 'Recruitment Portal', cat: 'Cloud Service', user: 'hr_lead', pass: 'synth_pass_#Hiring12$', url: 'https://jobs.example.com', dept: 'DEPT-HR', tier: 'CONFIDENTIAL', tags: 'hiring' },
    { id: 'CRED-FIN01', title: 'Corporate Banking Portal', cat: 'Web Login', user: 'corp_treasury', pass: 'synth_pass_#BankTreasury44$', url: 'https://bank.example.com', dept: 'DEPT-FIN', tier: 'CRITICAL', tags: 'banking, treasury' },
    { id: 'CRED-FIN02', title: 'Payment Gateway Dashboard', cat: 'Payment Gateway', user: 'finance_ops', pass: 'synth_pass_#GatewayLive89@', url: 'https://payments.example.com', dept: 'DEPT-FIN', tier: 'RESTRICTED', tags: 'payments' },
    { id: 'CRED-SALES01', title: 'CRM Workspace', cat: 'Cloud Service', user: 'sales_director', pass: 'synth_pass_#CrmSales88$', url: 'https://crm.example.com', dept: 'DEPT-SALES', tier: 'CONFIDENTIAL', tags: 'crm, pipeline' },
    { id: 'CRED-SALES02', title: 'WhatsApp Business API', cat: 'API Key', user: 'sales_bot', pass: 'synth_wa_bearer_token_99812a', url: 'https://wa.example.com', dept: 'DEPT-SALES', tier: 'CONFIDENTIAL', tags: 'whatsapp' },
    { id: 'CRED-MKT01', title: 'Company Instagram Account', cat: 'Social Media', user: 'social@example.com', pass: 'synth_pass_#Social2026!', url: 'https://social.example.com', dept: 'DEPT-MKT', tier: 'CONFIDENTIAL', tags: 'instagram, social' },
    { id: 'CRED-MKT02', title: 'Website CMS Admin', cat: 'Web Login', user: 'web_admin', pass: 'synth_pass_#Website77$', url: 'https://cms.example.com', dept: 'DEPT-MKT', tier: 'CONFIDENTIAL', tags: 'website' },
    { id: 'CRED-TECH01', title: 'Cloud Infrastructure Console', cat: 'Cloud Service', user: 'infra-admin', pass: 'synth_pass_#CloudProd$9928', url: 'https://console.example.com', dept: 'DEPT-TECH', tier: 'RESTRICTED', tags: 'cloud, infra' },
    { id: 'CRED-TECH02', title: 'Source Control Deploy Token', cat: 'API Key', user: 'ci-bot', pass: 'synth_token_ghp_8872kLqP0912mNva', url: 'https://git.example.com', dept: 'DEPT-TECH', tier: 'CONFIDENTIAL', tags: 'git, ci-cd' },
    { id: 'CRED-OPS01', title: 'Courier & Logistics Portal', cat: 'Web Login', user: 'ops_lead', pass: 'synth_pass_#Courier31!', url: 'https://courier.example.com', dept: 'DEPT-OPS', tier: 'CONFIDENTIAL', tags: 'shipping' },
    { id: 'CRED-OPS02', title: 'Office Wi-Fi Router', cat: 'Server / SSH', user: 'netadmin', pass: 'synth_pass_#Router55$', url: 'https://router.example.com', dept: 'DEPT-OPS', tier: 'GENERAL', tags: 'network, office' },
    { id: 'CRED-SUPP01', title: 'Support Helpdesk Admin', cat: 'Cloud Service', user: 'support_lead', pass: 'synth_pass_#Helpdesk88$', url: 'https://helpdesk.example.com', dept: 'DEPT-SUPP', tier: 'CONFIDENTIAL', tags: 'tickets' },
    { id: 'CRED-SUPP02', title: 'Live Chat Widget', cat: 'Cloud Service', user: 'chat_admin', pass: 'synth_pass_#LiveChat42!', url: 'https://chat.example.com', dept: 'DEPT-SUPP', tier: 'GENERAL', tags: 'chat' }
  ];

  function seedSyntheticCredentials() {
    var existing = Database.query('_Credentials');
    if (existing.length > 0) {
      return { seeded: false, count: existing.length, message: 'Vault already contains records. Skipping seed.' };
    }

    // Only seed into departments that exist (an admin may have renamed or removed the defaults)
    var deptIds = {};
    Database.query('_Departments').forEach(function(d) { deptIds[d.deptId] = true; });

    var now = new Date().toISOString();
    var creds = SYNTHETIC_CREDENTIALS.filter(function(spec) { return deptIds[spec.dept]; }).map(function(spec) {
      return {
        credId: spec.id,
        title: spec.title,
        category: spec.cat,
        username: spec.user,
        encryptedSecret: CryptoService.encryptSecret(spec.pass, spec.id),
        url: spec.url,
        notes: 'Synthetic demo credential. Safe to delete.',
        departmentId: spec.dept,
        sensitivityTier: spec.tier,
        tags: spec.tags,
        isSynthetic: 'true',
        createdBy: 'system.bootstrap',
        updatedBy: 'system.bootstrap',
        createdAt: now,
        updatedAt: now
      };
    });
    Database.insertBatch('_Credentials', creds);

    var seededIds = {};
    creds.forEach(function(c) { seededIds[c.credId] = true; });
    var grants = [
      { grantId: 'ACL-DEMO-01', credId: 'CRED-FIN02', granteeType: 'DEPARTMENT', granteeId: 'DEPT-TECH', accessLevel: ACCESS_LEVELS.READ, grantedBy: 'system.bootstrap', createdAt: now },
      { grantId: 'ACL-DEMO-02', credId: 'CRED-SALES02', granteeType: 'DEPARTMENT', granteeId: 'DEPT-SUPP', accessLevel: ACCESS_LEVELS.READ, grantedBy: 'system.bootstrap', createdAt: now }
    ].filter(function(g) { return seededIds[g.credId] && deptIds[g.granteeId]; });
    Database.insertBatch('_CredentialAcl', grants);

    AuditService.log({
      userId: 'SYSTEM',
      userEmail: 'bootstrap',
      action: 'GENERAL_ACTIVITY',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: 'Synthetic demo data seeded: ' + creds.length + ' credentials, ' + grants.length + ' cross-department grants.'
    });

    return { seeded: true, credentialsCount: creds.length, grantsCount: grants.length };
  }

  /**
   * Default departments + synthetic demo vault (used by automated tests and PROTOTYPE environments).
   */
  function seedSyntheticData() {
    var depts = DepartmentService.seedDefaultDepartments();
    var creds = seedSyntheticCredentials();
    return { departments: depts, credentials: creds };
  }

  /**
   * Removes every synthetic demo credential (and its grants) from the live vault.
   */
  function purgeSyntheticCredentials(user) {
    AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    var ids = {};
    Database.query('_Credentials', function(c) { return isTrue_(c.isSynthetic); }).forEach(function(c) {
      ids[c.credId] = true;
    });
    var count = Object.keys(ids).length;
    if (count === 0) return { removed: 0, grantsRemoved: 0 };

    var grantsRemoved = Database.removeWhere('_CredentialAcl', function(g) { return !!ids[g.credId]; });
    var removed = Database.removeWhere('_Credentials', function(c) { return !!ids[c.credId]; });

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'CREDENTIAL_DELETE',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: 'Removed ' + removed + ' synthetic demo credentials and ' + grantsRemoved + ' related grants.'
    });

    return { removed: removed, grantsRemoved: grantsRemoved };
  }

  function bulkImportCredentials(user, payload) {
    var R = AuthService.ROLES;
    if ([R.SUPER_ADMIN, R.DEPT_ADMIN, R.DEPT_MEMBER].indexOf(user.role) === -1 && !AuthService.permissionsFor(user).canCreateCredential) {
      throw denied_(user, 'Bulk credential import', null, 'Your role cannot import credentials.');
    }
    var settings = SettingsService.getSettings();
    if (!settings.allowMemberCredentialCreation && user.role === R.DEPT_MEMBER) {
      throw denied_(user, 'Bulk credential import', null, 'Member credential creation is disabled by security policy.');
    }

    var p = payload || {};
    var items = Array.isArray(p.items) ? p.items : [];
    if (items.length === 0) {
      throw new Error('INVALID_INPUT: No credential records provided to import.');
    }
    if (items.length > 500) {
      throw new Error('INVALID_INPUT: Maximum 500 credentials can be imported per batch.');
    }

    var allDepts = Database.query('_Departments');
    var activeDeptsById = {};
    var activeDeptsByCode = {};
    var activeDeptsByName = {};
    allDepts.forEach(function(d) {
      if (isTrue_(d.isActive)) {
        activeDeptsById[d.deptId] = d;
        if (d.code) activeDeptsByCode[d.code.toUpperCase()] = d;
        if (d.name) activeDeptsByName[d.name.toLowerCase()] = d;
      }
    });

    var defaultDeptId = p.defaultDepartmentId || user.departmentId;
    if (user.role !== R.SUPER_ADMIN) {
      defaultDeptId = user.departmentId;
    }
    var defaultTier = p.defaultSensitivityTier || 'CONFIDENTIAL';
    if (SENSITIVITY_TIERS.indexOf(defaultTier) === -1) defaultTier = 'CONFIDENTIAL';
    var defaultCat = p.defaultCategory || 'Web Login';
    if (CATEGORIES.indexOf(defaultCat) === -1) defaultCat = 'Web Login';

    var now = new Date().toISOString();
    var toInsert = [];
    var errors = [];
    var deptCounts = {};

    items.forEach(function(item, idx) {
      var rowNum = idx + 1;
      var title = String((item && item.title) || '').trim();
      if (!title) {
        errors.push('Row ' + rowNum + ': Missing required title. Skipped.');
        return;
      }

      var targetDeptId = defaultDeptId;
      if (user.role === R.SUPER_ADMIN && item.department) {
        var rawDept = String(item.department).trim();
        if (activeDeptsById[rawDept]) {
          targetDeptId = rawDept;
        } else if (activeDeptsByCode[rawDept.toUpperCase()]) {
          targetDeptId = activeDeptsByCode[rawDept.toUpperCase()].deptId;
        } else if (activeDeptsByName[rawDept.toLowerCase()]) {
          targetDeptId = activeDeptsByName[rawDept.toLowerCase()].deptId;
        } else {
          var foundDept = null;
          var cleanRaw = rawDept.toLowerCase().replace(/[^a-z0-9]/g, ' ');
          var rawWords = cleanRaw.split(/\s+/).filter(function(w) { return w.length > 1; });
          Object.keys(activeDeptsByName).forEach(function(n) {
            if (foundDept) return;
            var cleanN = n.toLowerCase().replace(/[^a-z0-9]/g, ' ');
            if (cleanN.indexOf(cleanRaw) !== -1 || cleanRaw.indexOf(cleanN) !== -1) {
              foundDept = activeDeptsByName[n].deptId;
              return;
            }
            for (var w = 0; w < rawWords.length; w++) {
              if (cleanN.indexOf(rawWords[w]) !== -1 && rawWords[w] !== 'and' && rawWords[w] !== 'the' && rawWords[w] !== 'for' && rawWords[w] !== 'care') {
                foundDept = activeDeptsByName[n].deptId;
                break;
              }
            }
          });
          if (foundDept) targetDeptId = foundDept;
        }
      }

      if (!activeDeptsById[targetDeptId]) {
        errors.push('Row ' + rowNum + ' ("' + title + '"): Target department is invalid or inactive. Skipped.');
        return;
      }

      if (user.role !== R.SUPER_ADMIN && targetDeptId !== user.departmentId) {
        targetDeptId = user.departmentId;
      }

      var tier = defaultTier;
      if (item.sensitivityTier) {
        var rawTier = String(item.sensitivityTier).trim().toUpperCase();
        if (SENSITIVITY_TIERS.indexOf(rawTier) !== -1) {
          tier = rawTier;
        }
      }

      // Same rule as vault.create (createCredential): members cannot add CRITICAL items.
      if (tier === 'CRITICAL' && user.role === R.DEPT_MEMBER) {
        errors.push('Row ' + rowNum + ' ("' + title + '"): Only department admins can create CRITICAL credentials. Skipped.');
        return;
      }

      var category = defaultCat;
      if (item.category) {
        var rawCat = String(item.category).trim();
        if (CATEGORIES.indexOf(rawCat) !== -1) {
          category = rawCat;
        }
      }

      var credId = 'CRED-' + Date.now().toString(36).toUpperCase() + '-' + rowNum + '-' + Math.floor(Math.random() * 1000).toString(36).toUpperCase();

      var rawPassword = (item.password !== undefined && item.password !== null && String(item.password).trim())
        ? String(item.password)
        : CryptoService.generateStrongPassword(20);

      var encryptedSecret = CryptoService.encryptSecret(rawPassword, credId);

      var username = String(item.username || '').trim();
      var email = String(item.email || '').trim();
      var url = String(item.url || '').trim();
      var notes = String(item.notes || '').trim();
      var tags = String(item.tags || '').trim();
      var customIcon = normalizeIcon_(item.customIcon);

      toInsert.push({
        credId: credId,
        title: title,
        category: category,
        username: username,
        email: email,
        encryptedSecret: encryptedSecret,
        url: url,
        notes: notes,
        departmentId: targetDeptId,
        sensitivityTier: tier,
        tags: tags,
        customIcon: customIcon,
        isSynthetic: 'false', // an import is real data; only the demo seeder marks rows synthetic (purge removes them)
        createdBy: user.email,
        updatedBy: user.email,
        createdAt: now,
        updatedAt: now
      });

      deptCounts[targetDeptId] = (deptCounts[targetDeptId] || 0) + 1;
    });

    if (toInsert.length > 0) {
      Database.insertBatch('_Credentials', toInsert);

      var deptSummary = Object.keys(deptCounts).map(function(dId) {
        var deptName = activeDeptsById[dId] ? activeDeptsById[dId].name : dId;
        return deptName + ': ' + deptCounts[dId];
      }).join(', ');

      AuditService.log({
        userId: user.userId,
        userEmail: user.email,
        action: 'CREDENTIAL_CREATE',
        entityType: 'CREDENTIAL',
        status: 'SUCCESS',
        detailsDigest: 'Bulk imported ' + toInsert.length + ' credentials via CSV (' + deptSummary + ').'
      });
    }

    return {
      imported: toInsert.length,
      totalImported: toInsert.length,
      failed: errors.length,
      skipped: errors.length,
      errors: errors,
      total: items.length
    };
  }

  return {
    CATEGORIES: CATEGORIES,
    SENSITIVITY_TIERS: SENSITIVITY_TIERS,
    ACCESS_LEVELS: ACCESS_LEVELS,
    listCredentials: listCredentials,
    getCredentialMetadata: getCredentialMetadata,
    viewSecret: viewSecret,
    createCredential: createCredential,
    bulkImportCredentials: bulkImportCredentials,
    updateCredential: updateCredential,
    deleteCredential: deleteCredential,
    grantCredentialAccess: grantCredentialAccess,
    revokeCredentialAccess: revokeCredentialAccess,
    getUserGrants: getUserGrants,
    getUserAccess: getUserAccess,
    seedSyntheticCredentials: seedSyntheticCredentials,
    seedSyntheticData: seedSyntheticData,
    purgeSyntheticCredentials: purgeSyntheticCredentials,
    countAccessible_: countAccessible_,
    evaluateAccess_: evaluateAccess_,
    checkUserCredentialAccess_: checkUserCredentialAccess_
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CredentialService;
}
