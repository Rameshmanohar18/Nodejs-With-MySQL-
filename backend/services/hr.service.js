const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const hrRepo = require('../repositories/hr.repository');
const employeeService = require('./employee.service');
const { logAudit } = require('./audit.service');

/**
 * Offboards an employee atomically: updates status, sets offboarded_at, deactivates linked user, logs history.
 */
async function offboardEmployee(
  organizationId,
  employeeId,
  { offboardedAt = new Date().toISOString().slice(0, 10), reason = 'Employee offboarded' },
  actorUserId,
  ipAddress = null
) {
  const existing = await employeeService.getEmployeeById(organizationId, employeeId);
  if (existing.status === 'offboarded') {
    throw new AppError(409, 'Employee is already offboarded.');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await connection.execute(
      `UPDATE employees
       SET status = 'offboarded', offboarded_at = ?
       WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL`,
      [offboardedAt, Number(employeeId), Number(organizationId)]
    );

    await connection.execute(
      'UPDATE users SET is_active = FALSE WHERE employee_id = ? AND organization_id = ?',
      [Number(employeeId), Number(organizationId)]
    );

    await hrRepo.insertEmploymentHistory(
      {
        organizationId,
        employeeId,
        eventType: 'OFFBOARDING',
        oldDepartmentId: existing.departmentId,
        oldManagerId: existing.managerId,
        oldStatus: existing.status,
        newStatus: 'offboarded',
        notes: reason,
        changedBy: actorUserId
      },
      connection
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'OFFBOARD',
        entityType: 'employee',
        entityId: employeeId,
        details: { offboardedAt, reason },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return employeeService.getEmployeeById(organizationId, employeeId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Transfers an employee to a new department inside the same organization atomically.
 */
async function transferDepartment(
  organizationId,
  employeeId,
  { departmentId, notes = null },
  actorUserId,
  ipAddress = null
) {
  const existing = await employeeService.getEmployeeById(organizationId, employeeId);
  if (Number(existing.departmentId) === Number(departmentId)) {
    throw new AppError(400, 'Employee is already assigned to this department.');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await employeeService.assertDepartmentInOrg(organizationId, departmentId, connection);

    await connection.execute(
      'UPDATE employees SET department_id = ? WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
      [Number(departmentId), Number(employeeId), Number(organizationId)]
    );

    await hrRepo.insertEmploymentHistory(
      {
        organizationId,
        employeeId,
        eventType: 'DEPARTMENT_TRANSFER',
        oldDepartmentId: existing.departmentId,
        newDepartmentId: departmentId,
        notes: notes || `Transferred from department ${existing.departmentId ?? 'None'} to ${departmentId}`,
        changedBy: actorUserId
      },
      connection
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'DEPARTMENT_TRANSFER',
        entityType: 'employee',
        entityId: employeeId,
        details: { oldDepartmentId: existing.departmentId, newDepartmentId: departmentId },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return employeeService.getEmployeeById(organizationId, employeeId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Reassigns an employee's manager inside the same organization and logs history.
 */
async function reassignManager(
  organizationId,
  employeeId,
  { managerId = null, notes = null },
  actorUserId,
  ipAddress = null
) {
  const existing = await employeeService.getEmployeeById(organizationId, employeeId);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await employeeService.assertManagerInOrg(organizationId, managerId, employeeId, connection);

    await connection.execute(
      'UPDATE employees SET manager_id = ? WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
      [managerId !== null ? Number(managerId) : null, Number(employeeId), Number(organizationId)]
    );

    await hrRepo.insertEmploymentHistory(
      {
        organizationId,
        employeeId,
        eventType: 'MANAGER_CHANGE',
        oldManagerId: existing.managerId,
        newManagerId: managerId,
        notes: notes || 'Manager reassigned',
        changedBy: actorUserId
      },
      connection
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'MANAGER_CHANGE',
        entityType: 'employee',
        entityId: employeeId,
        details: { oldManagerId: existing.managerId, newManagerId: managerId },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return employeeService.getEmployeeById(organizationId, employeeId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Revises an employee's salary atomically and appends a record to employee_salary_history.
 */
async function reviseSalary(
  organizationId,
  employeeId,
  { newSalary, changeReason = null, effectiveDate = new Date().toISOString().slice(0, 10) },
  actorUserId,
  ipAddress = null
) {
  const existing = await employeeService.getEmployeeById(organizationId, employeeId);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await connection.execute(
      'UPDATE employees SET salary = ? WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
      [Number(newSalary), Number(employeeId), Number(organizationId)]
    );

    await hrRepo.insertSalaryHistory(
      {
        organizationId,
        employeeId,
        oldSalary: existing.salary,
        newSalary: Number(newSalary),
        changeReason,
        changedBy: actorUserId,
        effectiveDate
      },
      connection
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'SALARY_REVISION',
        entityType: 'employee',
        entityId: employeeId,
        details: { oldSalary: existing.salary, newSalary: Number(newSalary), changeReason },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return {
      employee: await employeeService.getEmployeeById(organizationId, employeeId),
      salaryHistory: await hrRepo.getSalaryHistory(organizationId, employeeId)
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getSalaryHistory(organizationId, employeeId) {
  await employeeService.getEmployeeById(organizationId, employeeId);
  return hrRepo.getSalaryHistory(organizationId, employeeId);
}

async function getEmploymentHistory(organizationId, employeeId) {
  await employeeService.getEmployeeById(organizationId, employeeId);
  return hrRepo.getEmploymentHistory(organizationId, employeeId);
}

async function getDepartmentTransferReport(organizationId) {
  return hrRepo.getDepartmentTransferReport(organizationId);
}

async function recordAttendance(organizationId, payload, actorUserId = null, ipAddress = null) {
  await employeeService.getEmployeeById(organizationId, payload.employeeId);
  const record = await hrRepo.upsertAttendance({ organizationId, ...payload });

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'UPSERT_ATTENDANCE',
    entityType: 'attendance',
    entityId: record.attendanceId,
    details: { employeeId: payload.employeeId, date: payload.attendanceDate, status: payload.status },
    ipAddress
  });

  return record;
}

async function getAttendance(organizationId, filters) {
  return hrRepo.listAttendance(organizationId, filters);
}

async function getAttendanceSummary(organizationId, filters) {
  return hrRepo.getAttendanceSummary(organizationId, filters);
}

async function submitLeaveRequest(organizationId, payload, actorUserId = null, ipAddress = null) {
  await employeeService.getEmployeeById(organizationId, payload.employeeId);
  const leave = await hrRepo.createLeaveRequest({ organizationId, ...payload });

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'leave_request',
    entityId: leave.leaveId,
    details: { employeeId: payload.employeeId, leaveType: payload.leaveType },
    ipAddress
  });

  return leave;
}

async function getLeaveRequests(organizationId, filters) {
  return hrRepo.listLeaveRequests(organizationId, filters);
}

/**
 * Approves or rejects a pending leave request using conditional state transition
 * to prevent race conditions when two managers act simultaneously.
 */
async function reviewLeaveRequest(
  organizationId,
  leaveId,
  { status, reviewComment = null },
  actorUserId,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await hrRepo.findLeaveById(organizationId, leaveId, connection);
    if (!existing) {
      throw new AppError(404, `Leave request with id ${leaveId} not found.`);
    }

    const affected = await hrRepo.reviewLeaveConditional(
      { organizationId, leaveId, status, reviewedBy: actorUserId, reviewComment },
      connection
    );

    if (affected === 0) {
      throw new AppError(
        409,
        `Leave request ${leaveId} cannot be reviewed because its status is already "${existing.status}".`
      );
    }

    if (status === 'approved') {
      await connection.execute(
        "UPDATE employees SET status = 'on_leave' WHERE employee_id = ? AND organization_id = ? AND status = 'active'",
        [existing.employeeId, Number(organizationId)]
      );
    }

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'LEAVE_REVIEW',
        entityType: 'leave_request',
        entityId: leaveId,
        details: { decision: status, reviewComment },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return hrRepo.findLeaveById(organizationId, leaveId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

module.exports = {
  offboardEmployee,
  transferDepartment,
  reassignManager,
  reviseSalary,
  getSalaryHistory,
  getEmploymentHistory,
  getDepartmentTransferReport,
  recordAttendance,
  getAttendance,
  getAttendanceSummary,
  submitLeaveRequest,
  getLeaveRequests,
  reviewLeaveRequest
};
