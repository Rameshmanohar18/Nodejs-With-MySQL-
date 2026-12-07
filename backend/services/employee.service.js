const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

const EMPLOYEE_SELECT = `
  SELECT
    e.employee_id AS employeeId,
    e.employee_name AS employeeName,
    e.email,
    e.salary,
    e.department_id AS departmentId,
    d.department_name AS department,
    d.location,
    e.manager_id AS managerId,
    m.employee_name AS managerName,
    DATE_FORMAT(e.joining_date, '%Y-%m-%d') AS joiningDate,
    e.status,
    e.created_at AS createdAt,
    e.updated_at AS updatedAt
  FROM employees e
  INNER JOIN departments d ON e.department_id = d.department_id
  LEFT JOIN employees m ON e.manager_id = m.employee_id
`;

/**
 * Lists non-deleted employees with search, salary range, manager filter, and pagination.
 */
async function getEmployees({
  page = 1,
  limit = 20,
  offset = 0,
  departmentId,
  status,
  minSalary,
  maxSalary,
  withoutManager,
  search
}) {
  const conditions = ['e.deleted_at IS NULL'];
  const params = [];

  if (departmentId !== undefined) {
    conditions.push('e.department_id = ?');
    params.push(Number(departmentId));
  }
  if (status) {
    conditions.push('e.status = ?');
    params.push(status);
  }
  if (minSalary !== undefined && maxSalary !== undefined) {
    conditions.push('e.salary BETWEEN ? AND ?');
    params.push(Number(minSalary), Number(maxSalary));
  } else if (minSalary !== undefined) {
    conditions.push('e.salary >= ?');
    params.push(Number(minSalary));
  } else if (maxSalary !== undefined) {
    conditions.push('e.salary <= ?');
    params.push(Number(maxSalary));
  }
  if (withoutManager === 'true' || withoutManager === true) {
    conditions.push('e.manager_id IS NULL');
  }
  if (search) {
    conditions.push('(e.employee_name LIKE ? OR e.email LIKE ?)');
    const pattern = `%${search.trim()}%`;
    params.push(pattern, pattern);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM employees e ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `${EMPLOYEE_SELECT} ${whereClause} ORDER BY e.employee_id ASC LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    employees: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
}

/**
 * Fetches a single non-deleted employee by ID.
 */
async function getEmployeeById(employeeId) {
  const [rows] = await pool.execute(
    `${EMPLOYEE_SELECT} WHERE e.employee_id = ? AND e.deleted_at IS NULL`,
    [Number(employeeId)]
  );
  if (rows.length === 0) {
    throw new AppError(404, `Employee with id ${employeeId} not found.`);
  }
  return rows[0];
}

/**
 * Returns top-level employees who do not have a manager (IS NULL).
 */
async function getEmployeesWithoutManager() {
  const [rows] = await pool.execute(
    `${EMPLOYEE_SELECT} WHERE e.manager_id IS NULL AND e.deleted_at IS NULL ORDER BY e.employee_id ASC`
  );
  return rows;
}

/**
 * Returns the full employee reporting hierarchy using a Recursive CTE.
 */
async function getReportingHierarchy() {
  const [rows] = await pool.execute(`
    WITH RECURSIVE org_hierarchy AS (
      SELECT
        e.employee_id,
        e.employee_name,
        e.manager_id,
        e.department_id,
        e.salary,
        e.status,
        0 AS depth,
        CAST(e.employee_name AS CHAR(500)) AS reporting_path
      FROM employees e
      WHERE e.manager_id IS NULL AND e.deleted_at IS NULL

      UNION ALL

      SELECT
        sub.employee_id,
        sub.employee_name,
        sub.manager_id,
        sub.department_id,
        sub.salary,
        sub.status,
        oh.depth + 1 AS depth,
        CONCAT(oh.reporting_path, ' -> ', sub.employee_name) AS reporting_path
      FROM employees sub
      INNER JOIN org_hierarchy oh ON sub.manager_id = oh.employee_id
      WHERE sub.deleted_at IS NULL
    )
    SELECT
      oh.employee_id AS employeeId,
      oh.employee_name AS employeeName,
      oh.manager_id AS managerId,
      d.department_name AS department,
      oh.salary,
      oh.status,
      oh.depth,
      oh.reporting_path AS reportingPath
    FROM org_hierarchy oh
    INNER JOIN departments d ON oh.department_id = d.department_id
    ORDER BY oh.reporting_path ASC
  `);
  return rows;
}

/**
 * Creates a new employee record and logs an audit entry.
 */
async function createEmployee(payload, actorUserId = null, ipAddress = null) {
  const {
    employeeName,
    email,
    salary,
    departmentId,
    managerId = null,
    joiningDate,
    status = 'active'
  } = payload;

  const [result] = await pool.execute(
    `INSERT INTO employees (employee_name, email, salary, department_id, manager_id, joining_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      employeeName.trim(),
      email.trim().toLowerCase(),
      Number(salary),
      Number(departmentId),
      managerId !== null ? Number(managerId) : null,
      joiningDate.trim(),
      status
    ]
  );

  const employee = await getEmployeeById(result.insertId);
  await logAudit({
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'employee',
    entityId: employee.employeeId,
    details: { employeeName: employee.employeeName, departmentId: employee.departmentId },
    ipAddress
  });

  return employee;
}

/**
 * Updates allowed fields on an existing employee and records an audit log.
 */
async function updateEmployee(employeeId, payload, actorUserId = null, ipAddress = null) {
  await getEmployeeById(employeeId);

  if (payload.managerId !== undefined && Number(payload.managerId) === Number(employeeId)) {
    throw new AppError(400, 'An employee cannot be their own manager.');
  }

  const fieldMap = {
    employeeName: 'employee_name',
    email: 'email',
    salary: 'salary',
    departmentId: 'department_id',
    managerId: 'manager_id',
    joiningDate: 'joining_date',
    status: 'status'
  };

  const setClauses = [];
  const values = [];

  for (const [key, column] of Object.entries(fieldMap)) {
    if (payload[key] !== undefined) {
      setClauses.push(`${column} = ?`);
      if (key === 'email') {
        values.push(payload[key].trim().toLowerCase());
      } else if (key === 'employeeName' || key === 'joiningDate') {
        values.push(payload[key].trim());
      } else if (key === 'managerId') {
        values.push(payload[key] !== null ? Number(payload[key]) : null);
      } else if (key === 'salary' || key === 'departmentId') {
        values.push(Number(payload[key]));
      } else {
        values.push(payload[key]);
      }
    }
  }

  values.push(Number(employeeId));
  await pool.execute(
    `UPDATE employees SET ${setClauses.join(', ')} WHERE employee_id = ? AND deleted_at IS NULL`,
    values
  );

  const updated = await getEmployeeById(employeeId);
  await logAudit({
    userId: actorUserId,
    action: 'UPDATE',
    entityType: 'employee',
    entityId: employeeId,
    details: payload,
    ipAddress
  });

  return updated;
}

/**
 * Activates or deactivates an employee.
 */
async function updateEmployeeStatus(employeeId, status, actorUserId = null, ipAddress = null) {
  await getEmployeeById(employeeId);
  await pool.execute(
    'UPDATE employees SET status = ? WHERE employee_id = ? AND deleted_at IS NULL',
    [status, Number(employeeId)]
  );

  await logAudit({
    userId: actorUserId,
    action: 'STATUS_CHANGE',
    entityType: 'employee',
    entityId: employeeId,
    details: { status },
    ipAddress
  });

  return getEmployeeById(employeeId);
}

/**
 * Soft-deletes an employee for historical order retention.
 */
async function deleteEmployee(employeeId, actorUserId = null, ipAddress = null) {
  await getEmployeeById(employeeId);
  await pool.execute(
    `UPDATE employees SET deleted_at = CURRENT_TIMESTAMP, status = 'inactive' WHERE employee_id = ?`,
    [Number(employeeId)]
  );

  await logAudit({
    userId: actorUserId,
    action: 'DELETE',
    entityType: 'employee',
    entityId: employeeId,
    details: { softDeleted: true },
    ipAddress
  });

  return { deletedId: Number(employeeId) };
}

/**
 * Salary aggregation analytics (Aggregations + Subqueries + CASE WHEN).
 */
async function getSalaryAnalytics() {
  const [[companySummary]] = await pool.execute(`
    SELECT
      COUNT(*) AS totalEmployees,
      COALESCE(SUM(salary), 0) AS totalPayroll,
      COALESCE(ROUND(AVG(salary), 2), 0) AS averageSalary,
      COALESCE(MIN(salary), 0) AS minSalary,
      COALESCE(MAX(salary), 0) AS maxSalary
    FROM employees
    WHERE deleted_at IS NULL
  `);

  const [byDepartment] = await pool.execute(`
    SELECT
      d.department_id AS departmentId,
      d.department_name AS department,
      COUNT(e.employee_id) AS employeeCount,
      COALESCE(SUM(e.salary), 0) AS totalSalary,
      COALESCE(ROUND(AVG(e.salary), 2), 0) AS averageSalary,
      COALESCE(MIN(e.salary), 0) AS minSalary,
      COALESCE(MAX(e.salary), 0) AS maxSalary
    FROM departments d
    LEFT JOIN employees e ON d.department_id = e.department_id AND e.deleted_at IS NULL
    GROUP BY d.department_id, d.department_name
    ORDER BY averageSalary DESC
  `);

  const [aboveCompanyAverage] = await pool.execute(`
    SELECT
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      d.department_name AS department,
      e.salary
    FROM employees e
    INNER JOIN departments d ON e.department_id = d.department_id
    WHERE e.deleted_at IS NULL
      AND e.salary > (SELECT AVG(salary) FROM employees WHERE deleted_at IS NULL)
    ORDER BY e.salary DESC
  `);

  const [aboveDepartmentAverage] = await pool.execute(`
    SELECT
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      d.department_name AS department,
      e.salary
    FROM employees e
    INNER JOIN departments d ON e.department_id = d.department_id
    WHERE e.deleted_at IS NULL
      AND e.salary > (
        SELECT AVG(e2.salary)
        FROM employees e2
        WHERE e2.department_id = e.department_id AND e2.deleted_at IS NULL
      )
    ORDER BY d.department_name ASC, e.salary DESC
  `);

  const [salaryBands] = await pool.execute(`
    SELECT
      CASE
        WHEN salary >= 70000 THEN 'High'
        WHEN salary >= 50000 THEN 'Medium'
        ELSE 'Low'
      END AS salaryBand,
      COUNT(*) AS employeeCount,
      ROUND(AVG(salary), 2) AS averageSalary
    FROM employees
    WHERE deleted_at IS NULL
    GROUP BY salaryBand
    ORDER BY averageSalary DESC
  `);

  return {
    companySummary,
    byDepartment,
    aboveCompanyAverage,
    aboveDepartmentAverage,
    salaryBands
  };
}

/**
 * Employee salary ranking using SQL Window Functions (DENSE_RANK, RANK, ROW_NUMBER).
 */
async function getEmployeeRanking({ departmentId, top } = {}) {
  const outerConditions = [];
  const params = [];

  if (departmentId !== undefined) {
    outerConditions.push('departmentId = ?');
    params.push(Number(departmentId));
  }
  if (top !== undefined) {
    outerConditions.push('`rank` <= ?');
    params.push(Number(top));
  }

  const whereClause = outerConditions.length > 0 ? `WHERE ${outerConditions.join(' AND ')}` : '';

  const [rows] = await pool.execute(
    `
    SELECT
      employeeId,
      employeeName,
      departmentId,
      department,
      salary,
      \`rank\`,
      standardRank,
      rowNumber
    FROM (
      SELECT
        e.employee_id AS employeeId,
        e.employee_name AS employeeName,
        d.department_id AS departmentId,
        d.department_name AS department,
        e.salary,
        DENSE_RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS \`rank\`,
        RANK() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC) AS standardRank,
        ROW_NUMBER() OVER (PARTITION BY e.department_id ORDER BY e.salary DESC, e.employee_id ASC) AS rowNumber
      FROM employees e
      INNER JOIN departments d ON e.department_id = d.department_id
      WHERE e.deleted_at IS NULL
    ) ranked
    ${whereClause}
    ORDER BY departmentId ASC, \`rank\` ASC, employeeId ASC
    `,
    params
  );

  return rows;
}

module.exports = {
  getEmployees,
  getEmployeeById,
  getEmployeesWithoutManager,
  getReportingHierarchy,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  deleteEmployee,
  getSalaryAnalytics,
  getEmployeeRanking
};
