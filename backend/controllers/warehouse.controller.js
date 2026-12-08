const warehouseService = require('../services/warehouse.service');
const asyncHandler = require('../utils/asyncHandler');

const createWarehouse = asyncHandler(async (req, res) => {
  const warehouse = await warehouseService.createWarehouse(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: warehouse });
});

const getWarehouses = asyncHandler(async (req, res) => {
  const warehouses = await warehouseService.getWarehouses(req.user.organizationId);
  res.json({ success: true, data: warehouses });
});

const getWarehouseStock = asyncHandler(async (req, res) => {
  const data = await warehouseService.getWarehouseStock(req.user.organizationId, req.params.id);
  res.json({ success: true, data });
});

const getAllWarehouseStock = asyncHandler(async (req, res) => {
  const data = await warehouseService.getAllWarehouseStock(req.user.organizationId);
  res.json({ success: true, data });
});

const adjustWarehouseStock = asyncHandler(async (req, res) => {
  const result = await warehouseService.adjustWarehouseStock(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: result });
});

const transferStock = asyncHandler(async (req, res) => {
  const result = await warehouseService.transferStock(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: result });
});

const reserveStock = asyncHandler(async (req, res) => {
  const result = await warehouseService.updateReservation(
    req.user.organizationId,
    'RESERVE',
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: result });
});

const releaseStock = asyncHandler(async (req, res) => {
  const result = await warehouseService.updateReservation(
    req.user.organizationId,
    'RELEASE',
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: result });
});

const getTransfers = asyncHandler(async (req, res) => {
  const transfers = await warehouseService.getTransfers(req.user.organizationId);
  res.json({ success: true, data: transfers });
});

const getValuationReport = asyncHandler(async (req, res) => {
  const report = await warehouseService.getValuationReport(req.user.organizationId);
  res.json({ success: true, data: report });
});

const getDiscrepancyReport = asyncHandler(async (req, res) => {
  const report = await warehouseService.getDiscrepancyReport(req.user.organizationId);
  res.json({ success: true, data: report });
});

const getReorderRecommendations = asyncHandler(async (req, res) => {
  const report = await warehouseService.getReorderRecommendations(req.user.organizationId);
  res.json({ success: true, data: report });
});

module.exports = {
  createWarehouse,
  getWarehouses,
  getWarehouseStock,
  getAllWarehouseStock,
  adjustWarehouseStock,
  transferStock,
  reserveStock,
  releaseStock,
  getTransfers,
  getValuationReport,
  getDiscrepancyReport,
  getReorderRecommendations
};
