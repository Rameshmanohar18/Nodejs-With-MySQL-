const { pool } = require('../config/db');

/**
 * Multi-table join report connecting orders, customers, employees, departments,
 * manager self-join, order_items, and products.
 */
async function getEmployeeSalesReport({ page = 1, limit = 20, offset = 0, departmentId, status }) {
  const conditions = [];
  const params = [];

  if (departmentId !== undefined) {
    conditions.push('d.department_id = ?');
    params.push(Number(departmentId));
  }
  if (status) {
    conditions.push('o.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `
    SELECT COUNT(*) AS total
    FROM orders o
    INNER JOIN employees e ON o.employee_id = e.employee_id
    INNER JOIN departments d ON e.department_id = d.department_id
    INNER JOIN order_items oi ON o.order_id = oi.order_id
    ${whereClause}
    `,
    params
  );
  const total = countRows[0].total;

  const [records] = await pool.query(
    `
    SELECT
      o.order_id AS orderId,
      o.order_date AS orderDate,
      o.status AS orderStatus,
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.city AS customerCity,
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      d.department_name AS department,
      COALESCE(m.employee_name, 'Top Level') AS managerName,
      p.product_id AS productId,
      p.product_name AS productName,
      p.category,
      oi.quantity,
      oi.unit_price AS unitPrice,
      (oi.quantity * oi.unit_price) AS lineTotal
    FROM orders o
    INNER JOIN customers c ON o.customer_id = c.customer_id
    INNER JOIN employees e ON o.employee_id = e.employee_id
    INNER JOIN departments d ON e.department_id = d.department_id
    LEFT JOIN employees m ON e.manager_id = m.employee_id
    INNER JOIN order_items oi ON o.order_id = oi.order_id
    INNER JOIN products p ON oi.product_id = p.product_id
    ${whereClause}
    ORDER BY o.order_date DESC, o.order_id DESC, oi.order_item_id ASC
    LIMIT ? OFFSET ?
    `,
    [...params, Number(limit), Number(offset)]
  );

  const [employeeSummary] = await pool.execute(
    `
    SELECT
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      d.department_name AS department,
      COUNT(DISTINCT o.order_id) AS ordersHandled,
      COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS totalSalesGenerated
    FROM employees e
    INNER JOIN departments d ON e.department_id = d.department_id
    LEFT JOIN orders o ON e.employee_id = o.employee_id
    GROUP BY e.employee_id, e.employee_name, d.department_name
    ORDER BY totalSalesGenerated DESC, e.employee_id ASC
    `
  );

  return {
    records,
    employeeSummary,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
}

/**
 * Department-wise salary share percentage using CTE and SUM() OVER ().
 */
async function getDepartmentSalaryShare() {
  const [rows] = await pool.execute(`
    WITH dept_totals AS (
      SELECT
        d.department_id AS departmentId,
        d.department_name AS department,
        COUNT(e.employee_id) AS employeeCount,
        COALESCE(SUM(e.salary), 0) AS departmentPayroll
      FROM departments d
      LEFT JOIN employees e ON d.department_id = e.department_id
      GROUP BY d.department_id, d.department_name
    )
    SELECT
      departmentId,
      department,
      employeeCount,
      departmentPayroll,
      COALESCE(ROUND(departmentPayroll * 100.0 / NULLIF(SUM(departmentPayroll) OVER (), 0), 2), 0) AS salaryPercentage
    FROM dept_totals
    ORDER BY salaryPercentage DESC
  `);

  return rows;
}

module.exports = {
  getEmployeeSalesReport,
  getDepartmentSalaryShare
};
