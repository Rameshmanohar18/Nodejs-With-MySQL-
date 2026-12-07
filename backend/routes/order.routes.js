const express = require('express');
const orderController = require('../controllers/order.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { validateIdParam, orderValidation } = require('../middlewares/validate.middleware');

const router = express.Router();

router.get(
  '/analytics/monthly',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  orderController.getMonthlyRevenue
);
router.get(
  '/analytics/summary',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  orderController.getOrderSummary
);

router.get('/', authenticate, orderController.getOrders);
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager', 'sales'),
  orderValidation,
  orderController.createOrder
);
router.get('/:id', authenticate, validateIdParam('id'), orderController.getOrderById);
router.patch(
  '/:id/status',
  authenticate,
  authorize('admin', 'manager', 'sales'),
  validateIdParam('id'),
  orderController.updateOrderStatus
);
router.post(
  '/:id/cancel',
  authenticate,
  authorize('admin', 'manager'),
  validateIdParam('id'),
  orderController.cancelOrder
);

module.exports = router;
