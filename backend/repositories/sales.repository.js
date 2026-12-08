const { pool } = require('../config/db');

/**
 * Repository for Module 4 (Quotations, Invoices, Order Status History, Sales Commissions).
 */
async function findQuotationById(organizationId, quotationId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      q.quotation_id AS quotationId,
      q.organization_id AS organizationId,
      q.quotation_number AS quotationNumber,
      q.customer_id AS customerId,
      c.customer_name AS customerName,
      q.employee_id AS employeeId,
      e.employee_name AS employeeName,
      q.status,
      q.discount_status AS discountStatus,
      q.subtotal_amount AS subtotalAmount,
      q.discount_amount AS discountAmount,
      q.total_amount AS totalAmount,
      DATE_FORMAT(q.valid_until, '%Y-%m-%d') AS validUntil,
      q.approved_by AS approvedBy,
      q.converted_order_id AS convertedOrderId,
      q.notes,
      q.created_at AS createdAt
     FROM quotations q
     INNER JOIN customers c ON q.customer_id = c.customer_id
     INNER JOIN employees e ON q.employee_id = e.employee_id
     WHERE q.quotation_id = ? AND q.organization_id = ?`,
    [Number(quotationId), Number(organizationId)]
  );

  if (rows.length === 0) return null;

  const [items] = await dbClient.execute(
    `SELECT
      qi.quotation_item_id AS quotationItemId,
      qi.product_id AS productId,
      p.product_name AS productName,
      p.sku,
      qi.quantity,
      qi.unit_price AS unitPrice,
      (qi.quantity * qi.unit_price) AS lineTotal
     FROM quotation_items qi
     INNER JOIN products p ON qi.product_id = p.product_id
     WHERE qi.quotation_id = ?
     ORDER BY qi.quotation_item_id ASC`,
    [Number(quotationId)]
  );

  return { ...rows[0], items };
}

async function listQuotations(organizationId, { page = 1, limit = 20, offset = 0, status, discountStatus }) {
  const conditions = ['q.organization_id = ?'];
  const params = [Number(organizationId)];

  if (status) {
    conditions.push('q.status = ?');
    params.push(status);
  }
  if (discountStatus) {
    conditions.push('q.discount_status = ?');
    params.push(discountStatus);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM quotations q ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `SELECT
      q.quotation_id AS quotationId,
      q.quotation_number AS quotationNumber,
      c.customer_name AS customerName,
      e.employee_name AS employeeName,
      q.status,
      q.discount_status AS discountStatus,
      q.subtotal_amount AS subtotalAmount,
      q.discount_amount AS discountAmount,
      q.total_amount AS totalAmount,
      DATE_FORMAT(q.valid_until, '%Y-%m-%d') AS validUntil,
      q.converted_order_id AS convertedOrderId,
      q.created_at AS createdAt
     FROM quotations q
     INNER JOIN customers c ON q.customer_id = c.customer_id
     INNER JOIN employees e ON q.employee_id = e.employee_id
     ${whereClause}
     ORDER BY q.created_at DESC, q.quotation_id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    quotations: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function insertOrderStatusHistory(
  { organizationId, orderId, oldStatus = null, newStatus, changedBy = null, notes = null },
  dbClient = pool
) {
  await dbClient.execute(
    `INSERT INTO order_status_history (organization_id, order_id, old_status, new_status, changed_by, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [Number(organizationId), Number(orderId), oldStatus, newStatus, changedBy ? Number(changedBy) : null, notes]
  );
}

async function getOrderStatusHistory(organizationId, orderId) {
  const [rows] = await pool.execute(
    `SELECT
      osh.status_history_id AS statusHistoryId,
      osh.order_id AS orderId,
      osh.old_status AS oldStatus,
      osh.new_status AS newStatus,
      u.username AS changedByUsername,
      osh.notes,
      osh.created_at AS createdAt
     FROM order_status_history osh
     LEFT JOIN users u ON osh.changed_by = u.user_id
     WHERE osh.organization_id = ? AND osh.order_id = ?
     ORDER BY osh.created_at ASC, osh.status_history_id ASC`,
    [Number(organizationId), Number(orderId)]
  );
  return rows;
}

async function findInvoiceById(organizationId, invoiceId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      i.invoice_id AS invoiceId,
      i.organization_id AS organizationId,
      i.invoice_number AS invoiceNumber,
      i.order_id AS orderId,
      o.order_number AS orderNumber,
      i.customer_id AS customerId,
      c.customer_name AS customerName,
      i.tax_rate_id AS taxRateId,
      tr.tax_name AS taxName,
      tr.rate_percent AS taxRatePercent,
      i.subtotal_amount AS subtotalAmount,
      i.discount_amount AS discountAmount,
      i.tax_amount AS taxAmount,
      i.total_amount AS totalAmount,
      i.paid_amount AS paidAmount,
      ROUND(i.total_amount - i.paid_amount, 2) AS balanceDue,
      i.status,
      DATE_FORMAT(i.issued_at, '%Y-%m-%d') AS issuedAt,
      DATE_FORMAT(i.due_date, '%Y-%m-%d') AS dueDate,
      i.created_at AS createdAt
     FROM invoices i
     INNER JOIN orders o ON i.order_id = o.order_id
     INNER JOIN customers c ON i.customer_id = c.customer_id
     LEFT JOIN tax_rates tr ON i.tax_rate_id = tr.tax_rate_id
     WHERE i.invoice_id = ? AND i.organization_id = ?`,
    [Number(invoiceId), Number(organizationId)]
  );
  return rows[0] || null;
}

async function listInvoices(organizationId, { page = 1, limit = 20, offset = 0, status, customerId }) {
  const conditions = ['i.organization_id = ?'];
  const params = [Number(organizationId)];

  if (status) {
    conditions.push('i.status = ?');
    params.push(status);
  }
  if (customerId !== undefined) {
    conditions.push('i.customer_id = ?');
    params.push(Number(customerId));
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM invoices i ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `SELECT
      i.invoice_id AS invoiceId,
      i.invoice_number AS invoiceNumber,
      i.order_id AS orderId,
      o.order_number AS orderNumber,
      c.customer_name AS customerName,
      i.total_amount AS totalAmount,
      i.paid_amount AS paidAmount,
      ROUND(i.total_amount - i.paid_amount, 2) AS balanceDue,
      i.status,
      DATE_FORMAT(i.issued_at, '%Y-%m-%d') AS issuedAt,
      DATE_FORMAT(i.due_date, '%Y-%m-%d') AS dueDate
     FROM invoices i
     INNER JOIN orders o ON i.order_id = o.order_id
     INNER JOIN customers c ON i.customer_id = c.customer_id
     ${whereClause}
     ORDER BY i.issued_at DESC, i.invoice_id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    invoices: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function getSalesCommissions(organizationId, { month, employeeId } = {}) {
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
  if (employeeId !== undefined) {
    conditions.push('e.employee_id = ?');
    params.push(Number(employeeId));
  }

  const [rows] = await pool.execute(
    `SELECT
      e.employee_id AS employeeId,
      e.employee_name AS employeeName,
      COALESCE(d.department_name, 'Unassigned') AS department,
      COUNT(o.order_id) AS ordersCount,
      COALESCE(SUM(o.total_amount), 0) AS totalSales,
      ROUND(AVG(o.commission_rate), 2) AS avgCommissionRatePct,
      COALESCE(SUM(o.commission_amount), 0) AS totalCommissionEarned
     FROM employees e
     LEFT JOIN departments d ON e.department_id = d.department_id
     INNER JOIN orders o ON e.employee_id = o.employee_id
     WHERE ${conditions.join(' AND ')}
     GROUP BY e.employee_id, e.employee_name, d.department_name
     ORDER BY totalCommissionEarned DESC, e.employee_id ASC`,
    params
  );
  return rows;
}

module.exports = {
  findQuotationById,
  listQuotations,
  insertOrderStatusHistory,
  getOrderStatusHistory,
  findInvoiceById,
  listInvoices,
  getSalesCommissions
};
