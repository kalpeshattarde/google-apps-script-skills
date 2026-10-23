/**
 * HR.gs — Human Resources, employee onboarding, leave management, and balance tracking.
 *
 * Routes:
 *   hr.onboard       editor  { name, email, department?, role?, managerEmail?, quota? } → employee
 *   hr.requestLeave  viewer  { employeeEmail?, leaveType, startDate, endDate, days, reason? } → leaveRequest
 *                            (employeeEmail defaults to the caller; another person's needs editor)
 *   hr.decideLeave   editor  { requestId, decision: 'Approved'|'Rejected', notes? } → leaveRequest
 *   hr.getBalance    viewer  { employeeEmail } → { quota, used, remaining }
 *
 * Tables: Employees, LeaveRequests (Schemas.gs).
 */
const HrModule = {
  name: 'hr',
  tables: ['Employees', 'LeaveRequests'],

  routes: {
    'hr.onboard': { role: 'editor', handler: (p, ctx) => HrModule.onboard_(p, ctx) },
    'hr.onboardEmployee': { role: 'editor', handler: (p, ctx) => HrModule.onboard_(p, ctx) },
    'hr.requestLeave': { role: 'viewer', handler: (p, ctx) => HrModule.requestLeave_(p, ctx) },
    'hr.decideLeave': { role: 'editor', handler: (p, ctx) => HrModule.decideLeave_(p, ctx) },
    'hr.getBalance': { role: 'viewer', handler: (p, ctx) => HrModule.getBalance_(p, ctx) }
  },

  onboard_: function (p, ctx) {
    const name = Validate.value({ type: 'string', required: true, max: 120 }, p.name);
    const email = Validate.value({ type: 'email', required: true }, p.email);
    if (name.error || email.error) {
      throw new AppError('VALIDATION', 'Name and valid email are required.', {
        name: name.error,
        email: email.error
      });
    }

    const empId = p.employeeId || ('EMP-' + Math.floor(1000 + Math.random() * 9000));
    const quota = Number(p.quota) || 20;

    return Db.withLock_(() => {
      return Db.create('Employees', {
        employeeId: empId,
        name: name.value,
        email: email.value,
        department: p.department || 'Engineering',
        role: p.role || 'Team Member',
        managerEmail: p.managerEmail || '',
        status: 'Active',
        annualLeaveQuota: quota,
        leaveUsed: 0,
        joinedAt: (new Date()).toISOString().slice(0, 10)
      }, ctx);
    });
  },

  requestLeave_: function (p, ctx) {
    const self = String((ctx && ctx.email) || '').trim().toLowerCase();
    const asked = String(p.employeeEmail || '').trim().toLowerCase();
    // Viewers request leave for themselves; filing it for someone else (managers, HR) needs editor.
    if (asked && asked !== self && !Auth.atLeast(ctx && ctx.role, 'editor')) {
      throw new AppError('FORBIDDEN', 'You can only request leave for yourself.');
    }
    const empEmail = asked || self;
    const days = Number(p.days);
    if (!empEmail || !days || days <= 0) {
      throw new AppError('VALIDATION', 'Valid employee email and positive days count are required.',
        Object.assign({}, empEmail ? {} : { employeeEmail: 'Enter the employee’s email.' }, days > 0 ? {} : { days: 'Enter a number of days above 0.' }));
    }

    return Db.withLock_(() => {
      const empQuery = Db.query('Employees', { filters: { email: empEmail } }, ctx);
      const employee = (empQuery.rows || [])[0];
      if (!employee) throw new AppError('NOT_FOUND', 'Employee record not found for ' + empEmail);

      const remaining = Number(employee.annualLeaveQuota || 20) - Number(employee.leaveUsed || 0);
      if (days > remaining) {
        throw new AppError('VALIDATION', 'Insufficient leave balance. Remaining: ' + remaining + ' days, requested: ' + days + ' days.');
      }

      return Db.create('LeaveRequests', {
        employeeEmail: empEmail,
        employeeName: employee.name,
        leaveType: p.leaveType || 'Vacation',
        startDate: p.startDate,
        endDate: p.endDate,
        days: days,
        reason: p.reason ? String(p.reason).slice(0, 1000) : '',
        status: 'Pending'
      }, ctx);
    });
  },

  decideLeave_: function (p, ctx) {
    if (!p.requestId || !['Approved', 'Rejected'].includes(p.decision)) {
      throw new AppError('VALIDATION', 'requestId and valid decision (Approved/Rejected) are required.');
    }

    return Db.withLock_(() => {
      const request = Db.get('LeaveRequests', p.requestId, ctx);
      if (!request) throw new AppError('NOT_FOUND', 'Leave request not found.');
      if (request.status !== 'Pending') {
        throw new AppError('CONFLICT', 'Leave request is already ' + request.status + '.');
      }

      if (p.decision === 'Approved') {
        const empQuery = Db.query('Employees', { filters: { email: request.employeeEmail } }, ctx);
        const employee = (empQuery.rows || [])[0];
        if (employee) {
          const newUsed = Number(employee.leaveUsed || 0) + Number(request.days);
          Db.setFields('Employees', employee.id, { leaveUsed: newUsed });
        }
      }

      return Db.setFields('LeaveRequests', request.id, {
        status: p.decision,
        decidedBy: (ctx && ctx.email) || 'admin@local',
        decidedAt: new Date().toISOString(),
        decisionNotes: p.notes ? String(p.notes).slice(0, 1000) : ''
      });
    });
  },

  getBalance_: function (p, ctx) {
    const empEmail = String(p.employeeEmail || (ctx && ctx.email) || '').trim().toLowerCase();
    const empQuery = Db.query('Employees', { filters: { email: empEmail } }, ctx);
    const employee = (empQuery.rows || [])[0];
    if (!employee) throw new AppError('NOT_FOUND', 'Employee not found.');

    const quota = Number(employee.annualLeaveQuota || 20);
    const used = Number(employee.leaveUsed || 0);
    return {
      email: empEmail,
      name: employee.name,
      quota: quota,
      used: used,
      remaining: Math.max(quota - used, 0)
    };
  }
};
