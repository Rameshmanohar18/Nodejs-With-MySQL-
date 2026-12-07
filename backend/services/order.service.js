const { pool } = require('../config/db');
const AppError = require('../utils/AppError');

/**
 * Lists orders with customer and employee details and pagination.
 */
async function getOrders({ page = 1, limit = 20, offset = 0, status, customerId }) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('o.status = ?');
    params.push(status);
  }
  if (customerId !== undefined) {
    conditions.push('o.customer_id = ?');
    params.push(Number(customerId));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM orders o ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `
    SELECT
      o.order_id AS orderId,
      o.order_date AS orderDate,
      o.status,
      o.total_amount AS totalAmount,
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
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
}

/**
 * Fetches a single order along with its line items.
 */
async function getOrderById(orderId) {
  const [orderRows] = await pool.execute(
    `
    SELECT
      o.order_id AS orderId,
      o.order_date AS orderDate,
      o.status,
      o.total_amount AS totalAmount,
      c.customer_id AS customerId,
      c.customer_name AS customerName,
      e.employee_id AS employeeId,
      e.employee_name AS employeeName
    FROM orders o
    INNER JOIN customers c ON o.customer_id = c.customer_id
    INNER JOIN employees e ON o.employee_id = e.employee_id
    WHERE o.order_id = ?
    `,
    [Number(orderId)]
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
      p.category,
      oi.quantity,
      oi.unit_price AS unitPrice,
      (oi.quantity * oi.unit_price) AS lineTotal
    FROM order_items oi
    INNER JOIN products p ON oi.product_id = p.product_id
    WHERE oi.order_id = ?
    ORDER BY oi.order_item_id ASC
    `,
    [Number(orderId)]
  );

  return {
    ...orderRows[0],
    items
  };
}

/**
 * Aggregates duplicate productIds in an order request so each product is locked and deducted once.
 */
function mergeOrderItems(items) {
  const merged = new Map();
  for (const item of items) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }
  return Array.from(merged.entries())
    .map(([productId, quantity]) => ({ productId, quantity }))
    .sort((a, b) => a.productId - b.productId); // Consistent lock ordering prevents deadlocks
}

/**
 * Creates an order atomically inside a MySQL transaction with stock verification and deduction.
 */
async function createOrder({ customerId, employeeId, status = 'completed', items }) {
  const normalizedItems = mergeOrderItems(items);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [customers] = await connection.execute(
      'SELECT customer_id FROM customers WHERE customer_id = ?',
      [Number(customerId)]
    );
    if (customers.length === 0) {
      throw new AppError(404, `Customer with id ${customerId} not found.`);
    }

    const [employees] = await connection.execute(
      'SELECT employee_id FROM employees WHERE employee_id = ?',
      [Number(employeeId)]
    );
    if (employees.length === 0) {
      throw new AppError(404, `Employee with id ${employeeId} not found.`);
    }

    // Lock product rows in ascending product_id order to prevent race conditions and deadlocks
    const productIds = normalizedItems.map((item) => item.productId);
    const [lockedProducts] = await connection.query(
      `SELECT product_id, product_name, price, stock_quantity
       FROM products
       WHERE product_id IN (?)
       ORDER BY product_id ASC
       FOR UPDATE`,
      [productIds]
    );

    const productMap = new Map(lockedProducts.map((p) => [p.product_id, p]));
    let totalAmount = 0;
    const preparedItems = [];

    for (const item of normalizedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new AppError(404, `Product with id ${item.productId} not found.`);
      }
      if (status !== 'cancelled' && product.stock_quantity < item.quantity) {
        throw new AppError(
          409,
          `Insufficient stock for "${product.product_name}". Available: ${product.stock_quantity}, requested: ${item.quantity}.`
        );
      }
      const unitPrice = Number(product.price);
      totalAmount += unitPrice * item.quantity;
      preparedItems.push({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice
      });
    }

    const [orderResult] = await connection.execute(
      `INSERT INTO orders (customer_id, employee_id, status, total_amount)
       VALUES (?, ?, ?, ?)`,
      [Number(customerId), Number(employeeId), status, totalAmount]
    );
    const orderId = orderResult.insertId;

    for (const item of preparedItems) {
      await connection.execute(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
         VALUES (?, ?, ?, ?)`,
        [orderId, item.productId, item.quantity, item.unitPrice]
      );

      if (status !== 'cancelled') {
        await connection.execute(
          `UPDATE products
           SET stock_quantity = stock_quantity - ?
           WHERE product_id = ?`,
          [item.quantity, item.productId]
        );
      }
    }

    await connection.commit();
    return getOrderById(orderId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Monthly revenue analytics using CTE + Window Functions (running SUM and LAG for MoM comparison).
 */
async function getMonthlyRevenue() {
  const [rows] = await pool.execute(`
    WITH monthly_sales AS (
      SELECT
        DATE_FORMAT(order_date, '%Y-%m') AS month,
        COUNT(DISTINCT order_id) AS totalOrders,
        COUNT(DISTINCT customer_id) AS uniqueCustomers,
        COALESCE(SUM(total_amount), 0) AS monthlyRevenue,
        COALESCE(ROUND(AVG(total_amount), 2), 0) AS avgOrderValue
      FROM orders
      WHERE status <> 'cancelled'
      GROUP BY DATE_FORMAT(order_date, '%Y-%m')
    )
    SELECT
      month,
      totalOrders,
      uniqueCustomers,
      monthlyRevenue,
      avgOrderValue,
      SUM(monthlyRevenue) OVER (ORDER BY month ASC) AS runningTotalRevenue,
      LAG(monthlyRevenue) OVER (ORDER BY month ASC) AS previousMonthRevenue,
      ROUND(monthlyRevenue - COALESCE(LAG(monthlyRevenue) OVER (ORDER BY month ASC), 0), 2) AS monthOverMonthChange
    FROM monthly_sales
    ORDER BY month ASC
  `);

  return rows;
}

module.exports = {
  getOrders,
  getOrderById,
  createOrder,
  getMonthlyRevenue
};
