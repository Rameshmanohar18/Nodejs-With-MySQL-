const paymentService = require('../services/payment.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getPayments = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { status, orderId, paymentMethod } = req.query;

  if (orderId !== undefined && (!Number.isInteger(Number(orderId)) || Number(orderId) <= 0)) {
    throw new AppError(400, 'orderId must be a positive integer.');
  }

  const result = await paymentService.getPayments(req.user.organizationId, {
    page,
    limit,
    offset,
    status,
    orderId,
    paymentMethod
  });
  res.json({ success: true, data: result.payments, pagination: result.pagination });
});

const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await paymentService.getPaymentById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: payment });
});

const recordPayment = asyncHandler(async (req, res) => {
  const payment = await paymentService.recordPayment(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: payment });
});

const updatePaymentStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'success', 'failed', 'refunded'].includes(status)) {
    throw new AppError(400, 'status must be one of: pending, success, failed, refunded.');
  }
  const payment = await paymentService.updatePaymentStatus(
    req.user.organizationId,
    req.params.id,
    status,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: payment });
});

const getUnpaidOrders = asyncHandler(async (req, res) => {
  const orders = await paymentService.getUnpaidOrders(req.user.organizationId);
  res.json({ success: true, data: orders });
});

const getPaymentRevenueAnalytics = asyncHandler(async (req, res) => {
  const analytics = await paymentService.getPaymentRevenueAnalytics(req.user.organizationId);
  res.json({ success: true, data: analytics });
});

module.exports = {
  getPayments,
  getPaymentById,
  recordPayment,
  updatePaymentStatus,
  getUnpaidOrders,
  getPaymentRevenueAnalytics
};
