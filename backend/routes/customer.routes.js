const express = require('express');
const customerController = require('../controllers/customer.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { validateIdParam, customerValidation } = require('../middlewares/validate.middleware');

const router = express.Router();

router.get('/inactive', authenticate, customerController.getInactiveCustomers);
router.get(
  '/analytics/lifetime-spend',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  customerController.getCustomerLifetimeSpend
);
router.get(
  '/analytics/repeat-buyers',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  customerController.getRepeatBuyers
);

router.get('/', authenticate, customerController.getCustomers);
router.post(
  '/',
  authenticate,
  authorize('admin', 'manager', 'sales'),
  customerValidation(false),
  customerController.createCustomer
);
router.get('/:id', authenticate, validateIdParam('id'), customerController.getCustomerById);
router.put(
  '/:id',
  authenticate,
  authorize('admin', 'manager', 'sales'),
  validateIdParam('id'),
  customerValidation(true),
  customerController.updateCustomer
);

module.exports = router;
