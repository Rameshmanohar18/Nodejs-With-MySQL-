const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const withDeadlockRetry = require('../utils/withDeadlockRetry');
const salesRepo = require('../repositories/sales.repository');
const { logAudit } = require('./audit.service');

const DISCOUNT_APPROVAL_THRESHOLD_PCT = 10; // Discounts > 10% require manager/admin approval

function generateCode(prefix) {
  const y = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${y}-${rand}`;
}

async function createQuotation(
  organizationId,
  { customerId, employeeId, discountAmount = 0, validUntil, notes = null, items },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [customers] = await connection.execute(
      'SELECT customer_id, is_active FROM customers WHERE customer_id = ? AND organization_id = ? AND deleted_at IS NULL',
      [Number(customerId), Number(organizationId)]
    );
    if (customers.length === 0) {
      throw new AppError(404, `Customer ${customerId} not found in your organization.`);
    }

    const [employees] = await connection.execute(
      'SELECT employee_id FROM employees WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
      [Number(employeeId), Number(organizationId)]
    );
    if (employees.length === 0) {
      throw new AppError(404, `Employee ${employeeId} not found in your organization.`);
    }

    const productIds = [...new Set(items.map((i) => Number(i.productId)))];
    const [products] = await connection.query(
      'SELECT product_id, product_name, price, is_active FROM products WHERE product_id IN (?) AND organization_id = ? AND deleted_at IS NULL',
      [productIds, Number(organizationId)]
    );
    const productMap = new Map(products.map((p) => [p.product_id, p]));

    let subtotalAmount = 0;
    const preparedItems = [];

    for (const item of items) {
      const product = productMap.get(Number(item.productId));
      if (!product) {
        throw new AppError(404, `Product ${item.productId} not found in your organization.`);
      }
      const unitPrice = Number(product.price);
      subtotalAmount += unitPrice * Number(item.quantity);
      preparedItems.push({
        productId: Number(item.productId),
        quantity: Number(item.quantity),
        unitPrice
      });
    }

    const discount = Number(discountAmount) || 0;
    if (discount > subtotalAmount) {
      throw new AppError(400, 'discountAmount cannot exceed quotation subtotal.');
    }

    const discountPct = subtotalAmount > 0 ? (discount / subtotalAmount) * 100 : 0;
    const discountStatus = discountPct > DISCOUNT_APPROVAL_THRESHOLD_PCT ? 'pending' : 'not_required';
    const totalAmount = Number((subtotalAmount - discount).toFixed(2));
    const quotationNumber = generateCode('QTN');

    const [result] = await connection.execute(
      `INSERT INTO quotations
       (organization_id, quotation_number, customer_id, employee_id, status, discount_status, subtotal_amount, discount_amount, total_amount, valid_until, notes)
       VALUES (?, ?, ?, ?, 'sent', ?, ?, ?, ?, ?, ?)`,
      [
        Number(organizationId),
        quotationNumber,
        Number(customerId),
        Number(employeeId),
        discountStatus,
        subtotalAmount,
        discount,
        totalAmount,
        validUntil,
        notes
      ]
    );
    const quotationId = result.insertId;

    for (const item of preparedItems) {
      await connection.execute(
        'INSERT INTO quotation_items (quotation_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [quotationId, item.productId, item.quantity, item.unitPrice]
      );
    }

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'CREATE',
        entityType: 'quotation',
        entityId: quotationId,
        details: { quotationNumber, totalAmount, discountStatus },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return salesRepo.findQuotationById(organizationId, quotationId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getQuotations(organizationId, filters) {
  return salesRepo.listQuotations(organizationId, filters);
}

async function getQuotationById(organizationId, quotationId) {
  const quotation = await salesRepo.findQuotationById(organizationId, quotationId);
  if (!quotation) {
    throw new AppError(404, `Quotation with id ${quotationId} not found.`);
  }
  return quotation;
}

/**
 * Approves or rejects a pending quotation discount (> 10%) using conditional state transition.
 */
async function reviewQuotationDiscount(
  organizationId,
  quotationId,
  { decision, notes = null },
  actorUserId,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await salesRepo.findQuotationById(organizationId, quotationId, connection);
    if (!existing) {
      throw new AppError(404, `Quotation with id ${quotationId} not found.`);
    }

    const [res] = await connection.execute(
      `UPDATE quotations
       SET discount_status = ?, approved_by = ?, notes = COALESCE(?, notes)
       WHERE quotation_id = ? AND organization_id = ? AND discount_status = 'pending'`,
      [decision, Number(actorUserId), notes, Number(quotationId), Number(organizationId)]
    );

    if (res.affectedRows === 0) {
      throw new AppError(
        409,
        `Quotation discount cannot be reviewed because discount_status is "${existing.discountStatus}".`
      );
    }

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'DISCOUNT_REVIEW',
        entityType: 'quotation',
        entityId: quotationId,
        details: { decision, notes },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return salesRepo.findQuotationById(organizationId, quotationId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Customer approves quotation and converts it into a sales order inside an ACID transaction.
 */
async function convertQuotationToOrder(
  organizationId,
  quotationId,
  { idempotencyKey = null, commissionRate = 5.0 } = {},
  actorUserId = null,
  ipAddress = null
) {
  return withDeadlockRetry(async () => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [qRows] = await connection.execute(
        `SELECT * FROM quotations WHERE quotation_id = ? AND organization_id = ? FOR UPDATE`,
        [Number(quotationId), Number(organizationId)]
      );
      if (qRows.length === 0) {
        throw new AppError(404, `Quotation with id ${quotationId} not found.`);
      }
      const quotation = qRows[0];

      if (quotation.status === 'converted') {
        throw new AppError(
          409,
          `Quotation ${quotation.quotation_number} is already converted to order ${quotation.converted_order_id}.`
        );
      }
      if (quotation.status === 'rejected' || quotation.status === 'expired') {
        throw new AppError(409, `Cannot convert ${quotation.status} quotation.`);
      }
      if (new Date(quotation.valid_until) < new Date(new Date().toISOString().slice(0, 10))) {
        await connection.execute(
          "UPDATE quotations SET status = 'expired' WHERE quotation_id = ?",
          [Number(quotationId)]
        );
        throw new AppError(409, `Quotation ${quotation.quotation_number} has expired.`);
      }
      if (quotation.discount_status === 'pending' || quotation.discount_status === 'rejected') {
        throw new AppError(
          409,
          `Quotation discount status is "${quotation.discount_status}" and cannot be converted.`
        );
      }

      const [qItems] = await connection.execute(
        'SELECT product_id, quantity, unit_price FROM quotation_items WHERE quotation_id = ? ORDER BY product_id ASC',
        [Number(quotationId)]
      );
      if (qItems.length === 0) {
        throw new AppError(400, 'Quotation has no line items.');
      }

      const productIds = qItems.map((i) => i.product_id);
      const [lockedProducts] = await connection.query(
        'SELECT product_id, product_name, stock_quantity FROM products WHERE product_id IN (?) AND organization_id = ? ORDER BY product_id ASC FOR UPDATE',
        [productIds, Number(organizationId)]
      );
      const stockMap = new Map(lockedProducts.map((p) => [p.product_id, p]));

      const orderNumber = generateCode('ORD');
      const totalAmount = Number(quotation.total_amount);
      const commRate = Number(commissionRate);
      const commAmount = Number(((totalAmount * commRate) / 100).toFixed(2));

      const [orderRes] = await connection.execute(
        `INSERT INTO orders
         (organization_id, order_number, idempotency_key, quotation_id, customer_id, employee_id, status, fulfillment_status, subtotal_amount, discount_amount, total_amount, commission_rate, commission_amount)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', 'pending', ?, ?, ?, ?, ?)`,
        [
          Number(organizationId),
          orderNumber,
          idempotencyKey ? idempotencyKey.trim() : null,
          Number(quotationId),
          quotation.customer_id,
          quotation.employee_id,
          quotation.subtotal_amount,
          quotation.discount_amount,
          totalAmount,
          commRate,
          commAmount
        ]
      );
      const orderId = orderRes.insertId;

      for (const item of qItems) {
        const product = stockMap.get(item.product_id);
        if (!product || product.stock_quantity < item.quantity) {
          throw new AppError(
            409,
            `Insufficient stock for "${product ? product.product_name : item.product_id}".`
          );
        }

        await connection.execute(
          `INSERT INTO order_items (order_id, product_id, quantity, fulfilled_quantity, backordered_quantity, unit_price)
           VALUES (?, ?, ?, 0, 0, ?)`,
          [orderId, item.product_id, item.quantity, item.unit_price]
        );

        const newStock = product.stock_quantity - item.quantity;
        await connection.execute(
          'UPDATE products SET stock_quantity = ? WHERE product_id = ? AND organization_id = ?',
          [newStock, item.product_id, Number(organizationId)]
        );
        await connection.execute(
          `INSERT INTO inventory_transactions
           (organization_id, product_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
           VALUES (?, ?, ?, 'OUT', ?, ?, ?, 'ORDER', ?, ?)`,
          [
            Number(organizationId),
            item.product_id,
            actorUserId,
            -item.quantity,
            product.stock_quantity,
            newStock,
            orderId,
            `Converted from quotation ${quotation.quotation_number}`
          ]
        );
      }

      await salesRepo.insertOrderStatusHistory(
        {
          organizationId,
          orderId,
          oldStatus: null,
          newStatus: 'pending',
          changedBy: actorUserId,
          notes: `Converted from quotation ${quotation.quotation_number}`
        },
        connection
      );

      await connection.execute(
        `UPDATE quotations SET status = 'converted', converted_order_id = ? WHERE quotation_id = ?`,
        [orderId, Number(quotationId)]
      );

      await logAudit(
        {
          organizationId,
          userId: actorUserId,
          action: 'QUOTATION_CONVERTED',
          entityType: 'quotation',
          entityId: quotationId,
          details: { orderId, orderNumber },
          ipAddress
        },
        connection
      );

      await connection.commit();
      return {
        quotation: await salesRepo.findQuotationById(organizationId, quotationId),
        orderId,
        orderNumber
      };
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  });
}

/**
 * Generates a tax-inclusive invoice for an order and reconciles any existing successful payments.
 */
async function generateInvoice(
  organizationId,
  { orderId, taxRateId = null, dueDate },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [orders] = await connection.execute(
      `SELECT order_id, order_number, customer_id, status, subtotal_amount, discount_amount, total_amount
       FROM orders
       WHERE order_id = ? AND organization_id = ? AND deleted_at IS NULL
       FOR UPDATE`,
      [Number(orderId), Number(organizationId)]
    );
    if (orders.length === 0) {
      throw new AppError(404, `Order ${orderId} not found in your organization.`);
    }
    const order = orders[0];
    if (order.status === 'cancelled') {
      throw new AppError(409, `Cannot generate invoice for cancelled order ${order.order_number}.`);
    }

    const [existingInv] = await connection.execute(
      'SELECT invoice_id FROM invoices WHERE order_id = ?',
      [Number(orderId)]
    );
    if (existingInv.length > 0) {
      throw new AppError(409, `Invoice already exists for order ${order.order_number}.`);
    }

    let resolvedTaxRate = null;
    if (taxRateId !== null && taxRateId !== undefined) {
      const [taxRows] = await connection.execute(
        'SELECT tax_rate_id, rate_percent FROM tax_rates WHERE tax_rate_id = ? AND organization_id = ? AND is_active = TRUE',
        [Number(taxRateId), Number(organizationId)]
      );
      if (taxRows.length === 0) {
        throw new AppError(404, `Tax rate ${taxRateId} not found in your organization.`);
      }
      resolvedTaxRate = taxRows[0];
    } else {
      const [defaultTax] = await connection.execute(
        'SELECT tax_rate_id, rate_percent FROM tax_rates WHERE organization_id = ? AND is_default = TRUE AND is_active = TRUE LIMIT 1',
        [Number(organizationId)]
      );
      resolvedTaxRate = defaultTax[0] || null;
    }

    const ratePct = resolvedTaxRate ? Number(resolvedTaxRate.rate_percent) : 0;
    const taxAmount = Number(((Number(order.total_amount) * ratePct) / 100).toFixed(2));
    const invoiceTotal = Number((Number(order.total_amount) + taxAmount).toFixed(2));

    const [[paidRow]] = await connection.execute(
      `SELECT COALESCE(SUM(amount), 0) AS paidAmount
       FROM payments
       WHERE order_id = ? AND organization_id = ? AND status = 'success'`,
      [Number(orderId), Number(organizationId)]
    );
    const paidAmount = Number(paidRow.paidAmount || 0);

    let invoiceStatus = 'unpaid';
    if (paidAmount >= invoiceTotal) invoiceStatus = 'paid';
    else if (paidAmount > 0) invoiceStatus = 'partially_paid';
    else if (new Date(dueDate) < new Date(new Date().toISOString().slice(0, 10))) invoiceStatus = 'overdue';

    const invoiceNumber = generateCode('INV');
    const issuedAt = new Date().toISOString().slice(0, 10);

    const [result] = await connection.execute(
      `INSERT INTO invoices
       (organization_id, invoice_number, order_id, customer_id, tax_rate_id, subtotal_amount, discount_amount, tax_amount, total_amount, paid_amount, status, issued_at, due_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(organizationId),
        invoiceNumber,
        Number(orderId),
        order.customer_id,
        resolvedTaxRate ? resolvedTaxRate.tax_rate_id : null,
        order.subtotal_amount,
        order.discount_amount,
        taxAmount,
        invoiceTotal,
        paidAmount,
        invoiceStatus,
        issuedAt,
        dueDate
      ]
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'CREATE',
        entityType: 'invoice',
        entityId: result.insertId,
        details: { invoiceNumber, orderId, invoiceTotal, taxAmount, invoiceStatus },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return salesRepo.findInvoiceById(organizationId, result.insertId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getInvoices(organizationId, filters) {
  return salesRepo.listInvoices(organizationId, filters);
}

async function getInvoiceById(organizationId, invoiceId) {
  const invoice = await salesRepo.findInvoiceById(organizationId, invoiceId);
  if (!invoice) {
    throw new AppError(404, `Invoice with id ${invoiceId} not found.`);
  }
  return invoice;
}

async function getSalesCommissions(organizationId, filters) {
  return salesRepo.getSalesCommissions(organizationId, filters);
}

module.exports = {
  createQuotation,
  getQuotations,
  getQuotationById,
  reviewQuotationDiscount,
  convertQuotationToOrder,
  generateInvoice,
  getInvoices,
  getInvoiceById,
  getSalesCommissions
};
