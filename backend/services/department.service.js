const { pool } = require('../config/db');
const AppError = require('../utils/AppError');

/**
 * Lists all departments along with headcount and salary summary.
 */
async function getDepartments() {
  const [rows] = await pool.execute(`
    SELECT
      d.department_id AS departmentId,
      d.department_name AS departmentName,
      d.location,
      COUNT(e.employee_id) AS employeeCount,
      COALESCE(ROUND(AVG(e.salary), 2), 0) AS averageSalary,
      COALESCE(MAX(e.salary), 0) AS highestSalary
    FROM departments d
    LEFT JOIN employees e ON d.department_id = e.department_id
    GROUP BY d.department_id, d.department_name, d.location
    ORDER BY d.department_id ASC
  `);
  return rows;
}

/**
 * Fetches a single department by ID.
 */
async function getDepartmentById(departmentId) {
  const [rows] = await pool.execute(
    `SELECT
      d.department_id AS departmentId,
      d.department_name AS departmentName,
      d.location,
      COUNT(e.employee_id) AS employeeCount
     FROM departments d
     LEFT JOIN employees e ON d.department_id = e.department_id
     WHERE d.department_id = ?
     GROUP BY d.department_id, d.department_name, d.location`,
    [Number(departmentId)]
  );

  if (rows.length === 0) {
    throw new AppError(404, `Department with id ${departmentId} not found.`);
  }
  return rows[0];
}

/**
 * Creates a new department.
 */
async function createDepartment({ departmentName, location }) {
  const [result] = await pool.execute(
    'INSERT INTO departments (department_name, location) VALUES (?, ?)',
    [departmentName.trim(), location.trim()]
  );
  return getDepartmentById(result.insertId);
}

/**
 * Returns departments that currently have zero employees (Level 4 NOT EXISTS).
 */
async function getEmptyDepartments() {
  const [rows] = await pool.execute(`
    SELECT
      d.department_id AS departmentId,
      d.department_name AS departmentName,
      d.location
    FROM departments d
    WHERE NOT EXISTS (
      SELECT 1 FROM employees e WHERE e.department_id = d.department_id
    )
    ORDER BY d.department_id ASC
  `);
  return rows;
}

module.exports = {
  getDepartments,
  getDepartmentById,
  createDepartment,
  getEmptyDepartments
};
