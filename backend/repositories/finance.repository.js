const { pool } = require('../config/db');

/**
 * Repository for Module 6 (Tax Rates, Expense Categories, Expenses, Refunds, Reconciliation, P&L).
 */
async function listTaxRates(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      tax_rate_id AS taxRateId,
      tax_name AS taxName,
      rate_percent AS ratePercent,
      is_default AS isDefault,
      is_active AS isActive,
      created_at AS createdAt
     FROM tax_rates
     WHERE organization_id = ?
     ORDER BY is_default DESC, tax_rate_id ASC`,
    [Number(organizationId)]
  );
  return rows.map((r) => ({ ...r, isDefault: Boolean(r.isDefault), isActive: Boolean(r.isActive) }));
}

async function listExpenseCategories(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      ec.expense_category_id AS expenseCategoryId,
      ec.category_name AS categoryName,
      ec.description,
      COUNT(e.expense_id) AS expenseCount,
      COALESCE(SUM(e.amount), 0) AS totalSpent
     FROM expense_categories ec
     LEFT JOIN expenses e ON ec.expense_category_id = e.expense_category_id
     WHERE ec.organization_id = ?
     GROUP BY ec.expense_category_id, ec.category_name, ec.description
     ORDER BY ec.expense_category_id ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function listExpenses(organizationId, { page = 1, limit = 20, offset = 0, expenseCategoryId, startDate, endDate }) {
  const conditions = ['e.organization_id = ?'];
  const params = [Number(organizationId)];

  if (expenseCategoryId !== undefined) {
    conditions.push('e.expense_category_id = ?');
    params.push(Number(expenseCategoryId));
  }
  if (startDate && endDate) {
    conditions.push('e.expense_date BETWEEN ? AND ?');
    params.push(startDate, endDate);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM expenses e ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `SELECT
      e.expense_id AS expenseId,
      e.expense_category_id AS expenseCategoryId,
      ec.category_name AS categoryName,
      e.title,
      e.amount,
      DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS expenseDate,
      u.username AS recordedByUsername,
      e.notes,
      e.created_at AS createdAt
     FROM expenses e
     INNER JOIN expense_categories ec ON e.expense_category_id = ec.expense_category_id
     LEFT JOIN users u ON e.recorded_by = u.user_id
     ${whereClause}
     ORDER BY e.expense_date DESC, e.expense_id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    expenses: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function listRefunds(organizationId, { orderId, paymentId } = {}) {
  const conditions = ['r.organization_id = ?'];
  const params = [Number(organizationId)];

  if (orderId !== undefined) {
    conditions.push('r.order_id = ?');
    params.push(Number(orderId));
  }
  if (paymentId !== undefined) {
    conditions.push('r.payment_id = ?');
    params.push(Number(paymentId));
  }

  const [rows] = await pool.execute(
    `SELECT
      r.refund_id AS refundId,
      r.refund_reference AS refundReference,
      r.payment_id AS paymentId,
      p.payment_reference AS paymentReference,
      r.order_id AS orderId,
      o.order_number AS orderNumber,
      r.amount,
      r.reason,
      r.status,
      u.username AS processedByUsername,
      r.refunded_at AS refundedAt
     FROM refunds r
     INNER JOIN payments p ON r.payment_id = p.payment_id
     INNER JOIN orders o ON r.order_id = o.order_id
     LEFT JOIN users u ON r.processed_by = u.user_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY r.refunded_at DESC, r.refund_id DESC`,
    params
  );
  return rows;
}

async function getOverdueInvoices(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      i.invoice_id AS invoiceId,
      i.invoice_number AS invoiceNumber,
      i.order_id AS orderId,
      o.order_number AS orderNumber,
      i.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email AS customerEmail,
      i.total_amount AS totalAmount,
      i.paid_amount AS paidAmount,
      ROUND(i.total_amount - i.paid_amount, 2) AS balanceDue,
      DATE_FORMAT(i.issued_at, '%Y-%m-%d') AS issuedAt,
      DATE_FORMAT(i.due_date, '%Y-%m-%d') AS dueDate,
      DATEDIFF(CURDATE(), i.due_date) AS daysOverdue,
      i.status
     FROM invoices i
     INNER JOIN orders o ON i.order_id = o.order_id
     INNER JOIN customers c ON i.customer_id = c.customer_id
     WHERE i.organization_id = ?
       AND i.status NOT IN ('paid', 'void')
       AND i.paid_amount < i.total_amount
       AND i.due_date < CURDATE()
     ORDER BY daysOverdue DESC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getPaymentReconciliation(organizationId) {
  const [[summary]] = await pool.execute(
    `SELECT
      (SELECT COALESCE(SUM(total_amount), 0)
       FROM orders WHERE organization_id = ? AND status <> 'cancelled' AND deleted_at IS NULL) AS totalOrderedAmount,
      (SELECT COALESCE(SUM(total_amount), 0)
       FROM invoices WHERE organization_id = ? AND status <> 'void') AS totalInvoicedAmount,
      (SELECT COALESCE(SUM(amount), 0)
       FROM payments WHERE organization_id = ? AND status IN ('success', 'refunded')) AS totalPaymentsCollected,
      (SELECT COALESCE(SUM(amount), 0)
       FROM refunds WHERE organization_id = ? AND status = 'completed') AS totalRefundsIssued`,
    [Number(organizationId), Number(organizationId), Number(organizationId), Number(organizationId)]
  );

  const netCollected = Number((summary.totalPaymentsCollected - summary.totalRefundsIssued).toFixed(2));
  const outstandingReceivables = Number(
    Math.max(0, summary.totalOrderedAmount - netCollected).toFixed(2)
  );

  const [orderBreakdown] = await pool.execute(
    `SELECT
      o.order_id AS orderId,
      o.order_number AS orderNumber,
      c.customer_name AS customerName,
      o.total_amount AS orderTotal,
      COALESCE(pay.paid, 0) AS grossPaid,
      COALESCE(ref.refunded, 0) AS refundedAmount,
      ROUND(COALESCE(pay.paid, 0) - COALESCE(ref.refunded, 0), 2) AS netPaid,
      ROUND(o.total_amount - (COALESCE(pay.paid, 0) - COALESCE(ref.refunded, 0)), 2) AS outstandingBalance
     FROM orders o
     INNER JOIN customers c ON o.customer_id = c.customer_id
     LEFT JOIN (
       SELECT order_id, SUM(amount) AS paid
       FROM payments WHERE organization_id = ? AND status IN ('success', 'refunded')
       GROUP BY order_id
     ) pay ON o.order_id = pay.order_id
     LEFT JOIN (
       SELECT order_id, SUM(amount) AS refunded
       FROM refunds WHERE organization_id = ? AND status = 'completed'
       GROUP BY order_id
     ) ref ON o.order_id = ref.order_id
     WHERE o.organization_id = ? AND o.status <> 'cancelled' AND o.deleted_at IS NULL
     ORDER BY o.order_date DESC`,
    [Number(organizationId), Number(organizationId), Number(organizationId)]
  );

  return {
    summary: { ...summary, netCollected, outstandingReceivables },
    orderBreakdown
  };
}

async function getCustomerAccountStatement(organizationId, customerId) {
  const [custRows] = await pool.execute(
    `SELECT customer_id AS customerId, customer_name AS customerName, email, city
     FROM customers WHERE customer_id = ? AND organization_id = ? AND deleted_at IS NULL`,
    [Number(customerId), Number(organizationId)]
  );
  if (custRows.length === 0) return null;

  const [orders] = await pool.execute(
    `SELECT order_id AS orderId, order_number AS orderNumber, order_date AS orderDate, status, total_amount AS totalAmount
     FROM orders WHERE organization_id = ? AND customer_id = ? AND deleted_at IS NULL ORDER BY order_date DESC`,
    [Number(organizationId), Number(customerId)]
  );

  const [invoices] = await pool.execute(
    `SELECT invoice_id AS invoiceId, invoice_number AS invoiceNumber, total_amount AS totalAmount, paid_amount AS paidAmount, status, due_date AS dueDate
     FROM invoices WHERE organization_id = ? AND customer_id = ? ORDER BY issued_at DESC`,
    [Number(organizationId), Number(customerId)]
  );

  const [payments] = await pool.execute(
    `SELECT p.payment_id AS paymentId, p.payment_reference AS paymentReference, p.order_id AS orderId, p.amount, p.payment_method AS paymentMethod, p.status, p.paid_at AS paidAt
     FROM payments p
     INNER JOIN orders o ON p.order_id = o.order_id
     WHERE p.organization_id = ? AND o.customer_id = ?
     ORDER BY p.created_at DESC`,
    [Number(organizationId), Number(customerId)]
  );

  const [refunds] = await pool.execute(
    `SELECT r.refund_id AS refundId, r.refund_reference AS refundReference, r.order_id AS orderId, r.amount, r.reason, r.refunded_at AS refundedAt
     FROM refunds r
     INNER JOIN orders o ON r.order_id = o.order_id
     WHERE r.organization_id = ? AND o.customer_id = ?
     ORDER BY r.refunded_at DESC`,
    [Number(organizationId), Number(customerId)]
  );

  const totalBilled = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((acc, o) => acc + Number(o.totalAmount), 0);
  const totalPaid = payments
    .filter((p) => p.status === 'success' || p.status === 'refunded')
    .reduce((acc, p) => acc + Number(p.amount), 0);
  const totalRefunded = refunds.reduce((acc, r) => acc + Number(r.amount), 0);
  const netPaid = Number((totalPaid - totalRefunded).toFixed(2));
  const outstandingBalance = Number(Math.max(0, totalBilled - netPaid).toFixed(2));

  return {
    customer: custRows[0],
    summary: { totalBilled, totalPaid, totalRefunded, netPaid, outstandingBalance },
    orders,
    invoices,
    payments,
    refunds
  };
}

async function getMonthlyProfitAndLoss(organizationId) {
  const [rows] = await pool.execute(
    `
    WITH all_months AS (
      SELECT DATE_FORMAT(order_date, '%Y-%m') AS month FROM orders WHERE organization_id = ? AND deleted_at IS NULL
      UNION
      SELECT DATE_FORMAT(expense_date, '%Y-%m') AS month FROM expenses WHERE organization_id = ?
      UNION
      SELECT DATE_FORMAT(refunded_at, '%Y-%m') AS month FROM refunds WHERE organization_id = ? AND status = 'completed'
    ),
    monthly_orders AS (
      SELECT
        DATE_FORMAT(order_date, '%Y-%m') AS month,
        COALESCE(SUM(subtotal_amount), 0) AS grossRevenue,
        COALESCE(SUM(discount_amount), 0) AS discounts,
        COALESCE(SUM(total_amount), 0) AS invoicedSales
      FROM orders
      WHERE organization_id = ? AND status <> 'cancelled' AND deleted_at IS NULL
      GROUP BY DATE_FORMAT(order_date, '%Y-%m')
    ),
    monthly_refunds AS (
      SELECT DATE_FORMAT(refunded_at, '%Y-%m') AS month, COALESCE(SUM(amount), 0) AS refunds
      FROM refunds
      WHERE organization_id = ? AND status = 'completed'
      GROUP BY DATE_FORMAT(refunded_at, '%Y-%m')
    ),
    monthly_expenses AS (
      SELECT DATE_FORMAT(expense_date, '%Y-%m') AS month, COALESCE(SUM(amount), 0) AS expenses
      FROM expenses
      WHERE organization_id = ?
      GROUP BY DATE_FORMAT(expense_date, '%Y-%m')
    )
    SELECT
      m.month,
      COALESCE(mo.grossRevenue, 0) AS grossRevenue,
      COALESCE(mo.discounts, 0) AS discounts,
      COALESCE(mr.refunds, 0) AS refunds,
      ROUND(COALESCE(mo.invoicedSales, 0) - COALESCE(mr.refunds, 0), 2) AS netRevenue,
      COALESCE(me.expenses, 0) AS operatingExpenses,
      ROUND(COALESCE(mo.invoicedSales, 0) - COALESCE(mr.refunds, 0) - COALESCE(me.expenses, 0), 2) AS netProfit
    FROM all_months m
    LEFT JOIN monthly_orders mo ON m.month = mo.month
    LEFT JOIN monthly_refunds mr ON m.month = mr.month
    LEFT JOIN monthly_expenses me ON m.month = me.month
    ORDER BY m.month ASC
    `,
    [
      Number(organizationId),
      Number(organizationId),
      Number(organizationId),
      Number(organizationId),
      Number(organizationId),
      Number(organizationId)
    ]
  );

  const totals = rows.reduce(
    (acc, r) => ({
      grossRevenue: Number((acc.grossRevenue + Number(r.grossRevenue)).toFixed(2)),
      discounts: Number((acc.discounts + Number(r.discounts)).toFixed(2)),
      refunds: Number((acc.refunds + Number(r.refunds)).toFixed(2)),
      netRevenue: Number((acc.netRevenue + Number(r.netRevenue)).toFixed(2)),
      operatingExpenses: Number((acc.operatingExpenses + Number(r.operatingExpenses)).toFixed(2)),
      netProfit: Number((acc.netProfit + Number(r.netProfit)).toFixed(2))
    }),
    { grossRevenue: 0, discounts: 0, refunds: 0, netRevenue: 0, operatingExpenses: 0, netProfit: 0 }
  );

  return { totals, monthly: rows };
}

module.exports = {
  listTaxRates,
  listExpenseCategories,
  listExpenses,
  listRefunds,
  getOverdueInvoices,
  getPaymentReconciliation,
  getCustomerAccountStatement,
  getMonthlyProfitAndLoss
};
