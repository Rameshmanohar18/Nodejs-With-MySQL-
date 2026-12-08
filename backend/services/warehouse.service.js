const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const withDeadlockRetry = require('../utils/withDeadlockRetry');
const warehouseRepo = require('../repositories/warehouse.repository');
const { logAudit } = require('./audit.service');

async function createWarehouse(organizationId, { warehouseName, code, city }, actorUserId = null, ipAddress = null) {
  const [result] = await pool.execute(
    'INSERT INTO warehouses (organization_id, warehouse_name, code, city) VALUES (?, ?, ?, ?)',
    [Number(organizationId), warehouseName.trim(), code.trim().toUpperCase(), city.trim()]
  );

  await logAudit({
    organizationId,
    userId: actorUserId,
    action: 'CREATE',
    entityType: 'warehouse',
    entityId: result.insertId,
    details: { warehouseName, code: code.trim().toUpperCase(), city },
    ipAddress
  });

  return warehouseRepo.findWarehouseById(organizationId, result.insertId);
}

async function getWarehouses(organizationId) {
  return warehouseRepo.listWarehouses(organizationId);
}

async function getWarehouseStock(organizationId, warehouseId) {
  const wh = await warehouseRepo.findWarehouseById(organizationId, warehouseId);
  if (!wh) {
    throw new AppError(404, `Warehouse with id ${warehouseId} not found.`);
  }
  const stock = await warehouseRepo.getWarehouseStock(organizationId, warehouseId);
  return { warehouse: wh, stock };
}

async function getAllWarehouseStock(organizationId) {
  return warehouseRepo.getWarehouseStock(organizationId, null);
}

/**
 * Assigns or adjusts warehouse stock (IN, OUT, DAMAGED, RETURNED) atomically with row locks.
 */
async function adjustWarehouseStock(
  organizationId,
  warehouseId,
  { productId, transactionType, quantity, notes = null },
  actorUserId = null,
  ipAddress = null
) {
  return withDeadlockRetry(async () => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const wh = await warehouseRepo.findWarehouseById(organizationId, warehouseId, connection);
      if (!wh) {
        throw new AppError(404, `Warehouse with id ${warehouseId} not found.`);
      }

      const [prodRows] = await connection.execute(
        'SELECT product_id, product_name, stock_quantity FROM products WHERE product_id = ? AND organization_id = ? AND deleted_at IS NULL FOR UPDATE',
        [Number(productId), Number(organizationId)]
      );
      if (prodRows.length === 0) {
        throw new AppError(404, `Product ${productId} not found in your organization.`);
      }
      const product = prodRows[0];

      const [wsRows] = await connection.execute(
        'SELECT * FROM warehouse_stock WHERE warehouse_id = ? AND product_id = ? FOR UPDATE',
        [Number(warehouseId), Number(productId)]
      );

      let prevOnHand = 0;
      let reserved = 0;
      let damaged = 0;
      let exists = false;

      if (wsRows.length > 0) {
        exists = true;
        prevOnHand = wsRows[0].quantity_on_hand;
        reserved = wsRows[0].reserved_quantity;
        damaged = wsRows[0].damaged_quantity;
      }

      const qty = Number(quantity);
      let newOnHand = prevOnHand;
      let newDamaged = damaged;
      let catalogDelta = 0;

      if (transactionType === 'IN' || transactionType === 'RETURNED') {
        newOnHand = prevOnHand + qty;
        catalogDelta = qty;
      } else if (transactionType === 'OUT') {
        if (prevOnHand - reserved < qty) {
          throw new AppError(
            409,
            `Insufficient available stock in "${wh.warehouseName}". Available: ${prevOnHand - reserved}, requested: ${qty}.`
          );
        }
        newOnHand = prevOnHand - qty;
        catalogDelta = -qty;
      } else if (transactionType === 'DAMAGED') {
        if (prevOnHand - reserved < qty) {
          throw new AppError(
            409,
            `Cannot mark ${qty} damaged; available unreserved stock is ${prevOnHand - reserved}.`
          );
        }
        newOnHand = prevOnHand - qty;
        newDamaged = damaged + qty;
        catalogDelta = -qty;
      }

      if (exists) {
        await connection.execute(
          'UPDATE warehouse_stock SET quantity_on_hand = ?, damaged_quantity = ? WHERE warehouse_id = ? AND product_id = ?',
          [newOnHand, newDamaged, Number(warehouseId), Number(productId)]
        );
      } else {
        await connection.execute(
          `INSERT INTO warehouse_stock (organization_id, warehouse_id, product_id, quantity_on_hand, reserved_quantity, damaged_quantity)
           VALUES (?, ?, ?, ?, 0, ?)`,
          [Number(organizationId), Number(warehouseId), Number(productId), newOnHand, newDamaged]
        );
      }

      const newCatalogStock = Math.max(0, product.stock_quantity + catalogDelta);
      await connection.execute(
        'UPDATE products SET stock_quantity = ? WHERE product_id = ? AND organization_id = ?',
        [newCatalogStock, Number(productId), Number(organizationId)]
      );

      await connection.execute(
        `INSERT INTO inventory_transactions
         (organization_id, product_id, warehouse_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'WAREHOUSE_STOCK', ?, ?)`,
        [
          Number(organizationId),
          Number(productId),
          Number(warehouseId),
          actorUserId,
          transactionType,
          newOnHand - prevOnHand,
          prevOnHand,
          newOnHand,
          Number(warehouseId),
          notes
        ]
      );

      await logAudit(
        {
          organizationId,
          userId: actorUserId,
          action: 'WAREHOUSE_STOCK_ADJUST',
          entityType: 'warehouse_stock',
          entityId: `${warehouseId}:${productId}`,
          details: { transactionType, prevOnHand, newOnHand, newDamaged },
          ipAddress
        },
        connection
      );

      await connection.commit();
      return {
        warehouseId: Number(warehouseId),
        productId: Number(productId),
        transactionType,
        previousOnHand: prevOnHand,
        newOnHand,
        damagedQuantity: newDamaged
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
 * Transfers stock between two warehouses in the same organization atomically,
 * locking warehouse rows in ascending warehouseId order to prevent deadlocks.
 */
async function transferStock(
  organizationId,
  { fromWarehouseId, toWarehouseId, productId, quantity, notes = null },
  actorUserId = null,
  ipAddress = null
) {
  if (Number(fromWarehouseId) === Number(toWarehouseId)) {
    throw new AppError(400, 'fromWarehouseId and toWarehouseId must be different.');
  }

  return withDeadlockRetry(async () => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const fromWh = await warehouseRepo.findWarehouseById(organizationId, fromWarehouseId, connection);
      const toWh = await warehouseRepo.findWarehouseById(organizationId, toWarehouseId, connection);
      if (!fromWh || !toWh) {
        throw new AppError(404, 'One or both warehouses do not exist in your organization.');
      }

      const [prodRows] = await connection.execute(
        'SELECT product_id, product_name FROM products WHERE product_id = ? AND organization_id = ? AND deleted_at IS NULL',
        [Number(productId), Number(organizationId)]
      );
      if (prodRows.length === 0) {
        throw new AppError(404, `Product ${productId} not found in your organization.`);
      }

      const orderedIds = [Number(fromWarehouseId), Number(toWarehouseId)].sort((a, b) => a - b);
      const [lockedStocks] = await connection.query(
        `SELECT * FROM warehouse_stock
         WHERE organization_id = ? AND product_id = ? AND warehouse_id IN (?)
         ORDER BY warehouse_id ASC
         FOR UPDATE`,
        [Number(organizationId), Number(productId), orderedIds]
      );

      const stockMap = new Map(lockedStocks.map((s) => [s.warehouse_id, s]));
      const source = stockMap.get(Number(fromWarehouseId));
      const qty = Number(quantity);

      const sourceAvailable = source ? source.quantity_on_hand - source.reserved_quantity : 0;
      if (sourceAvailable < qty) {
        throw new AppError(
          409,
          `Insufficient available stock in "${fromWh.warehouseName}". Available: ${sourceAvailable}, requested transfer: ${qty}.`
        );
      }

      const newSourceQty = source.quantity_on_hand - qty;
      await connection.execute(
        'UPDATE warehouse_stock SET quantity_on_hand = ? WHERE warehouse_id = ? AND product_id = ?',
        [newSourceQty, Number(fromWarehouseId), Number(productId)]
      );

      const dest = stockMap.get(Number(toWarehouseId));
      const prevDestQty = dest ? dest.quantity_on_hand : 0;
      const newDestQty = prevDestQty + qty;

      if (dest) {
        await connection.execute(
          'UPDATE warehouse_stock SET quantity_on_hand = ? WHERE warehouse_id = ? AND product_id = ?',
          [newDestQty, Number(toWarehouseId), Number(productId)]
        );
      } else {
        await connection.execute(
          `INSERT INTO warehouse_stock (organization_id, warehouse_id, product_id, quantity_on_hand, reserved_quantity, damaged_quantity)
           VALUES (?, ?, ?, ?, 0, 0)`,
          [Number(organizationId), Number(toWarehouseId), Number(productId), newDestQty]
        );
      }

      const [transferRes] = await connection.execute(
        `INSERT INTO stock_transfers (organization_id, from_warehouse_id, to_warehouse_id, product_id, quantity, status, transferred_by, notes)
         VALUES (?, ?, ?, ?, ?, 'completed', ?, ?)`,
        [Number(organizationId), Number(fromWarehouseId), Number(toWarehouseId), Number(productId), qty, actorUserId, notes]
      );

      await connection.execute(
        `INSERT INTO inventory_transactions
         (organization_id, product_id, warehouse_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
         VALUES (?, ?, ?, ?, 'TRANSFER_OUT', ?, ?, ?, 'STOCK_TRANSFER', ?, ?)`,
        [
          Number(organizationId),
          Number(productId),
          Number(fromWarehouseId),
          actorUserId,
          -qty,
          source.quantity_on_hand,
          newSourceQty,
          transferRes.insertId,
          `Transferred to ${toWh.warehouseName}`
        ]
      );

      await connection.execute(
        `INSERT INTO inventory_transactions
         (organization_id, product_id, warehouse_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
         VALUES (?, ?, ?, ?, 'TRANSFER_IN', ?, ?, ?, 'STOCK_TRANSFER', ?, ?)`,
        [
          Number(organizationId),
          Number(productId),
          Number(toWarehouseId),
          actorUserId,
          qty,
          prevDestQty,
          newDestQty,
          transferRes.insertId,
          `Transferred from ${fromWh.warehouseName}`
        ]
      );

      await logAudit(
        {
          organizationId,
          userId: actorUserId,
          action: 'STOCK_TRANSFER',
          entityType: 'stock_transfer',
          entityId: transferRes.insertId,
          details: { fromWarehouseId, toWarehouseId, productId, quantity: qty },
          ipAddress
        },
        connection
      );

      await connection.commit();
      return {
        transferId: transferRes.insertId,
        fromWarehouseId: Number(fromWarehouseId),
        toWarehouseId: Number(toWarehouseId),
        productId: Number(productId),
        quantity: qty,
        fromRemainingOnHand: newSourceQty,
        toNewOnHand: newDestQty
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
 * Reserves or releases warehouse stock for pending/cancelled orders.
 */
async function updateReservation(
  organizationId,
  actionType,
  { warehouseId, productId, quantity, orderId = null },
  actorUserId = null,
  ipAddress = null
) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT * FROM warehouse_stock
       WHERE organization_id = ? AND warehouse_id = ? AND product_id = ?
       FOR UPDATE`,
      [Number(organizationId), Number(warehouseId), Number(productId)]
    );
    if (rows.length === 0) {
      throw new AppError(404, `No stock record found for product ${productId} in warehouse ${warehouseId}.`);
    }
    const ws = rows[0];
    const qty = Number(quantity);
    let newReserved;

    if (actionType === 'RESERVE') {
      const available = ws.quantity_on_hand - ws.reserved_quantity;
      if (available < qty) {
        throw new AppError(
          409,
          `Insufficient unreserved stock to reserve. Available: ${available}, requested: ${qty}.`
        );
      }
      newReserved = ws.reserved_quantity + qty;
    } else {
      if (ws.reserved_quantity < qty) {
        throw new AppError(
          409,
          `Cannot release ${qty} units; only ${ws.reserved_quantity} units are reserved.`
        );
      }
      newReserved = ws.reserved_quantity - qty;
    }

    await connection.execute(
      'UPDATE warehouse_stock SET reserved_quantity = ? WHERE warehouse_stock_id = ?',
      [newReserved, ws.warehouse_stock_id]
    );

    await connection.execute(
      `INSERT INTO inventory_transactions
       (organization_id, product_id, warehouse_id, user_id, transaction_type, quantity_change, previous_stock, new_stock, reference_type, reference_id, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'RESERVATION', ?, ?)`,
      [
        Number(organizationId),
        Number(productId),
        Number(warehouseId),
        actorUserId,
        actionType,
        actionType === 'RESERVE' ? qty : -qty,
        ws.reserved_quantity,
        newReserved,
        orderId ? Number(orderId) : null,
        `${actionType} reservation`
      ]
    );

    await logAudit(
      {
        organizationId,
        userId: actorUserId,
        action: actionType,
        entityType: 'warehouse_stock',
        entityId: `${warehouseId}:${productId}`,
        details: { quantity: qty, orderId, newReserved },
        ipAddress
      },
      connection
    );

    await connection.commit();
    return {
      warehouseId: Number(warehouseId),
      productId: Number(productId),
      action: actionType,
      quantityOnHand: ws.quantity_on_hand,
      reservedQuantity: newReserved,
      availableQuantity: ws.quantity_on_hand - newReserved
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getTransfers(organizationId) {
  return warehouseRepo.listTransfers(organizationId);
}

async function getValuationReport(organizationId) {
  return warehouseRepo.getStockValuation(organizationId);
}

async function getDiscrepancyReport(organizationId) {
  return warehouseRepo.getStockDiscrepancies(organizationId);
}

async function getReorderRecommendations(organizationId) {
  return warehouseRepo.getReorderRecommendations(organizationId);
}

module.exports = {
  createWarehouse,
  getWarehouses,
  getWarehouseStock,
  getAllWarehouseStock,
  adjustWarehouseStock,
  transferStock,
  updateReservation,
  getTransfers,
  getValuationReport,
  getDiscrepancyReport,
  getReorderRecommendations
};
