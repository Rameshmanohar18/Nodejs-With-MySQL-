const customerService = require('../services/customer.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');

const getCustomers = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { city, search, isActive, segment } = req.query;

  const result = await customerService.getCustomers(req.user.organizationId, {
    page,
    limit,
    offset,
    city,
    search,
    isActive,
    segment
  });
  res.json({ success: true, data: result.customers, pagination: result.pagination });
});

const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await customerService.getCustomerById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: customer });
});

const createCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.createCustomer(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: customer });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomer(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: customer });
});

const getInactiveCustomers = asyncHandler(async (req, res) => {
  const customers = await customerService.getInactiveCustomers(req.user.organizationId);
  res.json({ success: true, data: customers });
});

const getCustomerLifetimeSpend = asyncHandler(async (req, res) => {
  const data = await customerService.getCustomerLifetimeSpend(req.user.organizationId);
  res.json({ success: true, data });
});

const getRepeatBuyers = asyncHandler(async (req, res) => {
  const data = await customerService.getRepeatBuyers(req.user.organizationId);
  res.json({ success: true, data });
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
