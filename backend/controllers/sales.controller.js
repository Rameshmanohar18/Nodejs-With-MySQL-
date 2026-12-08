const salesService = require('../services/sales.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const createQuotation = asyncHandler(async (req, res) => {
  const quotation = await salesService.createQuotation(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: quotation });
});

const getQuotations = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { status, discountStatus } = req.query;
  const result = await salesService.getQuotations(req.user.organizationId, {
    page,
    limit,
    offset,
    status,
    discountStatus
  });
  res.json({ success: true, data: result.quotations, pagination: result.pagination });
});

const getQuotationById = asyncHandler(async (req, res) => {
  const quotation = await salesService.getQuotationById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: quotation });
});

const reviewQuotationDiscount = asyncHandler(async (req, res) => {
  const { decision, notes } = req.body;
  if (!['approved', 'rejected'].includes(decision)) {
    throw new AppError(400, 'decision must be approved or rejected.');
  }
  const quotation = await salesService.reviewQuotationDiscount(
    req.user.organizationId,
    req.params.id,
    { decision, notes },
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: quotation });
});

const convertQuotationToOrder = asyncHandler(async (req, res) => {
  const result = await salesService.convertQuotationToOrder(
    req.user.organizationId,
    req.params.id,
    req.body || {},
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: result });
});

const generateInvoice = asyncHandler(async (req, res) => {
  const invoice = await salesService.generateInvoice(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: invoice });
});

const getInvoices = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { status, customerId } = req.query;
  const result = await salesService.getInvoices(req.user.organizationId, {
    page,
    limit,
    offset,
    status,
    customerId
  });
  res.json({ success: true, data: result.invoices, pagination: result.pagination });
});

const getInvoiceById = asyncHandler(async (req, res) => {
  const invoice = await salesService.getInvoiceById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: invoice });
});

const getSalesCommissions = asyncHandler(async (req, res) => {
  const { month, employeeId } = req.query;
  if (employeeId !== undefined && (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0)) {
    throw new AppError(400, 'employeeId must be a positive integer.');
  }
  const data = await salesService.getSalesCommissions(req.user.organizationId, {
    month,
    employeeId
  });
  res.json({ success: true, data });
});

module.exports = {
  createQuotation,
  getQuotations,
  getQuotationById,
  reviewQuotationDiscount,
  convertQuotationToOrder,
  generateInvoice,
  getInvoices,
  getInvoiceById,
  getSalesCommissions
};
