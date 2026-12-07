const employeeService = require('../services/employee.service');
const hrService = require('../services/hr.service');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination } = require('../middlewares/validate.middleware');
const AppError = require('../utils/AppError');

const getEmployees = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const {
    departmentId,
    status,
    minSalary,
    maxSalary,
    withoutManager,
    withoutDepartment,
    search
  } = req.query;

  if (departmentId !== undefined && (!Number.isInteger(Number(departmentId)) || Number(departmentId) <= 0)) {
    throw new AppError(400, 'departmentId must be a positive integer.');
  }
  if (minSalary !== undefined && (!Number.isFinite(Number(minSalary)) || Number(minSalary) < 0)) {
    throw new AppError(400, 'minSalary must be a non-negative number.');
  }
  if (maxSalary !== undefined && (!Number.isFinite(Number(maxSalary)) || Number(maxSalary) < 0)) {
    throw new AppError(400, 'maxSalary must be a non-negative number.');
  }

  const result = await employeeService.getEmployees(req.user.organizationId, {
    page,
    limit,
    offset,
    departmentId,
    status,
    minSalary,
    maxSalary,
    withoutManager,
    withoutDepartment,
    search
  });

  res.json({ success: true, data: result.employees, pagination: result.pagination });
});

const getEmployeeById = asyncHandler(async (req, res) => {
  const employee = await employeeService.getEmployeeById(req.user.organizationId, req.params.id);
  res.json({ success: true, data: employee });
});

const getEmployeesWithoutManager = asyncHandler(async (req, res) => {
  const employees = await employeeService.getEmployeesWithoutManager(req.user.organizationId);
  res.json({ success: true, data: employees });
});

const getEmployeesWithoutDepartment = asyncHandler(async (req, res) => {
  const employees = await employeeService.getEmployeesWithoutDepartment(req.user.organizationId);
  res.json({ success: true, data: employees });
});

const getReportingHierarchy = asyncHandler(async (req, res) => {
  const hierarchy = await employeeService.getReportingHierarchy(req.user.organizationId);
  res.json({ success: true, data: hierarchy });
});

const createEmployee = asyncHandler(async (req, res) => {
  const employee = await employeeService.createEmployee(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: employee });
});

const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployee(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: employee });
});

const updateEmployeeStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['active', 'inactive', 'on_leave', 'offboarded'].includes(status)) {
    throw new AppError(400, 'status must be one of: active, inactive, on_leave, offboarded.');
  }
  const employee = await employeeService.updateEmployeeStatus(
    req.user.organizationId,
    req.params.id,
    status,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: employee });
});

const deleteEmployee = asyncHandler(async (req, res) => {
  const result = await employeeService.deleteEmployee(
    req.user.organizationId,
    req.params.id,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, message: 'Employee soft-deleted successfully.', data: result });
});

const offboardEmployee = asyncHandler(async (req, res) => {
  const employee = await hrService.offboardEmployee(
    req.user.organizationId,
    req.params.id,
    req.body || {},
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: employee });
});

const transferDepartment = asyncHandler(async (req, res) => {
  const employee = await hrService.transferDepartment(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: employee });
});

const reassignManager = asyncHandler(async (req, res) => {
  const employee = await hrService.reassignManager(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: employee });
});

const reviseSalary = asyncHandler(async (req, res) => {
  const result = await hrService.reviseSalary(
    req.user.organizationId,
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json({ success: true, data: result });
});

const getSalaryHistory = asyncHandler(async (req, res) => {
  const history = await hrService.getSalaryHistory(req.user.organizationId, req.params.id);
  res.json({ success: true, data: history });
});

const getEmploymentHistory = asyncHandler(async (req, res) => {
  const history = await hrService.getEmploymentHistory(req.user.organizationId, req.params.id);
  res.json({ success: true, data: history });
});

const getDepartmentTransferReport = asyncHandler(async (req, res) => {
  const report = await hrService.getDepartmentTransferReport(req.user.organizationId);
  res.json({ success: true, data: report });
});

const getSalaryAnalytics = asyncHandler(async (req, res) => {
  const analytics = await employeeService.getSalaryAnalytics(req.user.organizationId);
  res.json({ success: true, data: analytics });
});

const getEmployeeRanking = asyncHandler(async (req, res) => {
  const { departmentId, top } = req.query;

  if (departmentId !== undefined && (!Number.isInteger(Number(departmentId)) || Number(departmentId) <= 0)) {
    throw new AppError(400, 'departmentId must be a positive integer.');
  }
  if (top !== undefined && (!Number.isInteger(Number(top)) || Number(top) <= 0)) {
    throw new AppError(400, 'top must be a positive integer.');
  }

  const ranking = await employeeService.getEmployeeRanking(req.user.organizationId, {
    departmentId,
    top
  });
  res.json({ success: true, data: ranking });
});

module.exports = {
  getEmployees,
  getEmployeeById,
  getEmployeesWithoutManager,
  getEmployeesWithoutDepartment,
  getReportingHierarchy,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  deleteEmployee,
  offboardEmployee,
  transferDepartment,
  reassignManager,
  reviseSalary,
  getSalaryHistory,
  getEmploymentHistory,
  getDepartmentTransferReport,
  getSalaryAnalytics,
  getEmployeeRanking
};
