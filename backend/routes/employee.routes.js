const express = require('express');
const employeeController = require('../controllers/employee.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  employeeValidation,
  salaryRevisionValidation,
  departmentTransferValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

// Analytics, reports & special filters must come before /:id
router.get(
  '/analytics/salary',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  employeeController.getSalaryAnalytics
);
router.get(
  '/analytics/ranking',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  employeeController.getEmployeeRanking
);
router.get(
  '/reports/department-transfers',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  employeeController.getDepartmentTransferReport
);
router.get('/without-manager', authenticate, employeeController.getEmployeesWithoutManager);
router.get('/without-department', authenticate, employeeController.getEmployeesWithoutDepartment);
router.get('/hierarchy', authenticate, employeeController.getReportingHierarchy);

// Onboarding alias + standard CRUD
router.get('/', authenticate, employeeController.getEmployees);
router.post(
  '/onboard',
  authenticate,
  authorize('admin'),
  employeeValidation(false),
  employeeController.createEmployee
);
router.post(
  '/',
  authenticate,
  authorize('admin'),
  employeeValidation(false),
  employeeController.createEmployee
);

router.get('/:id', authenticate, validateIdParam('id'), employeeController.getEmployeeById);
router.put(
  '/:id',
  authenticate,
  authorize('admin'),
  validateIdParam('id'),
  employeeValidation(true),
  employeeController.updateEmployee
);
router.patch(
  '/:id/status',
  authenticate,
  authorize('admin'),
  validateIdParam('id'),
  employeeController.updateEmployeeStatus
);
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  validateIdParam('id'),
  employeeController.deleteEmployee
);

// HR Lifecycle workflows
router.post(
  '/:id/offboard',
  authenticate,
  authorize('admin'),
  validateIdParam('id'),
  employeeController.offboardEmployee
);
router.post(
  '/:id/transfer-department',
  authenticate,
  authorize('admin', 'manager'),
  validateIdParam('id'),
  departmentTransferValidation,
  employeeController.transferDepartment
);
router.patch(
  '/:id/manager',
  authenticate,
  authorize('admin', 'manager'),
  validateIdParam('id'),
  employeeController.reassignManager
);
router.post(
  '/:id/revise-salary',
  authenticate,
  authorize('admin'),
  validateIdParam('id'),
  salaryRevisionValidation,
  employeeController.reviseSalary
);
router.get(
  '/:id/salary-history',
  authenticate,
  authorize('admin', 'manager', 'analyst'),
  validateIdParam('id'),
  employeeController.getSalaryHistory
);
router.get(
  '/:id/history',
  authenticate,
  authorize('admin', 'manager'),
  validateIdParam('id'),
  employeeController.getEmploymentHistory
);

module.exports = router;
