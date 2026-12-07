const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const hrRepo = require('../repositories/hr.repository');
const { logAudit } = require('./audit.service');

const EMPLOYEE_SELECT = `
  SELECT
    e.employee_id AS employeeId,
    e.organization_id AS organizationId,
    e.employee_name AS employeeName,
    e.email,
    e.salary,
    e.department_id AS departmentId,
    COALESCE(d.department_name, 'Unassigned') AS department,
    d.location,
    e.manager_id AS managerId,
    m.employee_name AS managerName,
    DATE_FORMAT(e.joining_date, '%Y-%m-%d') AS joiningDate,
    DATE_FORMAT(e.offboarded_at, '%Y-%m-%d') AS offboardedAt,
    e.status,
    e.created_at AS createdAt,
    e.updated_at AS updatedAt
  FROM employees e
  LEFT JOIN departments d ON e.department_id = d.department_id
  LEFT JOIN employees m ON e.manager_id = m.employee_id
`;

async function getEmployees(
  organizationId,
  {
    page = 1,
    limit = 20,
    offset = 0,
    departmentId,
    status,
    minSalary,
    maxSalary,
    withoutManager,
    withoutDepartment,
    search
  }
) {
  const conditions = ['e.organization_id = ?', 'e.deleted_at IS NULL'];
  const params = [Number(organizationId)];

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
  if (withoutDepartment === 'true' || withoutDepartment === true) {
    conditions.push('e.department_id IS NULL');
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
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function getEmployeeById(organizationId, employeeId) {
  const [rows] = await pool.execute(
    `${EMPLOYEE_SELECT} WHERE e.employee_id = ? AND e.organization_id = ? AND e.deleted_at IS NULL`,
    [Number(employeeId), Number(organizationId)]
  );
  if (rows.length === 0) {
    throw new AppError(404, `Employee with id ${employeeId} not found.`);
  }
  return rows[0];
}

async function getEmployeesWithoutManager(organizationId) {
  const [rows] = await pool.execute(
    `${EMPLOYEE_SELECT} WHERE e.organization_id = ? AND e.manager_id IS NULL AND e.deleted_at IS NULL ORDER BY e.employee_id ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getEmployeesWithoutDepartment(organizationId) {
  const [rows] = await pool.execute(
    `${EMPLOYEE_SELECT} WHERE e.organization_id = ? AND e.department_id IS NULL AND e.deleted_at IS NULL ORDER BY e.employee_id ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getReportingHierarchy(organizationId) {
  const [rows] = await pool.execute(
    `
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
      WHERE e.organization_id = ? AND e.manager_id IS NULL AND e.deleted_at IS NULL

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
      WHERE sub.organization_id = ? AND sub.deleted_at IS NULL
    )
    SELECT
      oh.employee_id AS employeeId,
      oh.employee_name AS employeeName,
      oh.manager_id AS managerId,
      COALESCE(d.department_name, 'Unassigned') AS department,
      oh.salary,
      oh.status,
      oh.depth,
      oh.reporting_path AS reportingPath
    FROM org_hierarchy oh
    LEFT JOIN departments d ON oh.department_id = d.department_id
    ORDER BY oh.reporting_path ASC
    `,
    [Number(organizationId), Number(organizationId)]
  );
  return rows;
}

async function assertDepartmentInOrg(organizationId, departmentId, dbClient = pool) {
  if (departmentId === null || departmentId === undefined) return;
  const [rows] = await dbClient.execute(
    'SELECT department_id FROM departments WHERE department_id = ? AND organization_id = ?',
    [Number(departmentId), Number(organizationId)]
  );
  if (rows.length === 0) {
    throw new AppError(400, `Department ${departmentId} does not exist in your organization.`);
  }
}

async function assertManagerInOrg(organizationId, managerId, employeeId = null, dbClient = pool) {
  if (managerId === null || managerId === undefined) return;
  if (employeeId !== null && Number(managerId) === Number(employeeId)) {
    throw new AppError(400, 'An employee cannot be their own manager.');
  }
  const [rows] = await dbClient.execute(
    'SELECT employee_id FROM employees WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
    [Number(managerId), Number(organizationId)]
  );
  if (rows.length === 0) {
    throw new AppError(400, `Manager ${managerId} does not exist in your organization.`);
  }
}

/**
 * Onboards a new employee atomically (creates employee + initial salary history + ONBOARDING event + audit log).
 */
async function createEmployee(organizationId, payload, actorUserId = null, ipAddress = null) {
  const {
    employeeName,
    email,
    salary,
    departmentId = null,
    managerId = null,
    joiningDate,
    status = 'active',
    notes = 'Employee onboarded'
  } = payload;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await assertDepartmentInOrg(organizationId, departmentId, connection);
    await assertManagerInOrg(organizationId, managerId, null, connection);

    const [result] = await connection.execute(
      `INSERT INTO employees
       (organization_id, employee_name, email, salary, department_id, manager_id, joining_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(organizationId),
        employeeName.trim(),
        email.trim().toLowerCase(),
        Number(salary),
        departmentId !== null ? Number(departmentId) : null,
        managerId !== null ? Number(managerId) : null,
        joiningDate.trim(),
        status
      ]
    );
    const employeeId = result.insertId;

    await hrRepo.insertSalaryHistory(
      {
        organizationId,
        employeeId,
        oldSalary: null,
        newSalary: Number(salary),
        changeReason: 'Initial onboarding salary',
        changedBy: actorUserId,
        effectiveDate: joiningDate.trim()
      },
      connection
    );

    await hrRepo.insertEmploymentHistory(
      {
        organizationId,
        employeeId,
        eventType: 'ONBOARDING',
        newDepartmentId: departmentId,
        newManagerId: managerId,
        newStatus: status,
        notes,
        changedBy: actorUserId
      },
      connection
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'CREATE',
        entityType: 'employee',
        entityId: employeeId,
        details: { employeeName: employeeName.trim(), departmentId, salary },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return getEmployeeById(organizationId, employeeId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function updateEmployee(organizationId, employeeId, payload, actorUserId = null, ipAddress = null) {
  const existing = await getEmployeeById(organizationId, employeeId);

  if (payload.departmentId !== undefined) {
    await assertDepartmentInOrg(organizationId, payload.departmentId);
  }
  if (payload.managerId !== undefined) {
    await assertManagerInOrg(organizationId, payload.managerId, employeeId);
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
      if (key === 'email') values.push(payload[key].trim().toLowerCase());
      else if (key === 'employeeName' || key === 'joiningDate') values.push(payload[key].trim());
      else if (key === 'managerId' || key === 'departmentId') {
        values.push(payload[key] !== null ? Number(payload[key]) : null);
      } else if (key === 'salary') {
        values.push(Number(payload[key]));
      } else {
        values.push(payload[key]);
      }
    }
  }

  values.push(Number(employeeId), Number(organizationId));
  await pool.execute(
    `UPDATE employees SET ${setClauses.join(', ')} WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL`,
    values
  );

  if (payload.status !== undefined && payload.status !== existing.status) {
    await hrRepo.insertEmploymentHistory({
      organizationId,
      employeeId,
      eventType: 'STATUS_CHANGE',
      oldStatus: existing.status,
      newStatus: payload.status,
      notes: 'Status updated via employee update',
      changedBy: actorUserId
    });
  }

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'UPDATE',
    entityType: 'employee',
    entityId: employeeId,
    details: payload,
    ipAddress
  });

  return getEmployeeById(organizationId, employeeId);
}

async function updateEmployeeStatus(organizationId, employeeId, status, actorUserId = null, ipAddress = null) {
  const existing = await getEmployeeById(organizationId, employeeId);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await connection.execute(
      'UPDATE employees SET status = ? WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
      [status, Number(employeeId), Number(organizationId)]
    );

    await hrRepo.insertEmploymentHistory(
      {
        organizationId,
        employeeId,
        eventType: 'STATUS_CHANGE',
        oldStatus: existing.status,
        newStatus: status,
        notes: `Status changed from ${existing.status} to ${status}`,
        changedBy: actorUserId
      },
      connection
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'STATUS_CHANGE',
        entityType: 'employee',
        entityId: employeeId,
        details: { previousStatus: existing.status, newStatus: status },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return getEmployeeById(organizationId, employeeId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function deleteEmployee(organizationId, employeeId, actorUserId = null, ipAddress = null) {
  await getEmployeeById(organizationId, employeeId);
  await pool.execute(
    `UPDATE employees SET deleted_at = CURRENT_TIMESTAMP, status = 'inactive' WHERE employee_id = ? AND organization_id = ?`,
    [Number(employeeId), Number(organizationId)]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'DELETE',
    entityType: 'employee',
    entityId: employeeId,
    details: { softDeleted: true },
    ipAddress
  });

  return { deletedId: Number(employeeId) };
}

async function getSalaryAnalytics(organizationId) {
  const [[companySummary]] = await pool.execute(
    `SELECT
      COUNT(*) AS totalEmployees,
      COALESCE(SUM(salary), 0) AS totalPayroll,
      COALESCE(ROUND(AVG(salary), 2), 0) AS averageSalary,
      COALESCE(MIN(salary), 0) AS minSalary,
      COALESCE(MAX(salary), 0) AS maxSalary
    FROM employees
    WHERE organization_id = ? AND deleted_at IS NULL`,
    [Number(organizationId)]
  );

  const [byDepartment] = await pool.execute(
    `SELECT
      d.department_id AS departmentId,
      d.department_name AS department,
      COUNT(e.employee_id) AS employeeCount,
      COALESCE(SUM(e.salary), 0) AS totalSalary,
      COALESCE(ROUND(AVG(e.salary), 2), 0) AS averageSalary,
      COALESCE(MIN(e.salary), 0) AS minSalary,
      COALESCE(MAX(e.salary), 0) AS maxSalary
    FROM departments d
    LEFT JOIN employees e
      ON d.department_id = e.department_id
      AND e.organization_id = d.organization_id
      AND e.deleted_at IS NULL
    WHERE d.organization_id = ?
    GROUP BY d.department_id, d.department_name
    ORDER BY averageSalary DESC`,
    [Number(organizationId)]
  );

  const [aboveCompanyAverage] = await pool.execute(
    `SELECT
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      COALESCE(d.department_name, 'Unassigned') AS department,
      e.salary
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.department_id
    WHERE e.organization_id = ?
      AND e.deleted_at IS NULL
      AND e.salary > (SELECT AVG(salary) FROM employees WHERE organization_id = ? AND deleted_at IS NULL)
    ORDER BY e.salary DESC`,
    [Number(organizationId), Number(organizationId)]
  );

  const [aboveDepartmentAverage] = await pool.execute(
    `SELECT
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      d.department_name AS department,
      e.salary
    FROM employees e
    INNER JOIN departments d ON e.department_id = d.department_id
    WHERE e.organization_id = ?
      AND e.deleted_at IS NULL
      AND e.salary > (
        SELECT AVG(e2.salary)
        FROM employees e2
        WHERE e2.department_id = e.department_id
          AND e2.organization_id = e.organization_id
          AND e2.deleted_at IS NULL
      )
    ORDER BY d.department_name ASC, e.salary DESC`,
    [Number(organizationId)]
  );

  const [salaryBands] = await pool.execute(
    `SELECT
      CASE
        WHEN salary >= 70000 THEN 'High'
        WHEN salary >= 50000 THEN 'Medium'
        ELSE 'Low'
      END AS salaryBand,
      COUNT(*) AS employeeCount,
      ROUND(AVG(salary), 2) AS averageSalary
    FROM employees
    WHERE organization_id = ? AND deleted_at IS NULL
    GROUP BY salaryBand
    ORDER BY averageSalary DESC`,
    [Number(organizationId)]
  );

  return {
    companySummary,
    byDepartment,
    aboveCompanyAverage,
    aboveDepartmentAverage,
    salaryBands
  };
}

async function getEmployeeRanking(organizationId, { departmentId, top } = {}) {
  const outerConditions = [];
  const params = [Number(organizationId)];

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
      WHERE e.organization_id = ? AND e.deleted_at IS NULL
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
  getEmployeesWithoutDepartment,
  getReportingHierarchy,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  deleteEmployee,
  getSalaryAnalytics,
  getEmployeeRanking,
  assertDepartmentInOrg,
  assertManagerInOrg
};
