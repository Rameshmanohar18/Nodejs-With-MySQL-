const employeeService = require('../services/employee.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getEmployees = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { departmentId, status, minSalary, maxSalary, withoutManager, search } = req.query;

  if (departmentId !== undefined && (!Number.isInteger(Number(departmentId)) || Number(departmentId) <= 0)) {
    throw new AppError(400, 'departmentId must be a positive integer.');
  }
  if (minSalary !== undefined && (!Number.isFinite(Number(minSalary)) || Number(minSalary) < 0)) {
    throw new AppError(400, 'minSalary must be a non-negative number.');
  }
  if (maxSalary !== undefined && (!Number.isFinite(Number(maxSalary)) || Number(maxSalary) < 0)) {
    throw new AppError(400, 'maxSalary must be a non-negative number.');
  }

  const result = await employeeService.getEmployees({
    page,
    limit,
    offset,
    departmentId,
    status,
    minSalary,
    maxSalary,
    withoutManager,
    search
  });

  res.json({
    success: true,
    data: result.employees,
    pagination: result.pagination
  });
});

const getEmployeeById = asyncHandler(async (req, res) => {
  const employee = await employeeService.getEmployeeById(req.params.id);
  res.json({
    success: true,
    data: employee
  });
});

const getEmployeesWithoutManager = asyncHandler(async (_req, res) => {
  const employees = await employeeService.getEmployeesWithoutManager();
  res.json({
    success: true,
    data: employees
  });
});

const getReportingHierarchy = asyncHandler(async (_req, res) => {
  const hierarchy = await employeeService.getReportingHierarchy();
  res.json({
    success: true,
    data: hierarchy
  });
});

const createEmployee = asyncHandler(async (req, res) => {
  const employee = await employeeService.createEmployee(req.body, req.user?.userId, req.ip);
  res.status(201).json({
    success: true,
    data: employee
  });
});

const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployee(
    req.params.id,
    req.body,
    req.user?.userId,
    req.ip
  );
  res.json({
    success: true,
    data: employee
  });
});

const updateEmployeeStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['active', 'inactive', 'on_leave'].includes(status)) {
    throw new AppError(400, 'status must be one of: active, inactive, on_leave.');
  }
  const employee = await employeeService.updateEmployeeStatus(
    req.params.id,
    status,
    req.user?.userId,
    req.ip
  );
  res.json({
    success: true,
    data: employee
  });
});

const deleteEmployee = asyncHandler(async (req, res) => {
  const result = await employeeService.deleteEmployee(req.params.id, req.user?.userId, req.ip);
  res.json({
    success: true,
    message: 'Employee soft-deleted successfully.',
    data: result
  });
});

const getSalaryAnalytics = asyncHandler(async (_req, res) => {
  const analytics = await employeeService.getSalaryAnalytics();
  res.json({
    success: true,
    data: analytics
  });
});

const getEmployeeRanking = asyncHandler(async (req, res) => {
  const { departmentId, top } = req.query;

  if (departmentId !== undefined && (!Number.isInteger(Number(departmentId)) || Number(departmentId) <= 0)) {
    throw new AppError(400, 'departmentId must be a positive integer.');
  }
  if (top !== undefined && (!Number.isInteger(Number(top)) || Number(top) <= 0)) {
    throw new AppError(400, 'top must be a positive integer.');
  }

  const ranking = await employeeService.getEmployeeRanking({ departmentId, top });
  res.json({
    success: true,
    data: ranking
  });
});

module.exports = {
  getEmployees,
  getEmployeeById,
  getEmployeesWithoutManager,
  getReportingHierarchy,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  deleteEmployee,
  getSalaryAnalytics,
  getEmployeeRanking
};
