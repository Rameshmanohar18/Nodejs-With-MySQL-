const { pool } = require('../config/db');
const AppError = require('../utils/AppError');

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
    e.status
  FROM employees e
  INNER JOIN departments d ON e.department_id = d.department_id
  LEFT JOIN employees m ON e.manager_id = m.employee_id
`;

/**
 * Lists employees with optional filters and pagination.
 */
async function getEmployees({ page = 1, limit = 20, offset = 0, departmentId, status, minSalary, search }) {
  const conditions = [];
  const params = [];

  if (departmentId !== undefined) {
    conditions.push('e.department_id = ?');
    params.push(Number(departmentId));
  }
  if (status) {
    conditions.push('e.status = ?');
    params.push(status);
  }
  if (minSalary !== undefined) {
    conditions.push('e.salary >= ?');
    params.push(Number(minSalary));
  }
  if (search) {
    conditions.push('(e.employee_name LIKE ? OR e.email LIKE ?)');
    const pattern = `%${search.trim()}%`;
    params.push(pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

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
 * Fetches a single employee by ID.
 */
async function getEmployeeById(employeeId) {
  const [rows] = await pool.execute(
    `${EMPLOYEE_SELECT} WHERE e.employee_id = ?`,
    [Number(employeeId)]
  );
  if (rows.length === 0) {
    throw new AppError(404, `Employee with id ${employeeId} not found.`);
  }
  return rows[0];
}

/**
 * Creates a new employee record.
 */
async function createEmployee(payload) {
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

  return getEmployeeById(result.insertId);
}

/**
 * Updates allowed fields on an existing employee.
 */
async function updateEmployee(employeeId, payload) {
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
    `UPDATE employees SET ${setClauses.join(', ')} WHERE employee_id = ?`,
    values
  );

  return getEmployeeById(employeeId);
}

/**
 * Deletes an employee by ID.
 */
async function deleteEmployee(employeeId) {
  await getEmployeeById(employeeId);
  await pool.execute('DELETE FROM employees WHERE employee_id = ?', [Number(employeeId)]);
  return { deletedId: Number(employeeId) };
}

/**
 * Salary aggregation analytics (Level 2 Aggregations + Level 4 Subqueries + Level 6 CASE WHEN).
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
    LEFT JOIN employees e ON d.department_id = e.department_id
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
    WHERE e.salary > (SELECT AVG(salary) FROM employees)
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
    WHERE e.salary > (
      SELECT AVG(e2.salary)
      FROM employees e2
      WHERE e2.department_id = e.department_id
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
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getSalaryAnalytics,
  getEmployeeRanking
};
