const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

async function getCustomers(organizationId, { page = 1, limit = 20, offset = 0, city, search, isActive, segment }) {
  const conditions = ['c.organization_id = ?', 'c.deleted_at IS NULL'];
  const params = [Number(organizationId)];

  if (city) {
    conditions.push('c.city = ?');
    params.push(city.trim());
  }
  if (segment) {
    conditions.push('c.segment = ?');
    params.push(segment.trim());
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
      c.organization_id AS organizationId,
      c.customer_name AS customerName,
      c.email,
      c.phone,
      c.city,
      c.segment,
      c.is_active AS isActive,
      c.created_at AS createdAt,
      COUNT(o.order_id) AS totalOrders,
      COALESCE(SUM(CASE WHEN o.status <> 'cancelled' AND o.deleted_at IS NULL THEN o.total_amount ELSE 0 END), 0) AS totalSpent
    FROM customers c
    LEFT JOIN orders o ON c.customer_id = o.customer_id AND o.organization_id = c.organization_id
    ${whereClause}
    GROUP BY c.customer_id, c.organization_id, c.customer_name, c.email, c.phone, c.city, c.segment, c.is_active, c.created_at
    ORDER BY c.customer_id ASC
    LIMIT ? OFFSET ?
    `,
    [...params, Number(limit), Number(offset)]
  );

  return {
    customers: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function getCustomerById(organizationId, customerId) {
  const [rows] = await pool.execute(
    `SELECT
      c.customer_id AS customerId,
      c.organization_id AS organizationId,
      c.customer_name AS customerName,
      c.email,
      c.phone,
      c.city,
      c.segment,
      c.is_active AS isActive,
      c.created_at AS createdAt,
      c.updated_at AS updatedAt
     FROM customers c
     WHERE c.customer_id = ? AND c.organization_id = ? AND c.deleted_at IS NULL`,
    [Number(customerId), Number(organizationId)]
  );
  if (rows.length === 0) {
    throw new AppError(404, `Customer with id ${customerId} not found.`);
  }
  return { ...rows[0], isActive: Boolean(rows[0].isActive) };
}

async function createCustomer(
  organizationId,
  { customerName, email, phone = null, city, segment = 'standard' },
  actorUserId = null,
  ipAddress = null
) {
  const [result] = await pool.execute(
    'INSERT INTO customers (organization_id, customer_name, email, phone, city, segment) VALUES (?, ?, ?, ?, ?, ?)',
    [
      Number(organizationId),
      customerName.trim(),
      email.trim().toLowerCase(),
      phone ? phone.trim() : null,
      city.trim(),
      segment.trim()
    ]
  );

  const customer = await getCustomerById(organizationId, result.insertId);
  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'customer',
    entityId: customer.customerId,
    details: { customerName: customer.customerName, city: customer.city },
    ipAddress
  });

  return customer;
}

async function updateCustomer(organizationId, customerId, payload, actorUserId = null, ipAddress = null) {
  await getCustomerById(organizationId, customerId);

  const fieldMap = {
    customerName: 'customer_name',
    email: 'email',
    phone: 'phone',
    city: 'city',
    segment: 'segment',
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

  values.push(Number(customerId), Number(organizationId));
  await pool.execute(
    `UPDATE customers SET ${setClauses.join(', ')} WHERE customer_id = ? AND organization_id = ? AND deleted_at IS NULL`,
    values
  );

  const updated = await getCustomerById(organizationId, customerId);
  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'UPDATE',
    entityType: 'customer',
    entityId: customerId,
    details: payload,
    ipAddress
  });

  return updated;
}

async function getInactiveCustomers(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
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
    LEFT JOIN orders o
      ON c.customer_id = o.customer_id
      AND o.organization_id = c.organization_id
      AND o.deleted_at IS NULL
    WHERE c.organization_id = ?
      AND c.deleted_at IS NULL
      AND (o.order_id IS NULL OR c.is_active = FALSE)
    ORDER BY c.customer_id ASC`,
    [Number(organizationId)]
  );
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

async function getCustomerLifetimeSpend(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.city,
      c.segment,
      COUNT(o.order_id) AS totalOrders,
      COALESCE(SUM(o.total_amount), 0) AS lifetimeSpend,
      DENSE_RANK() OVER (ORDER BY COALESCE(SUM(o.total_amount), 0) DESC) AS spendRank
    FROM customers c
    LEFT JOIN orders o
      ON c.customer_id = o.customer_id
      AND o.organization_id = c.organization_id
      AND o.status <> 'cancelled'
      AND o.deleted_at IS NULL
    WHERE c.organization_id = ? AND c.deleted_at IS NULL
    GROUP BY c.customer_id, c.customer_name, c.city, c.segment
    ORDER BY spendRank ASC, c.customer_id ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getRepeatBuyers(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email,
      c.city,
      COUNT(o.order_id) AS orderCount,
      SUM(o.total_amount) AS totalSpent,
      ROUND(AVG(o.total_amount), 2) AS avgOrderValue
    FROM customers c
    INNER JOIN orders o ON c.customer_id = o.customer_id AND o.organization_id = c.organization_id
    WHERE c.organization_id = ?
      AND c.deleted_at IS NULL
      AND o.status <> 'cancelled'
      AND o.deleted_at IS NULL
    GROUP BY c.customer_id, c.customer_name, c.email, c.city
    HAVING COUNT(o.order_id) > 1
    ORDER BY orderCount DESC, totalSpent DESC`,
    [Number(organizationId)]
  );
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
