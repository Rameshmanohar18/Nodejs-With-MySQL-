const express = require('express');
const salesController = require('../controllers/sales.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  quotationValidation,
  invoiceValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

// Quotations & discount approvals
router.get('/quotations', salesController.getQuotations);
router.post(
  '/quotations',
  authorize('admin', 'manager', 'sales'),
  quotationValidation,
  salesController.createQuotation
);
router.get('/quotations/:id', validateIdParam('id'), salesController.getQuotationById);
router.patch(
  '/quotations/:id/discount-approval',
  authorize('admin', 'manager'),
  validateIdParam('id'),
  salesController.reviewQuotationDiscount
);
router.post(
  '/quotations/:id/convert',
  authorize('admin', 'manager', 'sales'),
  validateIdParam('id'),
  salesController.convertQuotationToOrder
);

// Invoices
router.get('/invoices', salesController.getInvoices);
router.post(
  '/invoices',
  authorize('admin', 'manager', 'sales'),
  invoiceValidation,
  salesController.generateInvoice
);
router.get('/invoices/:id', validateIdParam('id'), salesController.getInvoiceById);

// Sales commissions
router.get(
  '/commissions',
  authorize('admin', 'manager', 'analyst'),
  salesController.getSalesCommissions
);

module.exports = router;
