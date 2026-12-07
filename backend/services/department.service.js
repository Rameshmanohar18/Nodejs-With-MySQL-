const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

async function getDepartments(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      d.department_id AS departmentId,
      d.organization_id AS organizationId,
      d.department_name AS departmentName,
      d.location,
      COUNT(e.employee_id) AS employeeCount,
      COALESCE(ROUND(AVG(e.salary), 2), 0) AS averageSalary,
      COALESCE(MAX(e.salary), 0) AS highestSalary
    FROM departments d
    LEFT JOIN employees e
      ON d.department_id = e.department_id
      AND e.organization_id = d.organization_id
      AND e.deleted_at IS NULL
    WHERE d.organization_id = ?
    GROUP BY d.department_id, d.organization_id, d.department_name, d.location
    ORDER BY d.department_id ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getDepartmentById(organizationId, departmentId) {
  const [rows] = await pool.execute(
    `SELECT
      d.department_id AS departmentId,
      d.organization_id AS organizationId,
      d.department_name AS departmentName,
      d.location,
      COUNT(e.employee_id) AS employeeCount
     FROM departments d
     LEFT JOIN employees e
       ON d.department_id = e.department_id
       AND e.organization_id = d.organization_id
       AND e.deleted_at IS NULL
     WHERE d.department_id = ? AND d.organization_id = ?
     GROUP BY d.department_id, d.organization_id, d.department_name, d.location`,
    [Number(departmentId), Number(organizationId)]
  );

  if (rows.length === 0) {
    throw new AppError(404, `Department with id ${departmentId} not found.`);
  }
  return rows[0];
}

async function createDepartment(organizationId, { departmentName, location }, actorUserId = null, ipAddress = null) {
  const [result] = await pool.execute(
    'INSERT INTO departments (organization_id, department_name, location) VALUES (?, ?, ?)',
    [Number(organizationId), departmentName.trim(), location.trim()]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'department',
    entityId: result.insertId,
    details: { departmentName: departmentName.trim(), location: location.trim() },
    ipAddress
  });

  return getDepartmentById(organizationId, result.insertId);
}

async function getEmptyDepartments(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      d.department_id AS departmentId,
      d.organization_id AS organizationId,
      d.department_name AS departmentName,
      d.location
    FROM departments d
    WHERE d.organization_id = ?
      AND NOT EXISTS (
        SELECT 1 FROM employees e
        WHERE e.department_id = d.department_id
          AND e.organization_id = d.organization_id
          AND e.deleted_at IS NULL
      )
    ORDER BY d.department_id ASC`,
    [Number(organizationId)]
  );
  return rows;
}

module.exports = {
  getDepartments,
  getDepartmentById,
  createDepartment,
  getEmptyDepartments
};
