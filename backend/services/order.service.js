const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const withDeadlockRetry = require('../utils/withDeadlockRetry');
const salesRepo = require('../repositories/sales.repository');
const { logAudit } = require('./audit.service');

async function getOrders(organizationId, { page = 1, limit = 20, offset = 0, status, customerId, employeeId }) {
  const conditions = ['o.organization_id = ?', 'o.deleted_at IS NULL'];
  const params = [Number(organizationId)];

  if (status) {
    conditions.push('o.status = ?');
    params.push(status);
  }
  if (customerId !== undefined) {
    conditions.push('o.customer_id = ?');
    params.push(Number(customerId));
  }
  if (employeeId !== undefined) {
    conditions.push('o.employee_id = ?');
    params.push(Number(employeeId));
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM orders o ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `
    SELECT
      o.order_id AS orderId,
      o.organization_id AS organizationId,
      o.order_number AS orderNumber,
      o.order_date AS orderDate,
      o.status,
      o.fulfillment_status AS fulfillmentStatus,
      o.subtotal_amount AS subtotalAmount,
      o.discount_amount AS discountAmount,
      o.total_amount AS totalAmount,
      o.commission_rate AS commissionRate,
      o.commission_amount AS commissionAmount,
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      e.employee_id AS employeeId,
      e.employee_name AS employeeName
    FROM orders o
    INNER JOIN customers c ON o.customer_id = c.customer_id
    INNER JOIN employees e ON o.employee_id = e.employee_id
    ${whereClause}
    ORDER BY o.order_date DESC, o.order_id DESC
    LIMIT ? OFFSET ?
    `,
    [...params, Number(limit), Number(offset)]
  );

  return {
    orders: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function getOrderById(organizationId, orderId) {
  const [orderRows] = await pool.execute(
    `
    SELECT
      o.order_id AS orderId,
      o.organization_id AS organizationId,
      o.order_number AS orderNumber,
      o.idempotency_key AS idempotencyKey,
      o.order_date AS orderDate,
      o.status,
      o.fulfillment_status AS fulfillmentStatus,
      o.subtotal_amount AS subtotalAmount,
      o.discount_amount AS discountAmount,
      o.total_amount AS totalAmount,
      o.commission_rate AS commissionRate,
      o.commission_amount AS commissionAmount,
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      c.email AS customerEmail,
      c.city AS customerCity,
      e.employee_id AS employeeId,
      e.employee_name AS employeeName
    FROM orders o
    INNER JOIN customers c ON o.customer_id = c.customer_id
    INNER JOIN employees e ON o.employee_id = e.employee_id
    WHERE o.order_id = ? AND o.organization_id = ? AND o.deleted_at IS NULL
    `,
    [Number(orderId), Number(organizationId)]
  );

  if (orderRows.length === 0) {
    throw new AppError(404, `Order with id ${orderId} not found.`);
  }

  const [items] = await pool.execute(
    `
    SELECT
      oi.order_item_id AS orderItemId,
      oi.product_id AS productId,
      p.product_name AS productName,
      p.sku,
      cat.category_name AS category,
      oi.quantity,
      oi.fulfilled_quantity AS fulfilledQuantity,
      oi.backordered_quantity AS backorderedQuantity,
      oi.unit_price AS unitPrice,
      (oi.quantity * oi.unit_price) AS lineTotal
    FROM order_items oi
    INNER JOIN products p ON oi.product_id = p.product_id
    INNER JOIN categories cat ON p.category_id = cat.category_id
    WHERE oi.order_id = ?
    ORDER BY oi.order_item_id ASC
    `,
    [Number(orderId)]
  );

  const [payments] = await pool.execute(
    `
    SELECT
      payment_id AS paymentId,
      payment_reference AS paymentReference,
      amount,
      payment_method AS paymentMethod,
      status,
      paid_at AS paidAt,
      created_at AS createdAt
    FROM payments
    WHERE order_id = ? AND organization_id = ?
    ORDER BY created_at DESC
    `,
    [Number(orderId), Number(organizationId)]
  );

  return { ...orderRows[0], items, payments };
}

function mergeOrderItems(items) {
  const merged = new Map();
  for (const item of items) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }
  return Array.from(merged.entries())
    .map(([productId, quantity]) => ({ productId, quantity }))
    .sort((a, b) => a.productId - b.productId);
}

function generateOrderNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `ORD-${y}-${rand}`;
}

async function createOrder(
  organizationId,
  { customerId, employeeId, status = 'pending', discountAmount = 0, idempotencyKey = null, items },
  actorUserId = null,
  ipAddress = null
) {
  const normalizedItems = mergeOrderItems(items);

  return withDeadlockRetry(async () => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      if (idempotencyKey) {
        const [dupOrders] = await connection.execute(
          'SELECT order_id FROM orders WHERE organization_id = ? AND idempotency_key = ?',
          [Number(organizationId), idempotencyKey.trim()]
        );
        if (dupOrders.length > 0) {
          throw new AppError(
            409,
            `Duplicate order prevented: idempotencyKey "${idempotencyKey}" already exists (orderId=${dupOrders[0].order_id}).`
          );
        }
      }

      const [customers] = await connection.execute(
        'SELECT customer_id, is_active FROM customers WHERE customer_id = ? AND organization_id = ? AND deleted_at IS NULL',
        [Number(customerId), Number(organizationId)]
      );
      if (customers.length === 0) {
        throw new AppError(404, `Customer with id ${customerId} not found in your organization.`);
      }
      if (!customers[0].is_active) {
        throw new AppError(400, `Customer with id ${customerId} is inactive.`);
      }

      const [employees] = await connection.execute(
        'SELECT employee_id, status FROM employees WHERE employee_id = ? AND organization_id = ? AND deleted_at IS NULL',
        [Number(employeeId), Number(organizationId)]
      );
      if (employees.length === 0) {
        throw new AppError(404, `Employee with id ${employeeId} not found in your organization.`);
      }

      const productIds = normalizedItems.map((item) => item.productId);
      const [lockedProducts] = await connection.query(
        `SELECT product_id, product_name, price, stock_quantity, is_active
         FROM products
         WHERE product_id IN (?) AND organization_id = ? AND deleted_at IS NULL
         ORDER BY product_id ASC
         FOR UPDATE`,
        [productIds, Number(organizationId)]
      );

      const productMap = new Map(lockedProducts.map((p) => [p.product_id, p]));
      let subtotalAmount = 0;
      const preparedItems = [];

      for (const item of normalizedItems) {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new AppError(404, `Product with id ${item.productId} not found in your organization.`);
        }
        if (!product.is_active) {
          throw new AppError(400, `Product "${product.product_name}" is inactive.`);
        }
        if (status !== 'cancelled' && product.stock_quantity < item.quantity) {
          throw new AppError(
            409,
            `Insufficient stock for "${product.product_name}". Available: ${product.stock_quantity}, requested: ${item.quantity}.`
          );
        }
        const unitPrice = Number(product.price);
        subtotalAmount += unitPrice * item.quantity;
        preparedItems.push({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice,
          previousStock: product.stock_quantity
        });
      }

      const discount = Number(discountAmount) || 0;
      if (discount > subtotalAmount) {
        throw new AppError(400, 'discountAmount cannot exceed order subtotal.');
      }
      const totalAmount = Number((subtotalAmount - discount).toFixed(2));
      const orderNumber = generateOrderNumber();

      const [orderResult] = await connection.execute(
        `INSERT INTO orders
         (organization_id, order_number, idempotency_key, customer_id, employee_id, status, subtotal_amount, discount_amount, total_amount)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(organizationId),
          orderNumber,
          idempotencyKey ? idempotencyKey.trim() : null,
          Number(customerId),
          Number(employeeId),
          status,
          subtotalAmount,
          discount,
          totalAmount
        ]
      );
      const orderId = orderResult.insertId;

      for (const item of preparedItems) {
        await connection.execute(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
           VALUES (?, ?, ?, ?)`,
          [orderId, item.productId, item.quantity, item.unitPrice]
        );

        if (status !== 'cancelled') {
          const newStock = item.previousStock - item.quantity;
          await connection.execute(
            'UPDATE products SET stock_quantity = ? WHERE product_id = ? AND organization_id = ?',
            [newStock, item.productId, Number(organizationId)]
          );

          await connection.execute(
            `INSERT INTO inventory_transactions
             (organization_id, product_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
             VALUES (?, ?, ?, 'OUT', ?, ?, ?, 'ORDER', ?, ?)`,
            [
              Number(organizationId),
              item.productId,
              actorUserId,
              -item.quantity,
              item.previousStock,
              newStock,
              orderId,
              `Order ${orderNumber}`
            ]
          );
        }
      }

      await salesRepo.insertOrderStatusHistory(
        {
          organizationId,
          orderId,
          oldStatus: null,
          newStatus: status,
          changedBy: actorUserId,
          notes: `Order ${orderNumber} created`
        },
        connection
      );

      await logAudit(
        {
          organizationId,
          userId: actorUserId,
          action: 'CREATE',
          entityType: 'order',
          entityId: orderId,
          details: { orderNumber, totalAmount, discountAmount: discount },
          ipAddress
        },
        connection
      );

      await connection.commit();
      return getOrderById(organizationId, orderId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  });
}

async function updateOrderStatus(organizationId, orderId, status, actorUserId = null, ipAddress = null) {
  if (status === 'cancelled') {
    return cancelOrder(organizationId, orderId, actorUserId, ipAddress);
  }

  const order = await getOrderById(organizationId, orderId);
  if (order.status === 'cancelled') {
    throw new AppError(409, 'Cancelled orders cannot be transitioned to another status.');
  }

  await pool.execute(
    'UPDATE orders SET status = ? WHERE order_id = ? AND organization_id = ?',
    [status, Number(orderId), Number(organizationId)]
  );

  await salesRepo.insertOrderStatusHistory({
    organizationId,
    orderId,
    oldStatus: order.status,
    newStatus: status,
    changedBy: actorUserId,
    notes: `Status changed from ${order.status} to ${status}`
  });

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'STATUS_CHANGE',
    entityType: 'order',
    entityId: orderId,
    details: { previousStatus: order.status, newStatus: status },
    ipAddress
  });

  return getOrderById(organizationId, orderId);
}

async function cancelOrder(organizationId, orderId, actorUserId = null, ipAddress = null) {
  return withDeadlockRetry(async () => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [orderRows] = await connection.execute(
        'SELECT order_id, order_number, status FROM orders WHERE order_id = ? AND organization_id = ? AND deleted_at IS NULL FOR UPDATE',
        [Number(orderId), Number(organizationId)]
      );
      if (orderRows.length === 0) {
        throw new AppError(404, `Order with id ${orderId} not found.`);
      }
      const order = orderRows[0];
      if (order.status === 'cancelled') {
        throw new AppError(409, `Order ${order.order_number} is already cancelled.`);
      }

      const [items] = await connection.execute(
        'SELECT product_id, quantity FROM order_items WHERE order_id = ? ORDER BY product_id ASC',
        [Number(orderId)]
      );

      if (items.length > 0) {
        const productIds = items.map((i) => i.product_id);
        const [lockedProducts] = await connection.query(
          'SELECT product_id, stock_quantity FROM products WHERE product_id IN (?) AND organization_id = ? ORDER BY product_id ASC FOR UPDATE',
          [productIds, Number(organizationId)]
        );
        const stockMap = new Map(lockedProducts.map((p) => [p.product_id, p.stock_quantity]));

        for (const item of items) {
          const prevStock = stockMap.get(item.product_id) ?? 0;
          const newStock = prevStock + item.quantity;
          await connection.execute(
            'UPDATE products SET stock_quantity = ? WHERE product_id = ? AND organization_id = ?',
            [newStock, item.product_id, Number(organizationId)]
          );
          await connection.execute(
            `INSERT INTO inventory_transactions
             (organization_id, product_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
             VALUES (?, ?, ?, 'IN', ?, ?, ?, 'ORDER_CANCEL', ?, ?)`,
            [
              Number(organizationId),
              item.product_id,
              actorUserId,
              item.quantity,
              prevStock,
              newStock,
              Number(orderId),
              `Stock restored on cancellation of ${order.order_number}`
            ]
          );
          stockMap.set(item.product_id, newStock);
        }
      }

      await connection.execute(
        "UPDATE orders SET status = 'cancelled', fulfillment_status = 'cancelled' WHERE order_id = ? AND organization_id = ?",
        [Number(orderId), Number(organizationId)]
      );

      await salesRepo.insertOrderStatusHistory(
        {
          organizationId,
          orderId,
          oldStatus: order.status,
          newStatus: 'cancelled',
          changedBy: actorUserId,
          notes: `Order ${order.order_number} cancelled and stock restored`
        },
        connection
      );

      await logAudit(
        {
          organizationId,
          userId: actorUserId,
          action: 'CANCEL',
          entityType: 'order',
          entityId: orderId,
          details: { orderNumber: order.order_number, previousStatus: order.status },
          ipAddress
        },
        connection
      );

      await connection.commit();
      return getOrderById(organizationId, orderId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  });
}

async function getMonthlyRevenue(organizationId) {
  const [rows] = await pool.execute(
    `
    WITH monthly_sales AS (
      SELECT
        DATE_FORMAT(order_date, '%Y-%m') AS month,
        COUNT(DISTINCT order_id) AS totalOrders,
        COUNT(DISTINCT customer_id) AS uniqueCustomers,
        COALESCE(SUM(subtotal_amount), 0) AS grossRevenue,
        COALESCE(SUM(discount_amount), 0) AS totalDiscounts,
        COALESCE(SUM(total_amount), 0) AS monthlyRevenue,
        COALESCE(ROUND(AVG(total_amount), 2), 0) AS avgOrderValue
      FROM orders
      WHERE organization_id = ? AND status <> 'cancelled' AND deleted_at IS NULL
      GROUP BY DATE_FORMAT(order_date, '%Y-%m')
    )
    SELECT
      month,
      totalOrders,
      uniqueCustomers,
      grossRevenue,
      totalDiscounts,
      monthlyRevenue,
      avgOrderValue,
      SUM(monthlyRevenue) OVER (ORDER BY month ASC) AS runningTotalRevenue,
      LAG(monthlyRevenue) OVER (ORDER BY month ASC) AS previousMonthRevenue,
      ROUND(monthlyRevenue - COALESCE(LAG(monthlyRevenue) OVER (ORDER BY month ASC), 0), 2) AS monthOverMonthChange
    FROM monthly_sales
    ORDER BY month ASC
    `,
    [Number(organizationId)]
  );

  return rows;
}

async function getOrderSummary(organizationId) {
  const [[summary]] = await pool.execute(
    `
    SELECT
      COUNT(CASE WHEN status <> 'cancelled' THEN 1 END) AS activeOrders,
      COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelledOrders,
      COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN subtotal_amount ELSE 0 END), 0) AS grossRevenue,
      COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN discount_amount ELSE 0 END), 0) AS totalDiscounts,
      COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_amount ELSE 0 END), 0) AS netRevenue,
      COALESCE(ROUND(AVG(CASE WHEN status <> 'cancelled' THEN total_amount END), 2), 0) AS averageOrderValue
    FROM orders
    WHERE organization_id = ? AND deleted_at IS NULL
    `,
    [Number(organizationId)]
  );
  return summary;
}

async function fulfillOrderItems(organizationId, orderId, { items }, actorUserId = null, ipAddress = null) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [orders] = await connection.execute(
      'SELECT order_id, order_number, status, fulfillment_status FROM orders WHERE order_id = ? AND organization_id = ? AND deleted_at IS NULL FOR UPDATE',
      [Number(orderId), Number(organizationId)]
    );
    if (orders.length === 0) {
      throw new AppError(404, `Order with id ${orderId} not found.`);
    }
    const order = orders[0];
    if (order.status === 'cancelled') {
      throw new AppError(409, 'Cannot fulfill a cancelled order.');
    }

    const [orderItems] = await connection.execute(
      'SELECT order_item_id, product_id, quantity, fulfilled_quantity, backordered_quantity FROM order_items WHERE order_id = ? FOR UPDATE',
      [Number(orderId)]
    );
    const itemMap = new Map(orderItems.map((oi) => [oi.product_id, oi]));

    for (const reqItem of items) {
      const oi = itemMap.get(Number(reqItem.productId));
      if (!oi) {
        throw new AppError(404, `Product ${reqItem.productId} is not part of order ${orderId}.`);
      }
      const fulfillQty = Number(reqItem.fulfilledQuantity);
      const backorderQty = Number(reqItem.backorderedQuantity || 0);
      if (fulfillQty + backorderQty > oi.quantity) {
        throw new AppError(
          400,
          `Fulfilled (${fulfillQty}) + backordered (${backorderQty}) exceeds ordered quantity (${oi.quantity}) for product ${reqItem.productId}.`
        );
      }

      await connection.execute(
        'UPDATE order_items SET fulfilled_quantity = ?, backordered_quantity = ? WHERE order_item_id = ?',
        [fulfillQty, backorderQty, oi.order_item_id]
      );
      oi.fulfilled_quantity = fulfillQty;
      oi.backordered_quantity = backorderQty;
    }

    const allFulfilled = orderItems.every((i) => i.fulfilled_quantity === i.quantity);
    const anyBackordered = orderItems.some((i) => i.backordered_quantity > 0);
    const anyFulfilled = orderItems.some((i) => i.fulfilled_quantity > 0);

    let newFulfillmentStatus = 'pending';
    if (allFulfilled) newFulfillmentStatus = 'fulfilled';
    else if (anyFulfilled) newFulfillmentStatus = 'partially_fulfilled';
    else if (anyBackordered) newFulfillmentStatus = 'backordered';

    await connection.execute(
      'UPDATE orders SET fulfillment_status = ? WHERE order_id = ? AND organization_id = ?',
      [newFulfillmentStatus, Number(orderId), Number(organizationId)]
    );

    await salesRepo.insertOrderStatusHistory(
      {
        organizationId,
        orderId,
        oldStatus: order.fulfillment_status,
        newStatus: newFulfillmentStatus,
        changedBy: actorUserId,
        notes: `Fulfillment updated to ${newFulfillmentStatus}`
      },
      connection
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'ORDER_FULFILLMENT',
        entityType: 'order',
        entityId: orderId,
        details: { fulfillmentStatus: newFulfillmentStatus, items },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return getOrderById(organizationId, orderId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getOrderHistory(organizationId, orderId) {
  await getOrderById(organizationId, orderId);
  return salesRepo.getOrderStatusHistory(organizationId, orderId);
}

module.exports = {
  getOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  fulfillOrderItems,
  getOrderHistory,
  getMonthlyRevenue,
  getOrderSummary
};
