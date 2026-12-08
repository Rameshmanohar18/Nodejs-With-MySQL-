const procurementService = require('../services/procurement.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await procurementService.createSupplier(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: supplier });
});

const getSuppliers = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const suppliers = await procurementService.getSuppliers(req.user.organizationId, {
    status,
    search
  });
  res.json({ success: true, data: suppliers });
});

const getSupplierById = asyncHandler(async (req, res) => {
  const supplier = await procurementService.getSupplierById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: supplier });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await procurementService.updateSupplier(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: supplier });
});

const createPurchaseOrder = asyncHandler(async (req, res) => {
  const po = await procurementService.createPurchaseOrder(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: po });
});

const getPurchaseOrders = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { status, supplierId } = req.query;
  if (supplierId !== undefined && (!Number.isInteger(Number(supplierId)) || Number(supplierId) <= 0)) {
    throw new AppError(400, 'supplierId must be a positive integer.');
  }
  const result = await procurementService.getPurchaseOrders(req.user.organizationId, {
    page,
    limit,
    offset,
    status,
    supplierId
  });
  res.json({ success: true, data: result.purchaseOrders, pagination: result.pagination });
});

const getPurchaseOrderById = asyncHandler(async (req, res) => {
  const po = await procurementService.getPurchaseOrderById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: po });
});

const receiveGoods = asyncHandler(async (req, res) => {
  const po = await procurementService.receiveGoods(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: po });
});

const recordSupplierPayment = asyncHandler(async (req, res) => {
  const po = await procurementService.recordSupplierPayment(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: po });
});

const getSupplierPerformance = asyncHandler(async (req, res) => {
  const report = await procurementService.getSupplierPerformance(req.user.organizationId);
  res.json({ success: true, data: report });
});

const getTopPurchasedProducts = asyncHandler(async (req, res) => {
  const report = await procurementService.getTopPurchasedProducts(req.user.organizationId);
  res.json({ success: true, data: report });
});

module.exports = {
  createSupplier,
  getSuppliers,
  getSupplierById,
  updateSupplier,
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrderById,
  receiveGoods,
  recordSupplierPayment,
  getSupplierPerformance,
  getTopPurchasedProducts
};
