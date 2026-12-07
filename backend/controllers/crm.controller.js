const crmService = require('../services/crm.service');
const customerService = require('../services/customer.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const createLead = asyncHandler(async (req, res) => {
  const lead = await crmService.createLead(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: lead });
});

const getLeads = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { status, assignedTo, source, search } = req.query;

  if (assignedTo !== undefined && (!Number.isInteger(Number(assignedTo)) || Number(assignedTo) <= 0)) {
    throw new AppError(400, 'assignedTo must be a positive integer.');
  }

  const result = await crmService.getLeads(req.user.organizationId, {
    page,
    limit,
    offset,
    status,
    assignedTo,
    source,
    search
  });
  res.json({ success: true, data: result.leads, pagination: result.pagination });
});

const getLeadById = asyncHandler(async (req, res) => {
  const lead = await crmService.getLeadById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: lead });
});

const assignLead = asyncHandler(async (req, res) => {
  const { employeeId } = req.body;
  if (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0) {
    throw new AppError(400, 'employeeId must be a positive integer.');
  }
  const lead = await crmService.assignLead(
    req.user.organizationId,
    req.params.id,
    employeeId,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: lead });
});

const updateLeadStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['new', 'contacted', 'qualified', 'proposal', 'converted', 'lost'].includes(status)) {
    throw new AppError(400, 'Invalid lead status.');
  }
  const lead = await crmService.updateLeadStatus(
    req.user.organizationId,
    req.params.id,
    status,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: lead });
});

const scheduleLeadFollowup = asyncHandler(async (req, res) => {
  const { nextFollowupAt } = req.body;
  if (!nextFollowupAt) {
    throw new AppError(400, 'nextFollowupAt is required (YYYY-MM-DD HH:MM:SS or ISO date).');
  }
  const lead = await crmService.scheduleLeadFollowup(
    req.user.organizationId,
    req.params.id,
    nextFollowupAt,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: lead });
});

const convertLeadToCustomer = asyncHandler(async (req, res) => {
  const result = await crmService.convertLeadToCustomer(
    req.user.organizationId,
    req.params.id,
    req.body || {},
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: result });
});

const recordInteraction = asyncHandler(async (req, res) => {
  const interaction = await crmService.recordInteraction(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: interaction });
});

const getInteractions = asyncHandler(async (req, res) => {
  const { customerId, leadId, employeeId } = req.query;
  const interactions = await crmService.getInteractions(req.user.organizationId, {
    customerId,
    leadId,
    employeeId
  });
  res.json({ success: true, data: interactions });
});

const getUpcomingFollowups = asyncHandler(async (req, res) => {
  const followups = await crmService.getUpcomingFollowups(req.user.organizationId);
  res.json({ success: true, data: followups });
});

const getSegmentation = asyncHandler(async (req, res) => {
  const data = await crmService.getSegmentation(req.user.organizationId);
  res.json({ success: true, data });
});

const getHighValueCustomers = asyncHandler(async (req, res) => {
  const minSpend = req.query.minSpend !== undefined ? Number(req.query.minSpend) : 75000;
  if (!Number.isFinite(minSpend) || minSpend < 0) {
    throw new AppError(400, 'minSpend must be a non-negative number.');
  }
  const data = await crmService.getHighValueCustomers(req.user.organizationId, { minSpend });
  res.json({ success: true, data });
});

const getChurnAnalysis = asyncHandler(async (req, res) => {
  const inactiveDays = req.query.inactiveDays !== undefined ? Number(req.query.inactiveDays) : 60;
  if (!Number.isInteger(inactiveDays) || inactiveDays < 1) {
    throw new AppError(400, 'inactiveDays must be a positive integer.');
  }
  const data = await crmService.getChurnAnalysis(req.user.organizationId, { inactiveDays });
  res.json({ success: true, data });
});

const getPurchaseFrequency = asyncHandler(async (req, res) => {
  const data = await crmService.getPurchaseFrequency(req.user.organizationId);
  res.json({ success: true, data });
});

const getCustomerLifetimeValue = asyncHandler(async (req, res) => {
  const data = await customerService.getCustomerLifetimeSpend(req.user.organizationId);
  res.json({ success: true, data });
});

const getAcquisitionReport = asyncHandler(async (req, res) => {
  const data = await crmService.getAcquisitionReport(req.user.organizationId);
  res.json({ success: true, data });
});

module.exports = {
  createLead,
  getLeads,
  getLeadById,
  assignLead,
  updateLeadStatus,
  scheduleLeadFollowup,
  convertLeadToCustomer,
  recordInteraction,
  getInteractions,
  getUpcomingFollowups,
  getSegmentation,
  getHighValueCustomers,
  getChurnAnalysis,
  getPurchaseFrequency,
  getCustomerLifetimeValue,
  getAcquisitionReport
};
