const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logAudit } = require('./audit.service');

async function getCategories(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      c.category_id AS categoryId,
      c.organization_id AS organizationId,
      c.category_name AS categoryName,
      c.description,
      COUNT(p.product_id) AS productCount,
      c.created_at AS createdAt
    FROM categories c
    LEFT JOIN products p
      ON c.category_id = p.category_id
      AND p.organization_id = c.organization_id
      AND p.deleted_at IS NULL
    WHERE c.organization_id = ?
    GROUP BY c.category_id, c.organization_id, c.category_name, c.description, c.created_at
    ORDER BY c.category_id ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function createCategory(organizationId, { categoryName, description = null }, actorUserId = null, ipAddress = null) {
  const [result] = await pool.execute(
    'INSERT INTO categories (organization_id, category_name, description) VALUES (?, ?, ?)',
    [Number(organizationId), categoryName.trim(), description ? description.trim() : null]
  );

  const [rows] = await pool.execute(
    `SELECT category_id AS categoryId, organization_id AS organizationId, category_name AS categoryName, description, created_at AS createdAt
     FROM categories WHERE category_id = ? AND organization_id = ?`,
    [result.insertId, Number(organizationId)]
  );

  if (rows.length === 0) {
    throw new AppError(500, 'Failed to fetch created category.');
  }

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'category',
    entityId: result.insertId,
    details: { categoryName: rows[0].categoryName },
    ipAddress
  });

  return rows[0];
}

module.exports = {
  getCategories,
  createCategory
};
