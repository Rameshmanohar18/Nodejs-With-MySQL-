const { pool } = require('../config/db');
const AppError = require('../utils/AppError');

/**
 * Lists customers with order counts and total spend, supporting city filter and pagination.
 */
async function getCustomers({ page = 1, limit = 20, offset = 0, city }) {
  const conditions = [];
  const params = [];

  if (city) {
    conditions.push('c.city = ?');
    params.push(city.trim());
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM customers c ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `
    SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email,
      c.city,
      c.created_at AS createdAt,
      COUNT(o.order_id) AS totalOrders,
      COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS totalSpent
    FROM customers c
    LEFT JOIN orders o ON c.customer_id = o.customer_id
    ${whereClause}
    GROUP BY c.customer_id, c.customer_name, c.email, c.city, c.created_at
    ORDER BY c.customer_id ASC
    LIMIT ? OFFSET ?
    `,
    [...params, Number(limit), Number(offset)]
  );

  return {
    customers: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
}

/**
 * Creates a new customer.
 */
async function createCustomer({ customerName, email, city }) {
  const [result] = await pool.execute(
    'INSERT INTO customers (customer_name, email, city) VALUES (?, ?, ?)',
    [customerName.trim(), email.trim().toLowerCase(), city.trim()]
  );

  const [rows] = await pool.execute(
    `SELECT customer_id AS customerId, customer_name AS customerName, email, city, created_at AS createdAt
     FROM customers WHERE customer_id = ?`,
    [result.insertId]
  );

  if (rows.length === 0) {
    throw new AppError(500, 'Failed to retrieve newly created customer.');
  }
  return rows[0];
}

/**
 * Returns customers who have never placed an order (LEFT JOIN / NOT EXISTS).
 */
async function getInactiveCustomers() {
  const [rows] = await pool.execute(`
    SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email,
      c.city,
      c.created_at AS createdAt
    FROM customers c
    LEFT JOIN orders o ON c.customer_id = o.customer_id
    WHERE o.order_id IS NULL
    ORDER BY c.customer_id ASC
  `);
  return rows;
}

module.exports = {
  getCustomers,
  createCustomer,
  getInactiveCustomers
};
