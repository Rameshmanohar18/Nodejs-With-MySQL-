const auditService = require('../services/audit.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { userId, entityType, action } = req.query;

  if (userId !== undefined && (!Number.isInteger(Number(userId)) || Number(userId) <= 0)) {
    throw new AppError(400, 'userId must be a positive integer.');
  }

  const result = await auditService.getAuditLogs(req.user.organizationId, {
    page,
    limit,
    offset,
    userId,
    entityType,
    action
  });

  res.json({
    success: true,
    data: result.logs,
    pagination: result.pagination
  });
});

module.exports = {
  getAuditLogs
};
