const express = require('express');
const employeeController = require('../controllers/employee.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const {
  validateIdParam,
  employeeValidation
} = require('../middlewares/validate.middleware');

const router = express.Router();

// Analytics & hierarchy routes must come before /:id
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
router.get('/without-manager', authenticate, employeeController.getEmployeesWithoutManager);
router.get('/hierarchy', authenticate, employeeController.getReportingHierarchy);

// CRUD routes (admin-only mutations per Module 2)
router.get('/', authenticate, employeeController.getEmployees);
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

module.exports = router;
