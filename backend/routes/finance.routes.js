const express = require('express');
const financeController = require('../controllers/finance.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  taxRateValidation,
  expenseCategoryValidation,
  expenseValidation,
  refundValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate);

// Tax Rates
router.get('/tax-rates', financeController.getTaxRates);
router.post(
  '/tax-rates',
  authorize('admin', 'manager'),
  taxRateValidation,
  financeController.createTaxRate
);

// Expenses & Categories
router.get('/expense-categories', financeController.getExpenseCategories);
router.post(
  '/expense-categories',
  authorize('admin', 'manager'),
  expenseCategoryValidation,
  financeController.createExpenseCategory
);
router.get('/expenses', authorize('admin', 'manager', 'analyst'), financeController.getExpenses);
router.post(
  '/expenses',
  authorize('admin', 'manager'),
  expenseValidation,
  financeController.recordExpense
);

// Refunds
router.get('/refunds', authorize('admin', 'manager', 'analyst'), financeController.getRefunds);
router.post(
  '/refunds',
  authorize('admin', 'manager'),
  refundValidation,
  financeController.processRefund
);

// Overdue invoices, reconciliation, statements, and P&L
router.get(
  '/invoices/overdue',
  authorize('admin', 'manager', 'analyst', 'sales'),
  financeController.getOverdueInvoices
);
router.get(
  '/reconciliation',
  authorize('admin', 'manager', 'analyst'),
  financeController.getReconciliation
);
router.get(
  '/customers/:id/statement',
  authorize('admin', 'manager', 'analyst', 'sales'),
  validateIdParam('id'),
  financeController.getCustomerStatement
);
router.get(
  '/reports/pnl',
  authorize('admin', 'manager', 'analyst'),
  financeController.getProfitAndLoss
);

module.exports = router;
