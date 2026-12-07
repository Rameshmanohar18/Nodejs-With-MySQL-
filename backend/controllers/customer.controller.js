const customerService = require('../services/customer.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');

const getCustomers = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { city, search, isActive } = req.query;

  const result = await customerService.getCustomers({ page, limit, offset, city, search, isActive });
  res.json({
    success: true,
    data: result.customers,
    pagination: result.pagination
  });
});

const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await customerService.getCustomerById(req.params.id);
  res.json({
    success: true,
    data: customer
  });
});

const createCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.createCustomer(req.body, req.user?.userId, req.ip);
  res.status(201).json({
    success: true,
    data: customer
  });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomer(
    req.params.id,
    req.body,
    req.user?.userId,
    req.ip
  );
  res.json({
    success: true,
    data: customer
  });
});

const getInactiveCustomers = asyncHandler(async (_req, res) => {
  const customers = await customerService.getInactiveCustomers();
  res.json({
    success: true,
    data: customers
  });
});

const getCustomerLifetimeSpend = asyncHandler(async (_req, res) => {
  const data = await customerService.getCustomerLifetimeSpend();
  res.json({
    success: true,
    data
  });
});

const getRepeatBuyers = asyncHandler(async (_req, res) => {
  const data = await customerService.getRepeatBuyers();
  res.json({
    success: true,
    data
  });
});

module.exports = {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  getInactiveCustomers,
  getCustomerLifetimeSpend,
  getRepeatBuyers
};
