const departmentService = require('../services/department.service');
const asyncHandler = require('../utils/asyncHandler');

const getDepartments = asyncHandler(async (req, res) => {
  const departments = await departmentService.getDepartments(req.user.organizationId);
  res.json({ success: true, data: departments });
});

const getDepartmentById = asyncHandler(async (req, res) => {
  const department = await departmentService.getDepartmentById(
    req.user.organizationId,
    req.params.id
  );
  res.json({ success: true, data: department });
});

const createDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.createDepartment(
    req.user.organizationId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json({ success: true, data: department });
});

const getEmptyDepartments = asyncHandler(async (req, res) => {
  const departments = await departmentService.getEmptyDepartments(req.user.organizationId);
  res.json({ success: true, data: departments });
});

module.exports = {
  getDepartments,
  getDepartmentById,
  createDepartment,
  getEmptyDepartments
};
