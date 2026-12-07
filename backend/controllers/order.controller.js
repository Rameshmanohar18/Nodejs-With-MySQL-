const orderService = require('../services/order.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getOrders = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { status, customerId, employeeId } = req.query;

  if (customerId !== undefined && (!Number.isInteger(Number(customerId)) || Number(customerId) <= 0)) {
    throw new AppError(400, 'customerId must be a positive integer.');
  }
  if (employeeId !== undefined && (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0)) {
    throw new AppError(400, 'employeeId must be a positive integer.');
  }

  const result = await orderService.getOrders({ page, limit, offset, status, customerId, employeeId });
  res.json({
    success: true,
    data: result.orders,
    pagination: result.pagination
  });
});

const getOrderById = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderById(req.params.id);
  res.json({
    success: true,
    data: order
  });
});

const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createOrder(req.body, req.user?.userId, req.ip);
  res.status(201).json({
    success: true,
    data: order
  });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'processing', 'completed', 'cancelled'].includes(status)) {
    throw new AppError(400, 'status must be one of: pending, processing, completed, cancelled.');
  }
  const order = await orderService.updateOrderStatus(
    req.params.id,
    status,
    req.user?.userId,
    req.ip
  );
  res.json({
    success: true,
    data: order
  });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOrder(req.params.id, req.user?.userId, req.ip);
  res.json({
    success: true,
    message: 'Order cancelled and product stock restored.',
    data: order
  });
});

const getMonthlyRevenue = asyncHandler(async (_req, res) => {
  const monthlyRevenue = await orderService.getMonthlyRevenue();
  res.json({
    success: true,
    data: monthlyRevenue
  });
});

const getOrderSummary = asyncHandler(async (_req, res) => {
  const summary = await orderService.getOrderSummary();
  res.json({
    success: true,
    data: summary
  });
});

module.exports = {
  getOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  getMonthlyRevenue,
  getOrderSummary
};
