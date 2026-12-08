const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const withDeadlockRetry = require('../utils/withDeadlockRetry');
const procurementRepo = require('../repositories/procurement.repository');
const warehouseRepo = require('../repositories/warehouse.repository');
const { logAudit } = require('./audit.service');

const PO_APPROVAL_THRESHOLD = 100000;

function generatePoNumber() {
  const y = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `PO-${y}-${rand}`;
}

async function createSupplier(
  organizationId,
  { supplierName, contactName = null, email, phone = null, city },
  actorUserId = null,
  ipAddress = null
) {
  const [result] = await pool.execute(
    `INSERT INTO suppliers (organization_id, supplier_name, contact_name, email, phone, city)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      Number(organizationId),
      supplierName.trim(),
      contactName ? contactName.trim() : null,
      email.trim().toLowerCase(),
      phone ? phone.trim() : null,
      city.trim()
    ]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'supplier',
    entityId: result.insertId,
    details: { supplierName, city },
    ipAddress
  });

  return procurementRepo.findSupplierById(organizationId, result.insertId);
}

async function getSuppliers(organizationId, filters) {
  return procurementRepo.listSuppliers(organizationId, filters);
}

async function getSupplierById(organizationId, supplierId) {
  const supplier = await procurementRepo.findSupplierById(organizationId, supplierId);
  if (!supplier) {
    throw new AppError(404, `Supplier with id ${supplierId} not found.`);
  }
  return supplier;
}

async function updateSupplier(organizationId, supplierId, payload, actorUserId = null, ipAddress = null) {
  await getSupplierById(organizationId, supplierId);

  const fieldMap = {
    supplierName: 'supplier_name',
    contactName: 'contact_name',
    email: 'email',
    phone: 'phone',
    city: 'city',
    status: 'status'
  };

  const setClauses = [];
  const values = [];
  for (const [key, col] of Object.entries(fieldMap)) {
    if (payload[key] !== undefined) {
      setClauses.push(`${col} = ?`);
      if (key === 'email') values.push(payload[key].trim().toLowerCase());
      else if (payload[key] === null) values.push(null);
      else values.push(payload[key].trim());
    }
  }

  values.push(Number(supplierId), Number(organizationId));
  await pool.execute(
    `UPDATE suppliers SET ${setClauses.join(', ')} WHERE supplier_id = ? AND organization_id = ?`,
    values
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'UPDATE',
    entityType: 'supplier',
    entityId: supplierId,
    details: payload,
    ipAddress
  });

  return getSupplierById(organizationId, supplierId);
}

async function createPurchaseOrder(
  organizationId,
  { supplierId, warehouseId, expectedDeliveryDate = null, notes = null, items },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const supplier = await procurementRepo.findSupplierById(organizationId, supplierId, connection);
    if (!supplier || supplier.status !== 'active') {
      throw new AppError(404, `Active supplier ${supplierId} not found in your organization.`);
    }

    const warehouse = await warehouseRepo.findWarehouseById(organizationId, warehouseId, connection);
    if (!warehouse || !warehouse.isActive) {
      throw new AppError(404, `Active warehouse ${warehouseId} not found in your organization.`);
    }

    const productIds = [...new Set(items.map((i) => Number(i.productId)))];
    const [products] = await connection.query(
      'SELECT product_id FROM products WHERE product_id IN (?) AND organization_id = ? AND deleted_at IS NULL',
      [productIds, Number(organizationId)]
    );
    const validIds = new Set(products.map((p) => p.product_id));

    let totalAmount = 0;
    for (const item of items) {
      if (!validIds.has(Number(item.productId))) {
        throw new AppError(404, `Product ${item.productId} not found in your organization.`);
      }
      totalAmount += Number(item.orderedQuantity) * Number(item.unitCost);
    }
    totalAmount = Number(totalAmount.toFixed(2));

    const needsApproval = totalAmount >= PO_APPROVAL_THRESHOLD;
    const status = needsApproval ? 'pending_approval' : 'approved';
    const approvalStatus = needsApproval ? 'pending' : 'not_required';
    const poNumber = generatePoNumber();

    const [poRes] = await connection.execute(
      `INSERT INTO purchase_orders
       (organization_id, po_number, supplier_id, warehouse_id, created_by, status, approval_status, total_amount, expected_delivery_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(organizationId),
        poNumber,
        Number(supplierId),
        Number(warehouseId),
        actorUserId,
        status,
        approvalStatus,
        totalAmount,
        expectedDeliveryDate,
        notes
      ]
    );
    const poId = poRes.insertId;

    for (const item of items) {
      await connection.execute(
        `INSERT INTO purchase_order_items (purchase_order_id, product_id, ordered_quantity, received_quantity, unit_cost)
         VALUES (?, ?, ?, 0, ?)`,
        [poId, Number(item.productId), Number(item.orderedQuantity), Number(item.unitCost)]
      );
    }

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'CREATE',
        entityType: 'purchase_order',
        entityId: poId,
        details: { poNumber, supplierId, totalAmount, status },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return procurementRepo.findPurchaseOrderById(organizationId, poId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getPurchaseOrders(organizationId, filters) {
  return procurementRepo.listPurchaseOrders(organizationId, filters);
}

async function getPurchaseOrderById(organizationId, poId) {
  const po = await procurementRepo.findPurchaseOrderById(organizationId, poId);
  if (!po) {
    throw new AppError(404, `Purchase order with id ${poId} not found.`);
  }
  return po;
}

/**
 * Receives full or partial goods against an approved purchase order atomically,
 * incrementing both warehouse_stock and products.stock_quantity and logging inventory_transactions.
 */
async function receiveGoods(
  organizationId,
  poId,
  { items, notes = null },
  actorUserId = null,
  ipAddress = null
) {
  return withDeadlockRetry(async () => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [poRows] = await connection.execute(
        `SELECT * FROM purchase_orders
         WHERE purchase_order_id = ? AND organization_id = ?
         FOR UPDATE`,
        [Number(poId), Number(organizationId)]
      );
      if (poRows.length === 0) {
        throw new AppError(404, `Purchase order ${poId} not found.`);
      }
      const po = poRows[0];
      if (!['approved', 'partially_received'].includes(po.status)) {
        throw new AppError(
          409,
          `Cannot receive goods for purchase order ${po.po_number} with status "${po.status}".`
        );
      }

      const [poItems] = await connection.execute(
        'SELECT * FROM purchase_order_items WHERE purchase_order_id = ? ORDER BY product_id ASC FOR UPDATE',
        [Number(poId)]
      );
      const poItemMap = new Map(poItems.map((i) => [i.po_item_id, i]));

      const productIds = [...new Set(poItems.map((i) => i.product_id))].sort((a, b) => a - b);
      const [lockedProducts] = await connection.query(
        'SELECT product_id, stock_quantity FROM products WHERE product_id IN (?) AND organization_id = ? ORDER BY product_id ASC FOR UPDATE',
        [productIds, Number(organizationId)]
      );
      const prodStockMap = new Map(lockedProducts.map((p) => [p.product_id, p.stock_quantity]));

      const [lockedWhStocks] = await connection.query(
        'SELECT * FROM warehouse_stock WHERE warehouse_id = ? AND product_id IN (?) ORDER BY product_id ASC FOR UPDATE',
        [po.warehouse_id, productIds]
      );
      const whStockMap = new Map(lockedWhStocks.map((ws) => [ws.product_id, ws]));

      for (const reqItem of items) {
        const poItem = poItemMap.get(Number(reqItem.poItemId));
        if (!poItem) {
          throw new AppError(404, `PO item ${reqItem.poItemId} does not belong to PO ${poId}.`);
        }

        const qty = Number(reqItem.quantityReceived);
        const remaining = poItem.ordered_quantity - poItem.received_quantity;
        if (qty > remaining) {
          throw new AppError(
            409,
            `Cannot receive ${qty} units for PO item ${poItem.po_item_id}; remaining ordered quantity is ${remaining}.`
          );
        }

        const newReceived = poItem.received_quantity + qty;
        await connection.execute(
          'UPDATE purchase_order_items SET received_quantity = ? WHERE po_item_id = ?',
          [newReceived, poItem.po_item_id]
        );
        poItem.received_quantity = newReceived;

        await connection.execute(
          `INSERT INTO goods_receipts
           (organization_id, purchase_order_id, po_item_id, product_id, warehouse_id, quantity_received, received_by, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            Number(organizationId),
            Number(poId),
            poItem.po_item_id,
            poItem.product_id,
            po.warehouse_id,
            qty,
            actorUserId,
            notes
          ]
        );

        const prevProdStock = prodStockMap.get(poItem.product_id) ?? 0;
        const newProdStock = prevProdStock + qty;
        await connection.execute(
          'UPDATE products SET stock_quantity = ? WHERE product_id = ? AND organization_id = ?',
          [newProdStock, poItem.product_id, Number(organizationId)]
        );
        prodStockMap.set(poItem.product_id, newProdStock);

        const whRow = whStockMap.get(poItem.product_id);
        const prevWhStock = whRow ? whRow.quantity_on_hand : 0;
        const newWhStock = prevWhStock + qty;
        if (whRow) {
          await connection.execute(
            'UPDATE warehouse_stock SET quantity_on_hand = ? WHERE warehouse_stock_id = ?',
            [newWhStock, whRow.warehouse_stock_id]
          );
          whRow.quantity_on_hand = newWhStock;
        } else {
          await connection.execute(
            `INSERT INTO warehouse_stock (organization_id, warehouse_id, product_id, quantity_on_hand, reserved_quantity, damaged_quantity)
             VALUES (?, ?, ?, ?, 0, 0)`,
            [Number(organizationId), po.warehouse_id, poItem.product_id, newWhStock]
          );
          whStockMap.set(poItem.product_id, { quantity_on_hand: newWhStock });
        }

        await connection.execute(
          `INSERT INTO inventory_transactions
           (organization_id, product_id, warehouse_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
           VALUES (?, ?, ?, ?, 'IN', ?, ?, ?, 'PURCHASE_ORDER', ?, ?)`,
          [
            Number(organizationId),
            poItem.product_id,
            po.warehouse_id,
            actorUserId,
            qty,
            prevWhStock,
            newWhStock,
            Number(poId),
            `Goods receipt for ${po.po_number}`
          ]
        );
      }

      const allReceived = poItems.every((i) => i.received_quantity === i.ordered_quantity);
      const newPoStatus = allReceived ? 'received' : 'partially_received';

      await connection.execute(
        'UPDATE purchase_orders SET status = ? WHERE purchase_order_id = ?',
        [newPoStatus, Number(poId)]
      );

      await logAudit(
        {
          organizationId,
          userId: actorUserId,
          action: 'GOODS_RECEIPT',
          entityType: 'purchase_order',
          entityId: poId,
          details: { poNumber: po.po_number, newStatus: newPoStatus, items },
          ipAddress
        },
        connection
      );

      await connection.commit();
      return procurementRepo.findPurchaseOrderById(organizationId, poId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  });
}

async function recordSupplierPayment(
  organizationId,
  poId,
  { supplierInvoiceNumber = null, paymentAmount },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      'SELECT * FROM purchase_orders WHERE purchase_order_id = ? AND organization_id = ? FOR UPDATE',
      [Number(poId), Number(organizationId)]
    );
    if (rows.length === 0) {
      throw new AppError(404, `Purchase order ${poId} not found.`);
    }
    const po = rows[0];
    if (po.status === 'cancelled') {
      throw new AppError(409, 'Cannot record payment for a cancelled purchase order.');
    }

    const amt = Number(paymentAmount);
    const remaining = Number((Number(po.total_amount) - Number(po.paid_amount)).toFixed(2));
    if (amt > remaining) {
      throw new AppError(
        409,
        `Supplier payment (${amt}) exceeds remaining PO balance (${remaining}).`
      );
    }

    const newPaid = Number((Number(po.paid_amount) + amt).toFixed(2));
    const newPayStatus = newPaid >= Number(po.total_amount) ? 'paid' : 'partially_paid';

    await connection.execute(
      `UPDATE purchase_orders
       SET paid_amount = ?, payment_status = ?, supplier_invoice_number = COALESCE(?, supplier_invoice_number)
       WHERE purchase_order_id = ?`,
      [newPaid, newPayStatus, supplierInvoiceNumber, Number(poId)]
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: 'SUPPLIER_PAYMENT',
        entityType: 'purchase_order',
        entityId: poId,
        details: { supplierInvoiceNumber, paymentAmount: amt, newPaid, newPayStatus },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return procurementRepo.findPurchaseOrderById(organizationId, poId);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getSupplierPerformance(organizationId) {
  return procurementRepo.getSupplierPerformance(organizationId);
}

async function getTopPurchasedProducts(organizationId) {
  return procurementRepo.getTopPurchasedProducts(organizationId);
}

module.exports = {
  createSupplier,
  getSuppliers,
  getSupplierById,
  updateSupplier,
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrderById,
  receiveGoods,
  recordSupplierPayment,
  getSupplierPerformance,
  getTopPurchasedProducts
};
