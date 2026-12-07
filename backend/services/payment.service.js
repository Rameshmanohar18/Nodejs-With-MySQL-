const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

/**
 * Lists payment history with optional status, orderId, and paymentMethod filters.
 */
async function getPayments({ page = 1, limit = 20, offset = 0, status, orderId, paymentMethod }) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('p.status = ?');
    params.push(status);
  }
  if (orderId !== undefined) {
    conditions.push('p.order_id = ?');
    params.push(Number(orderId));
  }
  if (paymentMethod) {
    conditions.push('p.payment_method = ?');
    params.push(paymentMethod);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM payments p ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `
    SELECT
      p.payment_id AS paymentId,
      p.order_id AS orderId,
      o.order_number AS orderNumber,
      o.total_amount AS orderTotal,
      c.customer_name AS customerName,
      p.payment_reference AS paymentReference,
      p.amount,
      p.payment_method AS paymentMethod,
      p.status,
      p.paid_at AS paidAt,
      p.created_at AS createdAt
    FROM payments p
    INNER JOIN orders o ON p.order_id = o.order_id
    INNER JOIN customers c ON o.customer_id = c.customer_id
    ${whereClause}
    ORDER BY p.created_at DESC, p.payment_id DESC
    LIMIT ? OFFSET ?
    `,
    [...params, Number(limit), Number(offset)]
  );

  return {
    payments: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
}

/**
 * Fetches a single payment record.
 */
async function getPaymentById(paymentId) {
  const [rows] = await pool.execute(
    `
    SELECT
      p.payment_id AS paymentId,
      p.order_id AS orderId,
      o.order_number AS orderNumber,
      p.payment_reference AS paymentReference,
      p.amount,
      p.payment_method AS paymentMethod,
      p.status,
      p.paid_at AS paidAt,
      p.created_at AS createdAt
    FROM payments p
    INNER JOIN orders o ON p.order_id = o.order_id
    WHERE p.payment_id = ?
    `,
    [Number(paymentId)]
  );
  if (rows.length === 0) {
    throw new AppError(404, `Payment with id ${paymentId} not found.`);
  }
  return rows[0];
}

/**
 * Records a payment attempt transactionally, preventing duplicate references and cancelled-order charges.
 */
async function recordPayment(
  { orderId, paymentReference, amount, paymentMethod, status = 'success' },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [orders] = await connection.execute(
      'SELECT order_id, order_number, status, total_amount FROM orders WHERE order_id = ? AND deleted_at IS NULL FOR UPDATE',
      [Number(orderId)]
    );
    if (orders.length === 0) {
      throw new AppError(404, `Order with id ${orderId} not found.`);
    }
    const order = orders[0];
    if (order.status === 'cancelled') {
      throw new AppError(409, `Cannot record payment for cancelled order ${order.order_number}.`);
    }

    const [dupRefs] = await connection.execute(
      'SELECT payment_id FROM payments WHERE payment_reference = ?',
      [paymentReference.trim()]
    );
    if (dupRefs.length > 0) {
      throw new AppError(409, `Duplicate paymentReference "${paymentReference}" already exists.`);
    }

    const [[paidStats]] = await connection.execute(
      `SELECT COALESCE(SUM(amount), 0) AS alreadyPaid
       FROM payments
       WHERE order_id = ? AND status = 'success'`,
      [Number(orderId)]
    );

    const remaining = Number((order.total_amount - paidStats.alreadyPaid).toFixed(2));
    if (status === 'success' && remaining <= 0) {
      throw new AppError(409, `Order ${order.order_number} is already fully paid.`);
    }
    if (status === 'success' && Number(amount) > remaining) {
      throw new AppError(
        400,
        `Payment amount (${amount}) exceeds remaining unpaid balance (${remaining}).`
      );
    }

    const [result] = await connection.execute(
      `INSERT INTO payments (order_id, payment_reference, amount, payment_method, status, paid_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        Number(orderId),
        paymentReference.trim(),
        Number(amount),
        paymentMethod,
        status,
        status === 'success' ? new Date() : null
      ]
    );

    await logAudit(
      {
        userId: actorUserId,
        action: 'CREATE',
        entityType: 'payment',
        entityId: result.insertId,
        details: { orderId, paymentReference: paymentReference.trim(), amount, status },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return getPaymentById(result.insertId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Updates payment status (e.g., pending -> success/failed or success -> refunded).
 */
async function updatePaymentStatus(paymentId, status, actorUserId = null, ipAddress = null) {
  const existing = await getPaymentById(paymentId);
  const paidAt = status === 'success' ? new Date() : existing.paidAt;

  await pool.execute('UPDATE payments SET status = ?, paid_at = ? WHERE payment_id = ?', [
    status,
    paidAt,
    Number(paymentId)
  ]);

  await logAudit({
    userId: actorUserId,
    action: 'STATUS_CHANGE',
    entityType: 'payment',
    entityId: paymentId,
    details: { previousStatus: existing.status, newStatus: status },
    ipAddress
  });

  return getPaymentById(paymentId);
}

/**
 * Identifies unpaid orders (no successful payment covers the order total).
 */
async function getUnpaidOrders() {
  const [rows] = await pool.execute(`
    SELECT
      o.order_id AS orderId,
      o.order_number AS orderNumber,
      o.order_date AS orderDate,
      o.status AS orderStatus,
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      o.total_amount AS totalAmount,
      COALESCE(SUM(CASE WHEN p.status = 'success' THEN p.amount ELSE 0 END), 0) AS paidAmount,
      ROUND(o.total_amount - COALESCE(SUM(CASE WHEN p.status = 'success' THEN p.amount ELSE 0 END), 0), 2) AS balanceDue
    FROM orders o
    INNER JOIN customers c ON o.customer_id = c.customer_id
    LEFT JOIN payments p ON o.order_id = p.order_id
    WHERE o.status <> 'cancelled' AND o.deleted_at IS NULL
    GROUP BY o.order_id, o.order_number, o.order_date, o.status, c.customer_id, c.customer_name, o.total_amount
    HAVING balanceDue > 0
    ORDER BY o.order_date DESC
  `);
  return rows;
}

/**
 * Calculates successful payment revenue and breakdown by payment method and status.
 */
async function getPaymentRevenueAnalytics() {
  const [[totals]] = await pool.execute(`
    SELECT
      COUNT(CASE WHEN status = 'success' THEN 1 END) AS successfulPayments,
      COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failedPayments,
      COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pendingPayments,
      COALESCE(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) AS totalCollectedRevenue
    FROM payments
  `);

  const [byMethod] = await pool.execute(`
    SELECT
      payment_method AS paymentMethod,
      COUNT(*) AS transactionCount,
      COALESCE(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) AS collectedRevenue
    FROM payments
    GROUP BY payment_method
    ORDER BY collectedRevenue DESC
  `);

  return {
    summary: totals,
    byMethod
  };
}

module.exports = {
  getPayments,
  getPaymentById,
  recordPayment,
  updatePaymentStatus,
  getUnpaidOrders,
  getPaymentRevenueAnalytics
};
