const express = require('express');
const analyticsController = require('../controllers/analytics.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authenticate, authorize('admin', 'manager', 'analyst'));

router.get('/employee-sales', analyticsController.getEmployeeSalesReport);
router.get('/department-salary-share', analyticsController.getDepartmentSalaryShare);
router.get('/department-performance', analyticsController.getDepartmentPerformance);
router.get('/top-customers', analyticsController.getTopCustomersReport);
router.get('/product-sales', analyticsController.getProductSalesReport);
router.get('/monthly-revenue', analyticsController.getMonthlySales);

module.exports = router;
