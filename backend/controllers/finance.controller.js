const financeService = require('../services/finance.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const createTaxRate = asyncHandler(async (req, res) => {
  const taxRate = await financeService.createTaxRate(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: taxRate });
});

const getTaxRates = asyncHandler(async (req, res) => {
  const rates = await financeService.getTaxRates(req.user.organizationId);
  res.json({ success: true, data: rates });
});

const createExpenseCategory = asyncHandler(async (req, res) => {
  const category = await financeService.createExpenseCategory(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: category });
});

const getExpenseCategories = asyncHandler(async (req, res) => {
  const categories = await financeService.getExpenseCategories(req.user.organizationId);
  res.json({ success: true, data: categories });
});

const recordExpense = asyncHandler(async (req, res) => {
  const expense = await financeService.recordExpense(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: expense });
});

const getExpenses = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { expenseCategoryId, startDate, endDate } = req.query;
  if (
    expenseCategoryId !== undefined &&
    (!Number.isInteger(Number(expenseCategoryId)) || Number(expenseCategoryId) <= 0)
  ) {
    throw new AppError(400, 'expenseCategoryId must be a positive integer.');
  }
  const result = await financeService.getExpenses(req.user.organizationId, {
    page,
    limit,
    offset,
    expenseCategoryId,
    startDate,
    endDate
  });
  res.json({ success: true, data: result.expenses, pagination: result.pagination });
});

const processRefund = asyncHandler(async (req, res) => {
  const refund = await financeService.processRefund(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: refund });
});

const getRefunds = asyncHandler(async (req, res) => {
  const { orderId, paymentId } = req.query;
  const refunds = await financeService.getRefunds(req.user.organizationId, { orderId, paymentId });
  res.json({ success: true, data: refunds });
});

const getOverdueInvoices = asyncHandler(async (req, res) => {
  const invoices = await financeService.getOverdueInvoices(req.user.organizationId);
  res.json({ success: true, data: invoices });
});

const getReconciliation = asyncHandler(async (req, res) => {
  const report = await financeService.getReconciliation(req.user.organizationId);
  res.json({ success: true, data: report });
});

const getCustomerStatement = asyncHandler(async (req, res) => {
  const statement = await financeService.getCustomerStatement(
    req.user.organizationId,
    req.params.id
  );
  res.json({ success: true, data: statement });
});

const getProfitAndLoss = asyncHandler(async (req, res) => {
  const report = await financeService.getProfitAndLoss(req.user.organizationId);
  res.json({ success: true, data: report });
});

module.exports = {
  createTaxRate,
  getTaxRates,
  createExpenseCategory,
  getExpenseCategories,
  recordExpense,
  getExpenses,
  processRefund,
  getRefunds,
  getOverdueInvoices,
  getReconciliation,
  getCustomerStatement,
  getProfitAndLoss
};
