/**
 * Password Locker
 * OfficeAppService.gs — Office Apps & Tools, Web App & Sheet Access Management
 *
 * Requirements:
 *  - Separate directory for Web Apps, Google Sheets, Dashboards, and Internal Portals.
 *  - Granular Role-Based Access Control (RBAC) & Access Control Lists (ACLs) matching credentials.
 *  - One-click launch and URL copy.
 *  - Audit logging of launches and administrative changes.
 *  - Multi-department sharing and individual staff grants.
 */

var OfficeAppService = (function() {

  var CATEGORIES = [
    'Apps Script Web App',
    'Google Sheet',
    'Google Form / Survey',
    'Dashboard / Portal',
    'Internal Tool',
    'External System'
  ];

  var SENSITIVITY_TIERS = [
    'GENERAL',      // Standard departmental access
    'CONFIDENTIAL', // Restricted to departmental staff
    'RESTRICTED',   // Members can view/open; Dept Admin edits
    'CRITICAL'      // Super Admin and owning Dept Admin only
  ];

  var ACCESS_LEVELS = {
    READ: 'READ',
    EDIT: 'EDIT',
    ADMIN: 'ADMIN'
  };

  var LEVEL_RANK = { READ: 1, EDIT: 2, ADMIN: 3 };
  var RANK_LEVEL = ['NONE', 'READ', 'EDIT', 'ADMIN'];

  var ICON_KEY_RE = /^[a-z0-9][a-z0-9.-]{0,79}$/;
  var ICON_DATA_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
  var MAX_ICON_CHARS = 25000;

  function isTrue_(v) {
    return v === true || String(v).toLowerCase() === 'true';
  }

  function sameText_(a, b) {
    return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  }

  function normalizeIcon_(value) {
    if (value === null || value === undefined) return '';
    var s = String(value).trim();
    if (!s) return '';
    if (s.indexOf('data:image/') === 0) {
      if (s.length > MAX_ICON_CHARS) {
        throw new Error('INVALID_INPUT: Uploaded logo is too large (maximum ' + MAX_ICON_CHARS + ' characters).');
      }
      if (!ICON_DATA_RE.test(s)) {
        throw new Error('INVALID_INPUT: Uploaded logo must be a valid PNG, JPEG, or WebP image.');
      }
      return s;
    }
    var key = s.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (key && ICON_KEY_RE.test(key)) return key;
    throw new Error('INVALID_INPUT: Icon must be a preset tool id, website domain, or an uploaded image.');
  }

  /**
   * Same rule as vault credentials (owner's decision, 2026-11-07): only Super Admins and the
   * admin of the owning department may add a tool as CRITICAL or raise one to CRITICAL.
   */
  function canSetCritical_(user, departmentId) {
    var R = AuthService.ROLES;
    return user.role === R.SUPER_ADMIN || (user.role === R.DEPT_ADMIN && user.departmentId === departmentId);
  }

  function matchingGrants_(user, appId, aclRows) {
    return aclRows.filter(function(g) {
      if (g.appId !== appId) return false;
      if (g.granteeType === 'USER') return g.granteeId === user.userId || sameText_(g.granteeId, user.email);
      if (g.granteeType === 'DEPARTMENT') return g.granteeId === user.departmentId;
      return false;
    });
  }

  /**
   * Resolves the effective access rank (0 none, 1 READ, 2 EDIT, 3 ADMIN) and where it comes from.
   */
  function evaluateAccess_(user, app, aclRows) {
    var R = AuthService.ROLES;
    if (!user || user.status !== AuthService.STATUSES.ACTIVE) {
      return { rank: 0, source: null, reason: 'User is not active' };
    }
    if (user.role === R.SUPER_ADMIN) {
      return { rank: 3, source: 'SUPER_ADMIN' };
    }
    if (user.role === R.AUDITOR) {
      return { rank: 1, source: 'AUDITOR' };
    }

    var isSameDepartment = user.departmentId === app.departmentId;
    var isCreator = user && (sameText_(user.email, app.createdBy) || user.userId === app.createdBy);
    if (app.sensitivityTier === 'CRITICAL' && !(user.role === R.DEPT_ADMIN && isSameDepartment) && !isCreator) {
      return { rank: 0, source: null, reason: 'CRITICAL items are restricted to Super Administrators, the owning Department Admin, and the creator' };
    }

    var rank = 0;
    var source = null;

    if (isSameDepartment) {
      if (user.role === R.DEPT_ADMIN) {
        rank = 3;
        source = 'DEPARTMENT';
      } else {
        if (app.sensitivityTier === 'RESTRICTED') {
          rank = 1;
        } else {
          rank = 2;
        }
        source = 'DEPARTMENT';
      }
    }

    if (isCreator && rank < 2) {
      rank = 2;
      source = 'CREATOR';
    }

    var grants = matchingGrants_(user, app.appId, aclRows);
    grants.forEach(function(g) {
      var r = LEVEL_RANK[g.accessLevel] || 0;
      if (r > rank) {
        rank = r;
        source = g.granteeType === 'USER' ? 'USER_GRANT' : 'DEPT_GRANT';
      }
    });

    return { rank: rank, source: source };
  }

  function toMetadata_(app, access) {
    var rawUrl = String(app.url || '').trim();
    return {
      appId: app.appId,
      title: app.title,
      category: app.category,
      url: rawUrl,
      username: app.username || '',
      hasSecret: !!app.encryptedSecret,
      description: app.description || '',
      departmentId: app.departmentId,
      sensitivityTier: app.sensitivityTier,
      customIcon: app.customIcon || '',
      tags: app.tags || '',
      isSynthetic: isTrue_(app.isSynthetic),
      createdBy: app.createdBy,
      updatedBy: app.updatedBy,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
      access: {
        rank: access.rank,
        level: RANK_LEVEL[access.rank] || 'NONE',
        source: access.source,
        canLaunch: access.rank >= 1,
        canEdit: access.rank >= 2,
        canManage: access.rank >= 3
      }
    };
  }

  function listApps(user, filters) {
    filters = filters || {};
    var apps = Database.query('_OfficeApps');
    var acl = Database.query('_OfficeAppAcl');

    var results = [];
    apps.forEach(function(app) {
      var access = evaluateAccess_(user, app, acl);
      if (access.rank === 0) return;

      if (filters.departmentId && app.departmentId !== filters.departmentId) return;
      if (filters.category && app.category !== filters.category) return;
      if (filters.sensitivityTier && app.sensitivityTier !== filters.sensitivityTier) return;
      if (filters.query) {
        var q = String(filters.query).toLowerCase();
        var haystack = [app.title, app.category, app.description, app.tags, app.username].join(' ').toLowerCase();
        if (haystack.indexOf(q) === -1) return;
      }

      results.push(toMetadata_(app, access));
    });

    results.sort(function(a, b) {
      return a.title.localeCompare(b.title);
    });

    return results;
  }

  function getApp(user, appId) {
    var app = Database.getById('_OfficeApps', 'appId', appId);
    if (!app) throw new Error('NOT_FOUND: App or tool not found.');

    var acl = Database.query('_OfficeAppAcl');
    var access = evaluateAccess_(user, app, acl);
    if (access.rank === 0) {
      throw new Error('FORBIDDEN: You do not have permission to view this app or tool.');
    }

    var meta = toMetadata_(app, access);
    if (access.rank >= 3 || user.role === AuthService.ROLES.SUPER_ADMIN) {
      meta.grants = acl.filter(function(g) { return g.appId === appId; });
    }
    return meta;
  }

  function openApp(user, appId) {
    var app = Database.getById('_OfficeApps', 'appId', appId);
    if (!app) throw new Error('NOT_FOUND: App or tool not found.');

    var acl = Database.query('_OfficeAppAcl');
    var access = evaluateAccess_(user, app, acl);
    if (access.rank < 1) {
      throw new Error('FORBIDDEN: You do not have permission to launch this app or tool.');
    }

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'APP_VIEW',
      entityType: 'OFFICE_APP',
      entityId: app.appId,
      entityTitle: app.title,
      status: 'SUCCESS',
      detailsDigest: 'Launched app: ' + app.title + ' (' + app.category + ', ' + app.departmentId + ')'
    });

    // Launching never returns the secret: that goes only through viewAppSecret, which applies
    // the reveal-reason policy and records the reveal in the Access Trail.
    return {
      appId: app.appId,
      title: app.title,
      url: app.url,
      username: app.username || '',
      hasSecret: !!app.encryptedSecret,
      category: app.category
    };
  }

  function createApp(user, data) {
    if (user.role === AuthService.ROLES.AUDITOR) {
      throw new Error('FORBIDDEN: Auditors are restricted from creating apps or tools.');
    }

    var settings = SettingsService.getSettings();
    if (!settings.allowMemberAppCreation && user.role === AuthService.ROLES.DEPT_MEMBER) {
      throw new Error('FORBIDDEN: Regular team members are not permitted to add apps.');
    }

    var targetDept = data.departmentId || user.departmentId;
    if (user.role === AuthService.ROLES.DEPT_MEMBER || user.role === AuthService.ROLES.DEPT_ADMIN) {
      if (targetDept !== user.departmentId) {
        throw new Error('FORBIDDEN: You can only add apps or tools to your own department (' + user.departmentId + ').');
      }
    }

    var dept = Database.getById('_Departments', 'deptId', targetDept);
    if (!dept || !isTrue_(dept.isActive)) {
      throw new Error('INVALID_INPUT: Department is invalid or inactive.');
    }

    var title = String(data.title || '').trim();
    if (!title) throw new Error('INVALID_INPUT: Title is required.');

    var category = String(data.category || '').trim();
    if (CATEGORIES.indexOf(category) === -1) {
      throw new Error('INVALID_INPUT: Category must be one of: ' + CATEGORIES.join(', '));
    }

    var tier = String(data.sensitivityTier || 'GENERAL').trim().toUpperCase();
    if (SENSITIVITY_TIERS.indexOf(tier) === -1) {
      throw new Error('INVALID_INPUT: Sensitivity tier must be one of: ' + SENSITIVITY_TIERS.join(', '));
    }
    if (tier === 'CRITICAL' && !canSetCritical_(user, targetDept)) {
      throw new Error('FORBIDDEN: Only department admins and Super Administrators can add CRITICAL apps or tools.');
    }

    var url = String(data.url || '').trim();
    if (!url) throw new Error('INVALID_INPUT: Target URL is required.');

    var isStrict = settings.strictUrlValidation !== false;
    if (isStrict) {
      if (!/^https?:\/\/[^\s$.?#].[^\s]*$/i.test(url)) {
        throw new Error('INVALID_INPUT: Target URL must be a valid HTTP or HTTPS web address.');
      }
    } else {
      if (!/^[a-zA-Z0-9+.-]+:\/\/[^\s]*$/i.test(url)) {
        throw new Error('INVALID_INPUT: Target URL must have a valid URI scheme.');
      }
    }

    var appId = 'APP-' + Utilities.getUuid();
    var encryptedSecret = '';
    if (data.password) {
      encryptedSecret = CryptoService.encryptSecret(String(data.password), appId);
    }

    var customIcon = normalizeIcon_(data.customIcon);
    var now = new Date().toISOString();

    var appRecord = {
      appId: appId,
      title: title,
      category: category,
      url: url,
      username: String(data.username || '').trim(),
      encryptedSecret: encryptedSecret,
      description: String(data.description || '').trim(),
      departmentId: targetDept,
      sensitivityTier: tier,
      customIcon: customIcon,
      tags: String(data.tags || '').trim(),
      isSynthetic: 'false',
      createdBy: user.email,
      updatedBy: user.email,
      createdAt: now,
      updatedAt: now
    };

    Database.insert('_OfficeApps', appRecord);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'APP_CREATE',
      entityType: 'OFFICE_APP',
      entityId: appId,
      entityTitle: title,
      status: 'SUCCESS',
      detailsDigest: 'Created office app/tool ' + title + ' (' + category + ', ' + tier + ') in ' + targetDept
    });

    return getApp(user, appId);
  }

  function updateApp(user, appId, patch) {
    var app = Database.getById('_OfficeApps', 'appId', appId);
    if (!app) throw new Error('NOT_FOUND: App or tool not found.');

    var acl = Database.query('_OfficeAppAcl');
    var access = evaluateAccess_(user, app, acl);
    if (access.rank < 2) {
      throw new Error('FORBIDDEN: You do not have permission to edit this app or tool.');
    }

    var updateData = { updatedAt: new Date().toISOString(), updatedBy: user.email };

    if (patch.title !== undefined) {
      var t = String(patch.title).trim();
      if (!t) throw new Error('INVALID_INPUT: Title cannot be empty.');
      updateData.title = t;
    }

    if (patch.category !== undefined) {
      var cat = String(patch.category).trim();
      if (CATEGORIES.indexOf(cat) === -1) {
        throw new Error('INVALID_INPUT: Category must be one of: ' + CATEGORIES.join(', '));
      }
      updateData.category = cat;
    }

    if (patch.url !== undefined) {
      var u = String(patch.url).trim();
      if (!u) throw new Error('INVALID_INPUT: URL cannot be empty.');
      var settings = SettingsService.getSettings();
      if (settings.strictUrlValidation !== false) {
        if (!/^https?:\/\/[^\s$.?#].[^\s]*$/i.test(u)) {
          throw new Error('INVALID_INPUT: Target URL must be a valid HTTP or HTTPS web address.');
        }
      }
      updateData.url = u;
    }

    if (patch.username !== undefined) updateData.username = String(patch.username).trim();
    if (patch.description !== undefined) updateData.description = String(patch.description).trim();
    if (patch.tags !== undefined) updateData.tags = String(patch.tags).trim();
    if (patch.customIcon !== undefined) updateData.customIcon = normalizeIcon_(patch.customIcon);

    // The edit form always sends the tier; only an actual change needs admin rights (2026-11-07:
    // before this, editors could never save a tool).
    if (patch.sensitivityTier !== undefined && String(patch.sensitivityTier).trim().toUpperCase() !== String(app.sensitivityTier || '').toUpperCase()) {
      if (access.rank < 3) {
        throw new Error('FORBIDDEN: Changing sensitivity tiers requires Department Admin or Super Admin privileges.');
      }
      var tier = String(patch.sensitivityTier).trim().toUpperCase();
      if (SENSITIVITY_TIERS.indexOf(tier) === -1) {
        throw new Error('INVALID_INPUT: Sensitivity tier must be one of: ' + SENSITIVITY_TIERS.join(', '));
      }
      if (tier === 'CRITICAL' && app.sensitivityTier !== 'CRITICAL' && !canSetCritical_(user, app.departmentId)) {
        throw new Error('FORBIDDEN: Only department admins and Super Administrators can make an app or tool CRITICAL.');
      }
      updateData.sensitivityTier = tier;
    }

    if (patch.departmentId !== undefined && patch.departmentId !== app.departmentId) {
      if (user.role !== AuthService.ROLES.SUPER_ADMIN) {
        throw new Error('FORBIDDEN: Moving an app to another department requires Super Admin privileges.');
      }
      var targetDept = Database.getById('_Departments', 'deptId', patch.departmentId);
      if (!targetDept || !isTrue_(targetDept.isActive)) {
        throw new Error('INVALID_INPUT: Target department is invalid or inactive.');
      }
      updateData.departmentId = patch.departmentId;
    }

    if (patch.password !== undefined && String(patch.password).trim() !== '') {
      updateData.encryptedSecret = CryptoService.encryptSecret(String(patch.password), app.appId);
    }

    Database.update('_OfficeApps', 'appId', appId, updateData);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'APP_UPDATE',
      entityType: 'OFFICE_APP',
      entityId: appId,
      entityTitle: updateData.title || app.title,
      status: 'SUCCESS',
      detailsDigest: 'Updated app details for ' + (updateData.title || app.title)
    });

    return getApp(user, appId);
  }

  function deleteApp(user, appId) {
    var app = Database.getById('_OfficeApps', 'appId', appId);
    if (!app) throw new Error('NOT_FOUND: App or tool not found.');

    var acl = Database.query('_OfficeAppAcl');
    var access = evaluateAccess_(user, app, acl);
    if (access.rank < 3) {
      throw new Error('FORBIDDEN: Deleting an app requires Department Admin or Super Admin privileges.');
    }

    Database.removeWhere('_OfficeAppAcl', function(g) { return g.appId === appId; });
    Database.remove('_OfficeApps', 'appId', appId);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'APP_DELETE',
      entityType: 'OFFICE_APP',
      entityId: appId,
      entityTitle: app.title,
      status: 'SUCCESS',
      detailsDigest: 'Deleted app ' + app.title + ' from department ' + app.departmentId
    });

    return { success: true, appId: appId };
  }

  function viewAppSecret(user, appId, reason) {
    var app = Database.getById('_OfficeApps', 'appId', appId);
    if (!app) throw new Error('NOT_FOUND: App or tool not found.');

    var acl = Database.query('_OfficeAppAcl');
    var access = evaluateAccess_(user, app, acl);
    if (access.rank < 1 || user.role === AuthService.ROLES.AUDITOR) {
      throw new Error('FORBIDDEN: You do not have permission to decrypt this app secret.');
    }

    if (!app.encryptedSecret) {
      return { appId: appId, secret: '', hasSecret: false };
    }

    // Same policy as vault credentials (CredentialService.viewSecret).
    var cleanReason = String(reason || '').trim();
    if (SettingsService.getSettings().requireSecretRevealReason && !cleanReason) {
      throw new Error('INVALID_INPUT: Business justification reason is required to decrypt this secret.');
    }

    var secret = CryptoService.decryptSecret(app.encryptedSecret, app.appId);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'CREDENTIAL_VIEW',
      entityType: 'OFFICE_APP',
      entityId: app.appId,
      entityTitle: app.title,
      status: 'SUCCESS',
      detailsDigest: 'Decrypted app password for ' + app.title + (cleanReason ? ' | Reason: ' + cleanReason : '')
    });

    return { appId: appId, secret: secret, hasSecret: true };
  }

  /** params: { appId, granteeType: 'DEPARTMENT' | 'USER', granteeIds: [..] or granteeId, accessLevel } */
  function grantAppAccess(user, params) {
    params = params || {};
    var appId = params.appId;
    var app = Database.getById('_OfficeApps', 'appId', appId);
    if (!app) throw new Error('NOT_FOUND: App or tool not found.');

    var acl = Database.query('_OfficeAppAcl');
    var access = evaluateAccess_(user, app, acl);
    if (access.rank < 3) {
      throw new Error('FORBIDDEN: Sharing an app requires Department Admin or Super Admin privileges.');
    }

    var level = String(params.accessLevel || 'READ').trim().toUpperCase();
    if (!ACCESS_LEVELS[level]) {
      throw new Error('INVALID_INPUT: Access level must be READ, EDIT, or ADMIN.');
    }

    var grantees = [];
    if (params.granteeIds && Array.isArray(params.granteeIds)) {
      grantees = params.granteeIds;
    } else if (params.granteeId) {
      grantees = [params.granteeId];
    }
    if (grantees.length === 0) {
      throw new Error('INVALID_INPUT: At least one grantee is required.');
    }

    var granteeType = String(params.granteeType || 'DEPARTMENT').trim().toUpperCase();
    if (granteeType !== 'DEPARTMENT' && granteeType !== 'USER') {
      throw new Error('INVALID_INPUT: Share with a DEPARTMENT or a USER.');
    }

    // Check every recipient before writing, so one bad entry never leaves a half-applied share.
    var resolved = [];
    grantees.forEach(function(gid) {
      gid = String(gid).trim();
      if (!gid) return;

      if (granteeType === 'DEPARTMENT') {
        if (gid === app.departmentId) {
          throw new Error('INVALID_INPUT: App already belongs to department ' + gid + '.');
        }
        var dept = Database.getById('_Departments', 'deptId', gid);
        if (!dept || !isTrue_(dept.isActive)) {
          throw new Error('INVALID_INPUT: Department ' + gid + ' is not active or does not exist.');
        }
      } else {
        var targetUser = Database.getById('_Users', 'userId', gid) || Database.getById('_Users', 'email', String(gid).toLowerCase());
        if (!targetUser) throw new Error('INVALID_INPUT: Person ' + gid + ' not found.');
        gid = targetUser.userId;
      }
      if (resolved.indexOf(gid) === -1) resolved.push(gid);
    });
    if (resolved.length === 0) {
      throw new Error('INVALID_INPUT: At least one grantee is required.');
    }

    var now = new Date().toISOString();
    var createdGrants = [];

    resolved.forEach(function(gid) {
      var existing = acl.filter(function(g) {
        return g.appId === appId && g.granteeType === granteeType && g.granteeId === gid;
      })[0];

      if (existing) {
        Database.update('_OfficeAppAcl', 'grantId', existing.grantId, {
          accessLevel: level,
          grantedBy: user.email,
          createdAt: now
        });
        createdGrants.push(existing.grantId);
      } else {
        var grantId = 'ACL-' + Utilities.getUuid();
        Database.insert('_OfficeAppAcl', {
          grantId: grantId,
          appId: appId,
          granteeType: granteeType,
          granteeId: gid,
          accessLevel: level,
          grantedBy: user.email,
          createdAt: now
        });
        createdGrants.push(grantId);
      }
    });

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'APP_SHARE',
      entityType: 'OFFICE_APP',
      entityId: appId,
      entityTitle: app.title,
      status: 'SUCCESS',
      detailsDigest: 'Granted ' + level + ' access on ' + app.title + ' to ' + granteeType + ' ' + resolved.join(', ')
    });

    return {
      success: true,
      count: createdGrants.length,
      grantIds: createdGrants,
      // The sharing dialog redraws its list from this.
      grants: Database.query('_OfficeAppAcl', function(g) { return g.appId === appId; })
    };
  }

  function revokeAppAccess(user, grantId) {
    var grant = Database.getById('_OfficeAppAcl', 'grantId', grantId);
    if (!grant) throw new Error('NOT_FOUND: Grant not found.');

    var app = Database.getById('_OfficeApps', 'appId', grant.appId);
    if (!app) throw new Error('NOT_FOUND: Associated app not found.');

    var acl = Database.query('_OfficeAppAcl');
    var access = evaluateAccess_(user, app, acl);
    if (access.rank < 3) {
      throw new Error('FORBIDDEN: Revoking access requires Department Admin or Super Admin privileges.');
    }

    Database.remove('_OfficeAppAcl', 'grantId', grantId);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'APP_SHARE',
      entityType: 'OFFICE_APP',
      entityId: app.appId,
      entityTitle: app.title,
      status: 'SUCCESS',
      detailsDigest: 'Revoked access grant ' + grantId + ' (' + grant.granteeType + ': ' + grant.granteeId + ') for ' + app.title
    });

    return { success: true, grantId: grantId };
  }

  function getUserAppGrants(user, targetUserId) {
    if (user.role !== AuthService.ROLES.SUPER_ADMIN && user.userId !== targetUserId) {
      throw new Error('FORBIDDEN: Viewing another person\'s app grants requires Super Administrator privileges.');
    }
    var person = Database.getById('_Users', 'userId', targetUserId);
    if (!person) throw new Error('NOT_FOUND: User not found.');

    return Database.query('_OfficeAppAcl', function(g) {
      return g.granteeType === 'USER' && (g.granteeId === person.userId || sameText_(g.granteeId, person.email));
    });
  }

  // --- Seed Data for Office Apps & Tools ---
  var SYNTHETIC_APPS = [
    {
      id: 'APP-MGMT01',
      title: 'Executive Board Strategy & Resolution Tracker',
      category: 'Google Sheet',
      url: 'https://workspace.example.com/sheet/executive-strategy',
      description: 'Corporate governance resolutions, executive roadmap milestones, leadership KPI reviews, and Board disclosures.',
      dept: 'DEPT-MGMT',
      tier: 'CRITICAL',
      tags: 'board, executive, governance, strategy',
      customIcon: 'google'
    },
    {
      id: 'APP-HR01',
      title: 'HR Biometric Attendance & Payroll Sheet',
      category: 'Google Sheet',
      url: 'https://workspace.example.com/sheet/payroll-attendance',
      description: 'Central biometric clock-in ledger, monthly payroll calculation, tax deductions, and leave registers.',
      dept: 'DEPT-HR',
      tier: 'RESTRICTED',
      tags: 'attendance, payroll, hr',
      customIcon: 'google'
    },
    {
      id: 'APP-FIN01',
      title: 'Corporate Treasury & Banking Reconciler',
      category: 'Google Sheet',
      url: 'https://workspace.example.com/sheet/treasury-reconciliation',
      description: 'Bank statement auto-reconciliation, tax inward/outward invoices, payment challans, and cashflow ledger.',
      dept: 'DEPT-FIN',
      tier: 'CRITICAL',
      tags: 'treasury, banking, tax',
      customIcon: 'google'
    },
    {
      id: 'APP-SALES01',
      title: 'Sales CRM & Deals Pipeline Sheet',
      category: 'Google Sheet',
      url: 'https://workspace.example.com/sheet/sales-deals-pipeline',
      username: 'sales_coord',
      description: 'Master deals pipeline, client contracts, wholesale order schedules, and revenue forecasts.',
      dept: 'DEPT-SALES',
      tier: 'CONFIDENTIAL',
      tags: 'crm, sales, pipeline, revenue',
      customIcon: 'google'
    },
    {
      id: 'APP-MKT01',
      title: 'Campaign Content & Outreach Planner',
      category: 'Apps Script Web App',
      url: 'https://workspace.example.com/app/campaign-outreach-planner',
      username: 'mkt_ops',
      description: 'Omnichannel content calendar, influencer collaboration trackers, media asset links, and campaign status.',
      dept: 'DEPT-MKT',
      tier: 'CONFIDENTIAL',
      tags: 'marketing, campaign, social, content',
      customIcon: 'apps-script'
    },
    {
      id: 'APP-TECH01',
      title: 'Cloud Infrastructure & Deployments Console',
      category: 'Apps Script Web App',
      url: 'https://workspace.example.com/app/cloud-infra-console',
      description: 'Deployment pipeline controller, DNS management, Google Workspace audit hooks, and server monitoring.',
      dept: 'DEPT-TECH',
      tier: 'RESTRICTED',
      tags: 'cloud, infra, deployment, security',
      customIcon: 'apps-script'
    },
    {
      id: 'APP-OPS01',
      title: 'Operations Logistics & Vendor Tracker',
      category: 'Google Sheet',
      url: 'https://workspace.example.com/sheet/operations-vendor-tracker',
      description: 'Vendor contracts, facilities management, procurement registers, and logistics schedules.',
      dept: 'DEPT-OPS',
      tier: 'CONFIDENTIAL',
      tags: 'operations, vendor, logistics',
      customIcon: 'google'
    },
    {
      id: 'APP-SUPP01',
      title: 'Customer Support Helpdesk Queue Web App',
      category: 'Apps Script Web App',
      url: 'https://workspace.example.com/app/customer-support-queue',
      description: 'Support ticket queue, SLA response tracker, and customer satisfaction resolution dispatch.',
      dept: 'DEPT-SUPP',
      tier: 'GENERAL',
      tags: 'support, helpdesk, tickets',
      customIcon: 'apps-script'
    }
  ];

  function seedSyntheticApps(user) {
    if (user) {
      AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    }
    var existing = Database.query('_OfficeApps');
    var existingIds = {};
    existing.forEach(function(a) {
      existingIds[a.appId] = true;
    });

    var now = new Date().toISOString();
    var toInsert = [];
    SYNTHETIC_APPS.forEach(function(spec) {
      if (!existingIds[spec.id]) {
        var encryptedSecret = '';
        if (spec.password) {
          encryptedSecret = CryptoService.encryptSecret(spec.password, spec.id);
        }
        toInsert.push({
          appId: spec.id,
          title: spec.title,
          category: spec.category,
          url: spec.url,
          username: spec.username || '',
          encryptedSecret: encryptedSecret,
          description: spec.description,
          departmentId: spec.dept,
          sensitivityTier: spec.tier,
          customIcon: spec.customIcon || '',
          tags: spec.tags,
          isSynthetic: 'true',
          createdBy: user ? user.email : 'system.bootstrap',
          updatedBy: user ? user.email : 'system.bootstrap',
          createdAt: now,
          updatedAt: now
        });
      }
    });

    if (toInsert.length === 0) {
      return { seeded: false, count: 0, total: existing.length, message: 'All demo apps are already present.' };
    }

    Database.insertBatch('_OfficeApps', toInsert);

    var aclExisting = Database.query('_OfficeAppAcl');
    var aclExistingIds = {};
    aclExisting.forEach(function(g) {
      aclExistingIds[g.grantId] = true;
    });

    var sampleGrants = [
      {
        grantId: 'ACL-APP-DEMO-01',
        appId: 'APP-SALES01',
        granteeType: 'DEPARTMENT',
        granteeId: 'DEPT-SUPP',
        accessLevel: ACCESS_LEVELS.READ,
        grantedBy: user ? user.email : 'system.bootstrap',
        createdAt: now
      },
      {
        grantId: 'ACL-APP-DEMO-02',
        appId: 'APP-OPS01',
        granteeType: 'DEPARTMENT',
        granteeId: 'DEPT-FIN',
        accessLevel: ACCESS_LEVELS.READ,
        grantedBy: user ? user.email : 'system.bootstrap',
        createdAt: now
      }
    ];

    var grantsToInsert = sampleGrants.filter(function(g) {
      return !aclExistingIds[g.grantId];
    });

    if (grantsToInsert.length > 0) {
      Database.insertBatch('_OfficeAppAcl', grantsToInsert);
    }

    if (user) {
      AuditService.log({
        userId: user.userId,
        userEmail: user.email,
        action: 'APP_CREATE',
        entityType: 'SYSTEM',
        status: 'SUCCESS',
        detailsDigest: 'Seeded ' + toInsert.length + ' sample office apps and tools across departments.'
      });
    }

    return { seeded: true, count: toInsert.length, total: existing.length + toInsert.length };
  }

  function purgeSyntheticApps(user) {
    AuthService.requireRole_(user, [AuthService.ROLES.SUPER_ADMIN]);
    var ids = {};
    Database.query('_OfficeApps', function(a) {
      return isTrue_(a.isSynthetic);
    }).forEach(function(a) {
      ids[a.appId] = true;
    });
    var count = Object.keys(ids).length;
    if (count === 0) return { removed: 0, grantsRemoved: 0 };

    var grantsRemoved = Database.removeWhere('_OfficeAppAcl', function(g) {
      return !!ids[g.appId];
    });
    var removed = Database.removeWhere('_OfficeApps', function(a) {
      return !!ids[a.appId];
    });

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'APP_DELETE',
      entityType: 'SYSTEM',
      status: 'SUCCESS',
      detailsDigest: 'Removed ' + removed + ' synthetic demo apps and ' + grantsRemoved + ' related grants.'
    });

    return { removed: removed, grantsRemoved: grantsRemoved };
  }

  return {
    CATEGORIES: CATEGORIES,
    SENSITIVITY_TIERS: SENSITIVITY_TIERS,
    ACCESS_LEVELS: ACCESS_LEVELS,
    listApps: listApps,
    getApp: getApp,
    openApp: openApp,
    createApp: createApp,
    updateApp: updateApp,
    deleteApp: deleteApp,
    viewAppSecret: viewAppSecret,
    grantAppAccess: grantAppAccess,
    revokeAppAccess: revokeAppAccess,
    getUserAppGrants: getUserAppGrants,
    seedSyntheticApps: seedSyntheticApps,
    purgeSyntheticApps: purgeSyntheticApps,
    evaluateAccess_: evaluateAccess_,
    normalizeIcon_: normalizeIcon_
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = OfficeAppService;
}
