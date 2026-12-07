const organizationService = require('../services/organization.service');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const registerOrganization = asyncHandler(async (req, res) => {
  const result = await organizationService.registerOrganization(req.body, req.ip);
  res.status(201).json({
    success: true,
    data: result
  });
});

const getMyOrganization = asyncHandler(async (req, res) => {
  const org = await organizationService.getOrganization(req.user.organizationId);
  res.json({
    success: true,
    data: org
  });
});

const getOrganizationById = asyncHandler(async (req, res) => {
  const org = await organizationService.getOrganization(req.params.id);
  res.json({
    success: true,
    data: org
  });
});

const getOrganizationUsage = asyncHandler(async (req, res) => {
  const usage = await organizationService.getOrganizationUsage(req.params.id);
  res.json({
    success: true,
    data: usage
  });
});

const getOrganizationReport = asyncHandler(async (req, res) => {
  const report = await organizationService.getOrganizationReport(req.params.id);
  res.json({
    success: true,
    data: report
  });
});

const updateOrganizationStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['active', 'suspended'].includes(status)) {
    throw new AppError(400, 'status must be active or suspended.');
  }
  const updated = await organizationService.updateOrganizationStatus(
    req.params.id,
    status,
    req.user.userId,
    req.ip
  );
  res.json({
    success: true,
    data: updated
  });
});

module.exports = {
  registerOrganization,
  getMyOrganization,
  getOrganizationById,
  getOrganizationUsage,
  getOrganizationReport,
  updateOrganizationStatus
};
