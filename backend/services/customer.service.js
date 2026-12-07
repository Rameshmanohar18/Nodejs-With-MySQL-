const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

/**
 * Lists customers with order counts and lifetime spend, supporting city/search/active filters.
 */
async function getCustomers({ page = 1, limit = 20, offset = 0, city, search, isActive }) {
  const conditions = ['c.deleted_at IS NULL'];
  const params = [];

  if (city) {
    conditions.push('c.city = ?');
    params.push(city.trim());
  }
  if (isActive !== undefined) {
    conditions.push('c.is_active = ?');
    params.push(isActive === 'true' || isActive === true ? 1 : 0);
  }
  if (search) {
    conditions.push('(c.customer_name LIKE ? OR c.email LIKE ? OR c.city LIKE ?)');
    const pattern = `%${search.trim()}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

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
      c.phone,
      c.city,
      c.is_active AS isActive,
      c.created_at AS createdAt,
      COUNT(o.order_id) AS totalOrders,
      COALESCE(SUM(CASE WHEN o.status <> 'cancelled' AND o.deleted_at IS NULL THEN o.total_amount ELSE 0 END), 0) AS totalSpent
    FROM customers c
    LEFT JOIN orders o ON c.customer_id = o.customer_id
    ${whereClause}
    GROUP BY c.customer_id, c.customer_name, c.email, c.phone, c.city, c.is_active, c.created_at
    ORDER BY c.customer_id ASC
    LIMIT ? OFFSET ?
    `,
    [...params, Number(limit), Number(offset)]
  );

  return {
    customers: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
}

/**
 * Fetches a single customer by ID.
 */
async function getCustomerById(customerId) {
  const [rows] = await pool.execute(
    `SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email,
      c.phone,
      c.city,
      c.is_active AS isActive,
      c.created_at AS createdAt,
      c.updated_at AS updatedAt
     FROM customers c
     WHERE c.customer_id = ? AND c.deleted_at IS NULL`,
    [Number(customerId)]
  );
  if (rows.length === 0) {
    throw new AppError(404, `Customer with id ${customerId} not found.`);
  }
  return { ...rows[0], isActive: Boolean(rows[0].isActive) };
}

/**
 * Registers a new customer.
 */
async function createCustomer({ customerName, email, phone = null, city }, actorUserId = null, ipAddress = null) {
  const [result] = await pool.execute(
    'INSERT INTO customers (customer_name, email, phone, city) VALUES (?, ?, ?, ?)',
    [customerName.trim(), email.trim().toLowerCase(), phone ? phone.trim() : null, city.trim()]
  );

  const customer = await getCustomerById(result.insertId);
  await logAudit({
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'customer',
    entityId: customer.customerId,
    details: { customerName: customer.customerName, city: customer.city },
    ipAddress
  });

  return customer;
}

/**
 * Updates customer details.
 */
async function updateCustomer(customerId, payload, actorUserId = null, ipAddress = null) {
  await getCustomerById(customerId);

  const fieldMap = {
    customerName: 'customer_name',
    email: 'email',
    phone: 'phone',
    city: 'city',
    isActive: 'is_active'
  };

  const setClauses = [];
  const values = [];

  for (const [key, column] of Object.entries(fieldMap)) {
    if (payload[key] !== undefined) {
      setClauses.push(`${column} = ?`);
      if (key === 'email') values.push(payload[key].trim().toLowerCase());
      else if (key === 'isActive') values.push(Boolean(payload[key]) ? 1 : 0);
      else if (payload[key] === null) values.push(null);
      else values.push(payload[key].trim());
    }
  }

  values.push(Number(customerId));
  await pool.execute(
    `UPDATE customers SET ${setClauses.join(', ')} WHERE customer_id = ? AND deleted_at IS NULL`,
    values
  );

  const updated = await getCustomerById(customerId);
  await logAudit({
    userId: actorUserId,
    action: 'UPDATE',
    entityType: 'customer',
    entityId: customerId,
    details: payload,
    ipAddress
  });

  return updated;
}

/**
 * Returns customers who have never placed an order or are marked inactive.
 */
async function getInactiveCustomers() {
  const [rows] = await pool.execute(`
    SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email,
      c.phone,
      c.city,
      c.is_active AS isActive,
      c.created_at AS createdAt,
      CASE
        WHEN c.is_active = FALSE THEN 'Deactivated'
        ELSE 'Never Ordered'
      END AS inactiveReason
    FROM customers c
    LEFT JOIN orders o ON c.customer_id = o.customer_id AND o.deleted_at IS NULL
    WHERE c.deleted_at IS NULL AND (o.order_id IS NULL OR c.is_active = FALSE)
    ORDER BY c.customer_id ASC
  `);
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

/**
 * Ranks customers by lifetime spending using DENSE_RANK().
 */
async function getCustomerLifetimeSpend() {
  const [rows] = await pool.execute(`
    SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.city,
      COUNT(o.order_id) AS totalOrders,
      COALESCE(SUM(o.total_amount), 0) AS lifetimeSpend,
      DENSE_RANK() OVER (ORDER BY COALESCE(SUM(o.total_amount), 0) DESC) AS spendRank
    FROM customers c
    LEFT JOIN orders o
      ON c.customer_id = o.customer_id
      AND o.status <> 'cancelled'
      AND o.deleted_at IS NULL
    WHERE c.deleted_at IS NULL
    GROUP BY c.customer_id, c.customer_name, c.city
    ORDER BY spendRank ASC, c.customer_id ASC
  `);
  return rows;
}

/**
 * Finds customers with repeated purchases (HAVING COUNT(order_id) > 1).
 */
async function getRepeatBuyers() {
  const [rows] = await pool.execute(`
    SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email,
      c.city,
      COUNT(o.order_id) AS orderCount,
      SUM(o.total_amount) AS totalSpent,
      ROUND(AVG(o.total_amount), 2) AS avgOrderValue
    FROM customers c
    INNER JOIN orders o ON c.customer_id = o.customer_id
    WHERE c.deleted_at IS NULL
      AND o.status <> 'cancelled'
      AND o.deleted_at IS NULL
    GROUP BY c.customer_id, c.customer_name, c.email, c.city
    HAVING COUNT(o.order_id) > 1
    ORDER BY orderCount DESC, totalSpent DESC
  `);
  return rows;
}

module.exports = {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  getInactiveCustomers,
  getCustomerLifetimeSpend,
  getRepeatBuyers
};
