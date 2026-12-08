const approvalService = require('../services/approval.service');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const createWorkflow = asyncHandler(async (req, res) => {
  const workflow = await approvalService.createWorkflow(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: workflow });
});

const getWorkflows = asyncHandler(async (req, res) => {
  const { entityType } = req.query;
  const workflows = await approvalService.getWorkflows(req.user.organizationId, { entityType });
  res.json({ success: true, data: workflows });
});

const submitRequest = asyncHandler(async (req, res) => {
  const requestObj = await approvalService.submitApprovalRequest(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: requestObj });
});

const getRequests = asyncHandler(async (req, res) => {
  const { status, entityType, delegatedTo } = req.query;
  if (delegatedTo !== undefined && (!Number.isInteger(Number(delegatedTo)) || Number(delegatedTo) <= 0)) {
    throw new AppError(400, 'delegatedTo must be a positive integer.');
  }
  const requests = await approvalService.getRequests(req.user.organizationId, {
    status,
    entityType,
    delegatedTo
  });
  res.json({ success: true, data: requests });
});

const getRequestById = asyncHandler(async (req, res) => {
  const requestObj = await approvalService.getRequestById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: requestObj });
});

const actOnRequest = asyncHandler(async (req, res) => {
  const { decision, comment } = req.body;
  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    throw new AppError(400, 'decision must be APPROVED or REJECTED.');
  }
  const requestObj = await approvalService.actOnApprovalRequest(
    req.user.organizationId,
    req.params.id,
    { decision, comment },
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: requestObj });
});

const delegateRequest = asyncHandler(async (req, res) => {
  const { delegatedToUserId, comment } = req.body;
  if (!Number.isInteger(Number(delegatedToUserId)) || Number(delegatedToUserId) <= 0) {
    throw new AppError(400, 'delegatedToUserId must be a positive integer.');
  }
  const requestObj = await approvalService.delegateRequest(
    req.user.organizationId,
    req.params.id,
    { delegatedToUserId, comment },
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: requestObj });
});

const escalateOverdue = asyncHandler(async (req, res) => {
  const result = await approvalService.escalateOverdueRequests(
    req.user.organizationId,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: result });
});

const getDashboard = asyncHandler(async (req, res) => {
  const dashboard = await approvalService.getDashboard(req.user.organizationId);
  res.json({ success: true, data: dashboard });
});

module.exports = {
  createWorkflow,
  getWorkflows,
  submitRequest,
  getRequests,
  getRequestById,
  actOnRequest,
  delegateRequest,
  escalateOverdue,
  getDashboard
};
