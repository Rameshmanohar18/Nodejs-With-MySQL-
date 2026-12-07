const customerService = require('../services/customer.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');

const getCustomers = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { city } = req.query;

  const result = await customerService.getCustomers({ page, limit, offset, city });
  res.json({
    success: true,
    data: result.customers,
    pagination: result.pagination
  });
});

const createCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.createCustomer(req.body);
  res.status(201).json({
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

module.exports = {
  getCustomers,
  createCustomer,
  getInactiveCustomers
};
