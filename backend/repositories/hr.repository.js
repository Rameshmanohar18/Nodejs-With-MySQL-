const { pool } = require('../config/db');

/**
 * Repository for HR tables: salary history, employment history, attendance, and leave requests.
 */
async function insertSalaryHistory(
  { organizationId, employeeId, oldSalary, newSalary, changeReason, changedBy, effectiveDate },
  dbClient = pool
) {
  const [result] = await dbClient.execute(
    `INSERT INTO employee_salary_history
     (organization_id, employee_id, old_salary, new_salary, change_reason, changed_by, effective_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(organizationId),
      Number(employeeId),
      oldSalary !== null && oldSalary !== undefined ? Number(oldSalary) : null,
      Number(newSalary),
      changeReason || null,
      changedBy ? Number(changedBy) : null,
      effectiveDate
    ]
  );
  return result.insertId;
}

async function insertEmploymentHistory(
  {
    organizationId,
    employeeId,
    eventType,
    oldDepartmentId = null,
    newDepartmentId = null,
    oldManagerId = null,
    newManagerId = null,
    oldStatus = null,
    newStatus = null,
    notes = null,
    changedBy = null
  },
  dbClient = pool
) {
  const [result] = await dbClient.execute(
    `INSERT INTO employee_employment_history
     (organization_id, employee_id, event_type, old_department_id, new_department_id, old_manager_id, new_manager_id, old_status, new_status, notes, changed_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(organizationId),
      Number(employeeId),
      eventType,
      oldDepartmentId ? Number(oldDepartmentId) : null,
      newDepartmentId ? Number(newDepartmentId) : null,
      oldManagerId ? Number(oldManagerId) : null,
      newManagerId ? Number(newManagerId) : null,
      oldStatus,
      newStatus,
      notes,
      changedBy ? Number(changedBy) : null
    ]
  );
  return result.insertId;
}

async function getSalaryHistory(organizationId, employeeId) {
  const [rows] = await pool.execute(
    `SELECT
      sh.salary_history_id AS salaryHistoryId,
      sh.employee_id AS employeeId,
      sh.old_salary AS oldSalary,
      sh.new_salary AS newSalary,
      ROUND(sh.new_salary - COALESCE(sh.old_salary, 0), 2) AS raiseAmount,
      LEAD(sh.new_salary) OVER (PARTITION BY sh.employee_id ORDER BY sh.effective_date ASC, sh.salary_history_id ASC) AS nextSalary,
      sh.change_reason AS changeReason,
      DATE_FORMAT(sh.effective_date, '%Y-%m-%d') AS effectiveDate,
      u.username AS changedByUsername,
      sh.created_at AS createdAt
     FROM employee_salary_history sh
     LEFT JOIN users u ON sh.changed_by = u.user_id
     WHERE sh.organization_id = ? AND sh.employee_id = ?
     ORDER BY sh.effective_date DESC, sh.salary_history_id DESC`,
    [Number(organizationId), Number(employeeId)]
  );
  return rows;
}

async function getEmploymentHistory(organizationId, employeeId) {
  const [rows] = await pool.execute(
    `SELECT
      eh.history_id AS historyId,
      eh.employee_id AS employeeId,
      eh.event_type AS eventType,
      od.department_name AS oldDepartment,
      nd.department_name AS newDepartment,
      om.employee_name AS oldManager,
      nm.employee_name AS newManager,
      eh.old_status AS oldStatus,
      eh.new_status AS newStatus,
      eh.notes,
      u.username AS changedByUsername,
      eh.created_at AS createdAt
     FROM employee_employment_history eh
     LEFT JOIN departments od ON eh.old_department_id = od.department_id
     LEFT JOIN departments nd ON eh.new_department_id = nd.department_id
     LEFT JOIN employees om ON eh.old_manager_id = om.employee_id
     LEFT JOIN employees nm ON eh.new_manager_id = nm.employee_id
     LEFT JOIN users u ON eh.changed_by = u.user_id
     WHERE eh.organization_id = ? AND eh.employee_id = ?
     ORDER BY eh.created_at DESC, eh.history_id DESC`,
    [Number(organizationId), Number(employeeId)]
  );
  return rows;
}

async function getDepartmentTransferReport(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      eh.history_id AS historyId,
      eh.employee_id AS employeeId,
      e.employee_name AS employeeName,
      COALESCE(od.department_name, 'Unassigned') AS fromDepartment,
      COALESCE(nd.department_name, 'Unassigned') AS toDepartment,
      eh.notes,
      u.username AS approvedBy,
      eh.created_at AS transferredAt
     FROM employee_employment_history eh
     INNER JOIN employees e ON eh.employee_id = e.employee_id
     LEFT JOIN departments od ON eh.old_department_id = od.department_id
     LEFT JOIN departments nd ON eh.new_department_id = nd.department_id
     LEFT JOIN users u ON eh.changed_by = u.user_id
     WHERE eh.organization_id = ? AND eh.event_type = 'DEPARTMENT_TRANSFER'
     ORDER BY eh.created_at DESC`,
    [Number(organizationId)]
  );
  return rows;
}

async function upsertAttendance({ organizationId, employeeId, attendanceDate, checkIn, checkOut, status, notes }) {
  await pool.execute(
    `INSERT INTO employee_attendance
     (organization_id, employee_id, attendance_date, check_in, check_out, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       check_in = VALUES(check_in),
       check_out = VALUES(check_out),
       status = VALUES(status),
       notes = VALUES(notes)`,
    [
      Number(organizationId),
      Number(employeeId),
      attendanceDate,
      checkIn || null,
      checkOut || null,
      status,
      notes || null
    ]
  );

  const [rows] = await pool.execute(
    `SELECT
      a.attendance_id AS attendanceId,
      a.employee_id AS employeeId,
      e.employee_name AS employeeName,
      DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS attendanceDate,
      a.check_in AS checkIn,
      a.check_out AS checkOut,
      a.status,
      a.notes
     FROM employee_attendance a
     INNER JOIN employees e ON a.employee_id = e.employee_id
     WHERE a.organization_id = ? AND a.employee_id = ? AND a.attendance_date = ?`,
    [Number(organizationId), Number(employeeId), attendanceDate]
  );
  return rows[0];
}

async function listAttendance(organizationId, { employeeId, startDate, endDate, status }) {
  const conditions = ['a.organization_id = ?'];
  const params = [Number(organizationId)];

  if (employeeId !== undefined) {
    conditions.push('a.employee_id = ?');
    params.push(Number(employeeId));
  }
  if (startDate && endDate) {
    conditions.push('a.attendance_date BETWEEN ? AND ?');
    params.push(startDate, endDate);
  }
  if (status) {
    conditions.push('a.status = ?');
    params.push(status);
  }

  const [rows] = await pool.execute(
    `SELECT
      a.attendance_id AS attendanceId,
      a.employee_id AS employeeId,
      e.employee_name AS employeeName,
      COALESCE(d.department_name, 'Unassigned') AS department,
      DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS attendanceDate,
      a.check_in AS checkIn,
      a.check_out AS checkOut,
      a.status,
      a.notes
     FROM employee_attendance a
     INNER JOIN employees e ON a.employee_id = e.employee_id
     LEFT JOIN departments d ON e.department_id = d.department_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY a.attendance_date DESC, a.employee_id ASC`,
    params
  );
  return rows;
}

async function getAttendanceSummary(organizationId, { startDate, endDate }) {
  const joinCond =
    startDate && endDate ? 'AND a.attendance_date BETWEEN ? AND ?' : '';
  const params =
    startDate && endDate
      ? [startDate, endDate, Number(organizationId)]
      : [Number(organizationId)];

  const [rows] = await pool.execute(
    `SELECT
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      COALESCE(d.department_name, 'Unassigned') AS department,
      COUNT(a.attendance_id) AS totalLoggedDays,
      SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS presentDays,
      SUM(CASE WHEN a.status = 'half_day' THEN 1 ELSE 0 END) AS halfDays,
      SUM(CASE WHEN a.status = 'leave' THEN 1 ELSE 0 END) AS leaveDays,
      SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absentDays
     FROM employees e
     LEFT JOIN departments d ON e.department_id = d.department_id
     LEFT JOIN employee_attendance a
       ON e.employee_id = a.employee_id
       AND a.organization_id = e.organization_id
       ${joinCond}
     WHERE e.organization_id = ? AND e.deleted_at IS NULL
     GROUP BY e.employee_id, e.employee_name, d.department_name
     ORDER BY e.employee_id ASC`,
    params
  );
  return rows;
}

async function createLeaveRequest({ organizationId, employeeId, leaveType, startDate, endDate, reason }) {
  const [result] = await pool.execute(
    `INSERT INTO leave_requests (organization_id, employee_id, leave_type, start_date, end_date, reason, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [Number(organizationId), Number(employeeId), leaveType, startDate, endDate, reason || null]
  );
  return findLeaveById(organizationId, result.insertId);
}

async function findLeaveById(organizationId, leaveId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      l.leave_id AS leaveId,
      l.organization_id AS organizationId,
      l.employee_id AS employeeId,
      e.employee_name AS employeeName,
      l.leave_type AS leaveType,
      DATE_FORMAT(l.start_date, '%Y-%m-%d') AS startDate,
      DATE_FORMAT(l.end_date, '%Y-%m-%d') AS endDate,
      DATEDIFF(l.end_date, l.start_date) + 1 AS totalDays,
      l.reason,
      l.status,
      l.reviewed_by AS reviewedBy,
      u.username AS reviewedByUsername,
      l.reviewed_at AS reviewedAt,
      l.review_comment AS reviewComment,
      l.created_at AS createdAt
     FROM leave_requests l
     INNER JOIN employees e ON l.employee_id = e.employee_id
     LEFT JOIN users u ON l.reviewed_by = u.user_id
     WHERE l.leave_id = ? AND l.organization_id = ?`,
    [Number(leaveId), Number(organizationId)]
  );
  return rows[0] || null;
}

async function listLeaveRequests(organizationId, { employeeId, status }) {
  const conditions = ['l.organization_id = ?'];
  const params = [Number(organizationId)];

  if (employeeId !== undefined) {
    conditions.push('l.employee_id = ?');
    params.push(Number(employeeId));
  }
  if (status) {
    conditions.push('l.status = ?');
    params.push(status);
  }

  const [rows] = await pool.execute(
    `SELECT
      l.leave_id AS leaveId,
      l.employee_id AS employeeId,
      e.employee_name AS employeeName,
      l.leave_type AS leaveType,
      DATE_FORMAT(l.start_date, '%Y-%m-%d') AS startDate,
      DATE_FORMAT(l.end_date, '%Y-%m-%d') AS endDate,
      DATEDIFF(l.end_date, l.start_date) + 1 AS totalDays,
      l.reason,
      l.status,
      l.reviewed_at AS reviewedAt,
      l.review_comment AS reviewComment,
      l.created_at AS createdAt
     FROM leave_requests l
     INNER JOIN employees e ON l.employee_id = e.employee_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY l.created_at DESC, l.leave_id DESC`,
    params
  );
  return rows;
}

async function reviewLeaveConditional(
  { organizationId, leaveId, status, reviewedBy, reviewComment },
  dbClient
) {
  const [result] = await dbClient.execute(
    `UPDATE leave_requests
     SET status = ?, reviewed_by = ?, reviewed_at = NOW(), review_comment = ?
     WHERE leave_id = ? AND organization_id = ? AND status = 'pending'`,
    [status, Number(reviewedBy), reviewComment || null, Number(leaveId), Number(organizationId)]
  );
  return result.affectedRows;
}

module.exports = {
  insertSalaryHistory,
  insertEmploymentHistory,
  getSalaryHistory,
  getEmploymentHistory,
  getDepartmentTransferReport,
  upsertAttendance,
  listAttendance,
  getAttendanceSummary,
  createLeaveRequest,
  findLeaveById,
  listLeaveRequests,
  reviewLeaveConditional
};
