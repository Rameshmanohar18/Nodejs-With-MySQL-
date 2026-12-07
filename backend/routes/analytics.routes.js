const express = require('express');
const analyticsController = require('../controllers/analytics.controller');

const router = express.Router();

router.get('/employee-sales', analyticsController.getEmployeeSalesReport);
router.get('/department-salary-share', analyticsController.getDepartmentSalaryShare);

module.exports = router;
