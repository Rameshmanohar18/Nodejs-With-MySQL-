const express = require('express');
const warehouseController = require('../controllers/warehouse.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  warehouseValidation,
  warehouseStockAdjustValidation,
  stockTransferValidation,
  stockReservationValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

// Analytics & overview routes before /:id
router.get('/stock/overview', warehouseController.getAllWarehouseStock);
router.get(
  '/analytics/valuation',
  authorize('admin', 'manager', 'analyst'),
  warehouseController.getValuationReport
);
router.get(
  '/analytics/discrepancies',
  authorize('admin', 'manager', 'analyst'),
  warehouseController.getDiscrepancyReport
);
router.get(
  '/analytics/reorder-recommendations',
  authorize('admin', 'manager', 'analyst'),
  warehouseController.getReorderRecommendations
);

// Transfers & reservations
router.get('/transfers', warehouseController.getTransfers);
router.post(
  '/transfers',
  authorize('admin', 'manager'),
  stockTransferValidation,
  warehouseController.transferStock
);
router.post(
  '/reservations/reserve',
  authorize('admin', 'manager', 'sales'),
  stockReservationValidation,
  warehouseController.reserveStock
);
router.post(
  '/reservations/release',
  authorize('admin', 'manager', 'sales'),
  stockReservationValidation,
  warehouseController.releaseStock
);

// Warehouses CRUD & stock management
router.get('/', warehouseController.getWarehouses);
router.post(
  '/',
  authorize('admin', 'manager'),
  warehouseValidation,
  warehouseController.createWarehouse
);
router.get('/:id/stock', validateIdParam('id'), warehouseController.getWarehouseStock);
router.post(
  '/:id/stock/adjust',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  warehouseStockAdjustValidation,
  warehouseController.adjustWarehouseStock
);

module.exports = router;
