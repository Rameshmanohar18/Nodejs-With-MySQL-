const express = require('express');
const procurementController = require('../controllers/procurement.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  supplierValidation,
  purchaseOrderValidation,
  goodsReceiptValidation,
  supplierPaymentValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

// Analytics
router.get(
  '/analytics/supplier-performance',
  authorize('admin', 'manager', 'analyst'),
  procurementController.getSupplierPerformance
);
router.get(
  '/analytics/top-purchased-products',
  authorize('admin', 'manager', 'analyst'),
  procurementController.getTopPurchasedProducts
);

// Suppliers
router.get('/suppliers', procurementController.getSuppliers);
router.post(
  '/suppliers',
  authorize('admin', 'manager'),
  supplierValidation(false),
  procurementController.createSupplier
);
router.get('/suppliers/:id', validateIdParam('id'), procurementController.getSupplierById);
router.put(
  '/suppliers/:id',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  supplierValidation(true),
  procurementController.updateSupplier
);

// Purchase Orders & Goods Receipts
router.get('/purchase-orders', procurementController.getPurchaseOrders);
router.post(
  '/purchase-orders',
  authorize('admin', 'manager'),
  purchaseOrderValidation,
  procurementController.createPurchaseOrder
);
router.get('/purchase-orders/:id', validateIdParam('id'), procurementController.getPurchaseOrderById);
router.post(
  '/purchase-orders/:id/receive',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  goodsReceiptValidation,
  procurementController.receiveGoods
);
router.patch(
  '/purchase-orders/:id/payment',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  supplierPaymentValidation,
  procurementController.recordSupplierPayment
);

module.exports = router;
