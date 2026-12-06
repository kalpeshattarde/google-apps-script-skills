/**
 * Password Locker
 * DepartmentService.gs — Department Configuration, Drill-Down & Safe Reorganization
 *
 * Requirements:
 *  - Starts with 8 common departments; super admins rename, add or deactivate them to match the company.
 *  - Dynamic: Rename, add, deactivate, reactivate, or reorganize departments without exposing credentials.
 *  - Drill-down: Department -> People -> Credentials, scoped to what the viewer is allowed to see.
 *  - Zero Credential Exposure during migration or deactivation (pointers move, secrets stay encrypted).
 */

var DepartmentService = (function() {

  // Seeded only into an empty _Departments table.
  var PROPOSED_DEPARTMENTS = [
    { deptId: 'DEPT-MGMT',  code: 'MGMT',  name: 'Management', description: 'Leadership, company-wide accounts and governance', sortOrder: 1 },
    { deptId: 'DEPT-HR',    code: 'HR',    name: 'Human Resources', description: 'Payroll, hiring and employee systems', sortOrder: 2 },
    { deptId: 'DEPT-FIN',   code: 'FIN',   name: 'Finance & Accounts', description: 'Banking, payments, tax and accounting tools', sortOrder: 3 },
    { deptId: 'DEPT-SALES', code: 'SALES', name: 'Sales', description: 'CRM, sales tools and partner portals', sortOrder: 4 },
    { deptId: 'DEPT-MKT',   code: 'MKT',   name: 'Marketing', description: 'Website, social media, advertising and design tools', sortOrder: 5 },
    { deptId: 'DEPT-TECH',  code: 'TECH',  name: 'Technology / IT', description: 'Cloud, servers, domains, internal tools and security', sortOrder: 6 },
    { deptId: 'DEPT-OPS',   code: 'OPS',   name: 'Operations', description: 'Vendors, logistics, office and facilities', sortOrder: 7 },
    { deptId: 'DEPT-SUPP',  code: 'SUPP',  name: 'Customer Support', description: 'Helpdesk, chat and customer communication tools', sortOrder: 8 }
  ];

  function isTrue_(v) {
    return v === true || String(v).toLowerCase() === 'true';
  }

  function seedDefaultDepartments() {
    var existing = Database.query('_Departments');
    if (existing.length === 0) {
      var now = new Date().toISOString();
      var toInsert = PROPOSED_DEPARTMENTS.map(function(d) {
        return {
          deptId: d.deptId,
          name: d.name,
          code: d.code,
          description: d.description,
          managerEmail: '',
          isActive: 'true',
          sortOrder: d.sortOrder,
          createdAt: now,
          updatedAt: now
        };
      });
      Database.insertBatch('_Departments', toInsert);
      return { seeded: true, count: toInsert.length };
    }
    return { seeded: false, count: existing.length };
  }

  function toPublic_(d) {
    return {
      deptId: d.deptId,
      name: d.name,
      code: d.code,
      description: d.description,
      managerEmail: d.managerEmail || '',
      isActive: isTrue_(d.isActive),
      sortOrder: Number(d.sortOrder) || 0,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt
    };
  }

  function listDepartments(includeInactive) {
    var depts = Database.query('_Departments', function(d) {
      return includeInactive ? true : isTrue_(d.isActive);
    });

    depts.sort(function(a, b) {
      return (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99);
    });

    // Enrich with live counts (active members, credentials) and department leads
    var memberCount = {};
    var leads = {};
    Database.query('_Users').forEach(function(u) {
      if (u.status !== AuthService.STATUSES.ACTIVE) return;
      memberCount[u.departmentId] = (memberCount[u.departmentId] || 0) + 1;
      if (u.role === AuthService.ROLES.DEPT_ADMIN) {
        (leads[u.departmentId] = leads[u.departmentId] || []).push(u.fullName);
      }
    });

    var credCount = {};
    Database.query('_Credentials').forEach(function(c) {
      credCount[c.departmentId] = (credCount[c.departmentId] || 0) + 1;
    });

    return depts.map(function(d) {
      var out = toPublic_(d);
      out.memberCount = memberCount[d.deptId] || 0;
      out.credentialCount = credCount[d.deptId] || 0;
      out.leads = leads[d.deptId] || [];
      return out;
    });
  }

  function getDepartment(deptId) {
    var dept = Database.getById('_Departments', 'deptId', deptId);
    return dept ? toPublic_(dept) : null;
  }

  /**
   * Department drill-down: the department, its people, and its credentials (viewer-scoped).
   * People are visible to Super Admins, Dept Admins, Auditors and members of that department.
   */
  function getDepartmentOverview(viewer, deptId) {
    var R = AuthService.ROLES;
    var dept = getDepartment(deptId);
    if (!dept) throw new Error('NOT_FOUND: Department ' + deptId + ' not found.');

    var membersVisible = viewer.role === R.SUPER_ADMIN || viewer.role === R.DEPT_ADMIN ||
      viewer.role === R.AUDITOR || viewer.departmentId === deptId;

    var members = [];
    if (membersVisible) {
      var creds = Database.query('_Credentials');
      var acl = Database.query('_CredentialAcl');
      members = Database.query('_Users', function(u) { return u.departmentId === deptId; }).map(function(u) {
        return {
          userId: u.userId,
          fullName: u.fullName,
          email: u.email,
          role: u.role,
          status: u.status,
          lastLoginAt: u.lastLoginAt,
          credentialCount: CredentialService.countAccessible_(u, creds, acl)
        };
      }).sort(function(a, b) {
        var rank = { DEPT_ADMIN: 0, SUPER_ADMIN: 1 };
        var ra = rank[a.role] !== undefined ? rank[a.role] : 2;
        var rb = rank[b.role] !== undefined ? rank[b.role] : 2;
        return ra - rb || String(a.fullName).localeCompare(String(b.fullName));
      });
    }

    var credentials = CredentialService.listCredentials(viewer, { departmentId: deptId });
    var apps = typeof OfficeAppService !== 'undefined' ? OfficeAppService.listApps(viewer, { departmentId: deptId }) : [];
    dept.memberCount = members.filter(function(m) { return m.status === AuthService.STATUSES.ACTIVE; }).length;
    dept.credentialCount = Database.query('_Credentials', function(c) { return c.departmentId === deptId; }).length;
    dept.appCount = typeof OfficeAppService !== 'undefined' ? Database.query('_OfficeApps', function(a) { return a.departmentId === deptId; }).length : 0;
    dept.leads = members.filter(function(m) { return m.role === R.DEPT_ADMIN; }).map(function(m) { return m.fullName; });

    return {
      department: dept,
      membersVisible: membersVisible,
      members: members,
      credentials: credentials,
      apps: apps
    };
  }

  function addDepartment(user, input) {
    if (!input || !String(input.name || '').trim() || !String(input.code || '').trim()) {
      throw new Error('INVALID_INPUT: Department name and code are required.');
    }

    var cleanCode = String(input.code).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    var cleanName = String(input.name).trim();
    if (!cleanCode) throw new Error('INVALID_INPUT: Department code must contain letters or numbers.');

    var all = Database.query('_Departments');
    var duplicate = all.some(function(d) {
      return String(d.code).toUpperCase() === cleanCode || String(d.name).toLowerCase() === cleanName.toLowerCase();
    });
    if (duplicate) {
      throw new Error('DUPLICATE: A department with code "' + cleanCode + '" or name "' + cleanName + '" already exists.');
    }

    var deptId = 'DEPT-' + cleanCode;
    var now = new Date().toISOString();
    var maxSort = all.reduce(function(m, d) { return Math.max(m, Number(d.sortOrder) || 0); }, 0);

    var record = {
      deptId: deptId,
      name: cleanName,
      code: cleanCode,
      description: String(input.description || '').trim(),
      managerEmail: String(input.managerEmail || '').trim().toLowerCase(),
      isActive: 'true',
      sortOrder: Number(input.sortOrder) || (maxSort + 1),
      createdAt: now,
      updatedAt: now
    };

    Database.insert('_Departments', record);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'DEPT_CREATED',
      entityType: 'DEPARTMENT',
      entityId: deptId,
      entityTitle: cleanName,
      status: 'SUCCESS',
      detailsDigest: 'Code: ' + cleanCode
    });

    return toPublic_(record);
  }

  function updateDepartment(user, deptId, input) {
    var dept = Database.getById('_Departments', 'deptId', deptId);
    if (!dept) throw new Error('NOT_FOUND: Department ' + deptId + ' not found.');

    var p = input || {};
    var patch = { updatedAt: new Date().toISOString() };

    if (p.name !== undefined) {
      var newName = String(p.name).trim();
      if (!newName) throw new Error('INVALID_INPUT: Department name cannot be empty.');
      var clash = Database.query('_Departments', function(d) {
        return d.deptId !== deptId && String(d.name).toLowerCase() === newName.toLowerCase();
      });
      if (clash.length) throw new Error('DUPLICATE: Another department is already named "' + newName + '".');
      patch.name = newName;
    }
    if (p.description !== undefined) patch.description = String(p.description).trim();
    if (p.managerEmail !== undefined) patch.managerEmail = String(p.managerEmail).trim().toLowerCase();
    if (p.sortOrder !== undefined && p.sortOrder !== '') patch.sortOrder = Number(p.sortOrder) || 0;
    if (p.isActive !== undefined) patch.isActive = String(isTrue_(p.isActive));

    var updated = Database.update('_Departments', 'deptId', deptId, patch);

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: patch.isActive === 'true' && !isTrue_(dept.isActive) ? 'DEPT_REACTIVATED' : 'DEPT_UPDATED',
      entityType: 'DEPARTMENT',
      entityId: deptId,
      entityTitle: patch.name || dept.name,
      status: 'SUCCESS',
      detailsDigest: 'Updated fields: ' + Object.keys(patch).join(', ')
    });

    return toPublic_(updated);
  }

  /**
   * Safe deactivation and reorganization:
   * Reassigns credentials and people to a target department if provided,
   * avoiding dangling pointers or credential exposure.
   */
  function deactivateDepartment(user, deptId, targetDeptId) {
    var dept = Database.getById('_Departments', 'deptId', deptId);
    if (!dept) throw new Error('NOT_FOUND: Department ' + deptId + ' not found.');

    if (targetDeptId && targetDeptId === deptId) {
      throw new Error('INVALID_INPUT: Choose a different department to move people and credentials into.');
    }

    var reassignedCreds = 0;
    var reassignedUsers = 0;
    var now = new Date().toISOString();

    if (targetDeptId) {
      var targetDept = Database.getById('_Departments', 'deptId', targetDeptId);
      if (!targetDept || !isTrue_(targetDept.isActive)) {
        throw new Error('INVALID_INPUT: The target department must be active.');
      }

      // Secrets stay encrypted; only the department pointer moves (AAD is bound to credId, not department)
      Database.query('_Credentials', function(c) { return c.departmentId === deptId; }).forEach(function(c) {
        Database.update('_Credentials', 'credId', c.credId, { departmentId: targetDeptId, updatedAt: now });
        reassignedCreds++;
      });

      Database.query('_Users', function(u) { return u.departmentId === deptId; }).forEach(function(u) {
        Database.update('_Users', 'userId', u.userId, { departmentId: targetDeptId, updatedAt: now });
        reassignedUsers++;
      });
    }

    Database.update('_Departments', 'deptId', deptId, {
      isActive: 'false',
      updatedAt: now
    });

    AuditService.log({
      userId: user.userId,
      userEmail: user.email,
      action: 'DEPT_DEACTIVATED',
      entityType: 'DEPARTMENT',
      entityId: deptId,
      entityTitle: dept.name,
      status: 'SUCCESS',
      detailsDigest: 'Deactivated. Reassigned to ' + (targetDeptId || 'NONE') +
                     ' (Creds: ' + reassignedCreds + ', Users: ' + reassignedUsers + ')'
    });

    return {
      success: true,
      deptId: deptId,
      reassignedCredentials: reassignedCreds,
      reassignedUsers: reassignedUsers
    };
  }

  return {
    PROPOSED_DEPARTMENTS: PROPOSED_DEPARTMENTS,
    seedDefaultDepartments: seedDefaultDepartments,
    listDepartments: listDepartments,
    getDepartment: getDepartment,
    getDepartmentOverview: getDepartmentOverview,
    addDepartment: addDepartment,
    updateDepartment: updateDepartment,
    deactivateDepartment: deactivateDepartment
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DepartmentService;
}
