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

  const report = await analyticsService.getEmployeeSalesReport(req.user.organizationId, {
    page,
    limit,
    offset,
    departmentId,
    status
  });

  res.json({ success: true, data: report });
});

const getDepartmentSalaryShare = asyncHandler(async (req, res) => {
  const data = await analyticsService.getDepartmentSalaryShare(req.user.organizationId);
  res.json({ success: true, data });
});

const getMonthlySales = asyncHandler(async (req, res) => {
  const data = await analyticsService.getMonthlyRevenueReport(req.user.organizationId);
  res.json({ success: true, data });
});

const getEmployeeRankings = asyncHandler(async (req, res) => {
  const { month } = req.query;
  const data = await analyticsService.getEmployeeRevenueRankings(req.user.organizationId, { month });
  res.json({ success: true, data });
});

const getEmployeePerformance = asyncHandler(async (req, res) => {
  const { employeeId } = req.query;
  if (employeeId !== undefined && (!Number.isInteger(Number(employeeId)) || Number(employeeId) <= 0)) {
    throw new AppError(400, 'employeeId must be a positive integer.');
  }
  const data = await analyticsService.getEmployeePerformanceComparison(req.user.organizationId, {
    employeeId
  });
  res.json({ success: true, data });
});

const getDepartmentPerformance = asyncHandler(async (req, res) => {
  const data = await analyticsService.getDepartmentPerformance(req.user.organizationId);
  res.json({ success: true, data });
});

const getTopCustomersReport = asyncHandler(async (req, res) => {
  const data = await analyticsService.getTopCustomersReport(req.user.organizationId);
  res.json({ success: true, data });
});

const getProductSalesReport = asyncHandler(async (req, res) => {
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : 25;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, 'limit must be an integer between 1 and 100.');
  }
  const data = await analyticsService.getProductSalesReport(req.user.organizationId, { limit });
  res.json({ success: true, data });
});

module.exports = {
  getEmployeeSalesReport,
  getDepartmentSalaryShare,
  getMonthlySales,
  getEmployeeRankings,
  getEmployeePerformance,
  getDepartmentPerformance,
  getTopCustomersReport,
  getProductSalesReport
};
