const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

const PRODUCT_SELECT = `
  SELECT
    p.product_id AS productId,
    p.organization_id AS organizationId,
    p.product_name AS productName,
    p.category_id AS categoryId,
    c.category_name AS category,
    p.sku,
    p.price,
    p.stock_quantity AS stockQuantity,
    p.reorder_level AS reorderLevel,
    p.is_active AS isActive,
    p.created_at AS createdAt,
    p.updated_at AS updatedAt
  FROM products p
  INNER JOIN categories c ON p.category_id = c.category_id
`;

async function getProducts(organizationId, { page = 1, limit = 20, offset = 0, categoryId, category, search }) {
  const conditions = ['p.organization_id = ?', 'p.deleted_at IS NULL'];
  const params = [Number(organizationId)];

  if (categoryId !== undefined) {
    conditions.push('p.category_id = ?');
    params.push(Number(categoryId));
  }
  if (category) {
    conditions.push('c.category_name = ?');
    params.push(category.trim());
  }
  if (search) {
    conditions.push('(p.product_name LIKE ? OR p.sku LIKE ?)');
    const pattern = `%${search.trim()}%`;
    params.push(pattern, pattern);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total
     FROM products p
     INNER JOIN categories c ON p.category_id = c.category_id
     ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `${PRODUCT_SELECT} ${whereClause} ORDER BY p.product_id ASC LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    products: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function getProductById(organizationId, productId) {
  const [rows] = await pool.execute(
    `${PRODUCT_SELECT} WHERE p.product_id = ? AND p.organization_id = ? AND p.deleted_at IS NULL`,
    [Number(productId), Number(organizationId)]
  );
  if (rows.length === 0) {
    throw new AppError(404, `Product with id ${productId} not found.`);
  }
  return { ...rows[0], isActive: Boolean(rows[0].isActive) };
}

async function createProduct(
  organizationId,
  { productName, categoryId, sku, price, stockQuantity = 0, reorderLevel = 10, isActive = true },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [catRows] = await connection.execute(
      'SELECT category_id FROM categories WHERE category_id = ? AND organization_id = ?',
      [Number(categoryId), Number(organizationId)]
    );
    if (catRows.length === 0) {
      throw new AppError(400, `Category with id ${categoryId} not found in your organization.`);
    }

    const [result] = await connection.execute(
      `INSERT INTO products (organization_id, product_name, category_id, sku, price, stock_quantity, reorder_level, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(organizationId),
        productName.trim(),
        Number(categoryId),
        sku.trim().toUpperCase(),
        Number(price),
        Number(stockQuantity),
        Number(reorderLevel),
        isActive ? 1 : 0
      ]
    );
    const productId = result.insertId;

    if (Number(stockQuantity) > 0) {
      await connection.execute(
        `INSERT INTO inventory_transactions
         (organization_id, product_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
         VALUES (?, ?, ?, 'IN', ?, 0, ?, 'OPENING_STOCK', ?, 'Initial stock on product creation')`,
        [Number(organizationId), productId, actorUserId, Number(stockQuantity), Number(stockQuantity), productId]
      );
    }

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'CREATE',
        entityType: 'product',
        entityId: productId,
        details: { productName: productName.trim(), sku: sku.trim().toUpperCase(), stockQuantity },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return getProductById(organizationId, productId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function updateProduct(organizationId, productId, payload, actorUserId = null, ipAddress = null) {
  await getProductById(organizationId, productId);

  if (payload.categoryId !== undefined) {
    const [catRows] = await pool.execute(
      'SELECT category_id FROM categories WHERE category_id = ? AND organization_id = ?',
      [Number(payload.categoryId), Number(organizationId)]
    );
    if (catRows.length === 0) {
      throw new AppError(400, `Category with id ${payload.categoryId} not found in your organization.`);
    }
  }

  const fieldMap = {
    productName: 'product_name',
    categoryId: 'category_id',
    sku: 'sku',
    price: 'price',
    reorderLevel: 'reorder_level',
    isActive: 'is_active'
  };

  const setClauses = [];
  const values = [];

  for (const [key, column] of Object.entries(fieldMap)) {
    if (payload[key] !== undefined) {
      setClauses.push(`${column} = ?`);
      if (key === 'sku') values.push(payload[key].trim().toUpperCase());
      else if (key === 'productName') values.push(payload[key].trim());
      else if (key === 'isActive') values.push(payload[key] ? 1 : 0);
      else values.push(Number(payload[key]));
    }
  }

  if (setClauses.length === 0) {
    throw new AppError(400, 'No valid product fields provided for update.');
  }

  values.push(Number(productId), Number(organizationId));
  await pool.execute(
    `UPDATE products SET ${setClauses.join(', ')} WHERE product_id = ? AND organization_id = ? AND deleted_at IS NULL`,
    values
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'UPDATE',
    entityType: 'product',
    entityId: productId,
    details: payload,
    ipAddress
  });

  return getProductById(organizationId, productId);
}

async function adjustProductStock(
  organizationId,
  productId,
  { transactionType, quantity, notes = null },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT product_id, product_name, stock_quantity
       FROM products
       WHERE product_id = ? AND organization_id = ? AND deleted_at IS NULL
       FOR UPDATE`,
      [Number(productId), Number(organizationId)]
    );

    if (rows.length === 0) {
      throw new AppError(404, `Product with id ${productId} not found.`);
    }

    const product = rows[0];
    const previousStock = product.stock_quantity;
    const qty = Number(quantity);

    let quantityChange;
    let newStock;

    if (transactionType === 'IN') {
      quantityChange = qty;
      newStock = previousStock + qty;
    } else if (transactionType === 'OUT') {
      quantityChange = -qty;
      newStock = previousStock - qty;
    } else {
      newStock = qty;
      quantityChange = newStock - previousStock;
    }

    if (newStock < 0) {
      throw new AppError(
        409,
        `Insufficient stock for "${product.product_name}". Current: ${previousStock}, requested reduction: ${qty}.`
      );
    }

    await connection.execute(
      'UPDATE products SET stock_quantity = ? WHERE product_id = ? AND organization_id = ?',
      [newStock, Number(productId), Number(organizationId)]
    );

    const [txResult] = await connection.execute(
      `INSERT INTO inventory_transactions
       (organization_id, product_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'MANUAL_ADJUSTMENT', ?, ?)`,
      [
        Number(organizationId),
        Number(productId),
        actorUserId,
        transactionType,
        quantityChange,
        previousStock,
        newStock,
        Number(productId),
        notes
      ]
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'STOCK_UPDATE',
        entityType: 'product',
        entityId: productId,
        details: { transactionType, previousStock, newStock, quantityChange },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return {
      transactionId: txResult.insertId,
      productId: Number(productId),
      productName: product.product_name,
      transactionType,
      quantityChange,
      previousStock,
      newStock
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getInventoryHistory(organizationId, productId) {
  await getProductById(organizationId, productId);
  const [rows] = await pool.execute(
    `SELECT
      it.transaction_id AS transactionId,
      it.product_id AS productId,
      it.user_id AS userId,
      u.username AS performedBy,
      it.transaction_type AS transactionType,
      it.quantity_change AS quantityChange,
      it.previous_stock AS previousStock,
      it.new_stock AS newStock,
      it.reference_type AS referenceType,
      it.reference_id AS referenceId,
      it.notes,
      it.created_at AS createdAt
     FROM inventory_transactions it
     LEFT JOIN users u ON it.user_id = u.user_id
     WHERE it.product_id = ? AND it.organization_id = ?
     ORDER BY it.created_at DESC, it.transaction_id DESC`,
    [Number(productId), Number(organizationId)]
  );
  return rows;
}

async function getLowStockProducts(organizationId) {
  const [rows] = await pool.execute(
    `${PRODUCT_SELECT}
     WHERE p.organization_id = ? AND p.deleted_at IS NULL AND p.stock_quantity <= p.reorder_level
     ORDER BY p.stock_quantity ASC, p.product_id ASC`,
    [Number(organizationId)]
  );
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

async function getUnsoldProducts(organizationId) {
  const [rows] = await pool.execute(
    `${PRODUCT_SELECT}
     WHERE p.organization_id = ?
       AND p.deleted_at IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM order_items oi WHERE oi.product_id = p.product_id
       )
     ORDER BY p.product_id ASC`,
    [Number(organizationId)]
  );
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

async function getTopSellingProducts(organizationId, { limit = 10 } = {}) {
  const [rows] = await pool.query(
    `
    SELECT
      p.product_id AS productId,
      p.product_name AS productName,
      c.category_name AS category,
      p.sku,
      p.price AS currentPrice,
      p.stock_quantity AS stockQuantity,
      COALESCE(SUM(oi.quantity), 0) AS totalUnitsSold,
      COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS totalRevenue,
      COUNT(DISTINCT o.order_id) AS orderCount,
      CASE
        WHEN p.price > (SELECT AVG(price) FROM products WHERE organization_id = ? AND deleted_at IS NULL) THEN true
        ELSE false
      END AS aboveAveragePrice
    FROM products p
    INNER JOIN categories c ON p.category_id = c.category_id
    LEFT JOIN order_items oi ON p.product_id = oi.product_id
    LEFT JOIN orders o
      ON oi.order_id = o.order_id
      AND o.organization_id = p.organization_id
      AND o.status <> 'cancelled'
      AND o.deleted_at IS NULL
    WHERE p.organization_id = ? AND p.deleted_at IS NULL
    GROUP BY p.product_id, p.product_name, c.category_name, p.sku, p.price, p.stock_quantity
    ORDER BY totalRevenue DESC, totalUnitsSold DESC, p.product_id ASC
    LIMIT ?
    `,
    [Number(organizationId), Number(organizationId), Number(limit)]
  );

  return rows;
}

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  adjustProductStock,
  getInventoryHistory,
  getLowStockProducts,
  getUnsoldProducts,
  getTopSellingProducts
};
