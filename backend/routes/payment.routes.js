const express = require('express');
const paymentController = require('../controllers/payment.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { validateIdParam, paymentValidation } = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/unpaid-orders', authenticate, paymentController.getUnpaidOrders);
router.get(
  '/analytics/revenue',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  paymentController.getPaymentRevenueAnalytics
);

router.get('/', authenticate, paymentController.getPayments);
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager', 'sales'),
  paymentValidation,
  paymentController.recordPayment
);
router.get('/:id', authenticate, validateIdParam('id'), paymentController.getPaymentById);
router.patch(
  '/:id/status',
  authenticate,
  authorize('admin', 'manager'),
  validateIdParam('id'),
  paymentController.updatePaymentStatus
);

module.exports = router;
