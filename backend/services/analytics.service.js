const { pool } = require('../config/db');
const orderService = require('./order.service');
const customerService = require('./customer.service');
const productService = require('./product.service');

async function getEmployeeSalesReport(organizationId, { page = 1, limit = 20, offset = 0, departmentId, status }) {
  const conditions = ['o.organization_id = ?', 'o.deleted_at IS NULL', 'e.deleted_at IS NULL'];
  const params = [Number(organizationId)];

  if (departmentId !== undefined) {
    conditions.push('d.department_id = ?');
    params.push(Number(departmentId));
  }
  if (status) {
    conditions.push('o.status = ?');
    params.push(status);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute(
    `
    SELECT COUNT(*) AS total
    FROM orders o
    INNER JOIN employees e ON o.employee_id = e.employee_id
    LEFT JOIN departments d ON e.department_id = d.department_id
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
      o.order_number AS orderNumber,
      o.order_date AS orderDate,
      o.status AS orderStatus,
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.city AS customerCity,
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      COALESCE(d.department_name, 'Unassigned') AS department,
      COALESCE(m.employee_name, 'Top Level') AS managerName,
      p.product_id AS productId,
      p.product_name AS productName,
      cat.category_name AS category,
      oi.quantity,
      oi.unit_price AS unitPrice,
      (oi.quantity * oi.unit_price) AS lineTotal
    FROM orders o
    INNER JOIN customers c ON o.customer_id = c.customer_id
    INNER JOIN employees e ON o.employee_id = e.employee_id
    LEFT JOIN departments d ON e.department_id = d.department_id
    LEFT JOIN employees m ON e.manager_id = m.employee_id
    INNER JOIN order_items oi ON o.order_id = oi.order_id
    INNER JOIN products p ON oi.product_id = p.product_id
    INNER JOIN categories cat ON p.category_id = cat.category_id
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
      COALESCE(d.department_name, 'Unassigned') AS department,
      COUNT(DISTINCT o.order_id) AS ordersHandled,
      COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS totalSalesGenerated
    FROM employees e
    LEFT JOIN departments d ON e.department_id = d.department_id
    LEFT JOIN orders o
      ON e.employee_id = o.employee_id
      AND o.organization_id = e.organization_id
      AND o.deleted_at IS NULL
    WHERE e.organization_id = ? AND e.deleted_at IS NULL
    GROUP BY e.employee_id, e.employee_name, d.department_name
    ORDER BY totalSalesGenerated DESC, e.employee_id ASC
    `,
    [Number(organizationId)]
  );

  return {
    records,
    employeeSummary,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function getDepartmentSalaryShare(organizationId) {
  const [rows] = await pool.execute(
    `
    WITH dept_totals AS (
      SELECT
        d.department_id AS departmentId,
        d.department_name AS department,
        COUNT(e.employee_id) AS employeeCount,
        COALESCE(SUM(e.salary), 0) AS departmentPayroll
      FROM departments d
      LEFT JOIN employees e
        ON d.department_id = e.department_id
        AND e.organization_id = d.organization_id
        AND e.deleted_at IS NULL
      WHERE d.organization_id = ?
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
    `,
    [Number(organizationId)]
  );

  return rows;
}

async function getEmployeeRevenueRankings(organizationId, { month } = {}) {
  const conditions = [
    'o.organization_id = ?',
    "o.status <> 'cancelled'",
    'o.deleted_at IS NULL',
    'e.deleted_at IS NULL'
  ];
  const params = [Number(organizationId)];

  if (month) {
    conditions.push("DATE_FORMAT(o.order_date, '%Y-%m') = ?");
    params.push(month.trim());
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [rows] = await pool.execute(
    `
    WITH emp_sales AS (
      SELECT
        e.employee_id AS employeeId,
        e.employee_name AS employeeName,
        COALESCE(d.department_name, 'Unassigned') AS department,
        DATE_FORMAT(o.order_date, '%Y-%m') AS salesMonth,
        COUNT(DISTINCT o.order_id) AS ordersCount,
        COALESCE(SUM(o.total_amount), 0) AS monthlyRevenue
      FROM employees e
      LEFT JOIN departments d ON e.department_id = d.department_id
      INNER JOIN orders o ON e.employee_id = o.employee_id
      ${whereClause}
      GROUP BY e.employee_id, e.employee_name, d.department_name, DATE_FORMAT(o.order_date, '%Y-%m')
    )
    SELECT
      es.employeeId,
      es.employeeName,
      es.department,
      es.salesMonth,
      es.ordersCount,
      es.monthlyRevenue,
      COALESCE(t.target_amount, 0) AS targetAmount,
      CASE
        WHEN t.target_amount IS NOT NULL AND es.monthlyRevenue >= t.target_amount THEN true
        ELSE false
      END AS targetAchieved,
      DENSE_RANK() OVER (PARTITION BY es.salesMonth ORDER BY es.monthlyRevenue DESC) AS monthlyRank
    FROM emp_sales es
    LEFT JOIN employee_targets t
      ON es.employeeId = t.employee_id AND es.salesMonth = t.target_month
    ORDER BY es.salesMonth DESC, monthlyRank ASC, es.employeeId ASC
    `,
    params
  );

  return rows;
}

async function getEmployeePerformanceComparison(organizationId, { employeeId } = {}) {
  const outerWhere = employeeId !== undefined ? 'WHERE employeeId = ?' : '';
  const params = [Number(organizationId)];
  if (employeeId !== undefined) params.push(Number(employeeId));

  const [rows] = await pool.execute(
    `
    WITH emp_monthly AS (
      SELECT
        e.employee_id AS employeeId,
        e.employee_name AS employeeName,
        COALESCE(d.department_name, 'Unassigned') AS department,
        DATE_FORMAT(o.order_date, '%Y-%m') AS salesMonth,
        COUNT(DISTINCT o.order_id) AS ordersCount,
        COALESCE(SUM(o.total_amount), 0) AS actualSales
      FROM employees e
      LEFT JOIN departments d ON e.department_id = d.department_id
      INNER JOIN orders o ON e.employee_id = o.employee_id
      WHERE o.organization_id = ?
        AND o.status <> 'cancelled'
        AND o.deleted_at IS NULL
        AND e.deleted_at IS NULL
      GROUP BY e.employee_id, e.employee_name, d.department_name, DATE_FORMAT(o.order_date, '%Y-%m')
    )
    SELECT
      em.employeeId,
      em.employeeName,
      em.department,
      em.salesMonth,
      em.ordersCount,
      em.actualSales,
      COALESCE(t.target_amount, 0) AS targetAmount,
      LAG(em.actualSales) OVER (PARTITION BY em.employeeId ORDER BY em.salesMonth ASC) AS previousMonthSales,
      ROUND(
        em.actualSales - COALESCE(LAG(em.actualSales) OVER (PARTITION BY em.employeeId ORDER BY em.salesMonth ASC), 0),
        2
      ) AS monthOverMonthChange
    FROM emp_monthly em
    LEFT JOIN employee_targets t
      ON em.employeeId = t.employee_id AND em.salesMonth = t.target_month
    ${outerWhere}
    ORDER BY em.employeeId ASC, em.salesMonth ASC
    `,
    params
  );

  return rows;
}

async function getDepartmentPerformance(organizationId) {
  const [rows] = await pool.execute(
    `
    SELECT
      d.department_id AS departmentId,
      d.department_name AS department,
      d.location,
      COUNT(DISTINCT e.employee_id) AS employeeCount,
      COALESCE(ROUND(AVG(e.salary), 2), 0) AS averageSalary,
      COUNT(DISTINCT CASE WHEN o.status <> 'cancelled' THEN o.order_id END) AS totalOrders,
      COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS totalRevenue,
      COALESCE(ROUND(AVG(CASE WHEN o.status <> 'cancelled' THEN o.total_amount END), 2), 0) AS avgOrderValue
    FROM departments d
    LEFT JOIN employees e
      ON d.department_id = e.department_id
      AND e.organization_id = d.organization_id
      AND e.deleted_at IS NULL
    LEFT JOIN orders o
      ON e.employee_id = o.employee_id
      AND o.organization_id = d.organization_id
      AND o.deleted_at IS NULL
    WHERE d.organization_id = ?
    GROUP BY d.department_id, d.department_name, d.location
    ORDER BY totalRevenue DESC, d.department_id ASC
    `,
    [Number(organizationId)]
  );

  return rows;
}

async function getTopCustomersReport(organizationId) {
  return customerService.getCustomerLifetimeSpend(organizationId);
}

async function getProductSalesReport(organizationId, { limit = 25 } = {}) {
  return productService.getTopSellingProducts(organizationId, { limit });
}

async function getMonthlyRevenueReport(organizationId) {
  return orderService.getMonthlyRevenue(organizationId);
}

module.exports = {
  getEmployeeSalesReport,
  getDepartmentSalaryShare,
  getEmployeeRevenueRankings,
  getEmployeePerformanceComparison,
  getDepartmentPerformance,
  getTopCustomersReport,
  getProductSalesReport,
  getMonthlyRevenueReport
};
