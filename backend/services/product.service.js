const { pool } = require('../config/db');

/**
 * Lists products with optional category filtering and pagination.
 */
async function getProducts({ page = 1, limit = 20, offset = 0, category }) {
  const conditions = [];
  const params = [];

  if (category) {
    conditions.push('category = ?');
    params.push(category.trim());
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM products ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `
    SELECT
      product_id AS productId,
      product_name AS productName,
      category,
      price,
      stock_quantity AS stockQuantity
    FROM products
    ${whereClause}
    ORDER BY product_id ASC
    LIMIT ? OFFSET ?
    `,
    [...params, Number(limit), Number(offset)]
  );

  return {
    products: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1
    }
  };
}

/**
 * Creates a new product.
 */
async function createProduct({ productName, category, price, stockQuantity = 0 }) {
  const [result] = await pool.execute(
    `INSERT INTO products (product_name, category, price, stock_quantity)
     VALUES (?, ?, ?, ?)`,
    [productName.trim(), category.trim(), Number(price), Number(stockQuantity)]
  );

  const [rows] = await pool.execute(
    `SELECT product_id AS productId, product_name AS productName, category, price, stock_quantity AS stockQuantity
     FROM products WHERE product_id = ?`,
    [result.insertId]
  );

  return rows[0];
}

/**
 * Returns top-selling products ranked by total revenue and units sold.
 */
async function getTopSellingProducts({ limit = 10 } = {}) {
  const [rows] = await pool.query(
    `
    SELECT
      p.product_id AS productId,
      p.product_name AS productName,
      p.category,
      p.price AS currentPrice,
      p.stock_quantity AS stockQuantity,
      COALESCE(SUM(oi.quantity), 0) AS totalUnitsSold,
      COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS totalRevenue,
      COUNT(DISTINCT o.order_id) AS orderCount,
      CASE
        WHEN p.price > (SELECT AVG(price) FROM products) THEN true
        ELSE false
      END AS aboveAveragePrice
    FROM products p
    LEFT JOIN order_items oi ON p.product_id = oi.product_id
    LEFT JOIN orders o ON oi.order_id = o.order_id AND o.status <> 'cancelled'
    GROUP BY p.product_id, p.product_name, p.category, p.price, p.stock_quantity
    ORDER BY totalRevenue DESC, totalUnitsSold DESC, p.product_id ASC
    LIMIT ?
    `,
    [Number(limit)]
  );

  return rows;
}

module.exports = {
  getProducts,
  createProduct,
  getTopSellingProducts
};
