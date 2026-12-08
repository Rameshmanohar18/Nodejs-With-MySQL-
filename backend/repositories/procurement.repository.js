const { pool } = require('../config/db');

/**
 * Repository for Module 7 (Suppliers, Purchase Orders, Goods Receipts & Procurement Analytics).
 */
async function listSuppliers(organizationId, { status, search } = {}) {
  const conditions = ['organization_id = ?'];
  const params = [Number(organizationId)];

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(supplier_name LIKE ? OR contact_name LIKE ? OR city LIKE ?)');
    const p = `%${search.trim()}%`;
    params.push(p, p, p);
  }

  const [rows] = await pool.execute(
    `SELECT
      supplier_id AS supplierId,
      organization_id AS organizationId,
      supplier_name AS supplierName,
      contact_name AS contactName,
      email,
      phone,
      city,
      status,
      created_at AS createdAt
     FROM suppliers
     WHERE ${conditions.join(' AND ')}
     ORDER BY supplier_id ASC`,
    params
  );
  return rows;
}

async function findSupplierById(organizationId, supplierId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      supplier_id AS supplierId,
      organization_id AS organizationId,
      supplier_name AS supplierName,
      contact_name AS contactName,
      email,
      phone,
      city,
      status,
      created_at AS createdAt,
      updated_at AS updatedAt
     FROM suppliers
     WHERE supplier_id = ? AND organization_id = ?`,
    [Number(supplierId), Number(organizationId)]
  );
  return rows[0] || null;
}

async function findPurchaseOrderById(organizationId, poId, dbClient = pool) {
  const [rows] = await dbClient.execute(
    `SELECT
      po.purchase_order_id AS purchaseOrderId,
      po.organization_id AS organizationId,
      po.po_number AS poNumber,
      po.supplier_id AS supplierId,
      s.supplier_name AS supplierName,
      po.warehouse_id AS warehouseId,
      w.warehouse_name AS warehouseName,
      po.created_by AS createdBy,
      po.status,
      po.approval_status AS approvalStatus,
      po.total_amount AS totalAmount,
      DATE_FORMAT(po.expected_delivery_date, '%Y-%m-%d') AS expectedDeliveryDate,
      po.supplier_invoice_number AS supplierInvoiceNumber,
      po.payment_status AS paymentStatus,
      po.paid_amount AS paidAmount,
      ROUND(po.total_amount - po.paid_amount, 2) AS balanceDue,
      po.notes,
      po.created_at AS createdAt
     FROM purchase_orders po
     INNER JOIN suppliers s ON po.supplier_id = s.supplier_id
     INNER JOIN warehouses w ON po.warehouse_id = w.warehouse_id
     WHERE po.purchase_order_id = ? AND po.organization_id = ?`,
    [Number(poId), Number(organizationId)]
  );
  if (rows.length === 0) return null;

  const [items] = await dbClient.execute(
    `SELECT
      poi.po_item_id AS poItemId,
      poi.product_id AS productId,
      p.product_name AS productName,
      p.sku,
      poi.ordered_quantity AS orderedQuantity,
      poi.received_quantity AS receivedQuantity,
      (poi.ordered_quantity - poi.received_quantity) AS remainingQuantity,
      poi.unit_cost AS unitCost,
      ROUND(poi.ordered_quantity * poi.unit_cost, 2) AS lineTotal
     FROM purchase_order_items poi
     INNER JOIN products p ON poi.product_id = p.product_id
     WHERE poi.purchase_order_id = ?
     ORDER BY poi.po_item_id ASC`,
    [Number(poId)]
  );

  const [receipts] = await dbClient.execute(
    `SELECT
      gr.receipt_id AS receiptId,
      gr.po_item_id AS poItemId,
      gr.product_id AS productId,
      p.product_name AS productName,
      gr.quantity_received AS quantityReceived,
      u.username AS receivedByUsername,
      gr.notes,
      gr.received_at AS receivedAt
     FROM goods_receipts gr
     INNER JOIN products p ON gr.product_id = p.product_id
     LEFT JOIN users u ON gr.received_by = u.user_id
     WHERE gr.purchase_order_id = ? AND gr.organization_id = ?
     ORDER BY gr.received_at DESC`,
    [Number(poId), Number(organizationId)]
  );

  return { ...rows[0], items, receipts };
}

async function listPurchaseOrders(organizationId, { page = 1, limit = 20, offset = 0, status, supplierId }) {
  const conditions = ['po.organization_id = ?'];
  const params = [Number(organizationId)];

  if (status) {
    conditions.push('po.status = ?');
    params.push(status);
  }
  if (supplierId !== undefined) {
    conditions.push('po.supplier_id = ?');
    params.push(Number(supplierId));
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM purchase_orders po ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `SELECT
      po.purchase_order_id AS purchaseOrderId,
      po.po_number AS poNumber,
      s.supplier_name AS supplierName,
      w.warehouse_name AS warehouseName,
      po.status,
      po.approval_status AS approvalStatus,
      po.total_amount AS totalAmount,
      po.payment_status AS paymentStatus,
      po.paid_amount AS paidAmount,
      DATE_FORMAT(po.expected_delivery_date, '%Y-%m-%d') AS expectedDeliveryDate,
      po.created_at AS createdAt
     FROM purchase_orders po
     INNER JOIN suppliers s ON po.supplier_id = s.supplier_id
     INNER JOIN warehouses w ON po.warehouse_id = w.warehouse_id
     ${whereClause}
     ORDER BY po.created_at DESC, po.purchase_order_id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    purchaseOrders: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 }
  };
}

async function getSupplierPerformance(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      s.supplier_id AS supplierId,
      s.supplier_name AS supplierName,
      s.city,
      s.status,
      COUNT(DISTINCT po.purchase_order_id) AS totalPurchaseOrders,
      COALESCE(SUM(CASE WHEN po.status <> 'cancelled' THEN po.total_amount ELSE 0 END), 0) AS totalPurchaseValue,
      COALESCE(SUM(po.paid_amount), 0) AS totalPaid,
      COALESCE(SUM(poi.ordered_quantity), 0) AS totalUnitsOrdered,
      COALESCE(SUM(poi.received_quantity), 0) AS totalUnitsReceived,
      COALESCE(ROUND(SUM(poi.received_quantity) * 100.0 / NULLIF(SUM(poi.ordered_quantity), 0), 2), 0) AS fulfillmentRatePct
     FROM suppliers s
     LEFT JOIN purchase_orders po ON s.supplier_id = po.supplier_id AND po.organization_id = s.organization_id
     LEFT JOIN purchase_order_items poi ON po.purchase_order_id = poi.purchase_order_id
     WHERE s.organization_id = ?
     GROUP BY s.supplier_id, s.supplier_name, s.city, s.status
     ORDER BY totalPurchaseValue DESC, s.supplier_id ASC`,
    [Number(organizationId)]
  );
  return rows;
}

async function getTopPurchasedProducts(organizationId) {
  const [rows] = await pool.execute(
    `SELECT
      p.product_id AS productId,
      p.product_name AS productName,
      p.sku,
      COUNT(DISTINCT po.purchase_order_id) AS poCount,
      COALESCE(SUM(poi.ordered_quantity), 0) AS totalOrderedQty,
      COALESCE(SUM(poi.received_quantity), 0) AS totalReceivedQty,
      COALESCE(SUM(poi.ordered_quantity * poi.unit_cost), 0) AS totalProcurementSpend
     FROM products p
     INNER JOIN purchase_order_items poi ON p.product_id = poi.product_id
     INNER JOIN purchase_orders po ON poi.purchase_order_id = po.purchase_order_id
     WHERE po.organization_id = ? AND po.status <> 'cancelled'
     GROUP BY p.product_id, p.product_name, p.sku
     ORDER BY totalOrderedQty DESC, totalProcurementSpend DESC`,
    [Number(organizationId)]
  );
  return rows;
}

module.exports = {
  listSuppliers,
  findSupplierById,
  findPurchaseOrderById,
  listPurchaseOrders,
  getSupplierPerformance,
  getTopPurchasedProducts
};
