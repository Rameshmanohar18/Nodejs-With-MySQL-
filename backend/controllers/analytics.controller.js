const analyticsService = require('../services/analytics.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getEmployeeSalesReport = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { departmentId, status } = req.query;

  if (departmentId !== undefined && (!Number.isInteger(Number(departmentId)) || Number(departmentId) <= 0)) {
    throw new AppError(400, 'departmentId must be a positive integer.');
  }

  const report = await analyticsService.getEmployeeSalesReport({
    page,
    limit,
    offset,
    departmentId,
    status
  });

  res.json({
    success: true,
    data: report
  });
});

const getDepartmentSalaryShare = asyncHandler(async (_req, res) => {
  const data = await analyticsService.getDepartmentSalaryShare();
  res.json({
    success: true,
    data
  });
});

module.exports = {
  getEmployeeSalesReport,
  getDepartmentSalaryShare
};
