const departmentService = require('../services/department.service');
const asyncHandler = require('../utils/asyncHandler');

const getDepartments = asyncHandler(async (_req, res) => {
  const departments = await departmentService.getDepartments();
  res.json({
    success: true,
    data: departments
  });
});

const getDepartmentById = asyncHandler(async (req, res) => {
  const department = await departmentService.getDepartmentById(req.params.id);
  res.json({
    success: true,
    data: department
  });
});

const createDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.createDepartment(req.body);
  res.status(201).json({
    success: true,
    data: department
  });
});

const getEmptyDepartments = asyncHandler(async (_req, res) => {
  const departments = await departmentService.getEmptyDepartments();
  res.json({
    success: true,
    data: departments
  });
});

module.exports = {
  getDepartments,
  getDepartmentById,
  createDepartment,
  getEmptyDepartments
};
