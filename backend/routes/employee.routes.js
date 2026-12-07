const express = require('express');
const employeeController = require('../controllers/employee.controller');
const {
  validateIdParam,
  validateEmployeeBody
} = require('../middlewares/validate.middleware');

const router = express.Router();

// Analytics routes must come before /:id
router.get('/analytics/salary', employeeController.getSalaryAnalytics);
router.get('/analytics/ranking', employeeController.getEmployeeRanking);

// CRUD routes
router.get('/', employeeController.getEmployees);
router.post('/', validateEmployeeBody(false), employeeController.createEmployee);
router.get('/:id', validateIdParam('id'), employeeController.getEmployeeById);
router.put(
  '/:id',
  validateIdParam('id'),
  validateEmployeeBody(true),
  employeeController.updateEmployee
);
router.delete('/:id', validateIdParam('id'), employeeController.deleteEmployee);

module.exports = router;
