const targetService = require('../services/target.service');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const upsertTarget = asyncHandler(async (req, res) => {
  const target = await targetService.upsertTarget(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: target });
});

const getTargetsVsActual = asyncHandler(async (req, res) => {
  const { month, employeeId, achievedOnly } = req.query;

  if (employeeId !== undefined && (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0)) {
    throw new AppError(400, 'employeeId must be a positive integer.');
  }

  const data = await targetService.getTargetsVsActual(req.user.organizationId, {
    month,
    employeeId,
    achievedOnly
  });
  res.json({ success: true, data });
});

module.exports = {
  upsertTarget,
  getTargetsVsActual
};
