const hrService = require('../services/hr.service');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const recordAttendance = asyncHandler(async (req, res) => {
  const record = await hrService.recordAttendance(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: record });
});

const getAttendance = asyncHandler(async (req, res) => {
  const { employeeId, startDate, endDate, status } = req.query;
  if (employeeId !== undefined && (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0)) {
    throw new AppError(400, 'employeeId must be a positive integer.');
  }
  const records = await hrService.getAttendance(req.user.organizationId, {
    employeeId,
    startDate,
    endDate,
    status
  });
  res.json({ success: true, data: records });
});

const getAttendanceSummary = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const summary = await hrService.getAttendanceSummary(req.user.organizationId, {
    startDate,
    endDate
  });
  res.json({ success: true, data: summary });
});

const submitLeaveRequest = asyncHandler(async (req, res) => {
  const leave = await hrService.submitLeaveRequest(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: leave });
});

const getLeaveRequests = asyncHandler(async (req, res) => {
  const { employeeId, status } = req.query;
  if (employeeId !== undefined && (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0)) {
    throw new AppError(400, 'employeeId must be a positive integer.');
  }
  const leaves = await hrService.getLeaveRequests(req.user.organizationId, {
    employeeId,
    status
  });
  res.json({ success: true, data: leaves });
});

const reviewLeaveRequest = asyncHandler(async (req, res) => {
  const { status, reviewComment } = req.body;
  if (!['approved', 'rejected'].includes(status)) {
    throw new AppError(400, 'status must be approved or rejected.');
  }
  const leave = await hrService.reviewLeaveRequest(
    req.user.organizationId,
    req.params.id,
    { status, reviewComment },
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: leave });
});

module.exports = {
  recordAttendance,
  getAttendance,
  getAttendanceSummary,
  submitLeaveRequest,
  getLeaveRequests,
  reviewLeaveRequest
};
