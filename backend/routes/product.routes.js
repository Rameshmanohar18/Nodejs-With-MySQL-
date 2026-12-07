const express = require('express');
const productController = require('../controllers/product.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  productValidation,
  stockAdjustmentValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/low-stock', authenticate, productController.getLowStockProducts);
router.get('/unsold', authenticate, productController.getUnsoldProducts);
router.get(
  '/analytics/top-selling',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  productController.getTopSellingProducts
);

router.get('/', authenticate, productController.getProducts);
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager'),
  productValidation(false),
  productController.createProduct
);
router.get('/:id', authenticate, validateIdParam('id'), productController.getProductById);
router.put(
  '/:id',
  authenticate,
  authorize('admin', 'manager'),
  validateIdParam('id'),
  productValidation(true),
  productController.updateProduct
);
router.post(
  '/:id/stock',
  authenticate,
  authorize('admin', 'manager'),
  validateIdParam('id'),
  stockAdjustmentValidation,
  productController.adjustProductStock
);
router.get(
  '/:id/inventory-history',
  authenticate,
  validateIdParam('id'),
  productController.getInventoryHistory
);

module.exports = router;
