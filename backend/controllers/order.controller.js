const orderService = require('../services/order.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getOrders = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { status, customerId } = req.query;

  if (customerId !== undefined && (!Number.isInteger(Number(customerId)) || Number(customerId) <= 0)) {
    throw new AppError(400, 'customerId must be a positive integer.');
  }

  const result = await orderService.getOrders({ page, limit, offset, status, customerId });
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
  const order = await orderService.createOrder(req.body);
  res.status(201).json({
    success: true,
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

module.exports = {
  getOrders,
  getOrderById,
  createOrder,
  getMonthlyRevenue
};
