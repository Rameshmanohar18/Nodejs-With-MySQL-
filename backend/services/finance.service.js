const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const financeRepo = require('../repositories/finance.repository');
const { logAudit } = require('./audit.service');

async function createTaxRate(
  organizationId,
  { taxName, ratePercent, isDefault = false },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    if (isDefault) {
      await connection.execute('UPDATE tax_rates SET is_default = FALSE WHERE organization_id = ?', [
        Number(organizationId)
      ]);
    }

    const [result] = await connection.execute(
      `INSERT INTO tax_rates (organization_id, tax_name, rate_percent, is_default, is_active)
       VALUES (?, ?, ?, ?, TRUE)`,
      [Number(organizationId), taxName.trim(), Number(ratePercent), isDefault ? 1 : 0]
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'CREATE',
        entityType: 'tax_rate',
        entityId: result.insertId,
        details: { taxName, ratePercent, isDefault },
        ipAddress
      },
      connection
    );

    await connection.commit();
    const rows = await financeRepo.listTaxRates(organizationId);
    return rows.find((r) => r.taxRateId === result.insertId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getTaxRates(organizationId) {
  return financeRepo.listTaxRates(organizationId);
}

async function createExpenseCategory(
  organizationId,
  { categoryName, description = null },
  actorUserId = null,
  ipAddress = null
) {
  const [result] = await pool.execute(
    'INSERT INTO expense_categories (organization_id, category_name, description) VALUES (?, ?, ?)',
    [Number(organizationId), categoryName.trim(), description ? description.trim() : null]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'expense_category',
    entityId: result.insertId,
    details: { categoryName },
    ipAddress
  });

  const rows = await financeRepo.listExpenseCategories(organizationId);
  return rows.find((r) => r.expenseCategoryId === result.insertId);
}

async function getExpenseCategories(organizationId) {
  return financeRepo.listExpenseCategories(organizationId);
}

async function recordExpense(
  organizationId,
  { expenseCategoryId, title, amount, expenseDate, notes = null },
  actorUserId = null,
  ipAddress = null
) {
  const [cats] = await pool.execute(
    'SELECT expense_category_id FROM expense_categories WHERE expense_category_id = ? AND organization_id = ?',
    [Number(expenseCategoryId), Number(organizationId)]
  );
  if (cats.length === 0) {
    throw new AppError(404, `Expense category ${expenseCategoryId} not found in your organization.`);
  }

  const [result] = await pool.execute(
    `INSERT INTO expenses (organization_id, expense_category_id, title, amount, expense_date, recorded_by, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(organizationId),
      Number(expenseCategoryId),
      title.trim(),
      Number(amount),
      expenseDate,
      actorUserId,
      notes
    ]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'expense',
    entityId: result.insertId,
    details: { title, amount, expenseDate },
    ipAddress
  });

  const list = await financeRepo.listExpenses(organizationId, { page: 1, limit: 1, offset: 0 });
  return list.expenses[0];
}

async function getExpenses(organizationId, filters) {
  return financeRepo.listExpenses(organizationId, filters);
}

/**
 * Processes a refund against a successful payment inside an ACID transaction,
 * enforcing strict refund limit validation (cannot exceed payment.amount - alreadyRefunded).
 */
async function processRefund(
  organizationId,
  { paymentId, refundReference, amount, reason = null },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [payRows] = await connection.execute(
      `SELECT payment_id, order_id, amount, status, payment_reference
       FROM payments
       WHERE payment_id = ? AND organization_id = ?
       FOR UPDATE`,
      [Number(paymentId), Number(organizationId)]
    );
    if (payRows.length === 0) {
      throw new AppError(404, `Payment with id ${paymentId} not found.`);
    }

    const payment = payRows[0];
    if (payment.status !== 'success') {
      throw new AppError(
        409,
        `Cannot refund payment ${payment.payment_reference} because its status is "${payment.status}".`
      );
    }

    const [dupRef] = await connection.execute(
      'SELECT refund_id FROM refunds WHERE organization_id = ? AND refund_reference = ?',
      [Number(organizationId), refundReference.trim()]
    );
    if (dupRef.length > 0) {
      throw new AppError(409, `Duplicate refundReference "${refundReference}" already exists.`);
    }

    const [[refStats]] = await connection.execute(
      `SELECT COALESCE(SUM(amount), 0) AS alreadyRefunded
       FROM refunds
       WHERE payment_id = ? AND organization_id = ? AND status = 'completed'`,
      [Number(paymentId), Number(organizationId)]
    );

    const refundableBalance = Number((payment.amount - refStats.alreadyRefunded).toFixed(2));
    const refundAmt = Number(amount);

    if (refundAmt > refundableBalance) {
      throw new AppError(
        409,
        `Refund amount (${refundAmt}) exceeds remaining refundable balance (${refundableBalance}) for payment ${payment.payment_reference}.`
      );
    }

    const [res] = await connection.execute(
      `INSERT INTO refunds
       (organization_id, payment_id, order_id, refund_reference, amount, reason, status, processed_by)
       VALUES (?, ?, ?, ?, ?, ?, 'completed', ?)`,
      [
        Number(organizationId),
        Number(paymentId),
        payment.order_id,
        refundReference.trim(),
        refundAmt,
        reason,
        actorUserId
      ]
    );

    // If full payment amount is now refunded, mark payment as 'refunded'
    if (refundAmt === refundableBalance) {
      await connection.execute(
        "UPDATE payments SET status = 'refunded' WHERE payment_id = ? AND organization_id = ?",
        [Number(paymentId), Number(organizationId)]
      );
    }

    // Reconcile linked invoice if one exists
    const [invRows] = await connection.execute(
      'SELECT invoice_id, total_amount, paid_amount FROM invoices WHERE order_id = ? AND organization_id = ? FOR UPDATE',
      [payment.order_id, Number(organizationId)]
    );
    if (invRows.length > 0) {
      const inv = invRows[0];
      const newPaid = Math.max(0, Number((inv.paid_amount - refundAmt).toFixed(2)));
      let newStatus = 'unpaid';
      if (newPaid >= inv.total_amount) newStatus = 'paid';
      else if (newPaid > 0) newStatus = 'partially_paid';

      await connection.execute(
        'UPDATE invoices SET paid_amount = ?, status = ? WHERE invoice_id = ?',
        [newPaid, newStatus, inv.invoice_id]
      );
    }

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'REFUND',
        entityType: 'refund',
        entityId: res.insertId,
        details: { paymentId, orderId: payment.order_id, refundReference, amount: refundAmt, reason },
        ipAddress
      },
      connection
    );

    await connection.commit();
    const list = await financeRepo.listRefunds(organizationId, { paymentId });
    return list.find((r) => r.refundId === res.insertId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getRefunds(organizationId, filters) {
  return financeRepo.listRefunds(organizationId, filters);
}

async function getOverdueInvoices(organizationId) {
  return financeRepo.getOverdueInvoices(organizationId);
}

async function getReconciliation(organizationId) {
  return financeRepo.getPaymentReconciliation(organizationId);
}

async function getCustomerStatement(organizationId, customerId) {
  const statement = await financeRepo.getCustomerAccountStatement(organizationId, customerId);
  if (!statement) {
    throw new AppError(404, `Customer with id ${customerId} not found in your organization.`);
  }
  return statement;
}

async function getProfitAndLoss(organizationId) {
  return financeRepo.getMonthlyProfitAndLoss(organizationId);
}

module.exports = {
  createTaxRate,
  getTaxRates,
  createExpenseCategory,
  getExpenseCategories,
  recordExpense,
  getExpenses,
  processRefund,
  getRefunds,
  getOverdueInvoices,
  getReconciliation,
  getCustomerStatement,
  getProfitAndLoss
};
