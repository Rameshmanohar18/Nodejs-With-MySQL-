const { pool } = require('../config/db');

/**
 * Repository for Module 5 (Warehouses, Warehouse Stock, Stock Transfers & Valuation).
 */
async function listWarehouses(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      w.warehouse_id AS warehouseId,
      w.organization_id AS organizationId,
      w.warehouse_name AS warehouseName,
      w.code,
      w.city,
      w.is_active AS isActive,
      COUNT(DISTINCT ws.product_id) AS skuCount,
      COALESCE(SUM(ws.quantity_on_hand), 0) AS totalUnitsOnHand,
      COALESCE(SUM(ws.reserved_quantity), 0) AS totalReservedUnits,
      COALESCE(SUM(ws.damaged_quantity), 0) AS totalDamagedUnits
     FROM warehouses w
     LEFT JOIN warehouse_stock ws ON w.warehouse_id = ws.warehouse_id
     WHERE w.organization_id = ?
     GROUP BY w.warehouse_id, w.organization_id, w.warehouse_name, w.code, w.city, w.is_active
     ORDER BY w.warehouse_id ASC`,
    [Number(organizationId)]
  );
  return rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) }));
}

async function findWarehouseById(organizationId, warehouseId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      warehouse_id AS warehouseId,
      organization_id AS organizationId,
      warehouse_name AS warehouseName,
      code,
      city,
      is_active AS isActive,
      created_at AS createdAt
     FROM warehouses
     WHERE warehouse_id = ? AND organization_id = ?`,
    [Number(warehouseId), Number(organizationId)]
  );
  if (rows.length === 0) return null;
  return { ...rows[0], isActive: Boolean(rows[0].isActive) };
}

async function getWarehouseStock(organizationId, warehouseId = null) {
  const conditions = ['ws.organization_id = ?', 'p.deleted_at IS NULL'];
  const params = [Number(organizationId)];

  if (warehouseId !== null) {
    conditions.push('ws.warehouse_id = ?');
    params.push(Number(warehouseId));
  }

  const [rows] = await pool.execute(
    `SELECT
      ws.warehouse_stock_id AS warehouseStockId,
      ws.warehouse_id AS warehouseId,
      w.warehouse_name AS warehouseName,
      w.code AS warehouseCode,
      ws.product_id AS productId,
      p.product_name AS productName,
      p.sku,
      p.price,
      ws.quantity_on_hand AS quantityOnHand,
      ws.reserved_quantity AS reservedQuantity,
      (ws.quantity_on_hand - ws.reserved_quantity) AS availableQuantity,
      ws.damaged_quantity AS damagedQuantity,
      ROUND(ws.quantity_on_hand * p.price, 2) AS stockValue
     FROM warehouse_stock ws
     INNER JOIN warehouses w ON ws.warehouse_id = w.warehouse_id
     INNER JOIN products p ON ws.product_id = p.product_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY ws.warehouse_id ASC, ws.product_id ASC`,
    params
  );
  return rows;
}

async function listTransfers(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      st.transfer_id AS transferId,
      st.from_warehouse_id AS fromWarehouseId,
      fw.warehouse_name AS fromWarehouse,
      st.to_warehouse_id AS toWarehouseId,
      tw.warehouse_name AS toWarehouse,
      st.product_id AS productId,
      p.product_name AS productName,
      p.sku,
      st.quantity,
      st.status,
      u.username AS transferredByUsername,
      st.notes,
      st.created_at AS createdAt
     FROM stock_transfers st
     INNER JOIN warehouses fw ON st.from_warehouse_id = fw.warehouse_id
     INNER JOIN warehouses tw ON st.to_warehouse_id = tw.warehouse_id
     INNER JOIN products p ON st.product_id = p.product_id
     LEFT JOIN users u ON st.transferred_by = u.user_id
     WHERE st.organization_id = ?
     ORDER BY st.created_at DESC, st.transfer_id DESC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getStockValuation(organizationId) {
  const [byWarehouse] = await pool.execute(
    `SELECT
      w.warehouse_id AS warehouseId,
      w.warehouse_name AS warehouseName,
      w.city,
      COUNT(DISTINCT ws.product_id) AS productCount,
      COALESCE(SUM(ws.quantity_on_hand), 0) AS totalUnits,
      COALESCE(SUM(ws.reserved_quantity), 0) AS reservedUnits,
      COALESCE(SUM(ws.damaged_quantity), 0) AS damagedUnits,
      COALESCE(ROUND(SUM(ws.quantity_on_hand * p.price), 2), 0) AS totalValuation
     FROM warehouses w
     LEFT JOIN warehouse_stock ws ON w.warehouse_id = ws.warehouse_id
     LEFT JOIN products p ON ws.product_id = p.product_id AND p.deleted_at IS NULL
     WHERE w.organization_id = ?
     GROUP BY w.warehouse_id, w.warehouse_name, w.city
     ORDER BY totalValuation DESC`,
    [Number(organizationId)]
  );

  const [[companyTotal]] = await pool.execute(
    `SELECT
      COALESCE(SUM(ws.quantity_on_hand), 0) AS totalUnits,
      COALESCE(ROUND(SUM(ws.quantity_on_hand * p.price), 2), 0) AS totalValuation
     FROM warehouse_stock ws
     INNER JOIN products p ON ws.product_id = p.product_id
     WHERE ws.organization_id = ? AND p.deleted_at IS NULL`,
    [Number(organizationId)]
  );

  return { companyTotal, byWarehouse };
}

async function getStockDiscrepancies(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      p.product_id AS productId,
      p.product_name AS productName,
      p.sku,
      p.stock_quantity AS catalogStock,
      COALESCE(SUM(ws.quantity_on_hand), 0) AS warehouseSumStock,
      (p.stock_quantity - COALESCE(SUM(ws.quantity_on_hand), 0)) AS discrepancy
     FROM products p
     LEFT JOIN warehouse_stock ws ON p.product_id = ws.product_id AND ws.organization_id = p.organization_id
     WHERE p.organization_id = ? AND p.deleted_at IS NULL
     GROUP BY p.product_id, p.product_name, p.sku, p.stock_quantity
     HAVING discrepancy <> 0
     ORDER BY ABS(discrepancy) DESC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getReorderRecommendations(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      p.product_id AS productId,
      p.product_name AS productName,
      p.sku,
      p.reorder_level AS reorderLevel,
      COALESCE(SUM(ws.quantity_on_hand), p.stock_quantity) AS totalOnHand,
      COALESCE(SUM(ws.reserved_quantity), 0) AS totalReserved,
      (COALESCE(SUM(ws.quantity_on_hand), p.stock_quantity) - COALESCE(SUM(ws.reserved_quantity), 0)) AS netAvailable,
      GREATEST((p.reorder_level * 2) - (COALESCE(SUM(ws.quantity_on_hand), p.stock_quantity) - COALESCE(SUM(ws.reserved_quantity), 0)), 0) AS recommendedOrderQty
     FROM products p
     LEFT JOIN warehouse_stock ws ON p.product_id = ws.product_id AND ws.organization_id = p.organization_id
     WHERE p.organization_id = ? AND p.deleted_at IS NULL
     GROUP BY p.product_id, p.product_name, p.sku, p.reorder_level, p.stock_quantity
     HAVING netAvailable <= p.reorder_level
     ORDER BY netAvailable ASC`,
    [Number(organizationId)]
  );
  return rows;
}

module.exports = {
  listWarehouses,
  findWarehouseById,
  getWarehouseStock,
  listTransfers,
  getStockValuation,
  getStockDiscrepancies,
  getReorderRecommendations
};
